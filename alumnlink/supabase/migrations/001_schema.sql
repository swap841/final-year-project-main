/**
 * FILE: supabase/migrations/001_schema.sql
 * PURPOSE: Enums, tables, constraints and indexes for AlumnLink (multi-tenant alumni network).
 */
create extension if not exists pgcrypto;

create type public.user_role as enum ('SUPER_ADMIN','UNIV_ADMIN','COLLEGE_ADMIN','FACULTY','TPO','STUDENT','ALUMNI');
create type public.institution_type as enum ('UNIVERSITY','COLLEGE');
create type public.verification_status as enum ('PENDING','APPROVED','REJECTED','NEEDS_CORRECTION');
create type public.connection_status as enum ('PENDING','ACCEPTED','REJECTED');
create type public.job_status as enum ('PENDING','APPROVED','REJECTED','CLOSED');
create type public.event_status as enum ('DRAFT','PENDING','APPROVED','REJECTED','COMPLETED');
create type public.invite_status as enum ('PENDING','ACCEPTED','EXPIRED','REVOKED');
create type public.payment_provider as enum ('RAZORPAY','CASHFREE','PAYU','STRIPE','MANUAL_UPI');
create type public.payment_status as enum ('CREATED','PENDING','PAID','FAILED','REFUNDED');

create table public.institutions (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 160),
  type public.institution_type not null,
  parent_institution_id uuid references public.institutions(id) on delete cascade,
  city text, state text, logo_url text,
  status text not null default 'ACTIVE',
  created_at timestamptz not null default now(),
  check ((type = 'UNIVERSITY' and parent_institution_id is null) or (type = 'COLLEGE' and parent_institution_id is not null))
);

create table public.departments (
  id uuid primary key default gen_random_uuid(),
  college_id uuid not null references public.institutions(id) on delete cascade,
  name text not null check (char_length(name) between 2 and 120),
  created_at timestamptz not null default now(),
  unique (college_id, name)
);

create table public.users (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  name text, photo_url text, phone text, headline text, bio text,
  created_at timestamptz not null default now(),
  updated_at timestamptz
);

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  role public.user_role not null,
  institution_id uuid references public.institutions(id) on delete cascade,
  college_id uuid references public.institutions(id) on delete cascade,
  department_id uuid references public.departments(id) on delete set null,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
create unique index user_roles_unique on public.user_roles
  (user_id, role, coalesce(college_id, '00000000-0000-0000-0000-000000000000'::uuid), coalesce(department_id, '00000000-0000-0000-0000-000000000000'::uuid));

create table public.invites (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  role public.user_role not null,
  institution_id uuid references public.institutions(id) on delete cascade,
  college_id uuid references public.institutions(id) on delete cascade,
  department_id uuid references public.departments(id) on delete set null,
  token text not null unique default encode(gen_random_bytes(32), 'hex'),
  status public.invite_status not null default 'PENDING',
  invited_by uuid references public.users(id) on delete set null,
  expires_at timestamptz not null default now() + interval '7 days',
  created_at timestamptz not null default now()
);

create table public.students (
  user_id uuid primary key references public.users(id) on delete cascade,
  college_id uuid not null references public.institutions(id) on delete cascade,
  department_id uuid references public.departments(id) on delete set null,
  enrollment_no text, admission_year int, grad_year int,
  goals text[] not null default '{}',
  created_at timestamptz not null default now()
);

create table public.alumni (
  user_id uuid primary key references public.users(id) on delete cascade,
  college_id uuid not null references public.institutions(id) on delete cascade,
  department_id uuid references public.departments(id) on delete set null,
  batch_year int, employment_status text, company text, designation text, location text,
  skills text[] default '{}',
  created_at timestamptz not null default now()
);

create table public.verification_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  college_id uuid not null references public.institutions(id) on delete cascade,
  submitted_data jsonb not null default '{}',
  id_card_path text,
  status public.verification_status not null default 'PENDING',
  review_notes text,
  reviewed_by uuid references public.users(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index verification_one_pending on public.verification_requests(user_id) where status = 'PENDING';

create table public.connections (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references public.users(id) on delete cascade,
  receiver_id uuid not null references public.users(id) on delete cascade,
  status public.connection_status not null default 'PENDING',
  created_at timestamptz not null default now(),
  unique (sender_id, receiver_id),
  check (sender_id <> receiver_id)
);

create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  last_message_at timestamptz,
  created_at timestamptz not null default now()
);
create table public.conversation_members (
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  user_id uuid not null references public.users(id) on delete cascade,
  last_read_at timestamptz,
  created_at timestamptz not null default now(),
  primary key (conversation_id, user_id)
);
create table public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  sender_id uuid not null references public.users(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 4000),
  created_at timestamptz not null default now()
);

create table public.posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.users(id) on delete cascade,
  college_id uuid not null references public.institutions(id) on delete cascade,
  body text not null check (char_length(body) <= 5000),
  image_path text,
  created_at timestamptz not null default now()
);
create table public.post_likes (
  post_id uuid not null references public.posts(id) on delete cascade,
  user_id uuid not null references public.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);
create table public.post_comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  author_id uuid not null references public.users(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default now()
);

