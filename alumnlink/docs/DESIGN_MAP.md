# DESIGN MAP

**Status:** no Stitch export (folder with `code.html` / `screen.png`) was present in the project, so nothing was moved to `design/`. Every screen below was built from the Section 3 tokens (Inter + JetBrains Mono, navy `primary`, teal `secondary`, 0.125–0.75 rem radii). When the export is added, drop it into `design/<screen>/` and reconcile layout/copy against this table.

| Expected Stitch screen | Route | Main components |
|---|---|---|
| Landing | `/` | `landing/Navbar`, `Hero` + `NetworkScene` (3D, SVG fallback), `Sections` (Stats, HowItWorks, RoleShowcase, Testimonial, CTABanner), `Footer` |
| Login | `/login` | `onboarding/GoogleButton` |
| Role select | `/onboarding/role-select` | `onboarding/RoleSelectForm` |
| Verification (3 steps) | `/onboarding/verify` | `onboarding/VerifyForm`, `ui/file-upload` |
| Pending review | `/onboarding/pending` | `onboarding/PendingWatcher` |
| Invite accept | `/invite/[token]` | `invites/InviteActions` |
| Member dashboard | `/dashboard` | `ui/display` StatCard, `ui/card` |
| Directory | `/directory` | RPC `directory_search` cards |
| Profile / edit | `/profile/[id]`, `/profile/edit` | `social/SocialButtons`, `social/ProfileForms` |
| Connections | `/connections` | `ui/tabs`, `social/SocialButtons` |
| Messages | `/messages`, `/messages/[id]` | `messaging/ChatWindow`, `LinkifiedText` |
| Jobs board / detail / post | `/jobs`, `/jobs/[id]`, `/jobs/new`, `/jobs/mine` | `jobs/JobDetail`, `jobs/ContentForms` |
| Events | `/events`, `/events/[id]`, `/events/new` | `jobs/ContentForms` (EventForm, RegisterButton) |
| Notifications / settings | `/notifications`, `/settings/account` | `notifications/*`, `social/ProfileForms` PrivacyForm |
| Donations | `/donations`, `/college-admin/donations` | `donations/DonateForm`, `ManualConfirmButtons` |
| Admin dashboards | `/super-admin/*`, `/university-admin/*`, `/college-admin/*` | `admin/AdminForms`, `invites/*`, `approvals/*` |
| Faculty / TPO | `/faculty/*`, `/tpo/*` | `approvals/*`, `directory/MemberTable` |
