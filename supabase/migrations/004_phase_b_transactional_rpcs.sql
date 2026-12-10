-- Phase B — Transactional Integrity & Concurrency-Safe RPCs
-- Atomic PostgreSQL functions replacing multi-step client mutations.

-- 1. Enforce at most one active assignment per incident
create unique index if not exists uq_assignments_active_incident
  on public.assignments(incident_id)
  where assignment_status in ('ASSIGNED', 'ACCEPTED', 'IN_PROGRESS');

-- Also ensure at most one pending emergency escalation per incident
create unique index if not exists uq_emergency_escalations_pending_incident
  on public.emergency_escalations(incident_id)
  where acknowledgement_status = 'PENDING';

-- 2. Operator: Verify and update incident status/department/priority atomically
create or replace function public.operator_verify_and_update_incident(
  p_incident_id uuid,
  p_new_status text,
  p_remarks text default '',
  p_department_id uuid default null,
  p_priority text default null
)
returns public.incidents
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_role text := public.current_app_role();
  v_actor text := coalesce(auth.uid()::text, 'system');
  v_inc public.incidents%rowtype;
  v_prev_status text;
begin
  if v_role not in ('admin', 'operator') then
    raise exception 'Only operators or administrators may update incident lifecycle'
      using errcode = '42501';
  end if;

  select * into v_inc
  from public.incidents
  where id = p_incident_id
  for update;

  if not found then
    raise exception 'Incident not found' using errcode = 'P0002';
  end if;

  v_prev_status := v_inc.status;

  update public.incidents
  set
    status = p_new_status,
    department_id = coalesce(p_department_id, department_id),
    priority = coalesce(p_priority, priority),
    verified_at = case
      when p_new_status = 'VERIFIED' and verified_at is null then now()
      else verified_at
    end,
    resolved_at = case
      when p_new_status = 'RESOLVED' then now()
      else resolved_at
    end
  where id = p_incident_id
  returning * into v_inc;

  insert into public.incident_updates (
    incident_id, actor_id, previous_status, new_status, update_description
  ) values (
    p_incident_id,
    v_actor,
    v_prev_status,
    p_new_status,
    coalesce(nullif(trim(p_remarks), ''), 'Status updated to ' || p_new_status || '.')
  );

  insert into public.audit_logs (
    actor_id, action_type, entity_type, entity_id, details
  ) values (
    v_actor,
    'STATUS_TRANSITION',
    'incident',
    p_incident_id::text,
    jsonb_build_object(
      'previous_status', v_prev_status,
      'new_status', p_new_status,
      'department_id', v_inc.department_id,
      'priority', v_inc.priority,
      'remarks', p_remarks
    )
  );

  return v_inc;
end;
$$;

-- 3. Operator: Assign worker atomically with lock & volunteer guardrail
create or replace function public.operator_assign_worker(
  p_incident_id uuid,
  p_worker_id uuid,
  p_allow_reassign boolean default false
)
returns public.assignments
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_role text := public.current_app_role();
  v_actor_uid uuid := auth.uid();
  v_actor text := coalesce(auth.uid()::text, 'system');
  v_inc public.incidents%rowtype;
  v_worker public.workers%rowtype;
  v_existing public.assignments%rowtype;
  v_prev_worker_load integer;
  v_asg public.assignments%rowtype;
  v_prev_status text;
