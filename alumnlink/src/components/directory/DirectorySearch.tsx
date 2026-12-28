'use client';
/**
 * FILE: src/components/directory/DirectorySearch.tsx
 * PURPOSE: Directory filter bar — the search box is debounced (300 ms) so typing does not fire a request per key (Wave 1).
 * TYPE: component
 * CALLED BY: app/(public)/directory/page.tsx
 * CALLS: next/navigation → useRouter, components/ui/input → Input/Select, components/ui/button → Button
 * EXPORTS: DirectorySearch({ q, college, colleges })
 * CONTROL FLOW: type → 300 ms timer → router.replace(/directory?q=…&college=…) → server re-renders the list; Enter still submits
 * SIZE: small
 */
import { useEffect, useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Input, Select } from '@/components/ui/input';
import { Button } from '@/components/ui/button';

type Props = { q: string; college: string | null; colleges: { id: string; name: string }[] };

export function DirectorySearch({ q, college, colleges }: Props) {
  const router = useRouter();
  const [text, setText] = useState(q);
  const [selected, setSelected] = useState(college ?? '');
  const [, startTransition] = useTransition();
  const first = useRef(true);

  const go = (nextQ: string, nextCollege: string) => {
    const params = new URLSearchParams();
    if (nextQ.trim()) params.set('q', nextQ.trim());
    if (nextCollege) params.set('college', nextCollege);
    const qs = params.toString();
    startTransition(() => router.replace(qs ? `/directory?${qs}` : '/directory', { scroll: false }));
  };

  useEffect(() => {
    if (first.current) { first.current = false; return; }
    const t = setTimeout(() => go(text, selected), 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text]);

  return (
    <form className="mb-6 flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); go(text, selected); }}>
      <Input name="q" value={text} onChange={(e) => setText(e.target.value)} placeholder="Name, headline or company" aria-label="Search directory" className="max-w-sm" data-testid="directory-search-input" />
      <Select name="college" value={selected} onChange={(e) => { setSelected(e.target.value); go(text, e.target.value); }} aria-label="College" className="max-w-xs" data-testid="directory-college-select">
        <option value="">All colleges</option>
        {colleges.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
      </Select>
      <Button type="submit" variant="outline" data-testid="directory-search-btn">Search</Button>
    </form>
  );
}
