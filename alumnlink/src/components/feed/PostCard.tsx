'use client';
/**
 * FILE: src/components/feed/PostCard.tsx
 * PURPOSE: One feed post — like (optimistic), delete (author/staff), expandable live comment thread.
 * TYPE: component
 * CALLED BY: components/feed/FeedList.tsx
 * CALLS: lib/actions/feed (toggleLike, deletePost, listComments, addComment, deleteComment), components/messaging/LinkifiedText
 * EXPORTS: PostCard
 * CONTROL FLOW: like → optimistic patch → action → revert on error; open comments → load → ping from realtime → reload
 * SIZE: medium
 */
import Link from 'next/link';
import { useCallback, useEffect, useState, useTransition } from 'react';
import { addComment, deleteComment, deletePost, listComments, toggleLike, type FeedComment } from '@/lib/actions/feed';
import { useToast } from '@/hooks/useToast';
import { Card } from '@/components/ui/card';
import { Avatar } from '@/components/ui/display';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { ConfirmDialog } from '@/components/ui/modal';
import { LinkifiedText } from '@/components/messaging/LinkifiedText';
import { cn, timeAgo } from '@/lib/utils';
import type { FeedPost } from '@/components/feed/FeedList';

type Props = { post: FeedPost; meId: string; staff: boolean; ping: number; onChange: (p: FeedPost) => void; onRemove: () => void };

export function PostCard({ post, meId, staff, ping, onChange, onRemove }: Props) {
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [pending, start] = useTransition();
  const canDelete = staff || post.author_id === meId;

  const like = async () => {
    const next = !post.liked;
    onChange({ ...post, liked: next, likes: post.likes + (next ? 1 : -1) });
    const r = await toggleLike(post.id, next);
    if (!r.ok) {
      onChange(post);
      toast(r.error, 'error');
    }
  };
  const remove = () => start(async () => {
    const r = await deletePost(post.id);
    setConfirm(false);
    if (!r.ok) return toast(r.error, 'error');
    toast('Post removed', 'success');
    onRemove();
  });

  return (
    <Card id={`post-${post.id}`} className="p-5" data-testid={`post-${post.id}`}>
      <div className="flex items-start gap-3">
        <Link href={`/profile/${post.author?.id}`}><Avatar name={post.author?.name} src={post.author?.photo_url} size={44} /></Link>
        <div className="min-w-0 flex-1">
          <Link href={`/profile/${post.author?.id}`} className="font-medium hover:underline" data-testid="post-author">{post.author?.name ?? 'Member'}</Link>
          <p className="truncate text-body-sm text-on-surface-variant">{[post.college, post.author?.headline, timeAgo(post.created_at)].filter(Boolean).join(' · ')}</p>
        </div>
        {canDelete && <Button size="icon" variant="ghost" aria-label="Delete post" onClick={() => setConfirm(true)} data-testid={`post-delete-${post.id}`}><Icon name="delete" className="text-[20px]" /></Button>}
      </div>
      {post.body && <p className="mt-4 whitespace-pre-wrap break-words text-body-md" data-testid="post-body"><LinkifiedText text={post.body} /></p>}
      {post.image_url && (
        <a href={post.image_url} target="_blank" rel="noopener noreferrer" className="mt-4 block overflow-hidden rounded-xl border border-outline-variant" data-testid={`post-image-${post.id}`}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={post.image_url} alt={`Photo shared by ${post.author?.name ?? 'a member'}`} loading="lazy" className="max-h-[32rem] w-full bg-surface-container object-contain" />
        </a>
      )}
      <div className="mt-4 flex items-center gap-2 border-t border-outline-variant pt-3">
        <Button size="sm" variant="ghost" onClick={like} aria-pressed={post.liked} className={cn(post.liked && 'text-secondary')} data-testid={`post-like-${post.id}`}>
          <Icon name="thumb_up" className="text-[18px]" filled={post.liked} /><span data-testid={`post-like-count-${post.id}`}>{post.likes}</span>
        </Button>
        <Button size="sm" variant="ghost" onClick={() => setOpen((o) => !o)} aria-expanded={open} data-testid={`post-comments-toggle-${post.id}`}>
          <Icon name="chat_bubble" className="text-[18px]" /><span data-testid={`post-comment-count-${post.id}`}>{post.comments}</span> {post.comments === 1 ? 'comment' : 'comments'}
        </Button>
      </div>
      {open && <CommentThread postId={post.id} meId={meId} canModerate={canDelete} ping={ping} onCount={(d) => onChange({ ...post, comments: Math.max(0, post.comments + d) })} />}
      <ConfirmDialog open={confirm} title="Delete this post?" message="The post and its comments will be removed for everyone." confirmLabel="Delete" danger loading={pending} onConfirm={remove} onClose={() => setConfirm(false)} />
    </Card>
  );
}