begin
  if v_role not in ('admin', 'operator') then
    raise exception 'Only operators or administrators may assign workers'
      using errcode = '42501';
  end if;

  -- Lock incident first, then workers in deterministic order
  select * into v_inc
  from public.incidents
  where id = p_incident_id
  for update;

  if not found then
    raise exception 'Incident not found' using errcode = 'P0002';
  end if;

  select * into v_worker
  from public.workers
  where id = p_worker_id
  for update;

  if not found then
    raise exception 'Worker not found' using errcode = 'P0002';
  end if;

  if v_worker.availability_status in ('OFF_DUTY', 'TEMPORARILY_UNAVAILABLE') then
    raise exception 'Worker is currently % and cannot be assigned', v_worker.availability_status
      using errcode = '22023';
  end if;

  -- Server-side Section 9 safety guardrail for volunteers
  if v_worker.is_volunteer and v_inc.category in (
    'MEDICAL_ASSISTANCE',
    'AMBULANCE_ASSISTANCE',
    'STRETCHER_ASSISTANCE',
    'BARRICADE_DAMAGE',
    'TOILET_OVERFLOW',
    'WATER_LEAKAGE',
    'GENERAL_INFRASTRUCTURE'
  ) then
    raise exception 'Volunteers are not authorized for medical or hazardous tasks'
      using errcode = '42501';
  end if;

  select * into v_existing
  from public.assignments
  where incident_id = p_incident_id
    and assignment_status in ('ASSIGNED', 'ACCEPTED', 'IN_PROGRESS')
  for update;

  if found then
    if not p_allow_reassign then
      raise exception 'Incident already has an active assignment'
        using errcode = '23505';
    end if;

    update public.assignments
    set assignment_status = 'REASSIGNED'
    where id = v_existing.id;

    if v_existing.worker_id <> p_worker_id then
      update public.workers
      set
        current_workload = greatest(0, current_workload - 1),
        availability_status = case
          when greatest(0, current_workload - 1) = 0 then 'AVAILABLE'
          else availability_status
        end
      where id = v_existing.worker_id
      returning current_workload into v_prev_worker_load;
    else
      -- Reassigning to same worker: neutralize double-increment below
      update public.workers
      set current_workload = greatest(0, current_workload - 1)
      where id = v_worker.id
      returning * into v_worker;
    end if;
  end if;

  v_prev_status := v_inc.status;

  insert into public.assignments (
    incident_id, worker_id, department_id, assigned_by, assignment_status
  ) values (
    p_incident_id, p_worker_id, v_worker.department_id, v_actor_uid, 'ASSIGNED'
  )
  returning * into v_asg;

  update public.incidents
  set
    status = 'ASSIGNED',
    department_id = v_worker.department_id,
    verified_at = coalesce(verified_at, now())
  where id = p_incident_id;

  update public.workers
  set
    availability_status = 'ASSIGNED',
    current_workload = current_workload + 1
  where id = p_worker_id;

  insert into public.incident_updates (
    incident_id, actor_id, previous_status, new_status, update_description
  ) values (
    p_incident_id,
    v_actor,
    v_prev_status,
    'ASSIGNED',
    'Assigned to ' || v_worker.name || ' (' || v_worker.role || ').'
  );

  insert into public.audit_logs (
    actor_id, action_type, entity_type, entity_id, details
  ) values (
    v_actor,
    'ASSIGN_WORKER',
    'incident',
    p_incident_id::text,
    jsonb_build_object(
      'assignment_id', v_asg.id,
      'worker_id', v_worker.id,
      'worker_name', v_worker.name,
      'allow_reassign', p_allow_reassign
    )
  );

  return v_asg;
end;
$$;

-- 4. Worker: Accept or decline only their own active assignment
create or replace function public.worker_respond_assignment(
  p_assignment_id uuid,
  p_action text,
  p_reason text default ''
)
returns public.assignments
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_role text := public.current_app_role();
  v_my_worker_id uuid := public.current_worker_id();
  v_actor text := coalesce(auth.uid()::text, 'system');
  v_asg public.assignments%rowtype;
  v_inc public.incidents%rowtype;
  v_worker public.workers%rowtype;
  v_next_load integer;
begin
  if p_action not in ('ACCEPT', 'DECLINE') then
    raise exception 'Action must be ACCEPT or DECLINE' using errcode = '22023';
  end if;

  select * into v_asg
  from public.assignments
  where id = p_assignment_id
  for update;

  if not found then
    raise exception 'Assignment not found' using errcode = 'P0002';
  end if;

  if v_role not in ('admin', 'operator') and v_asg.worker_id is distinct from v_my_worker_id then
    raise exception 'Not authorized to respond to another worker assignment'
      using errcode = '42501';
  end if;

  if v_asg.assignment_status <> 'ASSIGNED' then
    raise exception 'Assignment is in state % and cannot be responded to', v_asg.assignment_status
      using errcode = '22023';
  end if;

  select * into v_inc from public.incidents where id = v_asg.incident_id for update;
  select * into v_worker from public.workers where id = v_asg.worker_id for update;

  if p_action = 'ACCEPT' then
    update public.assignments
    set assignment_status = 'ACCEPTED', accepted_at = now()
    where id = p_assignment_id
    returning * into v_asg;

    update public.incidents
    set status = 'ACCEPTED'
    where id = v_asg.incident_id;

    insert into public.incident_updates (
      incident_id, actor_id, previous_status, new_status, update_description
    ) values (
      v_asg.incident_id,
      v_actor,
      v_inc.status,
      'ACCEPTED',
      v_worker.name || ' accepted the assignment.'
    );
  else
    update public.assignments
    set
      assignment_status = 'DECLINED',
      decline_reason = coalesce(nullif(trim(p_reason), ''), 'Declined by assigned worker')
    where id = p_assignment_id
    returning * into v_asg;

    update public.incidents
    set status = 'VERIFIED'
    where id = v_asg.incident_id;

    v_next_load := greatest(0, v_worker.current_workload - 1);
    update public.workers
    set
      current_workload = v_next_load,
      availability_status = case when v_next_load = 0 then 'AVAILABLE' else 'WORKING' end
    where id = v_asg.worker_id;

    insert into public.incident_updates (
      incident_id, actor_id, previous_status, new_status, update_description
    ) values (
      v_asg.incident_id,
      v_actor,
      v_inc.status,
      'VERIFIED',
      'Declined by ' || v_worker.name || ': ' || v_asg.decline_reason
    );
  end if;

  insert into public.audit_logs (
    actor_id, action_type, entity_type, entity_id, details
  ) values (
    v_actor,
    'WORKER_' || p_action,
    'assignment',
    p_assignment_id::text,
    jsonb_build_object('incident_id', v_asg.incident_id, 'reason', p_reason)
  );

  return v_asg;
