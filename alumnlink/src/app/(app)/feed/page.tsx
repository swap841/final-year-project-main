/**
 * FILE: src/app/(app)/feed/page.tsx
 * PURPOSE: Feed — verified members post, like and comment (live) in their college; can also read every college of their university.
 * TYPE: page
 * CALLED BY: sidebar nav (Feed), notification urls /feed#post-<id>
 * CALLS: lib/permissions → requireUser, lib/supabase/server (rpc my_college_ids / my_network_college_ids, institutions, users, posts + counts, post_likes), feed components
 * EXPORTS: default FeedPage
 * CONTROL FLOW: postable colleges + university network → pick ?college (id | all) → load posts (limit, +1 for "more") → my likes → Composer + FeedList (realtime)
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

export default async function FeedPage({ searchParams }: { searchParams: Promise<{ college?: string; limit?: string }> }) {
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
  const limit = Math.min(Math.max(Number(sp.limit) || STEP, STEP), 200);
  const [{ data: colleges }, { data: me }, { data: rows }] = await Promise.all([
    supabase.from('institutions').select('id, name').in('id', viewIds).order('name'),
    supabase.from('users').select('name, photo_url').eq('id', s.userId).maybeSingle(),
    supabase.from('posts').select('id, body, image_path, college_id, created_at, author_id, author:users!posts_author_id_fkey(id, name, headline, photo_url), post_likes(count), post_comments(count)')
      .in('college_id', scopeIds).order('created_at', { ascending: false }).range(0, limit),
  ]);
  const cols = (colleges ?? []) as { id: string; name: string }[];
  const nameOf = new Map(cols.map((c) => [c.id, c.name]));
  const list = (rows ?? []) as unknown as Row[];
  const hasMore = list.length > limit;
  const shown = list.slice(0, limit);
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
  const filter = college === 'all' ? `college_id=in.(${scopeIds.join(',')})` : `college_id=eq.${college}`;
  const tab = (id: string, label: string) => (
    <Link key={id} href={`/feed?college=${id}`} className={cn('rounded-full border px-3 py-1 text-label-md', id === college ? 'border-primary bg-primary text-on-primary' : 'border-outline-variant')} data-testid={`feed-scope-${id}`}>{label}</Link>
  );

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <PageHeader title="Feed" description={college === 'all' ? 'All colleges in your university' : nameOf.get(college)} />
      {cols.length > 1 && <div className="flex flex-wrap gap-2" data-testid="feed-college-switcher">{tab('all', isSuper ? 'All colleges' : 'Whole university')}{cols.slice(0, 30).map((c) => tab(c.id, c.name))}</div>}
      {composerCollege && <Composer collegeId={composerCollege} me={{ id: s.userId, name: me?.name ?? null, photo_url: me?.photo_url ?? null }} />}
      {posts.length === 0 ? <EmptyState icon="dynamic_feed" title="Nothing posted yet" description="Be the first to share something." />
        : <FeedList key={`${college}:${posts.map((p) => `${p.id}.${p.likes}.${p.comments}`).join(',')}`} initial={posts} meId={s.userId} realtimeFilter={filter} staff={staff} />}
      {hasMore && <div className="text-center"><Link href={`/feed?college=${college}&limit=${limit + STEP}`} scroll={false} className="text-secondary underline" data-testid="feed-load-more">Load more</Link></div>}
    </div>
  );
}
