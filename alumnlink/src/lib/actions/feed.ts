'use server';
/**
 * FILE: src/lib/actions/feed.ts
 * PURPOSE: College feed mutations — create (text and/or photo)/delete post (removes photo), like/unlike, list/add/delete comments.
 * TYPE: server-action
 * CALLED BY: components/feed/Composer.tsx, components/feed/PostCard.tsx
 * CALLS: lib/permissions (requireUser, requireVerified), lib/validators (postSchema, commentSchema), lib/rate-limit, lib/supabase/server (RLS 003 + 006), lib/notify
 * EXPORTS: createPost, deletePost, toggleLike, listComments, addComment, deleteComment, FeedComment
 * CONTROL FLOW: validate → session → rate limit → RLS write (can_see_post / can_moderate_post) → notify post author
 * SIZE: medium
 */
import { revalidatePath } from 'next/cache';
import { safeAction, userError } from '@/lib/action';
import { requireUser, requireVerified } from '@/lib/permissions';
import { createClient } from '@/lib/supabase/server';
import { commentSchema, postSchema, uuid } from '@/lib/validators';
import { rateLimit } from '@/lib/rate-limit';
import { notify } from '@/lib/notify';
import { createAdminClient } from '@/lib/supabase/admin';

export type FeedComment = { id: string; post_id: string; body: string; created_at: string; author_id: string; author: { id: string; name: string | null; photo_url: string | null } | null };
const COMMENT_COLS = 'id, post_id, body, created_at, author_id, author:users!post_comments_author_id_fkey(id, name, photo_url)';

async function postAuthor(postId: string): Promise<string | null> {
  const supabase = await createClient();
  const { data } = await supabase.from('posts').select('author_id').eq('id', postId).maybeSingle();
  return data?.author_id ?? null;
}

async function myName(userId: string): Promise<string> {
  const supabase = await createClient();
  const { data } = await supabase.from('users').select('name').eq('id', userId).maybeSingle();
  return data?.name ?? 'Someone';
}

export async function createPost(input: unknown) {
  return safeAction(async () => {
    const s = await requireUser();
    requireVerified(s);
    const rl = await rateLimit(`post:${s.userId}`, 10, 600_000, { durable: true });
    if (!rl.ok) throw userError(`You're posting too often. Try again in ${rl.retryAfter}s.`);
    const v = postSchema.parse(input);
    if (v.imagePath && !v.imagePath.startsWith(`${s.userId}/`)) throw userError('Invalid photo.');
    const supabase = await createClient();
    const { data, error } = await supabase.from('posts').insert({ author_id: s.userId, college_id: v.collegeId, body: v.body, image_path: v.imagePath ?? null }).select('id').single();
    if (error) throw error.code === '42501' ? userError('You can only post in your own college feed.') : error;
    revalidatePath('/feed');
    return data.id as string;
  });
}

export async function deletePost(postId: unknown) {
  return safeAction(async () => {
    const id = uuid.parse(postId);
    await requireUser();
    const supabase = await createClient();
    const { data, error } = await supabase.from('posts').delete().eq('id', id).select('id, image_path').maybeSingle();
    if (error) throw error;
    if (!data) throw userError('Post not found or you cannot remove it.');
    if (data.image_path) await createAdminClient().storage.from('post-images').remove([data.image_path]);
    revalidatePath('/feed');
    return true;
  });
}

export async function toggleLike(postId: unknown, like: boolean) {
  return safeAction(async () => {
    const id = uuid.parse(postId);
    const s = await requireUser();
    requireVerified(s);
    const supabase = await createClient();
    if (!like) {
      const { error } = await supabase.from('post_likes').delete().eq('post_id', id).eq('user_id', s.userId);
      if (error) throw error;
      return true;
    }
    const { error } = await supabase.from('post_likes').insert({ post_id: id, user_id: s.userId });
    if (error && error.code !== '23505') throw error.code === '42501' ? userError('You cannot like this post.') : error;
    const author = await postAuthor(id);
    if (!error && author && author !== s.userId) await notify(author, 'post.like', { title: 'New like', body: `${await myName(s.userId)} liked your post.`, url: `/feed#post-${id}` }, { push: false });
    return true;
  });
}

export async function listComments(postId: unknown) {
  return safeAction(async () => {
    const id = uuid.parse(postId);
    await requireUser();
    const supabase = await createClient();
    const { data, error } = await supabase.from('post_comments').select(COMMENT_COLS).eq('post_id', id).order('created_at', { ascending: true }).limit(100);
    if (error) throw error;
    return (data ?? []) as unknown as FeedComment[];
  });
}

export async function addComment(input: unknown) {
  return safeAction(async () => {
    const s = await requireUser();
    requireVerified(s);
    const rl = await rateLimit(`comment:${s.userId}`, 30, 60_000, { durable: true });
    if (!rl.ok) throw userError(`You're commenting too fast. Try again in ${rl.retryAfter}s.`);
    const v = commentSchema.parse(input);
    const supabase = await createClient();
    const { data, error } = await supabase.from('post_comments').insert({ post_id: v.postId, author_id: s.userId, body: v.body }).select(COMMENT_COLS).single();
    if (error) throw error.code === '42501' ? userError('You cannot comment on this post.') : error;
    const author = await postAuthor(v.postId);
    if (author && author !== s.userId) await notify(author, 'post.comment', { title: 'New comment', body: `${await myName(s.userId)}: ${v.body.slice(0, 80)}`, url: `/feed#post-${v.postId}` });
    return data as unknown as FeedComment;
  });
}

export async function deleteComment(commentId: unknown) {
  return safeAction(async () => {
    const id = uuid.parse(commentId);
    await requireUser();
    const supabase = await createClient();
    const { data, error } = await supabase.from('post_comments').delete().eq('id', id).select('id').maybeSingle();
    if (error) throw error;
    if (!data) throw userError('Comment not found or you cannot remove it.');
    return true;
  });
}
