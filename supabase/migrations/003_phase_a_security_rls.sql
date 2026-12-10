-- Phase A — Critical Security, Identity, RLS, and Storage Hardening
-- Corrective repeatable migration (preserves existing data and earlier migrations).

-- 1. Staff User Profiles linked to Supabase Auth
create table if not exists public.user_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  role text not null check (role in ('admin', 'operator', 'worker', 'volunteer')),
  department_id uuid references public.departments(id) on delete set null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_user_profiles_role_active
  on public.user_profiles(role, is_active);

alter table public.user_profiles enable row level security;

-- 2. Link workers.auth_user_id and assignments.assigned_by to auth.users(id)
do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'fk_workers_auth_user' and conrelid = 'public.workers'::regclass
  ) then
    alter table public.workers
      add constraint fk_workers_auth_user
      foreign key (auth_user_id) references auth.users(id) on delete set null;
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'fk_assignments_assigned_by' and conrelid = 'public.assignments'::regclass
  ) then
    alter table public.assignments
      add constraint fk_assignments_assigned_by
      foreign key (assigned_by) references auth.users(id) on delete set null;
  end if;
end $$;

-- 3. Secure role & identity helper functions (pinned search_path)
create or replace function public.current_app_role()
returns text
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select case
    when auth.uid() is null then 'public'
    when exists (select 1 from public.user_profiles up where up.id = auth.uid()) then
      coalesce(
        (
          select case when up.is_active then up.role else 'public' end
          from public.user_profiles up
          where up.id = auth.uid()
        ),
        'public'
      )
    when exists (select 1 from public.workers w where w.auth_user_id = auth.uid()) then 'worker'
    else coalesce(auth.jwt() -> 'app_metadata' ->> 'role', 'public')
  end;
$$;

create or replace function public.current_worker_id()
returns uuid
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select w.id
  from public.workers w
  left join public.user_profiles up on up.id = w.auth_user_id
  where w.auth_user_id = auth.uid()
    and coalesce(up.is_active, true) = true
  limit 1;
$$;

-- 4. Prevent worker privilege escalation on direct UPDATE to workers
create or replace function public.enforce_worker_update_scope()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_role text;
begin
  -- Service role / SQL admin migrations bypass JWT checks
  if auth.uid() is null and coalesce(current_setting('request.jwt.claim.role', true), '') = 'service_role' then
    return new;
  end if;

  v_role := public.current_app_role();

  if v_role = 'admin' then
    return new;
  end if;

  if v_role = 'operator' then
    if new.auth_user_id is distinct from old.auth_user_id
       or new.department_id is distinct from old.department_id
       or new.is_volunteer is distinct from old.is_volunteer
       or new.role is distinct from old.role then
      raise exception 'Operators cannot modify worker authorization or department'
        using errcode = '42501';
    end if;
    return new;
  end if;

  -- Workers/volunteers may ONLY toggle their own availability status (not workload/role/dept)
  if old.auth_user_id is distinct from auth.uid() then
    raise exception 'Not authorized to update another worker record'
      using errcode = '42501';
  end if;

  if new.id is distinct from old.id
     or new.auth_user_id is distinct from old.auth_user_id
     or new.name is distinct from old.name
     or new.department_id is distinct from old.department_id
     or new.role is distinct from old.role
     or new.is_volunteer is distinct from old.is_volunteer
     or new.skills is distinct from old.skills
     or new.assigned_ghat_id is distinct from old.assigned_ghat_id
     or new.assigned_zone_id is distinct from old.assigned_zone_id
     or new.shift is distinct from old.shift
     or new.current_workload is distinct from old.current_workload
     or new.contact_information is distinct from old.contact_information then
    raise exception 'Workers may only update availability_status'
      using errcode = '42501';
  end if;

  if new.availability_status not in ('AVAILABLE', 'TEMPORARILY_UNAVAILABLE', 'OFF_DUTY') then
    raise exception 'Workers may only set AVAILABLE, TEMPORARILY_UNAVAILABLE, or OFF_DUTY'
      using errcode = '42501';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_enforce_worker_update_scope on public.workers;
create trigger trg_enforce_worker_update_scope
  before update on public.workers
  for each row
  execute function public.enforce_worker_update_scope();

-- 5. Prevent actor_id spoofing on incident_updates
create or replace function public.enforce_incident_update_actor()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  if auth.uid() is not null then
    new.actor_id := auth.uid()::text;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_enforce_incident_update_actor on public.incident_updates;
create trigger trg_enforce_incident_update_actor
  before insert on public.incident_updates
  for each row
  execute function public.enforce_incident_update_actor();

-- 6. Hardened RLS Policies across all tables

-- user_profiles
drop policy if exists "Users view own profile" on public.user_profiles;
create policy "Users view own profile" on public.user_profiles
  for select using (
    id = auth.uid() or public.current_app_role() = 'admin'
  );

drop policy if exists "Admins manage user profiles" on public.user_profiles;
create policy "Admins manage user profiles" on public.user_profiles
  for all using (public.current_app_role() = 'admin')
  with check (public.current_app_role() = 'admin');

