/**
 * FILE: src/lib/constants.ts
 * PURPOSE: Role labels, post-login homes, sidebar nav per role, route→role gates, privacy levels, page size.
 * TYPE: lib
 * CALLED BY: middleware.ts, app/auth/callback/route.ts, components/layout/Sidebar.tsx, MobileNav.tsx, lib/permissions.ts, settings/privacy
 * CALLS: types/database
 * EXPORTS: ROLE_LABELS, ROLE_HOME, ROLE_NAV, ROLE_GATES, STAFF_ROLES, PRIVACY_LEVELS, PAGE_SIZE, homeForRoles()
 * CONTROL FLOW: static data
 * SIZE: small
 */
import type { PrivacyLevel, UserRole } from '@/types/database';

export const PAGE_SIZE = 20;

export const ROLE_LABELS: Record<UserRole, string> = {
  SUPER_ADMIN: 'Super Admin', UNIV_ADMIN: 'University Admin', COLLEGE_ADMIN: 'College Admin',
  FACULTY: 'Faculty', TPO: 'Placement Officer', STUDENT: 'Student', ALUMNI: 'Alumni',
};

export const STAFF_ROLES: UserRole[] = ['SUPER_ADMIN', 'UNIV_ADMIN', 'COLLEGE_ADMIN', 'FACULTY', 'TPO'];

export const ROLE_PRIORITY: UserRole[] = ['SUPER_ADMIN', 'UNIV_ADMIN', 'COLLEGE_ADMIN', 'TPO', 'FACULTY', 'ALUMNI', 'STUDENT'];

export const ROLE_HOME: Record<UserRole, string> = {
  SUPER_ADMIN: '/super-admin/stats', UNIV_ADMIN: '/university-admin/stats', COLLEGE_ADMIN: '/college-admin/stats',
  FACULTY: '/faculty/verification-queue', TPO: '/tpo/jobs', STUDENT: '/dashboard', ALUMNI: '/dashboard',
};

export function homeForRoles(roles: UserRole[]): string {
  const top = ROLE_PRIORITY.find((r) => roles.includes(r));
  return top ? ROLE_HOME[top] : '/onboarding/role-select';
}

export const ROLE_GATES: { prefix: string; roles: UserRole[] }[] = [
  { prefix: '/super-admin', roles: ['SUPER_ADMIN'] },
  { prefix: '/university-admin', roles: ['UNIV_ADMIN'] },
  { prefix: '/college-admin', roles: ['COLLEGE_ADMIN', 'UNIV_ADMIN'] },
  { prefix: '/faculty', roles: ['FACULTY', 'COLLEGE_ADMIN', 'UNIV_ADMIN'] },
  { prefix: '/tpo', roles: ['TPO', 'COLLEGE_ADMIN', 'UNIV_ADMIN'] },
  { prefix: '/jobs/new', roles: ['ALUMNI', 'TPO', 'COLLEGE_ADMIN', 'UNIV_ADMIN'] },
  { prefix: '/jobs/mine', roles: ['ALUMNI', 'TPO', 'COLLEGE_ADMIN', 'UNIV_ADMIN'] },
  { prefix: '/events/new', roles: ['FACULTY', 'TPO', 'COLLEGE_ADMIN', 'UNIV_ADMIN'] },
  { prefix: '/mentorship', roles: ['STUDENT', 'ALUMNI'] },
];

export type NavItem = { href: string; label: string; icon: string };

const COMMON: NavItem[] = [
  { href: '/feed', label: 'Feed', icon: 'dynamic_feed' },
  { href: '/directory', label: 'Directory', icon: 'groups' },
  { href: '/connections', label: 'Connections', icon: 'diversity_3' },
  { href: '/messages', label: 'Messages', icon: 'chat' },
  { href: '/jobs', label: 'Jobs', icon: 'work' },
  { href: '/events', label: 'Events', icon: 'event' },
];

const MENTORSHIP: NavItem = { href: '/mentorship', label: 'Mentorship', icon: 'handshake' };

const ADMIN_TOOLS: NavItem[] = [
  { href: '/faculty/verification-queue', label: 'Verifications', icon: 'verified_user' },
  { href: '/college-admin/jobs-approval', label: 'Job approvals', icon: 'work_history' },
  { href: '/college-admin/events-approval', label: 'Event approvals', icon: 'event_available' },
  { href: '/jobs/new', label: 'Post a job', icon: 'post_add' },
  { href: '/events/new', label: 'Create event', icon: 'add_circle' },
];

