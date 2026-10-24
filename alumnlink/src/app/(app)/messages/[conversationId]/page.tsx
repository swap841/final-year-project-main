/**
 * FILE: src/app/(app)/messages/[conversationId]/page.tsx
 * PURPOSE: One conversation — loads latest 100 messages (RLS is_conv_member) and the other participant, renders ChatWindow.
 * TYPE: page
 * CALLED BY: inbox, MessageButton, push/notification url
 * CALLS: lib/permissions → requireUser, lib/supabase/server (conversation_members + users, messages), components/messaging/ChatWindow
 * EXPORTS: default ConversationPage
 * CONTROL FLOW: membership check via RLS (no rows → 404) → messages asc → ChatWindow
 * SIZE: small
 */
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireUser } from '@/lib/permissions';
import { createClient } from '@/lib/supabase/server';
import { ChatWindow } from '@/components/messaging/ChatWindow';
import { Avatar } from '@/components/ui/display';
import { Icon } from '@/components/ui/icon';
import type { Message } from '@/types/database';

export default async function ConversationPage({ params }: { params: Promise<{ conversationId: string }> }) {
  const { conversationId } = await params;
  if (!/^[0-9a-f-]{36}$/.test(conversationId)) notFound();
  const s = await requireUser();
  const supabase = await createClient();
  const [{ data: members }, { data: msgs }] = await Promise.all([
    supabase.from('conversation_members').select('user_id, user:users(name, photo_url)').eq('conversation_id', conversationId),
    supabase.from('messages').select('*').eq('conversation_id', conversationId).order('created_at', { ascending: false }).limit(100),
  ]);
  const list = (members ?? []) as unknown as { user_id: string; user: { name: string | null; photo_url: string | null } | null }[];
  if (!list.some((m) => m.user_id === s.userId)) notFound();
  const other = list.find((m) => m.user_id !== s.userId);
  return (
    <>
      <div className="mb-4 flex items-center gap-3">
        <Link href="/messages" aria-label="Back to inbox" className="rounded-[9999px] p-1 hover:bg-surface-container"><Icon name="arrow_back" /></Link>
        <Avatar name={other?.user?.name} src={other?.user?.photo_url} size={36} />
        <Link href={`/profile/${other?.user_id}`} className="text-headline-sm hover:underline">{other?.user?.name ?? 'Member'}</Link>
      </div>
      <ChatWindow conversationId={conversationId} meId={s.userId} initial={((msgs ?? []) as Message[]).reverse()} />
    </>
  );
}
