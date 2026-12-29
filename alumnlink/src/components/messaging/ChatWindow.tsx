'use client';
/**
 * FILE: src/components/messaging/ChatWindow.tsx
 * PURPOSE: Realtime 1:1 chat — initial messages from server, live INSERT/DELETE via Supabase Realtime (5 s polling
 *          fallback when the socket is refused), optimistic send with dedupe by id, delete own message.
 * TYPE: component
 * CALLED BY: app/(app)/messages/[conversationId]/page.tsx
 * CALLS: hooks/useRealtime (messages filter conversation_id), lib/actions/social → sendMessage/deleteMessage/markConversationRead, lib/sanitize, components/messaging/LinkifiedText, components/ui/modal → ConfirmDialog
 * EXPORTS: ChatWindow
 * CONTROL FLOW: type → sanitize → optimistic temp msg → sendMessage (insert, RLS is_conv_member) → replace temp by real row
 *               → other side: realtime INSERT → append if id unseen → markConversationRead
 *               → delete → confirm → deleteMessage (sender only) → realtime DELETE removes it for the other side
 *               → socket refused → poll messages newer than the newest one every 5 s
 * SIZE: medium
 */
import { useEffect, useRef, useState } from 'react';
import { useRealtime } from '@/hooks/useRealtime';
import { createClient } from '@/lib/supabase/client';
import { useToast } from '@/hooks/useToast';
import { deleteMessage, markConversationRead, sendMessage } from '@/lib/actions/social';
import { sanitizeText } from '@/lib/sanitize';
import { formatDateTime } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { ConfirmDialog } from '@/components/ui/modal';
import { LinkifiedText } from '@/components/messaging/LinkifiedText';
import type { Message } from '@/types/database';

type Msg = Message & { pending?: boolean };

