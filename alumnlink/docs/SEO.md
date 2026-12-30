# SEO — AlumnLink

Search-engine optimisation covers **public pages only**: `/`, `/about`, `/terms`, `/privacy`, `/jobs`,
`/jobs/[id]`, `/events`, `/events/[id]`. Everything behind sign-in is blocked from indexing and
protected by RLS.

## What is implemented

| Piece | File | Notes |
|---|---|---|
| Canonical origin + shared SEO constants | `src/lib/seo.ts` | `siteUrl()` prefers a non-local `APP_URL`, then Vercel's `VERCEL_PROJECT_PRODUCTION_URL`, then `VERCEL_URL`, then localhost. `metaDescription()` trims text on a word boundary for 155-char descriptions. |
| Default metadata + OG/Twitter | `src/app/layout.tsx` | `metadataBase`, title template `%s · AlumnLink`, description, `en_IN` openGraph, `summary_large_image` Twitter card, OG image. |
| Per-page titles, descriptions, canonicals | `src/app/(public)/**/page.tsx` | Landing uses `title: { absolute }` so the brand is not appended twice. List/legal pages set `alternates.canonical`. |
| Job / event detail metadata | `jobs/[id]/page.tsx`, `events/[id]/page.tsx` | Title, trimmed description, canonical, Open Graph. Non-public rows (pending jobs, college-only events) and missing rows are `noindex`. |
| Structured data (JSON-LD) | `components/seo/JsonLd.tsx` + landing/job/event pages | `Organization` + `WebSite` on the landing page, `JobPosting` on approved jobs, `Event` on public approved/completed events. `<` is escaped so user-typed text cannot close the script tag. |
| Open Graph image | `src/app/opengraph-image.tsx` | 1200×630 PNG generated with `next/og` (no extra dependency). |
| `robots.txt` | `src/app/robots.ts` | Allows public pages, disallows `/api/`, auth/onboarding, invite links, login, gated directory, all authenticated routes and `/jobs/new|mine`, `/events/new`. Points to the sitemap. |
| `sitemap.xml` | `src/app/sitemap.ts` | Static public pages + approved jobs + public approved events read with the cookie-less anon client (RLS applies). Revalidates hourly; falls back to static pages if the DB is unreachable. |
| Private routes kept out of search | `src/app/(app)/layout.tsx`, `src/app/onboarding/layout.tsx`, login, invite, directory | `robots: { index: false }` in metadata plus the matching `robots.txt` rules. |

`/directory` is intentionally not indexed: its content is member-only and anonymous visitors only see
a sign-in prompt.

## Next steps (manual, once after deploy)

1. **Set the site URL in Vercel (recommended).**
   Project → Settings → Environment Variables → add `APP_URL = https://alumnlink.vercel.app`
   (and any custom domain later) for Production, then redeploy. `siteUrl()` already falls back to
   Vercel's production URL, so canonicals work without this — setting it makes the choice explicit.
2. **Verify the live endpoints**
   - `https://alumnlink.vercel.app/robots.txt` → allows public pages, points at `/sitemap.xml`
   - `https://alumnlink.vercel.app/sitemap.xml` → lists `/`, `/jobs`, `/events`, `/about`, `/terms`, `/privacy` + any approved jobs/events
   - `https://alumnlink.vercel.app/opengraph-image` → returns a PNG
   - View-source on `/` → one `<title>`, `rel="canonical"`, `og:image`, JSON-LD (`Organization`, `WebSite`)
3. **Google Search Console** — add a URL-prefix property for the production URL, verify it (DNS or the
   HTML tag), submit `sitemap.xml`, use URL Inspection → Request indexing for `/`.
4. **Bing Webmaster Tools** — import the site from Search Console.
5. **Validate rich results** — <https://search.google.com/test/rich-results> for `/jobs/[id]` (`JobPosting`)
   and `/events/[id]` (`Event`). Rich results need real approved jobs/events in the database.
6. **Lighthouse / PageSpeed Insights** — run on `/`, `/jobs`, `/events` (mobile) and keep SEO at 100.
7. **When adding a new public route later** — add it to `allow` in `robots.ts`, to `staticPages` in
   `sitemap.ts`, and give its page `alternates: { canonical: '/that-path' }`. Private routes go into
   `(app)` and inherit `noindex` automatically.

## What was deliberately not done

- No `next-seo` / `react-helmet` — the Next.js App Router Metadata API covers titles, Open Graph,
  Twitter cards, canonicals and robots.
- No `meta keywords`, paid backlinks or doorway pages.
- No indexing of authenticated pages, invite links, or individual student profiles (privacy + RLS).
- No client-side rendering changes — public pages were already server-rendered with ISR / caching.
