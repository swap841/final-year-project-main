'use client';
/**
 * FILE: src/components/ui/file-upload.tsx
 * PURPOSE: File picker that validates MIME + size client-side, compresses images to <=300 KB (WebP), caps a PDF at
 *          2 MB, uploads to Supabase Storage at `${uid}/${uuid}.${ext}`.
 * TYPE: component
 * CALLED BY: components/onboarding/VerifyForm.tsx (verification-docs), components/profile/ProfileForm.tsx (avatars), components/feed/Composer.tsx (post-images)
 * CALLS: lib/supabase/client → storage.from(bucket).upload
 * EXPORTS: FileUpload
 * CONTROL FLOW: 1. choose file → 2. check type/size (PDF ≤ 2 MB) → 3. compress image to WebP ≤ 300 KB → 4. upload with random name → 5. onUploaded(path)
 * SIZE: small
 */
import { useId, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { Icon } from '@/components/ui/icon';

const EXT: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'application/pdf': 'pdf' };

// Phase 1: 2,000 ID uploads would exceed the 1 GB storage bucket. Every image is re-encoded to WebP
// and shrunk (dimension and quality ladder) until it is about 300 KB or smaller.
const TARGET_BYTES = 300 * 1024;
const MAX_DIMENSION = 1600;
const PDF_MAX_MB = 2;

async function compressImage(file: File): Promise<File> {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) return file;
  if (file.type === 'image/webp' && file.size <= TARGET_BYTES) return file;
  try {
    const bitmap = await createImageBitmap(file);
    let scale = Math.min(1, MAX_DIMENSION / Math.max(bitmap.width, bitmap.height));
    let blob: Blob | null = null;
    for (let round = 0; round < 4; round++) {
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      canvas.getContext('2d')?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      for (const quality of [0.82, 0.7, 0.6, 0.5, 0.4]) {
        blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/webp', quality));
        if (blob && blob.size <= TARGET_BYTES) break;
      }
      if (blob && blob.size <= TARGET_BYTES) break;
      scale *= 0.7;
    }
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
    const isPdf = file.type === 'application/pdf';
    if (isPdf && file.size > PDF_MAX_MB * 1024 * 1024) return setState({ busy: false, error: `PDF must be under ${PDF_MAX_MB} MB.` });
    if (file.size > p.maxMb * 1024 * 1024) return setState({ busy: false, error: `File must be under ${p.maxMb} MB.` });
    setState({ busy: true });
    const upload = isPdf ? file : await compressImage(file);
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