export function ChatWindow({ conversationId, meId, initial }: { conversationId: string; meId: string; initial: Message[] }) {
  const { toast } = useToast();
  const [msgs, setMsgs] = useState<Msg[]>(initial);
  const [text, setText] = useState('');
  const [deleting, setDeleting] = useState<Msg | null>(null);
  const [busy, setBusy] = useState(false);
  const [polling, setPolling] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  const newest = useRef(initial.length ? initial[initial.length - 1].created_at : new Date(0).toISOString());

  useEffect(() => {
    end.current?.scrollIntoView({ block: 'end' });
  }, [msgs.length]);
  useEffect(() => {
    markConversationRead(conversationId);
  }, [conversationId]);

  useRealtime<Message>({ table: 'messages', filter: `conversation_id=eq.${conversationId}`, event: '*' }, (m, meta) => {
    if (meta.eventType === 'DELETE') {
      const id = meta.old.id;
      if (id) setMsgs((prev) => prev.filter((x) => x.id !== id));
      return;
    }
    if (meta.eventType !== 'INSERT') return;
    setMsgs((prev) => (prev.some((x) => x.id === m.id) ? prev : [...prev, m]));
    if (m.sender_id !== meId) markConversationRead(conversationId);
  }, () => setPolling(true));

  // Track the newest real message so the poll asks only for what is new.
  useEffect(() => {
    const last = msgs[msgs.length - 1];
    if (last && !last.pending && last.created_at > newest.current) newest.current = last.created_at;
  }, [msgs]);

  // Phase 1: Realtime refused (offline, proxy, quota) → poll for messages newer than the newest one.
  useEffect(() => {
    if (!polling) return;
    const supabase = createClient();
    const t = setInterval(async () => {
      if (document.visibilityState !== 'visible') return;
      const { data } = await supabase.from('messages').select('*').eq('conversation_id', conversationId)
        .gt('created_at', newest.current).order('created_at', { ascending: true });
      if (!data?.length) return;
      setMsgs((prev) => {
        const seen = new Set(prev.map((x) => x.id));
        return [...prev, ...(data as Message[]).filter((m) => !seen.has(m.id))];
      });
      markConversationRead(conversationId);
    }, 5_000);
    return () => clearInterval(t);
  }, [polling, conversationId]);

  async function send() {
    const body = sanitizeText(text, 4000);
    if (!body) return;
    const tempId = `temp-${crypto.randomUUID()}`;
    setMsgs((p) => [...p, { id: tempId, conversation_id: conversationId, sender_id: meId, body, created_at: new Date().toISOString(), pending: true }]);
    setText('');
    const r = await sendMessage({ conversationId, body });
    setMsgs((p) => {
      const rest = p.filter((x) => x.id !== tempId);
      if (!r.ok) return rest;
      return rest.some((x) => x.id === r.data.id) ? rest : [...rest, r.data];
    });
    if (!r.ok) {
      toast(r.error, 'error');
      setText(body);
    }
  }

  async function remove() {
    if (!deleting) return;
    setBusy(true);
    const id = deleting.id;
    const r = await deleteMessage(id);
    setBusy(false);
    if (!r.ok) return toast(r.error, 'error');
    setMsgs((p) => p.filter((x) => x.id !== id));
    setDeleting(null);
  }

  return (
    <div className="flex h-[calc(100vh-13rem)] flex-col rounded-xl border border-outline-variant bg-surface-container-lowest md:h-[calc(100vh-11rem)]">
      <div className="flex-1 space-y-2 overflow-y-auto p-4" data-testid="chat-messages">
        {msgs.length === 0 && <p className="py-10 text-center text-body-md text-on-surface-variant">No messages yet. Say hello.</p>}
        {msgs.map((m) => {
          const mine = m.sender_id === meId;
          return (
            <div key={m.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
              <div className={`max-w-[80%] rounded-xl px-3 py-2 ${mine ? 'bg-primary text-on-primary' : 'bg-surface-container text-on-surface'} ${m.pending ? 'opacity-60' : ''}`} data-testid="chat-message">
                <p className="whitespace-pre-wrap break-words text-body-md"><LinkifiedText text={m.body} /></p>
                <div className={`mt-1 flex items-center gap-1 ${mine ? 'justify-end' : ''}`}>
                  {mine && !m.pending && (
                    <button type="button" onClick={() => setDeleting(m)} aria-label="Delete message" title="Delete message" className={`rounded-[9999px] p-0.5 opacity-70 hover:opacity-100 ${mine ? 'text-primary-fixed-dim hover:text-on-primary' : 'text-outline hover:text-error'}`} data-testid="chat-delete-btn">
                      <Icon name="delete" className="text-[14px]" />
                    </button>
                  )}
                  <p className={`text-caption ${mine ? 'text-primary-fixed-dim' : 'text-outline'}`}>{m.pending ? 'Sending…' : formatDateTime(m.created_at)}</p>
                </div>
              </div>
            </div>
          );
        })}
        <div ref={end} />
      </div>
      <form className="flex items-end gap-2 border-t border-outline-variant p-3" onSubmit={(e) => { e.preventDefault(); send(); }}>
        <label htmlFor="chat-input" className="sr-only">Message</label>
        <textarea id="chat-input" rows={1} maxLength={4000} value={text} onChange={(e) => setText(e.target.value)} placeholder="Write a message"
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }}
          className="max-h-32 min-h-[40px] flex-1 resize-none rounded-xl border border-outline-variant px-3 py-2 text-body-md focus:border-secondary focus:outline-none" data-testid="chat-input" />
        <Button type="submit" size="icon" aria-label="Send message" disabled={!text.trim()} data-testid="chat-send-btn"><Icon name="send" /></Button>
      </form>
      <ConfirmDialog
        open={!!deleting}
        title="Delete message?"
        message="This removes the message for everyone in this chat."
        confirmLabel="Delete"
        danger
        loading={busy}
        onConfirm={remove}
        onClose={() => setDeleting(null)}
      />
    </div>
  );
}