function CommentThread({ postId, meId, canModerate, ping, onCount }: { postId: string; meId: string; canModerate: boolean; ping: number; onCount: (delta: number) => void }) {
  const { toast } = useToast();
  const [items, setItems] = useState<FeedComment[] | null>(null);
  const [body, setBody] = useState('');
  const [pending, start] = useTransition();
  const load = useCallback(async () => {
    const r = await listComments(postId);
    if (r.ok) setItems(r.data);
  }, [postId]);
  useEffect(() => {
    load();
  }, [load, ping]);

  const send = () => start(async () => {
    const r = await addComment({ postId, body });
    if (!r.ok) return toast(r.error, 'error');
    setBody('');
    setItems((xs) => (xs ?? []).concat(r.data));
    onCount(1);
  });
  const remove = async (id: string) => {
    const r = await deleteComment(id);
    if (!r.ok) return toast(r.error, 'error');
    setItems((xs) => (xs ?? []).filter((c) => c.id !== id));
    onCount(-1);
  };

  return (
    <div className="mt-3 space-y-3" data-testid={`comments-${postId}`}>
      {items === null ? <p className="text-body-sm text-outline">Loading comments…</p> : items.length === 0 && <p className="text-body-sm text-outline">No comments yet. Start the conversation.</p>}
      {items?.map((c) => (
        <div key={c.id} className="flex gap-2" data-testid="comment-item">
          <Avatar name={c.author?.name} src={c.author?.photo_url} size={32} />
          <div className="min-w-0 flex-1 rounded-xl bg-surface-container px-3 py-2">
            <div className="flex items-center justify-between gap-2">
              <Link href={`/profile/${c.author?.id}`} className="text-label-md hover:underline">{c.author?.name ?? 'Member'}</Link>
              <span className="flex items-center gap-1 text-caption text-outline">{timeAgo(c.created_at)}
                {(c.author_id === meId || canModerate) && <button onClick={() => remove(c.id)} aria-label="Delete comment" className="hover:text-error" data-testid={`comment-delete-${c.id}`}><Icon name="close" className="text-[16px]" /></button>}
              </span>
            </div>
            <p className="whitespace-pre-wrap break-words text-body-sm"><LinkifiedText text={c.body} /></p>
          </div>
        </div>
      ))}
      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); send(); }}>
        <label htmlFor={`comment-${postId}`} className="sr-only">Write a comment</label>
        <input id={`comment-${postId}`} value={body} maxLength={2000} onChange={(e) => setBody(e.target.value)} placeholder="Write a comment"
          className="h-10 flex-1 rounded-full border border-outline-variant bg-surface-container-lowest px-4 text-body-md focus:border-secondary focus:outline-none" data-testid={`comment-input-${postId}`} />
        <Button type="submit" size="icon" aria-label="Send comment" loading={pending} disabled={!body.trim()} data-testid={`comment-send-${postId}`}><Icon name="send" /></Button>
      </form>
    </div>
  );
}
