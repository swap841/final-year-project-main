'use client';
/**
 * FILE: src/components/feed/Composer.tsx
 * PURPOSE: Write a new post (text and/or one photo) in the selected college feed.
 * TYPE: component
 * CALLED BY: app/(app)/feed/page.tsx
 * CALLS: lib/actions/feed → createPost, components/ui/file-upload (post-images bucket), lib/supabase/client (public URL preview), hooks/useToast
 * EXPORTS: Composer
 * CONTROL FLOW: type / pick photo → upload to `${uid}/…` → preview → submit → createPost (RLS + image owner check) → reset + router.refresh
 * SIZE: small
 */
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { createPost } from '@/lib/actions/feed';
import { createClient } from '@/lib/supabase/client';
import { useToast } from '@/hooks/useToast';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Avatar } from '@/components/ui/display';
import { Icon } from '@/components/ui/icon';
import { FileUpload } from '@/components/ui/file-upload';

export function Composer({ collegeId, me }: { collegeId: string; me: { id: string; name: string | null; photo_url: string | null } }) {
  const { toast } = useToast();
  const router = useRouter();
  const [body, setBody] = useState('');
  const [imagePath, setImagePath] = useState<string | null>(null);
  const [uploadKey, setUploadKey] = useState(0);
  const [pending, start] = useTransition();
  const preview = imagePath ? createClient().storage.from('post-images').getPublicUrl(imagePath).data.publicUrl : null;
  const clearPhoto = () => {
    setImagePath(null);
    setUploadKey((k) => k + 1);
  };
  const submit = () => start(async () => {
    const r = await createPost({ collegeId, body, ...(imagePath ? { imagePath } : {}) });
    if (!r.ok) return toast(r.error, 'error');
    setBody('');
    clearPhoto();
    toast('Posted', 'success');
    router.refresh();
  });
  return (
    <Card className="p-4" data-testid="feed-composer">
      <div className="flex gap-3">
        <Avatar name={me.name} src={me.photo_url} size={40} />
        <label htmlFor="post-body" className="sr-only">Share an update</label>
        <textarea id="post-body" rows={3} maxLength={5000} value={body} onChange={(e) => setBody(e.target.value)} placeholder="Share an update, a win, or a question with your college…"
          className="min-h-[72px] flex-1 resize-y rounded-xl border border-outline-variant bg-surface-container-lowest px-3 py-2 text-body-md focus:border-secondary focus:outline-none" data-testid="post-body-input" />
      </div>
      {preview ? (
        <div className="relative mt-3 overflow-hidden rounded-xl border border-outline-variant" data-testid="post-image-preview">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={preview} alt="Selected photo" className="max-h-80 w-full object-cover" />
          <button type="button" onClick={clearPhoto} aria-label="Remove photo" className="absolute right-2 top-2 rounded-full bg-black/60 p-1 text-white" data-testid="post-image-remove"><Icon name="close" className="text-[18px]" /></button>
        </div>
      ) : (
        <div className="mt-3"><FileUpload key={uploadKey} bucket="post-images" userId={me.id} accept={['image/jpeg', 'image/png', 'image/webp']} maxMb={5} label="Add a photo (JPG/PNG/WebP, max 5 MB)" onUploaded={setImagePath} testId="post-image-upload" /></div>
      )}
      <div className="mt-3 flex items-center justify-between">
        <span className="text-caption text-outline">{body.length}/5000</span>
        <Button onClick={submit} loading={pending} disabled={!body.trim() && !imagePath} data-testid="post-submit-btn"><Icon name="send" className="text-[18px]" />Post</Button>
      </div>
    </Card>
  );
}
