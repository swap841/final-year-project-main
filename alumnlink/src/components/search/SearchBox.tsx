'use client';
/**
 * FILE: src/components/search/SearchBox.tsx
 * PURPOSE: Search input with autocomplete, used on /jobs, /events and /directory. Suggestions come from
 *          the search_suggest RPC (job titles, companies, locations, events and — for a verified member
 *          only — people). Keyboard: ↑ ↓ move, Enter picks, Esc closes.
 * TYPE: component
 * CALLED BY: app/(public)/jobs/page.tsx, app/(public)/events/page.tsx, components/directory/DirectorySearch.tsx
 * CALLS: lib/supabase/client → rpc('search_suggest'), next/navigation → useRouter
 * EXPORTS: SearchBox
 * CONTROL FLOW: type → 200 ms debounce → search_suggest(q, 3) → listbox → pick → navigate to ?q=
 * SIZE: medium
 */
import { useEffect, useId, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';

type Suggestion = { kind: string; value: string; extra: string | null };

const SUGGEST_LIMIT = 3;
const KIND_LABEL: Record<string, string> = { job: 'Job', company: 'Company', location: 'Location', event: 'Event', person: 'Person' };

type Props = {
  basePath: string;
  defaultValue?: string;
  placeholder?: string;
  ariaLabel: string;
  testId: string;
  buttonTestId?: string;
  /** extra query params kept on navigation (e.g. the directory's college) */
  params?: Record<string, string | null | undefined>;
  /** true → search while typing (directory); false → submit with Enter / the Search button */
  live?: boolean;
};

export function SearchBox({ basePath, defaultValue = '', placeholder, ariaLabel, testId, buttonTestId, params, live = false }: Props) {
  const router = useRouter();
  const listId = useId();
  const [text, setText] = useState(defaultValue);
  const [items, setItems] = useState<Suggestion[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const seq = useRef(0);

  const go = (value: string) => {
    const qs = new URLSearchParams();
    if (value.trim()) qs.set('q', value.trim());
    for (const [k, v] of Object.entries(params ?? {})) if (v) qs.set(k, v);
    const url = qs.toString() ? `${basePath}?${qs}` : basePath;
    setOpen(false);
    if (live) router.replace(url, { scroll: false });
    else router.push(url);
  };

  // suggestions — 200 ms debounce; the sequence number drops an answer to an older query
  useEffect(() => {
    const q = text.trim();
    if (q.length < 2) {
      setItems([]);
      return;
    }
    const mine = ++seq.current;
    const t = setTimeout(async () => {
      const { data } = await createClient().rpc('search_suggest', { p_q: q, p_limit: SUGGEST_LIMIT });
      if (mine === seq.current) {
        setItems((data ?? []) as Suggestion[]);
        setOpen(true);
      }
    }, 200);
    return () => clearTimeout(t);
  }, [text]);

  // live search (directory) — navigate while typing, 300 ms after the last key
  useEffect(() => {
    if (!live) return;
    const t = setTimeout(() => go(text), 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text]);

  const pick = (s: Suggestion) => {
    setText(s.value);
    setItems([]);
    setOpen(false);
    go(s.value);
  };

  return (
    <form className="relative flex w-full max-w-md gap-2" onSubmit={(e) => { e.preventDefault(); go(text); }} role="search">
      <div className="relative min-w-0 flex-1">
        <Input
          name="q"
          value={text}
          autoComplete="off"
          onChange={(e) => { setText(e.target.value); setActive(-1); }}
          onKeyDown={(e) => {
            if (!open || items.length === 0) return;
            if (e.key === 'ArrowDown') { e.preventDefault(); setActive((i) => (i + 1) % items.length); }
            else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((i) => (i <= 0 ? items.length - 1 : i - 1)); }
            else if (e.key === 'Enter' && active >= 0) { e.preventDefault(); pick(items[active]); }
            else if (e.key === 'Escape') setOpen(false);
          }}
          onFocus={() => { if (items.length) setOpen(true); }}
          onBlur={() => setTimeout(() => setOpen(false), 120)}
          placeholder={placeholder}
          aria-label={ariaLabel}
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
          className="w-full"
          data-testid={testId}
        />
        {open && items.length > 0 && (
          <ul id={listId} role="listbox" className="absolute left-0 right-0 top-full z-30 mt-1 max-h-72 overflow-auto rounded-lg border border-outline-variant bg-surface-container-lowest py-1 shadow-lg" data-testid={`${testId}-suggestions`}>
            {items.map((s, i) => (
              <li key={`${s.kind}-${s.value}`} id={`${listId}-${i}`} role="option" aria-selected={i === active}>
                <button
                  type="button"
                  onMouseDown={(e) => { e.preventDefault(); pick(s); }}
                  onMouseEnter={() => setActive(i)}
                  className={`flex w-full items-center justify-between gap-3 px-3 py-2 text-left text-body-md ${i === active ? 'bg-surface-container-high' : ''}`}
                >
                  <span className="truncate">{s.value}</span>
                  <span className="shrink-0 text-caption text-outline">{s.extra ? `${s.extra} · ${KIND_LABEL[s.kind] ?? s.kind}` : KIND_LABEL[s.kind] ?? s.kind}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      <Button type="submit" variant="outline" data-testid={buttonTestId ?? `${testId}-btn`}>Search</Button>
    </form>
  );
}