create table public.jobs (
  id uuid primary key default gen_random_uuid(),
  posted_by uuid not null references public.users(id) on delete cascade,
  college_id uuid not null references public.institutions(id) on delete cascade,
  title text not null, company text not null, description text not null,
  location text, salary_range text, apply_url text,
  status public.job_status not null default 'PENDING',
  reviewed_by uuid references public.users(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.events (
  id uuid primary key default gen_random_uuid(),
  college_id uuid not null references public.institutions(id) on delete cascade,
  department_id uuid references public.departments(id) on delete set null,
  created_by uuid not null references public.users(id) on delete cascade,
  title text not null, description text not null, location text,
  starts_at timestamptz not null, ends_at timestamptz,
  visibility text not null default 'PUBLIC' check (visibility in ('PUBLIC','COLLEGE')),
  status public.event_status not null default 'PENDING',
  banner_path text,
  created_at timestamptz not null default now()
);
create table public.event_registrations (
  event_id uuid not null references public.events(id) on delete cascade,
  user_id uuid not null references public.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (event_id, user_id)
);

-- Mentorship: schema uses mentor_id everywhere from the start.
create table public.mentorship_profiles (
  mentor_id uuid primary key references public.users(id) on delete cascade,
  mentor_role public.user_role not null default 'ALUMNI',
  available boolean not null default false,
  areas text[] default '{}', bio text,
  max_mentees int not null default 5,
  created_at timestamptz not null default now()
);
create table public.mentorship_requests (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(user_id) on delete cascade,
  mentor_id uuid not null references public.users(id) on delete cascade,
  message text check (char_length(message) <= 1000),
  status text not null default 'PENDING' check (status in ('PENDING','ACCEPTED','DECLINED')),
  created_at timestamptz not null default now(),
  unique (student_id, mentor_id)
);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  type text not null,
  payload jsonb not null default '{}',
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.privacy_settings (
  user_id uuid not null references public.users(id) on delete cascade,
  field text not null,
  visibility text not null default 'VERIFIED_USERS' check (visibility in ('PUBLIC','VERIFIED_USERS','CONNECTIONS','ONLY_ME')),
  created_at timestamptz not null default now(),
  primary key (user_id, field)
);

create table public.fcm_tokens (
  user_id uuid not null references public.users(id) on delete cascade,
  token text not null,
  device_info text,
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  primary key (user_id, token)
);

create table public.announcements (
  id uuid primary key default gen_random_uuid(),
  college_id uuid not null references public.institutions(id) on delete cascade,
  author_id uuid not null references public.users(id) on delete cascade,
  title text not null, body text not null,
  created_at timestamptz not null default now()
);

create table public.platform_settings (
  key text primary key,
  value jsonb not null default '{}',
  updated_by uuid references public.users(id) on delete set null,
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.users(id) on delete set null,
  action text not null, entity text not null, entity_id uuid,
  meta jsonb,
  created_at timestamptz not null default now()
);

create table public.payment_gateways (
  id uuid primary key default gen_random_uuid(),
  college_id uuid references public.institutions(id) on delete cascade,
  provider public.payment_provider not null,
  is_enabled boolean not null default false,
  display_name text,
  config jsonb not null default '{}',
  created_at timestamptz not null default now()
);
create unique index payment_gateways_unique on public.payment_gateways
  (coalesce(college_id, '00000000-0000-0000-0000-000000000000'::uuid), provider);

create table public.donations (
  id uuid primary key default gen_random_uuid(),
  donor_id uuid not null references public.users(id) on delete cascade,
  college_id uuid not null references public.institutions(id) on delete cascade,
  campaign text,
  amount_paise bigint not null check (amount_paise > 0),
  currency text not null default 'INR',
  provider public.payment_provider not null,
  provider_order_id text,
  provider_payment_id text,
  status public.payment_status not null default 'CREATED',
  receipt_email_sent boolean not null default false,
  meta jsonb,
  created_at timestamptz not null default now(),
  unique (provider, provider_order_id)
);

create table public.payment_events (
  id uuid primary key default gen_random_uuid(),
  provider public.payment_provider not null,
  event_id text not null unique,
  payload jsonb,
  processed_at timestamptz,
  created_at timestamptz not null default now()
);

-- Indexes
create index on public.institutions(parent_institution_id);
create index on public.departments(college_id);
create index on public.user_roles(user_id);
create index on public.user_roles(college_id);
create index on public.user_roles(institution_id);
create index on public.invites(email, status);
create index on public.students(college_id);
create index on public.alumni(college_id);
create index on public.verification_requests(college_id, status);
create index on public.connections(receiver_id, status);
create index on public.connections(sender_id, status);
create index on public.conversation_members(user_id);
create index on public.messages(conversation_id, created_at desc);
create index on public.posts(college_id, created_at desc);
create index on public.post_comments(post_id, created_at);
create index on public.jobs(college_id, status);
create index on public.events(college_id, status);
create index on public.events(starts_at);
create index on public.event_registrations(user_id);
create index on public.mentorship_requests(mentor_id);
create index on public.notifications(user_id, is_read);
create index on public.announcements(college_id, created_at desc);
create index on public.audit_logs(created_at desc);
create index on public.donations(college_id, status);
create index on public.donations(donor_id);