'use client';
/**
 * FILE: src/components/directory/DirectorySearch.tsx
 * PURPOSE: Directory filter bar — SearchBox (autocomplete + 300 ms live search) + the college select.
 * TYPE: component
 * CALLED BY: app/(public)/directory/page.tsx
 * CALLS: components/search/SearchBox, components/ui/input → Select, next/navigation → useRouter
 * EXPORTS: DirectorySearch({ q, college, colleges })
 * CONTROL FLOW: SearchBox navigates ?q= while typing → the college select replaces ?college=, keeping q
 * SIZE: small
 */
import { useRouter } from 'next/navigation';
import { Select } from '@/components/ui/input';
import { SearchBox } from '@/components/search/SearchBox';

type Props = { q: string; college: string | null; colleges: { id: string; name: string }[] };

export function DirectorySearch({ q, college, colleges }: Props) {
  const router = useRouter();

  const setCollege = (next: string) => {
    const p = new URLSearchParams();
    if (q.trim()) p.set('q', q.trim());
    if (next) p.set('college', next);
    router.replace(p.toString() ? `/directory?${p}` : '/directory', { scroll: false });
  };

  return (
    <div className="mb-6 flex flex-wrap items-start gap-2">
      <SearchBox
        basePath="/directory"
        defaultValue={q}
        placeholder="Name, headline or company"
        ariaLabel="Search directory"
        testId="directory-search-input"
        buttonTestId="directory-search-btn"
        params={{ college }}
        live
      />
      <Select name="college" value={college ?? ''} onChange={(e) => setCollege(e.target.value)} aria-label="College" className="max-w-xs" data-testid="directory-college-select">
        <option value="">All colleges</option>
        {colleges.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
      </Select>
    </div>
  );
}
