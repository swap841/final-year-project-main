/**
 * FILE: src/components/seo/JsonLd.tsx
 * PURPOSE: Renders schema.org structured data as a JSON-LD script. Escapes "<" so user-typed text
 *          (job descriptions, event titles) can never close the script tag.
 * TYPE: component
 * CALLED BY: app/(public)/page.tsx (Organization, WebSite), app/(public)/jobs/[id]/page.tsx (JobPosting),
 *            app/(public)/events/[id]/page.tsx (Event)
 * CALLS: none
 * EXPORTS: JsonLd({ data })
 * CONTROL FLOW: render <script type="application/ld+json">
 * SIZE: tiny
 */
/* eslint-disable react/no-danger -- JSON-LD is a data block; "<" is escaped so it cannot close the script tag */
export function JsonLd({ data }: { data: Record<string, unknown> | Array<Record<string, unknown>> }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, '\\u003c') }}
    />
  );
}
