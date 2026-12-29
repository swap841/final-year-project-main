# ROUTES

Gating is enforced twice: `src/middleware.ts` (ROLE_GATES + verification redirect) and `requireRole()` / RLS inside each page/action. SUPER_ADMIN passes every gate.

| Route | Access |
|---|---|
| `/` `/login` `/directory` `/jobs` `/jobs/[id]` `/events` `/events/[id]` `/invite/[token]` `/about` `/terms` `/privacy` | Public |
| `/api/health` `/api/stats` `/api/payments/webhook/[provider]` | Public (webhook = signature) |
| `/auth/callback` `/auth/signout` | Public (callback rate-limited; signout POST + origin) |
| `/onboarding/role-select` `/onboarding/verify` `/onboarding/pending` | Signed in |
| `/feed` (college feed: post, like, comment, live) | Signed in + verified member or staff of the college |
| `/mentorship` (find mentors, my requests, received requests, mentor profile) | STUDENT or ALUMNI (ROLE_GATES), verified |
| `/dashboard` `/profile/[id]` `/profile/edit` `/connections` `/messages` `/messages/[id]` `/notifications` `/donations` | Signed in + verified (STUDENT/ALUMNI) or any staff |
| `/settings/account` | Signed in (also reachable while unverified) |
| `/jobs/new` `/jobs/mine` | ALUMNI, TPO |
| `/events/new` | FACULTY, TPO, COLLEGE_ADMIN |
| `/super-admin/stats` `/universities` `/colleges` `/invite` `/users` `/gateways` `/content` | SUPER_ADMIN |
| `/university-admin/stats` `/colleges` `/invite` | UNIV_ADMIN |
| `/college-admin/stats` `/departments` `/staff` `/invite` `/jobs-approval` `/events-approval` `/donations` | COLLEGE_ADMIN |
| `/faculty/verification-queue` `/faculty/verification/[id]` `/faculty/students` `/faculty/alumni` | FACULTY, COLLEGE_ADMIN |
| `/tpo/jobs` `/tpo/jobs/[id]` `/tpo/stats` | TPO, COLLEGE_ADMIN |
| `/api/invites/create` | SUPER_ADMIN→UNIV_ADMIN, UNIV_ADMIN→COLLEGE_ADMIN, COLLEGE_ADMIN→FACULTY/TPO |
| `/api/invites/accept` `/api/invites/revoke` `/api/fcm/register` `/api/notifications/read` `/api/payments/create-order` `/api/payments/verify` | Signed in (+ origin) |
| `/api/payments/manual-confirm` | COLLEGE_ADMIN of the donation's college |

## Sidebar per role (`src/lib/constants.ts → ROLE_NAV`)
Items from all held roles are merged (priority order), then Notifications + Settings.
- **SUPER_ADMIN:** Platform stats, Universities, Colleges, Add staff, All users, Payment gateways, Site content
- **UNIV_ADMIN:** Overview, Colleges, Invite admins
- **COLLEGE_ADMIN:** Overview, Departments, Staff, Invite staff, Verifications, Job approvals, Event approvals, Donations, Create event
- **FACULTY:** Verifications, Students, Alumni, Create event, Directory, Connections, Messages, Jobs, Events
- **TPO:** Job approvals, Placement stats, Post a job, Create event, Directory, Messages
- **STUDENT:** Dashboard, Directory, Connections, Messages, Jobs, Events
- **ALUMNI:** Dashboard, Directory, Connections, Messages, Jobs, Events, My job posts, Give back
