-- Pushkaralu Connect — Initial PostgreSQL Schema & Row Level Security
-- Godavari Pushkaralu 2027

create extension if not exists pgcrypto;

-- 1. Districts
create table if not exists public.districts (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  code text not null unique,
  created_at timestamptz not null default now()
);

-- 2. Ghats (supports 500+ registered ghats)
create table if not exists public.ghats (
  id uuid primary key default gen_random_uuid(),
  ghat_code text not null unique,
  name text not null,
  district_id uuid not null references public.districts(id) on delete restrict,
  latitude double precision not null,
  longitude double precision not null,
  address text,
  operational_status text not null default 'ACTIVE'
    check (operational_status in ('ACTIVE', 'MAINTENANCE', 'RESTRICTED', 'INACTIVE')),
  created_at timestamptz not null default now()
);

create index if not exists idx_ghats_district on public.ghats(district_id);
create index if not exists idx_ghats_code on public.ghats(ghat_code);

-- 3. Zones within ghats
create table if not exists public.zones (
  id uuid primary key default gen_random_uuid(),
  ghat_id uuid not null references public.ghats(id) on delete cascade,
  zone_code text not null,
  name text not null,
  description text,
  unique (ghat_id, zone_code)
);

create index if not exists idx_zones_ghat on public.zones(ghat_id);

-- 4. Facilities / sub-locations
create table if not exists public.facilities (
  id uuid primary key default gen_random_uuid(),
  ghat_id uuid not null references public.ghats(id) on delete cascade,
  zone_id uuid not null references public.zones(id) on delete cascade,
  facility_code text not null,
  facility_name text not null,
  facility_type text not null,
  latitude double precision not null,
  longitude double precision not null,
  public_qr_identifier text not null unique,
  operational_status text not null default 'OPERATIONAL'
    check (operational_status in ('OPERATIONAL', 'DEGRADED', 'OUT_OF_SERVICE', 'CLOSED')),
  unique (ghat_id, facility_code)
);

create index if not exists idx_facilities_ghat_zone on public.facilities(ghat_id, zone_id);
create index if not exists idx_facilities_qr on public.facilities(public_qr_identifier);

-- 5. Departments
create table if not exists public.departments (
  id uuid primary key default gen_random_uuid(),
  department_code text not null unique,
  department_name text not null,
  supported_categories text[] not null default '{}',
  active_status boolean not null default true
);

-- 6. Incidents
create table if not exists public.incidents (
  id uuid primary key default gen_random_uuid(),
  incident_code text not null unique,
  facility_id uuid references public.facilities(id) on delete set null,
  ghat_id uuid not null references public.ghats(id) on delete restrict,
  zone_id uuid references public.zones(id) on delete set null,
  department_id uuid references public.departments(id) on delete set null,
  category text not null,
  description text not null default '',
  photograph_url text,
  priority text not null default 'P3'
    check (priority in ('P0', 'P1', 'P2', 'P3')),
  status text not null default 'NEW'
    check (status in (
      'NEW', 'UNDER_REVIEW', 'VERIFIED', 'ASSIGNED',
      'ACCEPTED', 'IN_PROGRESS', 'RESOLVED', 'CLOSED',
      'REJECTED', 'DUPLICATE', 'ESCALATED', 'REOPENED'
    )),
  tracking_token_hash text not null,
  duplicate_of_incident_id uuid references public.incidents(id) on delete set null,
  reporter_latitude double precision,
  reporter_longitude double precision,
  submitted_at timestamptz not null default now(),
  verified_at timestamptz,
  resolved_at timestamptz
);

create index if not exists idx_incidents_ghat_status on public.incidents(ghat_id, status);
create index if not exists idx_incidents_priority_submitted on public.incidents(priority, submitted_at desc);
create index if not exists idx_incidents_department on public.incidents(department_id);
create index if not exists idx_incidents_token_hash on public.incidents(tracking_token_hash);