-- Admin-only infrastructure management (remove operator delete/write on reference tables)
drop policy if exists "Admins manage districts" on public.districts;
create policy "Admins manage districts" on public.districts
  for all using (public.current_app_role() = 'admin')
  with check (public.current_app_role() = 'admin');

drop policy if exists "Admins manage ghats" on public.ghats;
create policy "Admins manage ghats" on public.ghats
  for all using (public.current_app_role() = 'admin')
  with check (public.current_app_role() = 'admin');

drop policy if exists "Admins manage zones" on public.zones;
create policy "Admins manage zones" on public.zones
  for all using (public.current_app_role() = 'admin')
  with check (public.current_app_role() = 'admin');

drop policy if exists "Admins manage facilities" on public.facilities;
create policy "Admins manage facilities" on public.facilities
  for all using (public.current_app_role() = 'admin')
  with check (public.current_app_role() = 'admin');

drop policy if exists "Admins manage qr_registry" on public.qr_registry;
create policy "Admins manage qr_registry" on public.qr_registry
  for all using (public.current_app_role() = 'admin')
  with check (public.current_app_role() = 'admin');

-- workers: Admin full management, Operator read, Worker read & scoped self-availability update
drop policy if exists "Staff view workers" on public.workers;
create policy "Staff view workers" on public.workers
  for select using (
    public.current_app_role() in ('admin', 'operator')
    or auth_user_id = auth.uid()
  );

drop policy if exists "Admins manage workers" on public.workers;
create policy "Admins manage workers" on public.workers
  for all using (public.current_app_role() = 'admin')
  with check (public.current_app_role() = 'admin');

drop policy if exists "Workers update own availability" on public.workers;
create policy "Workers update own availability" on public.workers
  for update using (
    public.current_app_role() in ('admin', 'operator')
    or auth_user_id = auth.uid()
  )
  with check (
    public.current_app_role() in ('admin', 'operator')
    or auth_user_id = auth.uid()
  );

-- incidents: Workers read ONLY active/own assigned incidents; updates remain operator/admin or via RPC
drop policy if exists "Staff view incidents" on public.incidents;
create policy "Staff view incidents" on public.incidents
  for select using (
    public.current_app_role() in ('admin', 'operator')
    or exists (
      select 1 from public.assignments a
      where a.incident_id = incidents.id
        and a.worker_id = public.current_worker_id()
        and a.assignment_status <> 'REASSIGNED'
    )
  );

-- assignments: Workers read ONLY their own; direct UPDATE restricted to operators/admins (workers use RPCs)
drop policy if exists "Staff view assignments" on public.assignments;
create policy "Staff view assignments" on public.assignments
  for select using (
    public.current_app_role() in ('admin', 'operator')
    or worker_id = public.current_worker_id()
  );

drop policy if exists "Staff update assignments" on public.assignments;
drop policy if exists "Operators update assignments" on public.assignments;
create policy "Operators update assignments" on public.assignments
  for update using (public.current_app_role() in ('admin', 'operator'))
  with check (public.current_app_role() in ('admin', 'operator'));

-- incident_updates: Scoped read for assigned workers; direct insert restricted to admin/operator
drop policy if exists "Staff view incident updates" on public.incident_updates;
drop policy if exists "Scoped staff view incident updates" on public.incident_updates;
create policy "Scoped staff view incident updates" on public.incident_updates
  for select using (
    public.current_app_role() in ('admin', 'operator')
    or exists (
      select 1 from public.assignments a
      where a.incident_id = incident_updates.incident_id
        and a.worker_id = public.current_worker_id()
        and a.assignment_status <> 'REASSIGNED'
    )
  );

drop policy if exists "Staff append incident updates" on public.incident_updates;
drop policy if exists "Operators append incident updates" on public.incident_updates;
create policy "Operators append incident updates" on public.incident_updates
  for insert with check (public.current_app_role() in ('admin', 'operator'));

-- audit_logs: Admin read-only via RLS (populated by SECURITY DEFINER RPCs/triggers)
drop policy if exists "Admins read audit logs" on public.audit_logs;
create policy "Admins read audit logs" on public.audit_logs
  for select using (public.current_app_role() = 'admin');

-- 7. Storage hardening: Make incident-photos private, remove anonymous upload/read
update storage.buckets
set public = false
where id = 'incident-photos';

drop policy if exists "Public upload incident photos" on storage.objects;
drop policy if exists "Public read incident photos" on storage.objects;

drop policy if exists "Staff read incident photos" on storage.objects;
create policy "Staff read incident photos" on storage.objects
  for select using (
    bucket_id = 'incident-photos'
    and public.current_app_role() in ('admin', 'operator', 'worker', 'volunteer')
  );

drop policy if exists "Staff upload completion photos" on storage.objects;
create policy "Staff upload completion photos" on storage.objects
  for insert with check (
    bucket_id = 'incident-photos'
    and public.current_app_role() in ('admin', 'operator', 'worker', 'volunteer')
    and name like ('completions/' || auth.uid()::text || '/%')
  );
