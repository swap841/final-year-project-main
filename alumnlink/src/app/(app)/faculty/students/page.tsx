/**
 * FILE: src/app/(app)/faculty/students/page.tsx
 * PURPOSE: FACULTY / COLLEGE_ADMIN — students of the college with filters + CSV.
 * TYPE: page
 * CALLED BY: sidebar nav (FACULTY)
 * CALLS: components/directory/MemberTable (kind=students)
 * EXPORTS: default StudentsPage
 * CONTROL FLOW: searchParams → MemberTable
 * SIZE: small
 */
import { MemberTable } from '@/components/directory/MemberTable';

export default async function StudentsPage({ searchParams }: { searchParams: Promise<{ q?: string; year?: string; page?: string; college?: string }> }) {
  return <MemberTable kind="students" sp={await searchParams} />;
}
