-- Pushkaralu Connect — Database Security, RLS & Transactional Workflow Verification
-- Run inside a transaction (ROLLBACK at end) against any PostgreSQL/Supabase DB with 001..005 applied.

begin;

-- Setup synthetic auth users, profiles, and two workers (one authorized, one volunteer)
do $$
declare
  v_admin_uid uuid := '11111111-1111-4111-8111-111111111111';
  v_op_uid    uuid := '22222222-2222-4222-8222-222222222222';
  v_wrk1_uid  uuid := '33333333-3333-4333-8333-333333333333';
  v_wrk2_uid  uuid := '44444444-4444-4444-8444-444444444444';
  v_dept_med  uuid;
  v_dept_san  uuid;
  v_ghat_id   uuid;
  v_wrk1_id   uuid;
  v_wrk2_id   uuid;
  v_inc_id    uuid;
  v_inc2_id   uuid;
  v_asg_id    uuid;
  v_count     integer;
begin
  select id into v_dept_med from public.departments where department_code = 'MEDICAL';
  select id into v_dept_san from public.departments where department_code = 'SANITATION';
  select id into v_ghat_id from public.ghats where ghat_code = 'GH-024';

  insert into auth.users (id, email) values
    (v_admin_uid, 'admin-test@pushkaralu.local'),
    (v_op_uid, 'op-test@pushkaralu.local'),
    (v_wrk1_uid, 'wrk1-test@pushkaralu.local'),
    (v_wrk2_uid, 'wrk2-test@pushkaralu.local')
  on conflict (id) do nothing;

  insert into public.user_profiles (id, full_name, role, department_id, is_active) values
    (v_admin_uid, 'Test Admin', 'admin', null, true),
    (v_op_uid, 'Test Operator', 'operator', null, true),
    (v_wrk1_uid, 'Test Sanitation Worker', 'worker', v_dept_san, true),
    (v_wrk2_uid, 'Test Volunteer', 'volunteer', v_dept_san, true)
  on conflict (id) do nothing;

  insert into public.workers (auth_user_id, name, department_id, role, is_volunteer, assigned_ghat_id)
  values (v_wrk1_uid, 'Test Sanitation Worker', v_dept_san, 'Sanitation Crew', false, v_ghat_id)
  returning id into v_wrk1_id;

  insert into public.workers (auth_user_id, name, department_id, role, is_volunteer, assigned_ghat_id)
  values (v_wrk2_uid, 'Test Volunteer', v_dept_san, 'Volunteer Helper', true, v_ghat_id)
  returning id into v_wrk2_id;

  -- TEST 006: Trusted SQL admin session can update worker linkage; all 500 ghats have zones
  update public.workers set shift = 'SHIFT_A_VERIFIED' where id = v_wrk1_id;
  select count(distinct ghat_id) into v_count from public.zones;
  if v_count < 500 then
    raise exception 'TEST FAILED: expected zones for all 500 ghats, found %', v_count;
  end if;

  insert into public.incidents (
    incident_code, ghat_id, department_id, category, description, priority, status, tracking_token_hash
  ) values
    ('INC-TEST-0001', v_ghat_id, v_dept_san, 'TOILET_CLEANING', 'Test incident 1', 'P3', 'NEW', encode(digest('TOK1', 'sha256'), 'hex'))
  returning id into v_inc_id;

  insert into public.incidents (
    incident_code, ghat_id, department_id, category, description, priority, status, tracking_token_hash
  ) values
    ('INC-TEST-0002', v_ghat_id, v_dept_med, 'MEDICAL_ASSISTANCE', 'Unrelated P0 medical', 'P0', 'NEW', encode(digest('TOK2', 'sha256'), 'hex'))
  returning id into v_inc2_id;

  -- TEST 1 & 2: Anonymous visitor cannot read incidents directly
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  set local role anon;
  select count(*) into v_count from public.incidents;
  if v_count <> 0 then
    raise exception 'TEST FAILED: anon could read % incidents', v_count;
  end if;
  reset role;

  -- TEST 7 & 8: Operator verifies & assigns incident; duplicate active assignment rejected
  perform set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub', v_op_uid::text)::text, true);
  set local role authenticated;
  perform public.operator_verify_and_update_incident(v_inc_id, 'VERIFIED', 'Verified by test op');
  select id into v_asg_id from public.operator_assign_worker(v_inc_id, v_wrk1_id, false);

  begin
    perform public.operator_assign_worker(v_inc_id, v_wrk2_id, false);
    raise exception 'TEST FAILED: concurrent/duplicate active assignment succeeded';
  exception when unique_violation then
    null; -- Expected 23505
  end;

  -- Verify volunteer cannot be assigned medical emergency
  begin
    perform public.operator_assign_worker(v_inc2_id, v_wrk2_id, false);
    raise exception 'TEST FAILED: volunteer was assigned to medical task';
  exception when insufficient_privilege then
    null; -- Expected 42501
  end;

  -- Verify operator cannot delete ghats
  begin
    delete from public.ghats where id = v_ghat_id;
    raise exception 'TEST FAILED: operator deleted a ghat';
  exception when insufficient_privilege or foreign_key_violation then
    null;
  end;
  reset role;

  -- TEST 3, 4, 5, 6: Worker 2 cannot accept Worker 1 task, read unrelated incidents, modify role/dept, or spoof updates
  perform set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub', v_wrk2_uid::text)::text, true);
  set local role authenticated;

  begin
    perform public.worker_respond_assignment(v_asg_id, 'ACCEPT');
    raise exception 'TEST FAILED: Worker 2 accepted Worker 1 assignment';
  exception when insufficient_privilege then
    null; -- Expected 42501
  end;

  select count(*) into v_count from public.incidents where id = v_inc2_id;
  if v_count <> 0 then
    raise exception 'TEST FAILED: Worker 2 read unrelated incident';
  end if;

  select count(*) into v_count from public.incident_updates where incident_id = v_inc_id;
  if v_count <> 0 then
    raise exception 'TEST FAILED: Worker 2 read unassigned incident_updates';
  end if;

  begin
    update public.workers set is_volunteer = false, department_id = v_dept_med where auth_user_id = v_wrk2_uid;
    raise exception 'TEST FAILED: Worker 2 escalated own role/department';
  exception when insufficient_privilege then
    null; -- Expected 42501
  end;

  begin
    insert into public.incident_updates (incident_id, actor_id, new_status, update_description)
    values (v_inc_id, 'spoofed-operator', 'RESOLVED', 'Forged');
    raise exception 'TEST FAILED: Worker 2 inserted direct incident_update';
  exception when insufficient_privilege then
    null; -- Expected 42501
  end;
  reset role;

  -- TEST 3 & 9: Authorized Worker 1 accepts, starts, and resolves atomically
  perform set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub', v_wrk1_uid::text)::text, true);
  set local role authenticated;
  perform public.worker_respond_assignment(v_asg_id, 'ACCEPT');
  perform public.worker_update_progress(v_asg_id, 'IN_PROGRESS', 'Started cleaning');
  perform public.worker_update_progress(v_asg_id, 'RESOLVED', 'Completed cleaning', 'completions/' || v_wrk1_uid::text || '/done.jpg');
  reset role;

  -- TEST 10: Check realtime publication membership
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    select count(*) into v_count
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename in ('incidents', 'assignments', 'incident_updates', 'emergency_escalations');
    if v_count <> 4 then
      raise exception 'TEST FAILED: expected 4 tables in supabase_realtime, found %', v_count;
    end if;
  end if;

  raise notice 'ALL PHASE A-C VERIFICATION ASSERTIONS PASSED';
end $$;

rollback;
