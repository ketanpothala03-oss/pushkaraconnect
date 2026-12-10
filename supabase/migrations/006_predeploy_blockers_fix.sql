-- Corrective Migration 006 — Pre-Deployment Blockers Fix
-- 1. Allow trusted Postgres admin roles (SQL Editor) and modern service_role JWTs
--    in enforce_worker_update_scope() while keeping worker/operator restrictions intact.
-- 2. Seed default ZONE-A and ZONE-B rows for all 500 ghats idempotently.

create or replace function public.enforce_worker_update_scope()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_role text;
begin
  -- Trusted DB admin sessions (e.g. migrations / SQL Editor) or service_role API requests
  if auth.uid() is null and (
    current_user in ('postgres', 'supabase_admin', 'service_role')
    or coalesce(auth.role(), '') = 'service_role'
    or coalesce(auth.jwt() ->> 'role', '') = 'service_role'
    or coalesce(current_setting('request.jwt.claim.role', true), '') = 'service_role'
  ) then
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

-- Repeatable default zones for all registered ghats (preserves existing GH-001, GH-002, GH-024 zones)
insert into public.zones (ghat_id, zone_code, name, description)
select
  g.id,
  z.zone_code,
  z.name,
  z.description
from public.ghats g
cross join (
  values
    ('ZONE-A', 'Zone A — Main Bathing & Entry Corridor', 'Primary pilgrim bathing steps, washrooms, and drinking water.'),
    ('ZONE-B', 'Zone B — Exit & Utility Plaza', 'Exit gates, waste collection, and emergency access lane.')
) as z(zone_code, name, description)
on conflict (ghat_id, zone_code) do nothing;