-- 7. Workers and Volunteers
create table if not exists public.workers (
  id uuid primary key default gen_random_uuid(),
  auth_user_id uuid unique,
  name text not null,
  department_id uuid not null references public.departments(id) on delete restrict,
  role text not null,
  is_volunteer boolean not null default false,
  skills text[] not null default '{}',
  assigned_ghat_id uuid references public.ghats(id) on delete set null,
  assigned_zone_id uuid references public.zones(id) on delete set null,
  shift text not null default 'SHIFT_A',
  availability_status text not null default 'AVAILABLE'
    check (availability_status in ('AVAILABLE', 'ASSIGNED', 'WORKING', 'TEMPORARILY_UNAVAILABLE', 'OFF_DUTY')),
  current_workload integer not null default 0 check (current_workload >= 0),
  contact_information text
);

create index if not exists idx_workers_department_avail on public.workers(department_id, availability_status);

-- 8. Assignments
create table if not exists public.assignments (
  id uuid primary key default gen_random_uuid(),
  incident_id uuid not null references public.incidents(id) on delete cascade,
  worker_id uuid not null references public.workers(id) on delete restrict,
  department_id uuid not null references public.departments(id) on delete restrict,
  assigned_by uuid,
  assigned_at timestamptz not null default now(),
  accepted_at timestamptz,
  completed_at timestamptz,
  assignment_status text not null default 'ASSIGNED'
    check (assignment_status in ('ASSIGNED', 'ACCEPTED', 'DECLINED', 'IN_PROGRESS', 'COMPLETED', 'REASSIGNED')),
  decline_reason text
);

create index if not exists idx_assignments_incident on public.assignments(incident_id);
create index if not exists idx_assignments_worker_status on public.assignments(worker_id, assignment_status);

-- 9. Incident Updates (Audit Timeline)
create table if not exists public.incident_updates (
  id uuid primary key default gen_random_uuid(),
  incident_id uuid not null references public.incidents(id) on delete cascade,
  actor_id text not null,
  previous_status text,
  new_status text not null,
  update_description text not null default '',
  photograph_url text,
  created_at timestamptz not null default now()
);

create index if not exists idx_incident_updates_incident on public.incident_updates(incident_id, created_at asc);

-- 10. QR Registry (Ghat-level & Facility-level opaque identifiers)
create table if not exists public.qr_registry (
  id uuid primary key default gen_random_uuid(),
  public_qr_identifier text not null unique,
  target_type text not null check (target_type in ('GHAT', 'FACILITY')),
  target_id uuid not null,
  ghat_id uuid not null references public.ghats(id) on delete cascade,
  active_status boolean not null default true,
  created_at timestamptz not null default now()
);

create index if not exists idx_qr_registry_identifier on public.qr_registry(public_qr_identifier);

-- 11. Emergency Escalations
create table if not exists public.emergency_escalations (
  id uuid primary key default gen_random_uuid(),
  incident_id uuid not null references public.incidents(id) on delete cascade,
  escalation_type text not null,
  responsible_operator text,
  acknowledgement_status text not null default 'PENDING'
    check (acknowledgement_status in ('PENDING', 'ACKNOWLEDGED', 'DISPATCHED', 'RESOLVED')),
  escalation_time timestamptz not null default now(),
  acknowledgement_time timestamptz,
  contact_action text,
  outcome text
);

create index if not exists idx_emergency_escalations_status on public.emergency_escalations(acknowledgement_status, escalation_time desc);

-- 12. Audit Logs
create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id text not null,
  action_type text not null,
  entity_type text not null,
  entity_id text not null,
  timestamp timestamptz not null default now(),
  details jsonb not null default '{}'::jsonb
);

create index if not exists idx_audit_logs_entity on public.audit_logs(entity_type, entity_id);

-- Helper for role inspection from Supabase JWT app_metadata
create or replace function public.current_app_role()
returns text
language sql
stable
as $$
  select coalesce(auth.jwt() -> 'app_metadata' ->> 'role', 'public');
$$;

