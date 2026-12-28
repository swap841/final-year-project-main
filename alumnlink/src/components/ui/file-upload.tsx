'use client';
/**
 * FILE: src/components/ui/file-upload.tsx
 * PURPOSE: File picker that validates MIME + size client-side, uploads to Supabase Storage at `${uid}/${uuid}.${ext}`.
 * TYPE: component
 * CALLED BY: components/onboarding/VerifyForm.tsx (verification-docs), components/profile/ProfileForm.tsx (avatars), components/feed/Composer.tsx (post-images)
 * CALLS: lib/supabase/client → storage.from(bucket).upload
 * EXPORTS: FileUpload
 * CONTROL FLOW: 1. choose file → 2. check type/size → 3. convert images to WebP (not verification docs) → 4. upload with random name → 5. onUploaded(path)
 * SIZE: small
 */
import { useId, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { Icon } from '@/components/ui/icon';

const EXT: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'application/pdf': 'pdf' };

// Convert a JPEG/PNG to WebP in the browser before upload (smaller files, same look). Falls back to the original on any error.
async function toWebp(file: File): Promise<File> {
  if (!['image/jpeg', 'image/png'].includes(file.type)) return file;
  try {
    const bitmap = await createImageBitmap(file);
    const canvas = document.createElement('canvas');
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    canvas.getContext('2d')?.drawImage(bitmap, 0, 0);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/webp', 0.85));
    if (!blob) return file;
    return new File([blob], file.name.replace(/\.[^.]+$/, '.webp'), { type: 'image/webp' });
  } catch {
    return file;
  }
}

export function FileUpload(p: { bucket: 'verification-docs' | 'avatars' | 'post-images'; userId: string; accept: string[]; maxMb: number; label: string; onUploaded: (path: string) => void; testId: string }) {
  const id = useId();
  const [state, setState] = useState<{ busy: boolean; error?: string; name?: string }>({ busy: false });

  async function onChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!p.accept.includes(file.type)) return setState({ busy: false, error: 'Unsupported file type.' });
    if (file.size > p.maxMb * 1024 * 1024) return setState({ busy: false, error: `File must be under ${p.maxMb} MB.` });
    setState({ busy: true });
    const upload = p.bucket === 'verification-docs' ? file : await toWebp(file);
    const type = upload.type || file.type;
    const path = `${p.userId}/${crypto.randomUUID()}.${EXT[type] ?? 'bin'}`;
    try {
      const { error } = await createClient().storage.from(p.bucket).upload(path, upload, { contentType: type, upsert: false });
      if (error) throw error;
      setState({ busy: false, name: file.name });
      p.onUploaded(path);
    } catch {
      setState({ busy: false, error: 'Upload failed. Please try again.' });
    }
  }

  return (
    <div>
      <label htmlFor={id} className="flex cursor-pointer items-center gap-3 rounded-xl border border-dashed border-outline-variant bg-surface-container-low px-4 py-4 hover:border-secondary">
        <Icon name={state.name ? 'task' : 'upload_file'} className="text-secondary" />
        <span className="text-body-md text-on-surface">{state.busy ? 'Uploading…' : state.name ?? p.label}</span>
      </label>
      <input id={id} type="file" accept={p.accept.join(',')} className="sr-only" onChange={onChange} disabled={state.busy} data-testid={p.testId} />
      {state.error && <p role="alert" className="mt-1 text-body-sm text-error">{state.error}</p>}
    </div>
  );
}
