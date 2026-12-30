/**
 * FILE: src/app/(public)/directory/page.tsx
 * PURPOSE: Directory of verified students/alumni — signed-in verified members only (AL-01); anonymous visitors get a sign-in prompt.
 * TYPE: page
 * CALLED BY: GET /directory, nav
 * CALLS: lib/supabase/server → rpc directory_search (SECURITY DEFINER, no contact fields), institutions (college filter), lib/permissions → getSession
 * EXPORTS: default DirectoryPage, generateMetadata
 * CONTROL FLOW: q/college/page → RPC (limit 20, offset) → cards; signed-in users get profile links
 * SIZE: small
 */
import type { Metadata } from 'next';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { getSession } from '@/lib/permissions';
import { Avatar, EmptyState, PageHeader } from '@/components/ui/display';
import { Badge } from '@/components/ui/badge';
import { buttonVariants } from '@/components/ui/button';
import { DirectorySearch } from '@/components/directory/DirectorySearch';
import { PAGE_SIZE, ROLE_LABELS } from '@/lib/constants';
import type { DirectoryEntry } from '@/types/database';

export const dynamic = 'force-dynamic';
export async function generateMetadata(): Promise<Metadata> {
  // The directory content is member-only (anonymous visitors only see a sign-in prompt) — keep it out of search.
  return {
    title: 'Alumni directory',
    description: 'Find verified students and alumni from Indian colleges.',
    alternates: { canonical: '/directory' },
    robots: { index: false, follow: true },
  };
}

export default async function DirectoryPage({ searchParams }: { searchParams: Promise<{ q?: string; college?: string; page?: string }> }) {
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);
  const supabase = await createClient();
  const college = sp.college && /^[0-9a-f-]{36}$/.test(sp.college) ? sp.college : null;
  // the same characters jobs strips: a bare % or _ would turn the search into a wildcard
  const q = sp.q?.replace(/[%_,()]/g, '').trim().slice(0, 60) || null;
  const session = await getSession();
  const [{ data: colleges }, { data }] = await Promise.all([
    supabase.from('institutions').select('id, name').eq('type', 'COLLEGE').order('name').limit(500),
    // AL-01: directory_search is authenticated-only — never call it without a session.
    session
      ? supabase.rpc('directory_search', { q, college, lim: PAGE_SIZE + 1, off: (page - 1) * PAGE_SIZE })
      : Promise.resolve({ data: [] as DirectoryEntry[] }),
  ]);
  const all = (data ?? []) as DirectoryEntry[];
  const rows = all.slice(0, PAGE_SIZE);
  const qs = (p: number) => `/directory?${new URLSearchParams({ ...(q ? { q } : {}), ...(college ? { college } : {}), page: String(p) })}`;
  return (
    <div className="mx-auto max-w-content px-4 py-10 md:px-8">
      <PageHeader title="Directory" description="Verified students and alumni. Open a profile to connect." />
      {!session ? (
        <EmptyState
          icon="lock"
          title="Sign in to see the directory"
          description="The member directory is only for verified members. Sign in with your college email to continue."
          action={<Link href="/login?next=/directory" className={buttonVariants()}>Sign in</Link>}
        />
      ) : (
      <>
      <DirectorySearch q={q ?? ''} college={college} colleges={colleges ?? []} />
      {rows.length === 0 ? <EmptyState icon="groups" title={q ? `No person found for “${q}”` : 'No members found'} description={q ? 'Check the spelling, or try a shorter word.' : undefined} action={q ? <Link href="/directory" className="text-secondary underline" data-testid="directory-clear-search">Clear search</Link> : undefined} /> : (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3" data-testid="directory-list">
          {rows.map((m) => {
            const body = (
              <div className="flex gap-3">
                <Avatar name={m.name} src={m.photo_url} size={48} />
                <div className="min-w-0"><p className="truncate text-headline-sm">{m.name}</p><p className="truncate text-body-sm text-on-surface-variant">{m.headline ?? (m.company ? `Works at ${m.company}` : m.department ?? m.college_name)}</p>
                  <div className="mt-2 flex flex-wrap gap-1"><Badge tone="verified">{ROLE_LABELS[m.role]}</Badge>{m.batch_year && <Badge tone="pill">Batch {m.batch_year}</Badge>}</div><p className="mt-1 truncate text-caption text-outline">{m.college_name}</p></div>
              </div>
            );
            return <li key={`${m.id}-${m.college_id}`} className="rounded-xl border border-outline-variant bg-surface-container-lowest p-4" data-testid={`directory-card-${m.id}`}>{session ? <Link href={`/profile/${m.id}`}>{body}</Link> : body}</li>;
          })}
        </ul>
      )}
      <nav className="mt-6 flex justify-between" aria-label="Pagination">
        {page > 1 ? <Link href={qs(page - 1)} className="text-label-md text-secondary" data-testid="directory-prev">← Previous</Link> : <span />}
        {all.length > PAGE_SIZE && <Link href={qs(page + 1)} className="text-label-md text-secondary" data-testid="directory-next">Next →</Link>}
      </nav>
      </>
      )}
    </div>
  );
}