export const ROLE_NAV: Record<UserRole, NavItem[]> = {
  SUPER_ADMIN: [
    { href: '/super-admin/stats', label: 'Platform stats', icon: 'monitoring' },
    { href: '/super-admin/universities', label: 'Universities', icon: 'account_balance' },
    { href: '/super-admin/colleges', label: 'Colleges', icon: 'school' },
    { href: '/super-admin/invite', label: 'Add staff', icon: 'person_add' },
    { href: '/super-admin/users', label: 'All users', icon: 'people' },
    ...ADMIN_TOOLS,
    { href: '/super-admin/gateways', label: 'Payment gateways', icon: 'payments' },
    { href: '/super-admin/content', label: 'Site content', icon: 'article' },
    ...COMMON,
  ],
  UNIV_ADMIN: [
    { href: '/university-admin/stats', label: 'Overview', icon: 'monitoring' },
    { href: '/university-admin/colleges', label: 'Colleges', icon: 'school' },
    { href: '/university-admin/invite', label: 'Invite users', icon: 'person_add' },
    { href: '/university-admin/users', label: 'Users', icon: 'people' },
    { href: '/college-admin/invite', label: 'Add faculty / TPO', icon: 'group_add' },
    ...ADMIN_TOOLS,
    ...COMMON,
  ],
  COLLEGE_ADMIN: [
    { href: '/college-admin/stats', label: 'Overview', icon: 'monitoring' },
    { href: '/college-admin/departments', label: 'Departments', icon: 'domain' },
    { href: '/college-admin/users', label: 'Users', icon: 'people' },
    { href: '/college-admin/invite', label: 'Invite staff', icon: 'person_add' },
    { href: '/faculty/verification-queue', label: 'Verifications', icon: 'verified_user' },
    { href: '/college-admin/jobs-approval', label: 'Job approvals', icon: 'work_history' },
    { href: '/college-admin/events-approval', label: 'Event approvals', icon: 'event_available' },
    { href: '/college-admin/donations', label: 'Donations', icon: 'volunteer_activism' },
    { href: '/jobs/new', label: 'Post a job', icon: 'post_add' },
    { href: '/events/new', label: 'Create event', icon: 'add_circle' },
    ...COMMON,
  ],
  FACULTY: [
    { href: '/faculty/verification-queue', label: 'Verifications', icon: 'verified_user' },
    { href: '/faculty/students', label: 'Students', icon: 'school' },
    { href: '/faculty/alumni', label: 'Alumni', icon: 'workspace_premium' },
    { href: '/events/new', label: 'Create event', icon: 'add_circle' },
    ...COMMON,
  ],
  TPO: [
    { href: '/tpo/jobs', label: 'Job approvals', icon: 'work_history' },
    { href: '/tpo/stats', label: 'Placement stats', icon: 'monitoring' },
    { href: '/jobs/new', label: 'Post a job', icon: 'add_circle' },
    { href: '/events/new', label: 'Create event', icon: 'event' },
    { href: '/directory', label: 'Directory', icon: 'groups' },
    { href: '/messages', label: 'Messages', icon: 'chat' },
  ],
  STUDENT: [{ href: '/dashboard', label: 'Dashboard', icon: 'space_dashboard' }, ...COMMON, MENTORSHIP],
  ALUMNI: [
    { href: '/dashboard', label: 'Dashboard', icon: 'space_dashboard' },
    ...COMMON,
    MENTORSHIP,
    { href: '/jobs/mine', label: 'My job posts', icon: 'work_history' },
    { href: '/donations', label: 'Give back', icon: 'volunteer_activism' },
  ],
};

export const PRIVACY_LEVELS: { value: PrivacyLevel; label: string }[] = [
  { value: 'PUBLIC', label: 'Everyone' },
  { value: 'VERIFIED_USERS', label: 'Verified members' },
  { value: 'CONNECTIONS', label: 'My connections' },
  { value: 'ONLY_ME', label: 'Only me' },
];

export const PRIVACY_FIELDS = ['email', 'phone', 'company'] as const;