end;
$$;

-- 5. Worker: Update task progress, resolve, or escalate atomically
create or replace function public.worker_update_progress(
  p_assignment_id uuid,
  p_next_status text,
  p_notes text default '',
  p_photo_url text default null
)
returns public.assignments
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_role text := public.current_app_role();
  v_my_worker_id uuid := public.current_worker_id();
  v_actor text := coalesce(auth.uid()::text, 'system');
  v_asg public.assignments%rowtype;
  v_inc public.incidents%rowtype;
  v_worker public.workers%rowtype;
  v_next_load integer;
  v_asg_status text;
begin
  if p_next_status not in ('IN_PROGRESS', 'RESOLVED', 'ESCALATED') then
    raise exception 'Invalid worker progress status %', p_next_status using errcode = '22023';
  end if;

  select * into v_asg
  from public.assignments
  where id = p_assignment_id
  for update;

  if not found then
    raise exception 'Assignment not found' using errcode = 'P0002';
  end if;

  if v_role not in ('admin', 'operator') and v_asg.worker_id is distinct from v_my_worker_id then
    raise exception 'Not authorized to update another worker assignment'
      using errcode = '42501';
  end if;

  if v_asg.assignment_status not in ('ACCEPTED', 'IN_PROGRESS') then
    raise exception 'Assignment must be ACCEPTED or IN_PROGRESS before updating (current: %)',
      v_asg.assignment_status using errcode = '22023';
  end if;

  select * into v_inc from public.incidents where id = v_asg.incident_id for update;
  select * into v_worker from public.workers where id = v_asg.worker_id for update;

  v_asg_status := case
    when p_next_status = 'RESOLVED' then 'COMPLETED'
    else 'IN_PROGRESS'
  end;

  update public.assignments
  set
    assignment_status = v_asg_status,
    completed_at = case when p_next_status = 'RESOLVED' then now() else completed_at end
  where id = p_assignment_id
  returning * into v_asg;

  update public.incidents
  set
    status = p_next_status,
    resolved_at = case when p_next_status = 'RESOLVED' then now() else resolved_at end
  where id = v_asg.incident_id;

  if p_next_status = 'RESOLVED' then
    v_next_load := greatest(0, v_worker.current_workload - 1);
    update public.workers
    set
      current_workload = v_next_load,
      availability_status = case when v_next_load = 0 then 'AVAILABLE' else 'WORKING' end
    where id = v_asg.worker_id;
  elsif p_next_status = 'IN_PROGRESS' then
    update public.workers
    set availability_status = 'WORKING'
    where id = v_asg.worker_id;
  elsif p_next_status = 'ESCALATED' then
    insert into public.emergency_escalations (
      incident_id, escalation_type, responsible_operator, acknowledgement_status, contact_action
    ) values (
      v_asg.incident_id,
      'FIELD_SUPPORT_REQUEST',
      'Control Room Supervisor',
      'PENDING',
      'Field support requested by ' || v_worker.name
    )
    on conflict (incident_id) where (acknowledgement_status = 'PENDING') do nothing;
  end if;

  insert into public.incident_updates (
    incident_id, actor_id, previous_status, new_status, update_description, photograph_url
  ) values (
    v_asg.incident_id,
    v_actor,
    v_inc.status,
    p_next_status,
    coalesce(nullif(trim(p_notes), ''), 'Field update: ' || p_next_status || '.'),
    p_photo_url
  );

  insert into public.audit_logs (
    actor_id, action_type, entity_type, entity_id, details
  ) values (
    v_actor,
    'WORKER_PROGRESS_' || p_next_status,
    'assignment',
    p_assignment_id::text,
    jsonb_build_object('incident_id', v_asg.incident_id, 'has_photo', p_photo_url is not null)
  );

  return v_asg;
end;
$$;

-- 6. Worker: Safe self-availability update RPC
create or replace function public.worker_set_availability(p_status text)
returns public.workers
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_worker_id uuid := public.current_worker_id();
  v_worker public.workers%rowtype;
