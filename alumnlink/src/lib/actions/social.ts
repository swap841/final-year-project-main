'use server';
/**
 * FILE: src/lib/actions/social.ts
 * PURPOSE: Member mutations — connections, conversations/messages, profile + privacy, notifications read.
 * TYPE: server-action
 * CALLED BY: components/social/* (ConnectButton, RespondButtons, MessageButton, ChatWindow, ProfileForm, PrivacyForm)
 * CALLS: lib/permissions (requireUser, requireVerified), lib/validators, lib/rate-limit (messages 60/min), lib/supabase/server (RLS), lib/notify
 * EXPORTS: sendConnection, respondConnection, startConversation, sendMessage, deleteMessage, markConversationRead, updateProfile, setPrivacy
 * CONTROL FLOW: validate → session → RLS write (policies enforce participant/receiver/member rules) → notify counterpart (row + FCM)
 * SIZE: medium
 */
import { revalidatePath } from 'next/cache';
import { safeAction, userError } from '@/lib/action';
import { requireUser, requireVerified } from '@/lib/permissions';
import { createClient } from '@/lib/supabase/server';
import { messageSchema, privacySchema, profileSchema, uuid } from '@/lib/validators';
import { LIMITS, rateLimit } from '@/lib/rate-limit';
import { notify } from '@/lib/notify';
import type { Message } from '@/types/database';

async function myName(userId: string): Promise<string> {
  const supabase = await createClient();
  const { data } = await supabase.from('users').select('name').eq('id', userId).maybeSingle();
  return data?.name ?? 'Someone';
}

export async function sendConnection(receiverId: unknown) {
  return safeAction(async () => {
    const id = uuid.parse(receiverId);
    const s = await requireUser();
    requireVerified(s);
    if (id === s.userId) throw userError('You cannot connect with yourself.');
    const supabase = await createClient();
    const { error } = await supabase.from('connections').insert({ sender_id: s.userId, receiver_id: id });
    if (error) throw error.code === '23505' ? userError('Request already sent.') : error.code === '42501' ? userError('You can only connect within your college network.') : error;
    await notify(id, 'connection.request', { title: 'New connection request', body: `${await myName(s.userId)} wants to connect.`, url: '/connections?tab=received' });
    revalidatePath(`/profile/${id}`);
    return true;
  });
}

export async function respondConnection(connectionId: unknown, accept: boolean) {
  return safeAction(async () => {
    const id = uuid.parse(connectionId);
    const s = await requireUser();
    const supabase = await createClient();
    const { data, error } = await supabase.from('connections').update({ status: accept ? 'ACCEPTED' : 'REJECTED' }).eq('id', id).eq('receiver_id', s.userId).eq('status', 'PENDING').select('sender_id').maybeSingle();
    if (error) throw error;
    if (!data) throw userError('Request not found.');
    if (accept) await notify(data.sender_id, 'connection.accepted', { title: 'Connection accepted', body: `${await myName(s.userId)} accepted your request.`, url: `/profile/${s.userId}` });
    revalidatePath('/connections');
    return true;
  });
}

export async function startConversation(otherId: unknown) {
  return safeAction(async () => {
    const id = uuid.parse(otherId);
    await requireUser();
    const supabase = await createClient();
    const { data, error } = await supabase.rpc('start_conversation', { other_user: id });
    if (error) throw userError('You cannot start a conversation with this user.');
    return data as string;
  });
}

export async function sendMessage(input: unknown) {
  return safeAction(async () => {
    const s = await requireUser();
    const rl = await rateLimit(`msg:${s.userId}`, LIMITS.messages.limit, LIMITS.messages.windowMs, { durable: true });
    if (!rl.ok) throw userError(`You're sending messages too fast. Try again in ${rl.retryAfter}s.`);
    const v = messageSchema.parse(input);
    const supabase = await createClient();
    const { data, error } = await supabase.from('messages').insert({ conversation_id: v.conversationId, sender_id: s.userId, body: v.body }).select('*').single();
    if (error) throw userError('Message could not be sent.');
    const { data: others } = await supabase.from('conversation_members').select('user_id').eq('conversation_id', v.conversationId).neq('user_id', s.userId);
    const name = await myName(s.userId);
    await Promise.all((others ?? []).map((o: { user_id: string }) => notify(o.user_id, 'message.new', { title: `Message from ${name}`, body: v.body.slice(0, 80), url: `/messages/${v.conversationId}` })));
    return data as Message;
  });
}

export async function deleteMessage(messageId: unknown) {
  return safeAction(async () => {
    const id = uuid.parse(messageId);
    const s = await requireUser();
    const supabase = await createClient();
    const { data, error } = await supabase.from('messages').delete().eq('id', id).eq('sender_id', s.userId).select('id').maybeSingle();
    if (error) throw error;
    if (!data) throw userError('You can only delete your own messages.');
    revalidatePath('/messages');
    return true;
  });
}

export async function markConversationRead(conversationId: unknown) {
  return safeAction(async () => {
    const id = uuid.parse(conversationId);
    const s = await requireUser();
    const supabase = await createClient();
    await supabase.from('conversation_members').update({ last_read_at: new Date().toISOString() }).eq('conversation_id', id).eq('user_id', s.userId);
    return true;
  });
}

export async function updateProfile(input: unknown) {
  return safeAction(async () => {
    const s = await requireUser();
    const v = profileSchema.parse(input);
    if (v.photoPath && !v.photoPath.startsWith(`${s.userId}/`)) throw userError('Invalid photo.');
    const supabase = await createClient();
    const photo = v.photoPath ? supabase.storage.from('avatars').getPublicUrl(v.photoPath).data.publicUrl : undefined;
    const { error } = await supabase.from('users').update({ name: v.name, headline: v.headline, bio: v.bio, phone: v.phone || null, ...(photo ? { photo_url: photo } : {}) }).eq('id', s.userId);
    if (error) throw error;
    if (s.roleNames.includes('ALUMNI')) {
      const skills = (v.skills ?? '').split(',').map((x) => x.trim()).filter(Boolean).slice(0, 25);
      await supabase.from('alumni').update({ company: v.company, designation: v.designation, location: v.location, skills }).eq('user_id', s.userId);
    }
    revalidatePath(`/profile/${s.userId}`);
    return true;
  });
}

export async function setPrivacy(input: unknown) {
  return safeAction(async () => {
    const s = await requireUser();
    const v = privacySchema.parse(input);
    const supabase = await createClient();
    const { error } = await supabase.from('privacy_settings').upsert({ user_id: s.userId, field: v.field, visibility: v.visibility });
    if (error) throw error;
    return true;
  });
}
