-- Pushkaralu Connect: Supabase PostgreSQL Schema & Row Level Security
-- Covers all 14 logical tables from Section 10 of the specification.

create extension if not exists "pgcrypto";

-- 1. profiles (Role-based users linked to auth.users)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  role text not null check (role in ('PILGRIM', 'VOLUNTEER', 'COORDINATOR', 'SUPERVISOR', 'WORKER')),
  department_id uuid,
  assigned_ghat_code text,
  availability_status text not null default 'Available',
  created_at timestamptz not null default now()
);

-- 2. districts
create table if not exists public.districts (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  code text not null unique,
  is_demo boolean not null default true,
  created_at timestamptz not null default now()
);

-- 3. ghats
create table if not exists public.ghats (
  id uuid primary key default gen_random_uuid(),
  ghat_code text not null unique,
  name text not null,
  district_id uuid not null references public.districts(id) on delete restrict,
  latitude double precision,
  longitude double precision,
  address text,
  operational_status text not null default 'OPEN',
  created_at timestamptz not null default now()
);

-- 4. zones
create table if not exists public.zones (
  id uuid primary key default gen_random_uuid(),
  ghat_id uuid not null references public.ghats(id) on delete cascade,
  zone_code text not null,
  name text not null,
  description text,
  unique (ghat_id, zone_code)
);

-- 5. qr_locations
create table if not exists public.qr_locations (
  id uuid primary key default gen_random_uuid(),
  qr_identifier text not null unique,
  district_id uuid not null references public.districts(id) on delete restrict,
  ghat_id uuid not null references public.ghats(id) on delete cascade,
  zone_id uuid not null references public.zones(id) on delete cascade,
  reporting_point_name text not null,
  facility_type text not null default 'GENERAL',
  latitude double precision,
  longitude double precision,
  active boolean not null default true,
  is_demo boolean not null default true,
  created_at timestamptz not null default now()
);

-- 8. departments (created before incidents & assignments)
create table if not exists public.departments (
  id uuid primary key default gen_random_uuid(),
  department_code text not null unique,
  department_name text not null,
  supported_categories text[] not null default '{}',
  active boolean not null default true
);

-- 6. incidents
create table if not exists public.incidents (
  id uuid primary key default gen_random_uuid(),
  incident_code text not null unique,
  tracking_token_hash text not null,
  qr_location_id uuid references public.qr_locations(id) on delete set null,
  district_id uuid references public.districts(id) on delete set null,
  ghat_id uuid references public.ghats(id) on delete set null,
  zone_id uuid references public.zones(id) on delete set null,
  department_id uuid references public.departments(id) on delete set null,
  category text not null,
  description text,
  priority text not null check (priority in ('CRITICAL', 'HIGH', 'MEDIUM', 'LOW')) default 'LOW',
  status text not null check (status in (
    'SUBMITTED',
    'UNDER_REVIEW',
    'ASSIGNED',
    'ACCEPTED_BY_SUPERVISOR',
    'ASSIGNED_TO_WORKER',
    'WORK_IN_PROGRESS',
    'WORK_COMPLETED',
    'AWAITING_SUPERVISOR_VERIFICATION',
    'AWAITING_COORDINATOR_VERIFICATION',
    'REWORK_REQUIRED',
    'VERIFIED_AND_RESOLVED',
    'ESCALATED',
    'DUPLICATE',
    'REJECTED'
  )) default 'SUBMITTED',
  submitted_by_role text not null default 'PILGRIM' check (submitted_by_role in ('PILGRIM', 'VOLUNTEER')),
  volunteer_profile_id uuid references public.profiles(id) on delete set null,
  pilgrim_consent_confirmed boolean not null default true,
  duplicate_of_incident_id uuid references public.incidents(id) on delete set null,
  submitted_at timestamptz not null default now(),
  verified_at timestamptz,
  resolved_at timestamptz
);

