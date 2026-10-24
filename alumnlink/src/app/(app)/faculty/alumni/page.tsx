/**
 * FILE: src/app/(app)/faculty/alumni/page.tsx
 * PURPOSE: FACULTY / COLLEGE_ADMIN — alumni of the college with filters + CSV.
 * TYPE: page
 * CALLED BY: sidebar nav (FACULTY)
 * CALLS: components/directory/MemberTable (kind=alumni)
 * EXPORTS: default AlumniPage
 * CONTROL FLOW: searchParams → MemberTable
 * SIZE: small
 */
import { MemberTable } from '@/components/directory/MemberTable';

export default async function AlumniPage({ searchParams }: { searchParams: Promise<{ q?: string; year?: string; page?: string; college?: string }> }) {
  return <MemberTable kind="alumni" sp={await searchParams} />;
}
