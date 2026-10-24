/**
 * FILE: src/components/admin/CollegeSwitcher.tsx
 * PURPOSE: GET-form college picker shown when an admin manages more than one college.
 * TYPE: component
 * CALLED BY: college-admin/*, faculty/*, tpo/* pages
 * CALLS: none (plain form → ?college=)
 * EXPORTS: CollegeSwitcher
 * CONTROL FLOW: change → submit → page re-renders with ?college=
 * SIZE: small
 */
export function CollegeSwitcher({ colleges, current }: { colleges: { id: string; name: string }[]; current: string | null }) {
  if (colleges.length <= 1) return null;
  return (
    <form className="flex items-center gap-2" data-testid="college-switcher">
      <label htmlFor="college" className="text-label-md text-on-surface-variant">College</label>
      <select id="college" name="college" defaultValue={current ?? ''} className="h-9 rounded-xl border border-outline-variant bg-surface-container-lowest px-2 text-body-md">
        {colleges.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
      </select>
      <button className="h-9 rounded-xl border border-outline-variant px-3 text-label-md" type="submit">Go</button>
    </form>
  );
}
