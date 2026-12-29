/**
 * FILE: src/app/(app)/feed/page.tsx
 * PURPOSE: Feed — verified members post, like and comment (live) in their college; can also read every college of their university.
 * TYPE: page
 * CALLED BY: sidebar nav (Feed), notification urls /feed#post-<id>
 * CALLS: lib/permissions → requireUser, lib/supabase/server (rpc my_college_ids / my_network_college_ids, institutions, users, posts + counts, post_likes), feed components
 * EXPORTS: default FeedPage
 * CONTROL FLOW: postable colleges + university network → pick ?college (id | all) → load one page of posts (cursor ?before=<created_at>,
 *               STEP+1 for "older") → my likes → Composer + FeedList (polls every 20 s, no Realtime)
 * SIZE: medium
 */
import Link from 'next/link';
import { requireUser } from '@/lib/permissions';
import { createClient } from '@/lib/supabase/server';
import { EmptyState, PageHeader } from '@/components/ui/display';
import { Composer } from '@/components/feed/Composer';
import { FeedList, type FeedPost } from '@/components/feed/FeedList';
import { cn } from '@/lib/utils';

type Row = Omit<FeedPost, 'likes' | 'comments' | 'liked' | 'image_url' | 'college'> & { image_path: string | null; college_id: string; post_likes: { count: number }[]; post_comments: { count: number }[] };
const STEP = 20;

export default async function FeedPage({ searchParams }: { searchParams: Promise<{ college?: string; before?: string }> }) {
  const sp = await searchParams;
  const s = await requireUser();
  const supabase = await createClient();
  const isSuper = s.roleNames.includes('SUPER_ADMIN');
  const [{ data: own }, { data: net }, { data: all }] = await Promise.all([
    supabase.rpc('my_college_ids'), supabase.rpc('my_network_college_ids'),
    isSuper ? supabase.from('institutions').select('id').eq('type', 'COLLEGE').limit(1000) : Promise.resolve({ data: [] as { id: string }[] }),
  ]);
  const viewIds = isSuper ? (all ?? []).map((c: { id: string }) => c.id) : ((net ?? []) as string[]);
  const postIds = isSuper ? viewIds : ((own ?? []) as string[]);
  if (!s.verified || viewIds.length === 0) {
    return (<><PageHeader title="Feed" /><EmptyState icon="dynamic_feed" title="No feed yet" description={s.verified ? 'The feed belongs to a college. Join a college to see it.' : 'Your account is awaiting verification.'} /></>);
  }
  const college = sp.college === 'all' ? 'all' : sp.college && viewIds.includes(sp.college) ? sp.college : postIds[0] ?? viewIds[0];
  const scopeIds = college === 'all' ? viewIds : [college];
  // Phase 3: cursor pagination — ?before=<created_at>_<id> of the last post on the previous page.
  // (created_at, id) is the cursor so posts that share a timestamp are not skipped. The old ?limit=
  // link re-fetched every post from offset 0 on each click.
  const rawBefore = sp.before ?? '';
  const sep = rawBefore.lastIndexOf('_');
  const beforeAt = sep > 0 ? rawBefore.slice(0, sep) : '';
  const beforeId = sep > 0 ? rawBefore.slice(sep + 1) : '';
  const cursor = beforeAt && !Number.isNaN(Date.parse(beforeAt)) && /^[0-9a-f-]{36}$/.test(beforeId) ? { at: beforeAt, id: beforeId } : null;
  let postsQuery = supabase.from('posts').select('id, body, image_path, college_id, created_at, author_id, author:users!posts_author_id_fkey(id, name, headline, photo_url), post_likes(count), post_comments(count)')
    .in('college_id', scopeIds).order('created_at', { ascending: false }).order('id', { ascending: false }).limit(STEP + 1);
  if (cursor) postsQuery = postsQuery.or(`created_at.lt.${cursor.at},and(created_at.eq.${cursor.at},id.lt.${cursor.id})`);
  const [{ data: colleges }, { data: me }, { data: rows }] = await Promise.all([
    supabase.from('institutions').select('id, name').in('id', viewIds).order('name'),
    supabase.from('users').select('name, photo_url').eq('id', s.userId).maybeSingle(),
    postsQuery,
  ]);
  const cols = (colleges ?? []) as { id: string; name: string }[];
  const nameOf = new Map(cols.map((c) => [c.id, c.name]));
  const list = (rows ?? []) as unknown as Row[];
  const hasMore = list.length > STEP;
  const shown = list.slice(0, STEP);
  const lastShown = shown[shown.length - 1];
  const nextBefore = lastShown ? `${lastShown.created_at}_${lastShown.id}` : null;
  const { data: mine } = shown.length ? await supabase.from('post_likes').select('post_id').eq('user_id', s.userId).in('post_id', shown.map((p) => p.id)) : { data: [] };
  const liked = new Set((mine ?? []).map((l: { post_id: string }) => l.post_id));
  const posts: FeedPost[] = shown.map(({ post_likes, post_comments, image_path, college_id, ...p }) => ({
    ...p, college: college === 'all' ? nameOf.get(college_id) ?? null : null,
    image_url: image_path ? supabase.storage.from('post-images').getPublicUrl(image_path).data.publicUrl : null,
    likes: post_likes[0]?.count ?? 0, comments: post_comments[0]?.count ?? 0, liked: liked.has(p.id),
  }));
  const staffOf = new Set(s.roles.filter((r) => ['COLLEGE_ADMIN', 'FACULTY', 'TPO'].includes(r.role) && r.college_id).map((r) => r.college_id as string));
  const staff = isSuper || s.roleNames.includes('UNIV_ADMIN') || (college !== 'all' && staffOf.has(college));
  const composerCollege = college === 'all' ? postIds[0] : postIds.includes(college) ? college : undefined;
  const tab = (id: string, label: string) => (
    <Link key={id} href={`/feed?college=${id}`} className={cn('rounded-full border px-3 py-1 text-label-md', id === college ? 'border-primary bg-primary text-on-primary' : 'border-outline-variant')} data-testid={`feed-scope-${id}`}>{label}</Link>
  );

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <PageHeader title="Feed" description={college === 'all' ? 'All colleges in your university' : nameOf.get(college)} />
      {cols.length > 1 && <div className="flex flex-wrap gap-2" data-testid="feed-college-switcher">{tab('all', isSuper ? 'All colleges' : 'Whole university')}{cols.slice(0, 30).map((c) => tab(c.id, c.name))}</div>}
      {composerCollege && <Composer collegeId={composerCollege} me={{ id: s.userId, name: me?.name ?? null, photo_url: me?.photo_url ?? null }} />}
      {cursor && <div className="text-center"><Link href={`/feed?college=${college}`} className="text-secondary underline" data-testid="feed-newest">← Newest</Link></div>}
      {posts.length === 0 ? <EmptyState icon="dynamic_feed" title="Nothing posted yet" description="Be the first to share something." />
        : <FeedList initial={posts} meId={s.userId} staff={staff} />}
      {hasMore && nextBefore && <div className="text-center"><Link href={`/feed?college=${college}&before=${encodeURIComponent(nextBefore)}`} scroll={false} className="text-secondary underline" data-testid="feed-load-more">Older posts →</Link></div>}
    </div>
  );
}
