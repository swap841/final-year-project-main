'use client';
/**
 * FILE: src/components/admin/LegalPageForm.tsx
 * PURPOSE: SUPER_ADMIN form — edit one public legal page (title + body) and save it.
 * TYPE: component
 * CALLED BY: app/(app)/super-admin/content/page.tsx
 * CALLS: lib/actions/site-content → saveLegalPage, hooks/useToast, components/ui/{button,card,input}
 * EXPORTS: LegalPageForm
 * CONTROL FLOW: title + body inputs → Save → saveLegalPage → toast → the public page revalidates
 * SIZE: small
 */
import { useState, useTransition } from 'react';
import { saveLegalPage } from '@/lib/actions/site-content';
import { useToast } from '@/hooks/useToast';
import { Button } from '@/components/ui/button';
import { Card, CardHeader } from '@/components/ui/card';
import { Field, Input, Textarea } from '@/components/ui/input';
import type { LegalKey } from '@/lib/legal';

export function LegalPageForm({ pageKey, label, initial }: { pageKey: LegalKey; label: string; initial: { title: string; body: string } }) {
  const { toast } = useToast();
  const [title, setTitle] = useState(initial.title);
  const [body, setBody] = useState(initial.body);
  const [pending, start] = useTransition();

  const save = () => start(async () => {
    const r = await saveLegalPage({ key: pageKey, title, body });
    if (r.ok) toast(`${label} saved`, 'success');
    else toast(r.error, 'error');
  });

  return (
    <Card>
      <CardHeader title={label} description={`Public page /${pageKey} — also linked from the footer. Blank lines start a new paragraph.`} />
      <div className="mt-4 space-y-3">
        <Field label="Page title" htmlFor={`legal-title-${pageKey}`}>
          <Input id={`legal-title-${pageKey}`} value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} data-testid={`legal-title-${pageKey}`} />
        </Field>
        <Field label="Body" htmlFor={`legal-body-${pageKey}`} hint={`${body.length} / 20000 characters`}>
          <Textarea id={`legal-body-${pageKey}`} rows={12} value={body} onChange={(e) => setBody(e.target.value)} maxLength={20000}
            placeholder="Write the text here. Use a blank line between paragraphs." data-testid={`legal-body-${pageKey}`} />
        </Field>
        <Button onClick={save} loading={pending} data-testid={`legal-save-${pageKey}`}>Save {label.toLowerCase()}</Button>
      </div>
    </Card>
  );
}
