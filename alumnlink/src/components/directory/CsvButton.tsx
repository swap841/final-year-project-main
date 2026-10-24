'use client';
/**
 * FILE: src/components/directory/CsvButton.tsx
 * PURPOSE: Client-side CSV download of the rows already rendered (no extra server call; formula-injection safe via toCsv).
 * TYPE: component
 * CALLED BY: components/directory/MemberTable.tsx, app/(app)/college-admin/donations/page.tsx
 * CALLS: lib/utils → toCsv
 * EXPORTS: CsvButton
 * CONTROL FLOW: click → Blob → temporary <a download>
 * SIZE: small
 */
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { toCsv } from '@/lib/utils';

export function CsvButton({ rows, filename }: { rows: Record<string, string | number | boolean | null>[]; filename: string }) {
  return (
    <Button variant="outline" size="sm" disabled={rows.length === 0} data-testid="csv-export-btn" onClick={() => {
      const url = URL.createObjectURL(new Blob([toCsv(rows)], { type: 'text/csv;charset=utf-8' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      a.click();
      URL.revokeObjectURL(url);
    }}><Icon name="download" className="text-[18px]" />Export CSV</Button>
  );
}
