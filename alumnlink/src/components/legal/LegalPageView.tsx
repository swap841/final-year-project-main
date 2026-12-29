/**
 * FILE: src/components/legal/LegalPageView.tsx
 * PURPOSE: Render one public legal page (About us / Terms / Privacy policy) — the title and plain-text paragraphs.
 * TYPE: component
 * CALLED BY: app/(public)/{about,terms,privacy}/page.tsx
 * CALLS: components/ui/display → PageHeader, EmptyState, lib/legal → LegalPage type
 * EXPORTS: LegalPageView
 * CONTROL FLOW: page null → "Not published yet" → else title + one <p> per blank-line-separated block
 * SIZE: small
 */
import { EmptyState, PageHeader } from '@/components/ui/display';
import type { LegalPage } from '@/lib/legal';

export function LegalPageView({ page, fallbackTitle }: { page: LegalPage | null; fallbackTitle: string }) {
  if (!page) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12 md:px-8">
        <PageHeader title={fallbackTitle} />
        <EmptyState icon="article" title="Not published yet" description="This page has not been written yet. A platform admin can add it from Super Admin → Site content." />
      </div>
    );
  }
  return (
    <article className="mx-auto max-w-3xl px-4 py-12 md:px-8" data-testid="legal-page">
      <h1 className="text-headline-xl-mobile text-on-surface md:text-headline-xl">{page.title}</h1>
      <div className="mt-6 space-y-4">
        {page.body.split(/\n{2,}/).map((para, i) => (
          <p key={i} className="whitespace-pre-line text-body-lg text-on-surface-variant">{para}</p>
        ))}
      </div>
    </article>
  );
}
