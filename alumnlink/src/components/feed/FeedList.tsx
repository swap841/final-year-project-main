'use client';
/**
 * FILE: src/components/feed/FeedList.tsx
 * PURPOSE: Feed list — no Realtime channels (Phase 1: the feed used 4 per open tab). Polls the server every 20 s while
 *          the tab is visible and on tab focus, then syncs the list from the fresh server rows.
 * TYPE: component
 * CALLED BY: app/(app)/feed/page.tsx
 * CALLS: next/navigation → router.refresh, components/feed/PostCard
 * EXPORTS: FeedList, FeedPost
 * CONTROL FLOW: server rows → state → 20 s poll → router.refresh() → new `initial` prop → state sync → PostCard ping bumps
 * SIZE: small
 */
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { PostCard } from '@/components/feed/PostCard';

export type FeedPost = {
  id: string; body: string; created_at: string; author_id: string; image_url: string | null; college: string | null;
  author: { id: string; name: string | null; headline: string | null; photo_url: string | null } | null;
  likes: number; comments: number; liked: boolean;
};

const POLL_MS = 20_000;

export function FeedList({ initial, meId, staff }: { initial: FeedPost[]; meId: string; staff: boolean }) {
  const router = useRouter();
  const [posts, setPosts] = useState(initial);
  const [tick, setTick] = useState(0);

  // router.refresh() re-renders the server page and hands us a fresh `initial`: keep the list in sync.
  useEffect(() => {
    setPosts(initial);
  }, [initial]);

  // Phase 1: likes and comments are no longer live. The page refreshes itself instead — every 20 s
  // while visible, and as soon as the tab comes back. `tick` makes open comment threads reload too.
  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState !== 'visible') return;
      router.refresh();
      setTick((t) => t + 1);
    };
    const timer = setInterval(refresh, POLL_MS);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [router]);

  return (
    <div className="space-y-4" data-testid="feed-list">
      {posts.map((p) => (
        <PostCard key={p.id} post={p} meId={meId} staff={staff} ping={tick}
          onChange={(next) => setPosts((ps) => ps.map((x) => (x.id === p.id ? next : x)))}
          onRemove={() => setPosts((ps) => ps.filter((x) => x.id !== p.id))} />
      ))}
    </div>
  );
}