-- Enable Row Level Security
alter table public.districts enable row level security;
alter table public.ghats enable row level security;
alter table public.zones enable row level security;
alter table public.facilities enable row level security;
alter table public.departments enable row level security;
alter table public.incidents enable row level security;
alter table public.workers enable row level security;
alter table public.assignments enable row level security;
alter table public.incident_updates enable row level security;
alter table public.qr_registry enable row level security;
alter table public.emergency_escalations enable row level security;
alter table public.audit_logs enable row level security;

-- Public read-only access for location & QR reference directory
create policy "Public read districts" on public.districts for select using (true);
create policy "Public read ghats" on public.ghats for select using (true);
create policy "Public read zones" on public.zones for select using (true);
create policy "Public read facilities" on public.facilities for select using (true);
create policy "Public read active departments" on public.departments for select using (active_status = true);
create policy "Public read active QR registry" on public.qr_registry for select using (active_status = true);

-- Operators & Admins can manage reference data
create policy "Admins manage ghats" on public.ghats
  for all using (public.current_app_role() in ('admin', 'operator'))
  with check (public.current_app_role() in ('admin', 'operator'));

create policy "Admins manage facilities" on public.facilities
  for all using (public.current_app_role() in ('admin', 'operator'))
  with check (public.current_app_role() in ('admin', 'operator'));

create policy "Admins manage departments" on public.departments
  for all using (public.current_app_role() = 'admin')
  with check (public.current_app_role() = 'admin');

create policy "Admins manage qr_registry" on public.qr_registry
  for all using (public.current_app_role() in ('admin', 'operator'))
  with check (public.current_app_role() in ('admin', 'operator'));

-- Incidents: Operators/Admins see all; Workers see assigned; Public submits via Edge Function
create policy "Staff view incidents" on public.incidents
  for select using (
    public.current_app_role() in ('admin', 'operator')
    or exists (
      select 1 from public.assignments a
      join public.workers w on w.id = a.worker_id
      where a.incident_id = incidents.id and w.auth_user_id = auth.uid()
    )
  );

create policy "Operators manage incidents" on public.incidents
  for update using (public.current_app_role() in ('admin', 'operator'))
  with check (public.current_app_role() in ('admin', 'operator'));

-- Workers & Assignments
create policy "Staff view workers" on public.workers
  for select using (
    public.current_app_role() in ('admin', 'operator')
    or auth_user_id = auth.uid()
  );

create policy "Workers update own availability" on public.workers
  for update using (
    public.current_app_role() in ('admin', 'operator')
    or auth_user_id = auth.uid()
  );

create policy "Staff view assignments" on public.assignments
  for select using (
    public.current_app_role() in ('admin', 'operator')
    or exists (
      select 1 from public.workers w
      where w.id = assignments.worker_id and w.auth_user_id = auth.uid()
    )
  );

create policy "Operators create assignments" on public.assignments
  for insert with check (public.current_app_role() in ('admin', 'operator'));

create policy "Staff update assignments" on public.assignments
  for update using (
    public.current_app_role() in ('admin', 'operator')
    or exists (
      select 1 from public.workers w
      where w.id = assignments.worker_id and w.auth_user_id = auth.uid()
    )
  );

create policy "Staff view incident updates" on public.incident_updates
  for select using (public.current_app_role() in ('admin', 'operator', 'worker'));

create policy "Staff append incident updates" on public.incident_updates
  for insert with check (public.current_app_role() in ('admin', 'operator', 'worker'));

create policy "Operators manage emergency escalations" on public.emergency_escalations
  for all using (public.current_app_role() in ('admin', 'operator'))
  with check (public.current_app_role() in ('admin', 'operator'));

create policy "Admins read audit logs" on public.audit_logs
  for select using (public.current_app_role() in ('admin', 'operator'));

-- Storage bucket for incident and completion photos
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'incident-photos',
  'incident-photos',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do nothing;

create policy "Public upload incident photos" on storage.objects
  for insert with check (bucket_id = 'incident-photos');

create policy "Public read incident photos" on storage.objects
  for select using (bucket_id = 'incident-photos');
