'use client';
/**
 * FILE: src/components/feed/FeedList.tsx
 * PURPOSE: Live feed list — new posts banner, live like/comment counts, removed posts disappear.
 * TYPE: component
 * CALLED BY: app/(app)/feed/page.tsx
 * CALLS: hooks/useRealtime (posts, post_likes, post_comments; RLS limits delivery), components/feed/PostCard
 * EXPORTS: FeedList, FeedPost
 * CONTROL FLOW: server rows → state → realtime events patch counts / bump comment ping / count fresh posts → "Show new posts" → router.refresh
 * SIZE: medium
 */
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useRealtime } from '@/hooks/useRealtime';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { PostCard } from '@/components/feed/PostCard';

export type FeedPost = {
  id: string; body: string; created_at: string; author_id: string; image_url: string | null; college: string | null;
  author: { id: string; name: string | null; headline: string | null; photo_url: string | null } | null;
  likes: number; comments: number; liked: boolean;
};
type LikeRow = { post_id: string; user_id: string };

export function FeedList({ initial, meId, realtimeFilter, staff }: { initial: FeedPost[]; meId: string; realtimeFilter: string; staff: boolean }) {
  const router = useRouter();
  const [posts, setPosts] = useState(initial);
  const [fresh, setFresh] = useState(0);
  const [pings, setPings] = useState<Record<string, number>>({});
  const patch = (id: string, f: (p: FeedPost) => FeedPost) => setPosts((ps) => ps.map((p) => (p.id === id ? f(p) : p)));

  useRealtime<{ id: string; author_id: string }>({ table: 'posts', filter: realtimeFilter }, (p) => {
    if (p.author_id !== meId) setFresh((n) => n + 1);
  });
  useRealtime<{ id: string }>({ table: 'posts', event: 'DELETE' }, (_n, { old }) => {
    if (old.id) setPosts((ps) => ps.filter((p) => p.id !== old.id));
  });
  useRealtime<LikeRow>({ table: 'post_likes', event: '*' }, (row, { eventType, old }) => {
    const r = eventType === 'DELETE' ? old : row;
    if (!r.post_id || r.user_id === meId) return;
    patch(r.post_id, (p) => ({ ...p, likes: Math.max(0, p.likes + (eventType === 'DELETE' ? -1 : 1)) }));
  });
  useRealtime<{ post_id: string; author_id: string }>({ table: 'post_comments' }, (c) => {
    if (c.author_id === meId) return;
    patch(c.post_id, (p) => ({ ...p, comments: p.comments + 1 }));
    setPings((m) => ({ ...m, [c.post_id]: (m[c.post_id] ?? 0) + 1 }));
  });

  const showNew = () => {
    setFresh(0);
    router.refresh();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="space-y-4" data-testid="feed-list">
      {fresh > 0 && (
        <div className="sticky top-20 z-20 flex justify-center">
          <Button size="sm" variant="secondary" onClick={showNew} className="shadow-lg" data-testid="feed-new-posts-btn"><Icon name="arrow_upward" className="text-[18px]" />{fresh} new {fresh === 1 ? 'post' : 'posts'}</Button>
        </div>
      )}
      {posts.map((p) => (
        <PostCard key={p.id} post={p} meId={meId} staff={staff} ping={pings[p.id] ?? 0}
          onChange={(next) => patch(p.id, () => next)} onRemove={() => setPosts((ps) => ps.filter((x) => x.id !== p.id))} />
      ))}
    </div>
  );
}