begin
  if v_worker_id is null then
    raise exception 'Authenticated user is not linked to a worker profile' using errcode = '42501';
  end if;

  if p_status not in ('AVAILABLE', 'TEMPORARILY_UNAVAILABLE', 'OFF_DUTY') then
    raise exception 'Workers can only set AVAILABLE, TEMPORARILY_UNAVAILABLE, or OFF_DUTY'
      using errcode = '22023';
  end if;

  update public.workers
  set availability_status = p_status
  where id = v_worker_id
  returning * into v_worker;

  return v_worker;
end;
$$;

-- 7. Operator: Link duplicate incident & acknowledge escalation atomically
create or replace function public.operator_link_duplicate(
  p_duplicate_id uuid,
  p_primary_id uuid
)
returns public.incidents
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_role text := public.current_app_role();
  v_actor text := coalesce(auth.uid()::text, 'system');
  v_dup public.incidents%rowtype;
  v_primary public.incidents%rowtype;
  v_prev_status text;
begin
  if v_role not in ('admin', 'operator') then
    raise exception 'Only operators or administrators may link duplicates' using errcode = '42501';
  end if;

  if p_duplicate_id = p_primary_id then
    raise exception 'Incident cannot be a duplicate of itself' using errcode = '22023';
  end if;

  select * into v_dup from public.incidents where id = p_duplicate_id for update;
  select * into v_primary from public.incidents where id = p_primary_id;

  if v_dup.id is null or v_primary.id is null then
    raise exception 'Incident not found' using errcode = 'P0002';
  end if;

  v_prev_status := v_dup.status;

  update public.incidents
  set status = 'DUPLICATE', duplicate_of_incident_id = p_primary_id
  where id = p_duplicate_id
  returning * into v_dup;

  insert into public.incident_updates (
    incident_id, actor_id, previous_status, new_status, update_description
  ) values (
    p_duplicate_id,
    v_actor,
    v_prev_status,
    'DUPLICATE',
    'Linked as duplicate of ' || v_primary.incident_code || '.'
  );

  insert into public.audit_logs (
    actor_id, action_type, entity_type, entity_id, details
  ) values (
    v_actor,
    'LINK_DUPLICATE',
    'incident',
    p_duplicate_id::text,
    jsonb_build_object('primary_id', p_primary_id, 'primary_code', v_primary.incident_code)
  );

  return v_dup;
end;
$$;

create or replace function public.operator_acknowledge_escalation(
  p_escalation_id uuid,
  p_contact_action text default 'Contacted medical team & 112 desk'
)
returns public.emergency_escalations
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_role text := public.current_app_role();
  v_actor text := coalesce(auth.uid()::text, 'system');
  v_esc public.emergency_escalations%rowtype;
begin
  if v_role not in ('admin', 'operator') then
    raise exception 'Only operators or administrators may acknowledge escalations' using errcode = '42501';
  end if;

  update public.emergency_escalations
  set
    acknowledgement_status = 'ACKNOWLEDGED',
    acknowledgement_time = now(),
    responsible_operator = coalesce(responsible_operator, v_actor),
    contact_action = coalesce(nullif(trim(p_contact_action), ''), contact_action)
  where id = p_escalation_id
  returning * into v_esc;

  if not found then
    raise exception 'Emergency escalation not found' using errcode = 'P0002';
  end if;

  insert into public.audit_logs (
    actor_id, action_type, entity_type, entity_id, details
  ) values (
    v_actor,
    'ACKNOWLEDGE_ESCALATION',
    'emergency_escalation',
    p_escalation_id::text,
    jsonb_build_object('incident_id', v_esc.incident_id, 'contact_action', v_esc.contact_action)
  );

  return v_esc;
end;
$$;

-- Restrict RPC execution strictly to authenticated users
revoke all on function public.operator_verify_and_update_incident(uuid, text, text, uuid, text) from public;
grant execute on function public.operator_verify_and_update_incident(uuid, text, text, uuid, text) to authenticated;

revoke all on function public.operator_assign_worker(uuid, uuid, boolean) from public;
grant execute on function public.operator_assign_worker(uuid, uuid, boolean) to authenticated;

revoke all on function public.worker_respond_assignment(uuid, text, text) from public;
grant execute on function public.worker_respond_assignment(uuid, text, text) to authenticated;

revoke all on function public.worker_update_progress(uuid, text, text, text) from public;
grant execute on function public.worker_update_progress(uuid, text, text, text) to authenticated;

revoke all on function public.worker_set_availability(text) from public;
grant execute on function public.worker_set_availability(text) to authenticated;

revoke all on function public.operator_link_duplicate(uuid, uuid) from public;
grant execute on function public.operator_link_duplicate(uuid, uuid) to authenticated;

revoke all on function public.operator_acknowledge_escalation(uuid, text) from public;
grant execute on function public.operator_acknowledge_escalation(uuid, text) to authenticated;
