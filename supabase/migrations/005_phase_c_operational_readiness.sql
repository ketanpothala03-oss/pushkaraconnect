-- Phase C — Operational Readiness (Realtime, Constraints, Sequences, Indexes, Idempotency)
-- Repeatable corrective migration; preserves existing data and synthetic location flags.

-- 1. Sequence-backed collision-free incident codes
create sequence if not exists public.incident_code_seq start 100006;

create or replace function public.next_incident_code()
returns text
language sql
security definer
set search_path = pg_catalog, public
as $$
  select 'INC-2027-' || lpad(nextval('public.incident_code_seq')::text, 6, '0');
$$;

revoke all on function public.next_incident_code() from public;
grant execute on function public.next_incident_code() to service_role;

-- 2. Idempotent public submission support (safe retries on weak networks)
alter table public.incidents
  add column if not exists client_request_id uuid;

create unique index if not exists uq_incidents_client_request_id
  on public.incidents(client_request_id)
  where client_request_id is not null;

-- 3. Distinguish demonstration/synthetic coordinates from GIS-verified locations
alter table public.ghats
  add column if not exists is_verified_location boolean not null default false;

alter table public.facilities
  add column if not exists is_verified_location boolean not null default false;

-- 4. Location hierarchy & polymorphic integrity constraints
do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'uq_zones_ghat_id_pair' and conrelid = 'public.zones'::regclass
  ) then
    alter table public.zones
      add constraint uq_zones_ghat_id_pair unique (ghat_id, id);
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'uq_facilities_ghat_id_pair' and conrelid = 'public.facilities'::regclass
  ) then
    alter table public.facilities
      add constraint uq_facilities_ghat_id_pair unique (ghat_id, id);
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'fk_facilities_ghat_zone_match' and conrelid = 'public.facilities'::regclass
  ) then
    alter table public.facilities
      add constraint fk_facilities_ghat_zone_match
      foreign key (ghat_id, zone_id) references public.zones(ghat_id, id) on delete cascade;
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'fk_incidents_ghat_zone_match' and conrelid = 'public.incidents'::regclass
  ) then
    alter table public.incidents
      add constraint fk_incidents_ghat_zone_match
      foreign key (ghat_id, zone_id) references public.zones(ghat_id, id);
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'fk_incidents_ghat_facility_match' and conrelid = 'public.incidents'::regclass
  ) then
    alter table public.incidents
      add constraint fk_incidents_ghat_facility_match
      foreign key (ghat_id, facility_id) references public.facilities(ghat_id, id);
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'chk_incidents_no_self_duplicate' and conrelid = 'public.incidents'::regclass
  ) then
    alter table public.incidents
      add constraint chk_incidents_no_self_duplicate
      check (duplicate_of_incident_id is null or duplicate_of_incident_id <> id);
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'chk_ghats_coordinates' and conrelid = 'public.ghats'::regclass
  ) then
    alter table public.ghats
      add constraint chk_ghats_coordinates
      check (latitude between -90 and 90 and longitude between -180 and 180);
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'chk_facilities_type' and conrelid = 'public.facilities'::regclass
  ) then
    alter table public.facilities
      add constraint chk_facilities_type
      check (facility_type in ('SANITATION', 'PUBLIC_UTILITY', 'CROWD_MANAGEMENT', 'ACCESSIBILITY', 'EMERGENCY'));
  end if;
end $$;

-- Validate polymorphic qr_registry.target_id references
create or replace function public.validate_qr_registry_target()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  if new.target_type = 'GHAT' then
    if new.target_id <> new.ghat_id then
      raise exception 'GHAT QR target_id must equal ghat_id' using errcode = '23514';
    end if;
    if not exists (select 1 from public.ghats where id = new.target_id) then
      raise exception 'Referenced ghat does not exist' using errcode = '23503';
    end if;
  elsif new.target_type = 'FACILITY' then
    if not exists (
      select 1 from public.facilities
      where id = new.target_id and ghat_id = new.ghat_id
    ) then
      raise exception 'Referenced facility does not belong to ghat_id' using errcode = '23503';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_validate_qr_registry_target on public.qr_registry;
create trigger trg_validate_qr_registry_target
  before insert or update on public.qr_registry
  for each row
  execute function public.validate_qr_registry_target();

-- 5. Essential Performance Indexes
create extension if not exists pg_trgm;

create index if not exists idx_incidents_status_submitted
  on public.incidents(status, submitted_at desc);

create index if not exists idx_incidents_dup_lookup
  on public.incidents(ghat_id, category, submitted_at desc)
  where status not in ('DUPLICATE', 'REJECTED');

create index if not exists idx_incidents_duplicate_of
  on public.incidents(duplicate_of_incident_id)
  where duplicate_of_incident_id is not null;

create index if not exists idx_facilities_type_status
  on public.facilities(facility_type, operational_status);

create index if not exists idx_qr_registry_target
  on public.qr_registry(target_type, target_id);

create index if not exists idx_emergency_escalations_incident
  on public.emergency_escalations(incident_id);

create index if not exists idx_audit_logs_timestamp
  on public.audit_logs(timestamp desc);

create index if not exists idx_ghats_name_trgm
  on public.ghats using gin (name gin_trgm_ops);

create index if not exists idx_ghats_code_trgm
  on public.ghats using gin (ghat_code gin_trgm_ops);

-- 6. Server-side Duplicate Candidate Lookup RPC
create or replace function public.find_potential_duplicates(p_incident_id uuid)
returns table (
  id uuid,
  incident_code text,
  status text,
  priority text,
  submitted_at timestamptz,
  description text,
  facility_id uuid
)
language plpgsql
stable
security definer
set search_path = pg_catalog, public
as $$
declare
  v_target public.incidents%rowtype;
begin
  if public.current_app_role() not in ('admin', 'operator') then
    raise exception 'Only operators or administrators may query duplicate candidates'
      using errcode = '42501';
  end if;

  select * into v_target from public.incidents where public.incidents.id = p_incident_id;
  if not found then
    return;
  end if;

  return query
  select
    i.id,
    i.incident_code,
    i.status,
    i.priority,
    i.submitted_at,
    i.description,
    i.facility_id
  from public.incidents i
  where i.id <> v_target.id
    and i.ghat_id = v_target.ghat_id
    and i.category = v_target.category
    and i.status not in ('DUPLICATE', 'REJECTED')
    and i.submitted_at between (v_target.submitted_at - interval '3 hours')
                           and (v_target.submitted_at + interval '3 hours')
    and (
      (v_target.facility_id is not null and i.facility_id = v_target.facility_id)
      or abs(extract(epoch from (i.submitted_at - v_target.submitted_at))) <= 2700
    )
  order by i.submitted_at desc
  limit 5;
end;
$$;

revoke all on function public.find_potential_duplicates(uuid) from public;
grant execute on function public.find_potential_duplicates(uuid) to authenticated;

-- 7. Enable Supabase Realtime Publication for Operational Tables
do $$
declare
  t text;
  tables text[] := array['incidents', 'assignments', 'incident_updates', 'emergency_escalations'];
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    foreach t in array tables loop
      if not exists (
        select 1 from pg_publication_tables
        where pubname = 'supabase_realtime'
          and schemaname = 'public'
          and tablename = t
      ) then
        execute format('alter publication supabase_realtime add table public.%I', t);
      end if;
    end loop;
  end if;
end $$;