-- 7. incident_images (before/after & pilgrim evidence)
create table if not exists public.incident_images (
  id uuid primary key default gen_random_uuid(),
  incident_id uuid not null references public.incidents(id) on delete cascade,
  image_role text not null check (image_role in ('REPORTED', 'BEFORE_WORK', 'AFTER_WORK')),
  storage_path text not null,
  uploaded_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

-- 9. supervisor_assignments
create table if not exists public.supervisor_assignments (
  id uuid primary key default gen_random_uuid(),
  incident_id uuid not null references public.incidents(id) on delete cascade,
  supervisor_id uuid not null references public.profiles(id) on delete restrict,
  assigned_by uuid not null references public.profiles(id) on delete restrict,
  assigned_at timestamptz not null default now(),
  accepted_at timestamptz,
  assignment_status text not null default 'ASSIGNED'
);

-- 10. worker_assignments
create table if not exists public.worker_assignments (
  id uuid primary key default gen_random_uuid(),
  incident_id uuid not null references public.incidents(id) on delete cascade,
  worker_id uuid not null references public.profiles(id) on delete restrict,
  supervisor_id uuid not null references public.profiles(id) on delete restrict,
  assigned_at timestamptz not null default now(),
  accepted_at timestamptz,
  completed_at timestamptz,
  decline_reason text,
  assignment_status text not null default 'ASSIGNED'
);

-- 11. incident_status_history
create table if not exists public.incident_status_history (
  id uuid primary key default gen_random_uuid(),
  incident_id uuid not null references public.incidents(id) on delete cascade,
  actor_id uuid references public.profiles(id) on delete set null,
  previous_status text,
  new_status text not null,
  remarks text,
  created_at timestamptz not null default now()
);

-- 12. verification_records
create table if not exists public.verification_records (
  id uuid primary key default gen_random_uuid(),
  incident_id uuid not null references public.incidents(id) on delete cascade,
  verifier_id uuid not null references public.profiles(id) on delete restrict,
  verifier_role text not null check (verifier_role in ('SUPERVISOR', 'COORDINATOR')),
  decision text not null check (decision in ('APPROVED', 'REWORK_REQUESTED', 'EVIDENCE_REQUESTED')),
  remarks text,
  created_at timestamptz not null default now()
);

-- 13. notifications
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_role text not null,
  recipient_profile_id uuid references public.profiles(id) on delete cascade,
  incident_id uuid references public.incidents(id) on delete cascade,
  notification_type text not null,
  title text not null,
  message text not null,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

-- 14. audit_logs
create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles(id) on delete set null,
  action_type text not null,
  entity_type text not null,
  entity_id text not null,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- Indexes for fast operations & recurring hotspot queries
create index if not exists idx_incidents_status on public.incidents(status);
create index if not exists idx_incidents_priority on public.incidents(priority);
create index if not exists idx_incidents_ghat_cat on public.incidents(ghat_id, category);
create index if not exists idx_qr_locations_identifier on public.qr_locations(qr_identifier);
create index if not exists idx_notifications_recipient on public.notifications(recipient_role, is_read);

-- Enable Row Level Security on all tables
alter table public.profiles enable row level security;
alter table public.districts enable row level security;
alter table public.ghats enable row level security;
alter table public.zones enable row level security;
alter table public.qr_locations enable row level security;
alter table public.departments enable row level security;
alter table public.incidents enable row level security;
alter table public.incident_images enable row level security;
alter table public.supervisor_assignments enable row level security;
alter table public.worker_assignments enable row level security;
alter table public.incident_status_history enable row level security;
alter table public.verification_records enable row level security;
alter table public.notifications enable row level security;
alter table public.audit_logs enable row level security;

-- Helper function for checking authenticated user role safely
create or replace function public.current_user_role()
returns text
language sql
stable
security definer
as $$
  select role from public.profiles where id = auth.uid();
$$;

-- Public read access for registered geographical & QR directory (non-sensitive)
create policy "Public read districts" on public.districts for select using (true);
create policy "Public read ghats" on public.ghats for select using (true);
create policy "Public read zones" on public.zones for select using (true);
create policy "Public read active qr_locations" on public.qr_locations for select using (active = true);
create policy "Public read departments" on public.departments for select using (active = true);

-- Public/Volunteer incident submission (no registration required for pilgrims)
create policy "Public insert incidents" on public.incidents
  for insert with check (status in ('SUBMITTED', 'ESCALATED'));

-- Staff read/manage incidents scoped by role
create policy "Coordinators full incident access" on public.incidents
  for all using (public.current_user_role() = 'COORDINATOR');

create policy "Supervisors and Workers read assigned incidents" on public.incidents
  for select using (
    public.current_user_role() in ('SUPERVISOR', 'WORKER')
  );

create policy "Verification records coordinator & supervisor" on public.verification_records
  for all using (public.current_user_role() in ('COORDINATOR', 'SUPERVISOR'));

create policy "Audit logs coordinator read" on public.audit_logs
  for select using (public.current_user_role() = 'COORDINATOR');
