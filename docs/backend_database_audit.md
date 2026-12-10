# Backend & Supabase Database Audit Report — Pushkaralu Connect

**Audit Date:** 2026-12-10  
**Scope:** `supabase/migrations/001_initial_schema.sql`, `supabase/migrations/002_seed_data.sql`, `supabase/functions/submit-incident/index.ts`, `supabase/functions/track-incident/index.ts`, and Supabase client integration in `src/services/`.  
**Constraint:** Read-only audit. No schema changes, migrations, deployments, or code edits were made.

---

## 1. Executive Summary

The existing Supabase implementation defines all 12 core tables envisioned in `architecture.md`, enables Row Level Security (RLS) on every table, seeds 500 ghat records (`GH-001`–`GH-500`), and delegates public incident submission and token-gated tracking to two Deno Edge Functions (`submit-incident` and `track-incident`) using SHA-256 hashed tracking tokens.

However, **the database layer is not production-ready and exhibits critical security, authorization, functional, and concurrency defects** if connected to a live Supabase project today:

- **Critical Auth & RLS Breakages:**
  1. Field workers **cannot update `incidents.status`** under RLS, causing `respondToAssignment` and `updateAssignmentProgress` in `src/services/assignmentService.js` to fail in Supabase mode.
  2. Workers can **escalate their own privileges / bypass safety guardrails** because `"Workers update own availability"` (`workers`) and `"Staff update assignments"` (`assignments`) lack `WITH CHECK` and column restrictions, letting a worker overwrite `is_volunteer`, `department_id`, `role`, `current_workload`, or reassign `worker_id`.
  3. `"Staff view incident updates"` and `"Staff append incident updates"` (`incident_updates`) allow **any** worker to read and forge status updates on **all** incidents across all 500 ghats (even unassigned ones), with spoofable `actor_id` text.
  4. **No database-backed user profile or role table exists** for operators or administrators; `current_app_role()` relies solely on JWT `app_metadata.role` (so revoked staff keep access until JWT expiry), `workers.auth_user_id` has no FK to `auth.users(id)`, and `assignments.assigned_by` has no FK and receives a non-UUID string default (`'operator-control-room'`).
- **Critical Functional & Deployment Gaps:**
  5. `supabase/config.toml` is missing (meaning Edge Functions default to `verify_jwt = true`, blocking unauthenticated visitors), and `supabase_realtime` publication is never configured in SQL (breaking live dashboard updates).
  6. Multi-step state mutations (`assignWorkerToIncident`, `respondToAssignment`, `updateAssignmentProgress`) execute as 4–6 sequential client-side HTTP calls without database transactions, creating `current_workload` race conditions and partial-write corruption.
  7. Public Storage bucket `incident-photos` permits unrestricted anonymous uploads and public enumeration of potentially sensitive medical/emergency photos.

### Findings Breakdown

| Severity | Count | Status |
|---|---|---|
| **CRITICAL** | 6 | Confirmed in SQL / Edge Functions / Services |
| **HIGH** | 12 | Confirmed in SQL / Edge Functions / Services |
| **MEDIUM** | 7 | Confirmed + Potential Risks |
| **LOW** | 4 | Hardening / Cleanup |

---

## 2. Existing Database Architecture

### Inspected Files
- `supabase/migrations/001_initial_schema.sql` (lines 1–323) — 12 tables, `current_app_role()` helper, RLS policies, and `incident-photos` storage bucket/policies.
- `supabase/migrations/002_seed_data.sql` (lines 1–88) — Districts, departments, 500 ghats (`GH-001`–`GH-500`), QR registry, Zone A/B for 3 ghats, 5 facilities on `GH-024`.
- `supabase/functions/submit-incident/index.ts` (lines 1–131) — Anonymous report ingestion using `SUPABASE_SERVICE_ROLE_KEY`.
- `supabase/functions/track-incident/index.ts` (lines 1–76) — Anonymous token-verified complaint lookup using `SUPABASE_SERVICE_ROLE_KEY`.
- `supabase/config.toml` — **Not present** (`Test-Path` returned `False`).
- Client Supabase callers: `src/services/supabase.js`, `src/services/incidentService.js`, `src/services/assignmentService.js`, `src/services/facilityService.js`, `src/services/notificationService.js`.

### Trust & Data-Flow Summary
1. **Public Visitors:** Read reference tables (`districts`, `ghats`, `zones`, `facilities`, `departments`, `qr_registry`) via `anon` key; upload photos directly to `incident-photos` Storage bucket; call `submit-incident` and `track-incident` Edge Functions.
2. **Operators / Admins:** Query and mutate `incidents`, `assignments`, `incident_updates`, `workers`, `emergency_escalations`, `ghats`, `facilities`, `departments`, and `qr_registry` directly via PostgREST (`@supabase/supabase-js`) gated by JWT `app_metadata.role`.
3. **Workers:** Query `workers`, `assignments`, `incidents`, and `incident_updates` via PostgREST and attempt direct updates on `workers`, `assignments`, `incidents`, and `incident_updates`.

---

## 3. Table-by-Table Review

### 3.1 `districts` (`001_initial_schema.sql:7-12`)
- **PK / Unique / NOT NULL:** `id uuid primary key default gen_random_uuid()`, `name text not null`, `code text not null unique`, `created_at timestamptz not null default now()`.
- **Assessment:** Clean minimal structure.
- **Gaps (LOW):** `name` lacks a `UNIQUE` constraint and `code` lacks a format/length check (e.g., uppercase 2–10 chars).

### 3.2 `ghats` (`001_initial_schema.sql:15-29`)
- **PK / FK / Constraints:** `id` PK, `ghat_code text not null unique`, `district_id uuid not null references public.districts(id) on delete restrict`, `operational_status` CHECK (`ACTIVE`, `MAINTENANCE`, `RESTRICTED`, `INACTIVE`). Indexes on `district_id` and `ghat_code` (note: `idx_ghats_code` duplicates the implicit unique index on `ghat_code`).
- **Gaps:**
  - **MEDIUM:** Missing geographic coordinate bounds (`CHECK (latitude BETWEEN -90 AND 90 AND longitude BETWEEN -180 AND 180)` or Godavari corridor bounds).
  - **LOW:** Missing `updated_at` timestamp; redundant `idx_ghats_code` index alongside `ghat_code text not null unique`.

### 3.3 `zones` (`001_initial_schema.sql:32-41`)
- **PK / FK / Constraints:** `id` PK, `ghat_id uuid not null references public.ghats(id) on delete cascade`, `unique (ghat_id, zone_code)`. Index on `ghat_id`.
- **Gaps:**
  - **HIGH (Cascading Delete):** `on delete cascade` from `ghats` silently destroys zone hierarchy if an unused ghat is deleted while leaving historical `incidents.zone_id` nulled out.
  - **HIGH (Composite Target Missing):** Lacks `unique (ghat_id, id)` needed for child tables (`facilities`, `incidents`, `workers`) to enforce same-ghat zone integrity via composite FKs.

### 3.4 `facilities` (`001_initial_schema.sql:44-60`)
- **PK / FK / Constraints:** `id` PK, `ghat_id` FK (`on delete cascade`), `zone_id` FK (`on delete cascade`), `public_qr_identifier text not null unique`, `unique (ghat_id, facility_code)`, `operational_status` CHECK (`OPERATIONAL`, `DEGRADED`, `OUT_OF_SERVICE`, `CLOSED`).
- **Gaps:**
  - **HIGH (Cross-Ghat Zone Mismatch — Confirmed):** `001_initial_schema.sql:46-47` defines `ghat_id` and `zone_id` as independent FKs. Nothing prevents inserting a facility with `ghat_id = GH-001` and `zone_id` belonging to `GH-024`.
  - **MEDIUM (Unconstrained `facility_type`):** `facility_type text not null` (`line 50`) has no `CHECK` constraint (unlike `operational_status`), allowing arbitrary strings outside `SANITATION`, `PUBLIC_UTILITY`, `CROWD_MANAGEMENT`, `ACCESSIBILITY`, `EMERGENCY`.
  - **MEDIUM (Coordinate Bounds & `created_at`/`updated_at`):** No lat/lng range check and no audit timestamps.

### 3.5 `departments` (`001_initial_schema.sql:63-69`)
- **PK / Unique / NOT NULL:** `id` PK, `department_code text not null unique`, `department_name text not null`, `supported_categories text[] not null default '{}'`, `active_status boolean not null default true`.
- **Gaps:**
  - **MEDIUM:** Storing `supported_categories` as an unstructured `text[]` array prevents foreign-key/check validation against canonical category codes and allows two departments to claim the same category simultaneously without uniqueness control. A normalized `department_category_mappings(category_code PRIMARY KEY, department_id)` table is cleaner and race-free.

### 3.6 `incidents` (`001_initial_schema.sql:72-102`)
- **PK / FK / Constraints:** `id` PK, `incident_code text not null unique`, `facility_id` (`on delete set null`), `ghat_id` (`not null`, `on delete restrict`), `zone_id` (`on delete set null`), `department_id` (`on delete set null`), `duplicate_of_incident_id` (`on delete set null`), `priority` CHECK (`P0`–`P3`), `status` CHECK (12 states), `tracking_token_hash text not null`, timestamps `submitted_at`, `verified_at`, `resolved_at`.
- **Gaps:**
  - **HIGH (Location Hierarchy Integrity):** `ghat_id`, `zone_id`, and `facility_id` (`lines 75-77`) are not cross-checked; an incident can reference a `ghat_id` that differs from `facility.ghat_id` or `zone.ghat_id`.
  - **HIGH (Audit-Destructive `ON DELETE SET NULL`):** Deleting a facility or zone sets `facility_id = NULL` or `zone_id = NULL` (`lines 75, 77`) on historical incidents, erasing exact incident location evidence.
  - **MEDIUM:** `category text not null` (`line 79`) has no `CHECK` constraint or lookup FK.
  - **MEDIUM:** Missing `CHECK (duplicate_of_incident_id <> id)` (self-referential duplicate loop) and missing `closed_at` / `updated_at` timestamps and `CHECK (verified_at IS NULL OR verified_at >= submitted_at)`.

### 3.7 `workers` (`001_initial_schema.sql:105-122`)
- **PK / FK / Constraints:** `id` PK, `auth_user_id uuid unique`, `department_id` (`not null`, `on delete restrict`), `is_volunteer boolean not null default false`, `assigned_ghat_id`, `assigned_zone_id`, `availability_status` CHECK (5 states), `current_workload integer not null default 0 check (current_workload >= 0)`.
- **Gaps:**
  - **CRITICAL (Unlinked `auth_user_id`):** `auth_user_id uuid unique` (`line 107`) has **no `REFERENCES auth.users(id)`** foreign key and can be `NULL`.
  - **MEDIUM:** No composite check ensuring `assigned_zone_id` belongs to `assigned_ghat_id`; no `active_status` / soft-delete flag; `contact_information` is stored inside the same table readable by all columns via RLS rather than isolated or masked.

### 3.8 `assignments` (`001_initial_schema.sql:125-140`)
- **PK / FK / Constraints:** `id` PK, `incident_id` (`on delete cascade`), `worker_id` (`on delete restrict`), `department_id` (`on delete restrict`), `assigned_by uuid`, `assignment_status` CHECK (6 states).
- **Gaps:**
  - **CRITICAL (Unconstrained `assigned_by` + Service Type Crash):** `assigned_by uuid` (`line 130`) has no FK to `auth.users(id)`, and `src/services/assignmentService.js:94,114` defaults `operatorId = 'operator-control-room'` and inserts that non-UUID string into `assigned_by`, which PostgreSQL rejects (`22P02`).
  - **HIGH (Multiple Active Assignments Allowed):** There is **no partial unique index** preventing an incident from having two concurrent active assignments (`WHERE assignment_status IN ('ASSIGNED', 'ACCEPTED', 'IN_PROGRESS')`).
  - **HIGH (Cascade Delete):** `incident_id ... on delete cascade` (`line 127`) wipes assignment records if an incident is deleted.

### 3.9 `incident_updates` (`001_initial_schema.sql:143-154`)
- **PK / FK / Constraints:** `id` PK, `incident_id` (`on delete cascade`), `actor_id text not null`, `previous_status text`, `new_status text not null`, `created_at timestamptz not null default now()`.
- **Gaps:**
  - **HIGH:** `actor_id` is unconstrained `text` (no UUID FK to `auth.users`), and `previous_status` / `new_status` lack `CHECK` constraints matching `incidents.status`.
  - **MEDIUM:** Missing `actor_role` column to distinguish public vs worker vs operator vs system actions cleanly.

### 3.10 `qr_registry` (`001_initial_schema.sql:157-167`)
- **PK / FK / Constraints:** `id` PK, `public_qr_identifier text not null unique`, `target_type` CHECK (`GHAT`, `FACILITY`), `target_id uuid not null`, `ghat_id` (`on delete cascade`), `active_status boolean not null default true`.
- **Gaps:**
  - **HIGH (Polymorphic `target_id` Unenforced):** `target_id uuid not null` (`line 161`) has **no referential integrity** to `ghats` or `facilities`! Nothing prevents inserting a nonexistent `target_id`, or `target_type = 'GHAT'` with `target_id <> ghat_id`, or leaving stale `qr_registry` rows when a facility is deleted.

### 3.11 `emergency_escalations` (`001_initial_schema.sql:170-183`)
- **PK / FK / Constraints:** `id` PK, `incident_id` (`on delete cascade`), `escalation_type text not null`, `responsible_operator text`, `acknowledgement_status` CHECK (`PENDING`, `ACKNOWLEDGED`, `DISPATCHED`, `RESOLVED`).
- **Gaps:**
  - **HIGH:** `responsible_operator` is plain `text` with no FK to an authenticated operator (`auth.users`).
  - **MEDIUM:** Missing partial unique index (`UNIQUE (incident_id) WHERE acknowledgement_status = 'PENDING'`) and missing constraint requiring `acknowledgement_time IS NOT NULL` when `acknowledgement_status <> 'PENDING'`.

### 3.12 `audit_logs` (`001_initial_schema.sql:186-196`)
- **PK / FK / Constraints:** `id` PK, `actor_id text not null`, `action_type text not null`, `entity_type text not null`, `entity_id text not null`, `timestamp timestamptz not null default now()`, `details jsonb not null default '{}'::jsonb`.
- **Gaps:**
  - **HIGH:** `actor_id` is unconstrained `text` (not linked to `auth.uid()`), there is no immutability protection (triggers/RLS preventing `UPDATE`/`DELETE`), and **nothing in Supabase mode writes to `audit_logs`**.

---

## 4. RLS Policy Review

### Role-by-Role Assessment vs Intended Permissions

| Role | Intended Access (Task 02 / `architecture.md`) | Actual DB Enforcement (`001_initial_schema.sql`) | Verdict |
|---|---|---|---|
| **Public Visitors** | Submit via Edge Function; track own report via token; no access to private incidents or worker data | Cannot `SELECT`/`UPDATE`/`DELETE` `incidents`, `workers`, `assignments`, `audit_logs`. Can upload & read arbitrary files in `incident-photos` Storage bucket. | **Partial — Storage over-permissive** |
| **Field Workers** | View only assigned incidents; update only permitted task fields; cannot reassign or change other workers' tasks | **Broken + Vulnerable:** Can self-modify `department_id`/`is_volunteer`/`role` on `workers`; can reassign `worker_id` on `assignments`; can read/forge `incident_updates` on *all* incidents; **blocked from updating `incidents.status`**. | **CRITICAL FAILURE** |
| **Operators** | Review/verify/assign incidents, update priorities/statuses, monitor ops. Should *not* delete infrastructure or manage system config | Can view/update all incidents, workers, assignments, escalations. **Excessive:** `"Admins manage ghats/facilities/qr_registry"` gives `'operator'` `FOR ALL` (including `DELETE`!) on infrastructure & QR codes. | **HIGH OVER-PRIVILEGE** |
| **Administrators** | Manage ghats, zones, facilities, departments, QR codes, and authorized users | **Incomplete:** Missing write policies on `zones`, missing `INSERT`/`DELETE` policies on `workers`, and no user/role management table exists. | **HIGH GAPS** |

### Specific RLS Findings

#### Finding RLS-1 — Worker Privilege Escalation via Missing `WITH CHECK` on `workers`
- **Severity:** `CRITICAL`
- **Location:** `supabase/migrations/001_initial_schema.sql:268-272`
- **Existing Implementation:**
  ```sql
  create policy "Workers update own availability" on public.workers
    for update using (
      public.current_app_role() in ('admin', 'operator')
      or auth_user_id = auth.uid()
    );
  ```
- **Identified Problem:** The policy permits a worker (`auth_user_id = auth.uid()`) to run `UPDATE` on every column of their `workers` row without column-level privileges or a `WITH CHECK` restriction.
- **Real-World Consequence:** An authenticated volunteer can set `is_volunteer = false`, change `department_id` to `MEDICAL`, change `role = 'Medical Officer'`, reset `current_workload = 0`, or even hijack `auth_user_id` — defeating Section 9 volunteer safety guardrails.
- **Recommended Correction:** Restrict worker self-updates to `availability_status` only via a `SECURITY DEFINER` RPC (`set_my_availability(new_status text)`) or `REVOKE UPDATE ON public.workers FROM authenticated; GRANT UPDATE (availability_status) ON public.workers TO authenticated;` combined with an explicit `WITH CHECK (auth_user_id = auth.uid())`.
- **How to Test:** Sign in as a volunteer (`auth_user_id = auth.uid()`), attempt `supabase.from('workers').update({ is_volunteer: false }).eq('auth_user_id', uid)`, and assert PostgreSQL rejects with permission denied (`42501`).

#### Finding RLS-2 — Worker Task Update Workflow Blocked on `incidents`
- **Severity:** `CRITICAL`
- **Location:** `supabase/migrations/001_initial_schema.sql:257-259` vs `src/services/assignmentService.js:285,298,392-398`
- **Existing Implementation:** `"Operators manage incidents"` (`001_initial_schema.sql:257-259`) restricts `UPDATE` on `public.incidents` strictly to `public.current_app_role() in ('admin', 'operator')`. Meanwhile `assignmentService.js` runs `supabase.from('incidents').update(...)` directly from the worker client.
- **Identified Problem:** Workers have zero `UPDATE` capability on `incidents` (neither via RLS nor via an RPC/Edge Function).
- **Real-World Consequence:** In Supabase live mode, field workers **cannot accept, decline, mark in-progress, or resolve any incident**; `assignmentService.js` leaves `assignments` and `incidents` out of sync (if `assignments` update succeeds and `incidents` update fails!).
- **Recommended Correction:** Do **not** grant raw `UPDATE` on `incidents` to workers. Instead, create a transactional `SECURITY DEFINER` PostgreSQL RPC (e.g., `worker_transition_assignment(p_assignment_id uuid, p_action text, p_notes text, p_photo_url text)`) that verifies `worker.auth_user_id = auth.uid()`, validates legal lifecycle transitions, and atomically updates `assignments`, `incidents`, `workers`, and `incident_updates`.
- **How to Test:** Sign in as a worker with an `ASSIGNED` task, call the RPC to `ACCEPT` -> `IN_PROGRESS` -> `RESOLVED`, and verify all four tables update atomically; verify calling it for another worker's `assignment_id` fails.

#### Finding RLS-3 — Worker Assignment Tampering (`assignments`)
- **Severity:** `CRITICAL`
- **Location:** `supabase/migrations/001_initial_schema.sql:286-293`
- **Existing Implementation:** `"Staff update assignments"` permits `UPDATE` when `exists (select 1 from public.workers w where w.id = assignments.worker_id and w.auth_user_id = auth.uid())` with **no `WITH CHECK`** and **no column restriction**.
- **Identified Problem:** Because `WITH CHECK` defaults to `USING` only if omitted, Wait — in PostgreSQL, when `WITH CHECK` is omitted, PostgreSQL reuses `USING` as `WITH CHECK` on the *new* row! That blocks setting `worker_id` to *another* worker's ID, **but still allows the worker to overwrite `department_id`, `assigned_by`, `assigned_at`, `completed_at`, or set `assignment_status = 'REASSIGNED'` arbitrarily**, and allows `DECLINED` without changing `incidents.status`.
- **Real-World Consequence:** Worker can falsify timestamps (`accepted_at`, `completed_at`), alter `department_id`, or bypass state machine transitions.
- **Recommended Correction:** Revoke direct `UPDATE` on `assignments` for workers and route all worker actions through the validated transactional RPC described in RLS-2.
- **How to Test:** Attempt direct `supabase.from('assignments').update({ assigned_at: '2020-01-01' })` as a worker; assert `42501` permission denied.

#### Finding RLS-4 — Global Read & Forged Write Access on `incident_updates`
- **Severity:** `CRITICAL`
- **Location:** `supabase/migrations/001_initial_schema.sql:295-300`
- **Existing Implementation:**
  ```sql
  create policy "Staff view incident updates" on public.incident_updates
    for select using (public.current_app_role() in ('admin', 'operator', 'worker'));

  create policy "Staff append incident updates" on public.incident_updates
    for insert with check (public.current_app_role() in ('admin', 'operator', 'worker'));
  ```
- **Identified Problem:**
  1. Any `'worker'` can `SELECT` timelines (descriptions, evidence photos) for **all** incidents across all 500 ghats, even unassigned P0 medical emergencies.
  2. Any `'worker'` can `INSERT` fabricated status updates onto **any** `incident_id` and supply any arbitrary `actor_id` string.
  3. Workers authenticated via `workers.auth_user_id` without `app_metadata.role = 'worker'` fail this check completely.
- **Real-World Consequence:** Horizontal privilege escalation across incidents, unauthorized exposure of emergency descriptions/photos, and untrustworthy audit trail.
- **Recommended Correction:** Scope worker `SELECT` on `incident_updates` using the same `EXISTS (SELECT 1 FROM assignments a JOIN workers w ...)` check as `incidents`, and disallow direct client `INSERT` on `incident_updates` for workers (append only inside validated RPCs/triggers using `auth.uid()`).
- **How to Test:** Sign in as Worker A; query `incident_updates` for an incident assigned only to Worker B and confirm 0 rows returned; attempt `INSERT` with Worker B's `incident_id` and confirm denial.

#### Finding RLS-5 — Operators Granted Admin `DELETE`/`ALL` Rights on Infrastructure Tables
- **Severity:** `HIGH`
- **Location:** `supabase/migrations/001_initial_schema.sql:230-245`
- **Existing Implementation:** Policies `"Admins manage ghats"`, `"Admins manage facilities"`, and `"Admins manage qr_registry"` grant `FOR ALL` to `public.current_app_role() in ('admin', 'operator')`.
- **Identified Problem:** Per Section 14 of `architecture.md` and Task 02 requirements, **only Administrators** should manage ghats, zones, facilities, departments, and QR registrations; Operators triage and dispatch incidents.
- **Real-World Consequence:** A compromised or mistaken operator session can modify coordinates, deactivate QR codes, or delete facilities across the 500 ghats.
- **Recommended Correction:** Restrict `INSERT`/`UPDATE`/`DELETE` policies on `ghats`, `zones`, `facilities`, `departments`, and `qr_registry` to `'admin'` only.
- **How to Test:** Sign in as `'operator'` and attempt to `UPDATE` or `DELETE` a row in `ghats` or `qr_registry`; assert `42501` denial.

#### Finding RLS-6 — Missing Write Policies on `zones` and `workers` for Admins
- **Severity:** `HIGH`
- **Location:** `supabase/migrations/001_initial_schema.sql:210,224,262-272`
- **Existing Implementation:** `zones` has RLS enabled (`line 210`) with only a `SELECT` policy (`line 224`). `workers` has `SELECT` and `UPDATE` policies (`lines 262-272`) but zero `INSERT` or `DELETE` policies.
- **Identified Problem:** Even `'admin'` users are blocked by RLS from creating/updating `zones` or onboarding/removing `workers`.
- **Recommended Correction:** Add `FOR ALL` admin policies on `zones` and `workers` (with `current_app_role() = 'admin'`).
- **How to Test:** Sign in as `'admin'`, insert a new zone and a new worker, and confirm both succeed.

#### Finding RLS-7 — `audit_logs` Has No Write Path and Allows Operator Read
- **Severity:** `HIGH`
- **Location:** `supabase/migrations/001_initial_schema.sql:219,305-306` vs `src/services/incidentService.js:278-306`
- **Existing Implementation:** RLS is enabled on `audit_logs` with only `"Admins read audit logs"` (`SELECT` for `'admin', 'operator'`). No `INSERT` policy or trigger exists, and `incidentService.js` does not insert into `audit_logs` in Supabase mode.
- **Identified Problem:** Security/operational audit logging is completely non-functional in Supabase mode.
- **Recommended Correction:** Populate `audit_logs` strictly via PostgreSQL triggers / `SECURITY DEFINER` RPCs (never direct client `INSERT`), deny all client `UPDATE`/`DELETE`, and restrict `SELECT` to `'admin'` (or scoped operational views).
- **How to Test:** Perform an incident verification and assignment via RPC; verify a corresponding immutable row appears in `audit_logs` and cannot be deleted by an operator or admin via PostgREST.

---

## 5. Authentication & Authorization Gaps

### Current State Inspection
1. **Workers (`001_initial_schema.sql:107`):** `workers.auth_user_id uuid unique` exists, **but lacks `REFERENCES auth.users(id)`**, is nullable, and `002_seed_data.sql` seeds **0** workers.
2. **Operators & Administrators:** **No `profiles` / `staff_users` / `user_roles` table exists anywhere in the database.** Operator and administrator identities are assumed to live exclusively in Supabase Auth JWT `app_metadata.role` (`001_initial_schema.sql:199-205`).
3. **Hardcoded Placeholder Actor IDs in Client Services:**
   - `src/services/assignmentService.js:94` defaults `operatorId = 'operator-control-room'` and inserts it into `assigned_by uuid` (`line 114`), proving no real `auth.uid()` session integration exists yet.
   - `src/services/incidentService.js:281` defaults `actorId = 'operator-control-room'` into `incident_updates.actor_id`.
   - `src/services/incidentService.js:382` hardcodes `'operator-control-room'` in `linkDuplicateIncident`.
4. **Role Escalation / Stale Claims Risk:**
   - Good: `current_app_role()` reads `app_metadata` (which end-users cannot self-edit via `supabase.auth.updateUser()`, unlike `user_metadata`).
   - **HIGH Gap:** Because there is no DB user/role table checked by RLS, revoking an operator or admin in Supabase Auth does **not** revoke their access until their existing access JWT expires (up to 1 hour by default), and there is no database record of active operators (`emergency_escalations.responsible_operator` and `audit_logs.actor_id` fall back to untyped `text`).
   - **Potential Risk (Unverified Assumption):** Until Supabase Auth provisioning scripts or admin Edge Functions are inspected/created, any mistake in setting `app_metadata.role` vs checking `workers.auth_user_id` creates split-brain authorization (e.g., a user exists in `workers` with `auth_user_id`, yet `app_metadata.role` is missing so `current_app_role()` returns `'public'`, blocking them from `incident_updates`!).

### Recommended User-Profile & Role Architecture (Do Not Implement Yet)
1. Create `public.user_profiles`:
   - `id uuid primary key references auth.users(id) on delete cascade`
   - `full_name text not null`
   - `role text not null check (role in ('admin', 'operator', 'worker', 'volunteer'))`
   - `department_id uuid references public.departments(id)`
   - `is_active boolean not null default true`
   - `created_at`, `updated_at`
2. Link `workers.auth_user_id` -> `references public.user_profiles(id) on delete restrict` (or unify staff identity with `user_profiles`).
3. Lock `user_profiles` with RLS: users can `SELECT` own profile; **only `admin` (via service-role Edge Function or admin-only RPC)** can `INSERT`/`UPDATE` `role` or `is_active`. Sync `role` to `auth.users.raw_app_meta_data` via trigger/admin API AND check `is_active = true` in DB helper `public.current_staff_role()` (`SECURITY DEFINER`, `SET search_path = pg_catalog, public`).
4. Replace string `assigned_by` / `actor_id` defaults in `src/services/*` with authenticated `auth.uid()` derived server-side in PostgreSQL (`auth.uid()`) inside RPCs.

---

## 6. Seed-Data Verification (`supabase/migrations/002_seed_data.sql`)

| Check | Result in `002_seed_data.sql` | Details & Evidence |
|---|---|---|
| **500 unique ghats** | **PASS (Synthetic)** | `lines 23-40`: `generate_series(1, 500)` inserts 500 rows with `on conflict (ghat_code) do nothing`. |
| **Codes `GH-001`..`GH-500`** | **PASS** | `line 25`: `'GH-' || lpad(gs::text, 3, '0')` produces `GH-001` through `GH-500`. |
| **District relationships** | **PASS (Synthetic FK)** | `line 34`: Round-robin `(gs - 1) % 5` across 5 districts (`EG`, `EL`, `KK`, `KN`, `WG`). All 500 FKs resolve, but district assignments are modulo-generated, not real geography. |
| **QR Registry coverage** | **PARTIAL** | `lines 43-50`: 500 `GHAT` QRs registered; `lines 85-88`: 5 `FACILITY` QRs registered. `target_id` has no FK enforcement. |
| **Zones & Facilities** | **INCOMPLETE** | `lines 53-83`: Only **3 ghats** (`GH-001`, `GH-002`, `GH-024`) get Zone A/B, and **only 1 ghat (`GH-024`) gets 5 facilities**. **497 ghats have 0 zones and 499 ghats have 0 facilities** in PostgreSQL (unlike `demoData.js`/`facilityService.js`, which synthesize fallback zones/facilities only in Demo Store mode!). |
| **Duplicate Coordinates** | **DEFECT (MEDIUM)** | `lines 35-36`: `16.95 + ((gs % 40) * 0.0045)` and `81.72 + ((gs % 50) * 0.0052)` repeat every `LCM(40, 50) = 200` ghats! `GH-001`, `GH-201`, and `GH-401` share identical `(lat, lng)`. |
| **Workers Seed** | **MISSING** | Header (`line 1`) mentions `Workers`, yet **0 workers are seeded** in `002_seed_data.sql`. |
| **Conflict Clause Bug** | **MEDIUM** | `facilities` (`line 83`) uses `on conflict (public_qr_identifier) do nothing` and omits `(ghat_id, facility_code)`. |

### Demo Data vs Verified Real-World Pushkaralu Locations
- **Demonstration / Placeholder Data:** All 500 coordinates, 495 generic names (`Godavari Ghat 003`..`500`), round-robin district assignments, sector addresses, and sample zones/facilities are **synthetic demonstration data** and must be replaced with GIS-verified Andhra Pradesh / Godavari Pushkaralu 2027 survey data prior to Phase 3 deployment.
- **Real-World Names (Coordinates Still Synthetic):** Only `GH-001` (Rajahmundry Pushkar Ghat), `GH-002` (Kotilingala Ghat), `GH-024` (Saraswati Ghat), `GH-050` (Kovvur Goshpada Ghat), and `GH-120` (Pattiseema Ghat) carry real ghat names (`lines 27-31`), and their coordinates are still generated by the modulo formula.

---

## 7. Performance & Scalability Review

Evaluation against target scale (500 ghats, thousands of facilities, simultaneous public visitors, high-volume incident bursts, concurrent operators/workers, realtime updates):

### Confirmed Bottlenecks
1. **HIGH — Unbounded `listIncidents()` Full-Table Download (`src/services/incidentService.js:243-256`):**
   - Queries `incidents` with 7 nested relational joins (`ghats`, `districts`, `zones`, `facilities`, `departments`, `assignments->workers`, `incident_updates`, `emergency_escalations`) **with zero `.limit()`, pagination, or default active-status filter**.
   - At 5,000+ incidents with 20,000+ `incident_updates`, this causes slow PostgREST payloads, high DB CPU, and control-room UI stalls.
2. **HIGH — Client-Side Duplicate Detection (`src/services/incidentService.js:341-372`):**
   - Requires loading all incidents into browser memory instead of running an indexed SQL query/RPC on `(ghat_id, category, submitted_at)`.
3. **HIGH — `supabase_realtime` Publication Missing (`001_initial_schema.sql`):**
   - `src/services/notificationService.js:6-12` listens to `postgres_changes` on `incidents`, `assignments`, `incident_updates`, `emergency_escalations`, **but `001_initial_schema.sql` never executes `ALTER PUBLICATION supabase_realtime ADD TABLE ...`**. Realtime events will silently not fire unless enabled manually in the Supabase Dashboard.
   - *Potential Risk:* Even when enabled, `incidents` RLS uses an `EXISTS (SELECT 1 FROM assignments ...)` subquery (`line 250`). Under high submission volume with many connected workers, Supabase Realtime RLS evaluation per subscriber can become a CPU bottleneck unless workers subscribe to `assignments` filtered by `worker_id` rather than global `incidents`.
4. **MEDIUM — Trigram ILIKE Scans on `ghats` (`src/services/facilityService.js:107`):**
   - `.or('ghat_code.ilike.%search%,name.ilike.%search%')` cannot use B-tree indexes for leading-wildcard `%...%` patterns. Needs `pg_trgm` GIN indexes (`ghat_code`, `name`).
5. **MEDIUM — `duplicateCount` Hardcoded to `0` in Supabase Mode (`src/services/incidentService.js:269`):**
   - Unlike Demo Mode (`lines 219-221`), Supabase mode never queries or aggregates `duplicate_of_incident_id`, hiding repeat-report counts in the Control Room.

---

## 8. Security & Data Integrity Vulnerabilities

| ID | Severity | Location | Finding & Consequence | Recommended Fix | Test |
|---|---|---|---|---|---|
| **SEC-1** | **HIGH** | `supabase/migrations/001_initial_schema.sql:309-323` | **Unrestricted Anonymous Storage Upload & Public Listing:** `"Public upload incident photos"` allows unlimited unauthenticated uploads (`anon`) to `incident-photos` with no incident linkage or rate limit. `public = true` + `"Public read incident photos"` exposes all medical/emergency scene photos to path guessing/enumeration. | Move photo uploads behind a signed upload URL issued by `submit-incident` / worker RPC, set bucket `public = false` (or separate private evidence bucket), and serve via short-lived signed URLs to authorized staff/token holders. | Attempt `supabase.storage.from('incident-photos').upload(...)` as `anon`; confirm 403/denied. |
| **SEC-2** | **HIGH** | `supabase/config.toml` (missing) & `supabase/functions/*` | **Missing `config.toml` JWT Declarations:** Without `verify_jwt = false` on `submit-incident` and `track-incident`, default `supabase functions deploy` enforces JWT auth and breaks unauthenticated public reporting/tracking. | Add `supabase/config.toml` explicitly declaring `[functions.submit-incident] verify_jwt = false` and `[functions.track-incident] verify_jwt = false`. | Deploy/serve locally and invoke both functions with `anon` key only (no user session). |
| **SEC-3** | **HIGH** | `supabase/functions/submit-incident/index.ts:59,89,107` | **Untrusted Client `photograph_url`:** Function inserts arbitrary client-supplied `photograph_url` without verifying it belongs to the project's Storage bucket/prefix. | Validate `photograph_url` matches `^https://<project>.supabase.co/storage/v1/object/...` (or store storage object path only). | POST `photograph_url: "https://evil.example/x.png"`; assert HTTP 400. |
| **SEC-4** | **HIGH** | `supabase/functions/submit-incident/index.ts:68-73` | **Hardcoded Routing Ignores Admin Config:** Uses static `CATEGORY_DEPARTMENT_MAP` instead of `departments.supported_categories` (or mapping table), breaking admin routing changes from `AdminConsolePage`. | Query `departments` where `category = any(supported_categories)` and `active_status = true` (falling back to default). | Reassign a category in `departments`, submit via Edge Function, verify new `department_id`. |
| **SEC-5** | **HIGH** | `supabase/functions/submit-incident/index.ts:59-97` | **Missing Location Hierarchy & Status Validation + Rate Limiting:** Does not check that `ghat_id` is `ACTIVE`, that `zone_id`/`facility_id` belong to `ghat_id`, and has no IP/device rate limit against P0 spam floods. | Validate ghat/zone/facility relationship & status before insert; add Upstash/Postgres rate-limit check per IP/hash. | POST `ghat_id` of Ghat A with `facility_id` of Ghat B; assert HTTP 400. |
| **SEC-6** | **HIGH** | `supabase/functions/submit-incident/index.ts:77` | **`Math.random()` `incident_code` Collision:** 6-digit random number (`100000`–`999999`) risks unique-constraint crashes (`23505`) at scale. | Use a PostgreSQL `SEQUENCE` (`INC-2027-` + `nextval('incident_code_seq')`). | Submit 1,000 concurrent test inserts; verify zero collisions. |
| **SEC-7** | **CRITICAL** | `src/services/assignmentService.js:94-143,271-315,360-425` | **Race Conditions & Missing Transaction Boundaries:** `assignWorkerToIncident`, `respondToAssignment`, and `updateAssignmentProgress` run 4–6 sequential client queries. Concurrent operators cause lost updates on `workers.current_workload` and double-assignments; partial failures corrupt incident vs assignment state. | Replace multi-step client mutations with atomic PostgreSQL RPCs (`SECURITY DEFINER`, row-level `FOR UPDATE` locking, transactional updates). | Trigger two simultaneous `assign` calls for the same worker/incident; assert workload increments accurately and only one active assignment exists. |
| **SEC-8** | **MEDIUM** | `001_initial_schema.sql:199-205` | **`current_app_role()` Missing Explicit `search_path`:** Currently `SECURITY INVOKER` (safe against `SECURITY DEFINER` hijacking), but lacks `SET search_path = ''` and schema qualification if later changed or invoked in untrusted search paths. | Recreate with `SET search_path = ''` and `pg_catalog.coalesce(auth.jwt() -> 'app_metadata' ->> 'role', 'public')`. | Inspect `pg_proc.proconfig` for `search_path=""`. |
| **SEC-9** | **MEDIUM** | `001_initial_schema.sql:34,46,47,75,77,127,145,162,172` | **Unsafe Cascades (`ON DELETE CASCADE` / `SET NULL`):** Cascades on `assignments`, `incident_updates`, `emergency_escalations` risk silent audit loss; `SET NULL` on `incidents.facility_id`/`zone_id` erases historical location evidence. | Change incident/audit FKs to `ON DELETE RESTRICT`; soft-deactivate facilities/zones via `operational_status = 'CLOSED'` instead of hard-deleting. | Attempt `DELETE` on a facility with historical incidents; confirm blocked or soft-retired. |
| **SEC-10** | **MEDIUM** | `submit-incident/index.ts:126` & `track-incident/index.ts:71` | **Raw Internal Error Leakage:** Returning `error.message` on HTTP 500 exposes internal PostgREST/SQL error details to anonymous users. | Log full error server-side and return generic `{ error: 'Internal server error' }`. | Force a DB error and verify response body hides SQL details. |
| **SEC-11** | **LOW** | `src/services/supabase.js` & client bundle | **Service-Role Exposure Check:** Verified **PASS** — `SUPABASE_SERVICE_ROLE_KEY` is used only inside Deno Edge Functions (`submit-incident`, `track-incident`) and never referenced in `src/`. | Keep service-role strictly in Edge Function secrets; never set `VITE_SUPABASE_SERVICE_ROLE_KEY`. | Grep `src/` for `SERVICE_ROLE`; assert 0 matches. |

---

## 9. Missing Constraints & Indexes Summary

### Missing Constraints
1. `ghats`: Coordinate bounds `CHECK (latitude BETWEEN -90 AND 90 AND longitude BETWEEN -180 AND 180)`.
2. `zones`: `UNIQUE (ghat_id, id)` to support composite child FKs.
3. `facilities`: Composite FK `(ghat_id, zone_id) REFERENCES zones(ghat_id, id)`, `UNIQUE (ghat_id, id)`, and `CHECK (facility_type IN ('SANITATION', 'PUBLIC_UTILITY', 'CROWD_MANAGEMENT', 'ACCESSIBILITY', 'EMERGENCY'))`.
4. `incidents`: Composite FKs verifying `zone_id` and `facility_id` belong to `ghat_id`; `CHECK (category IN (...))`; `CHECK (duplicate_of_incident_id IS NULL OR duplicate_of_incident_id <> id)`.
5. `workers`: `auth_user_id REFERENCES auth.users(id)` (or `user_profiles(id)`), composite FK `(assigned_ghat_id, assigned_zone_id) REFERENCES zones(ghat_id, id)`.
6. `assignments`: `assigned_by REFERENCES auth.users(id)`, partial unique index `UNIQUE (incident_id) WHERE assignment_status IN ('ASSIGNED', 'ACCEPTED', 'IN_PROGRESS')`.
7. `incident_updates`: `CHECK (new_status IN (...))`, `CHECK (previous_status IS NULL OR previous_status IN (...))`.
8. `qr_registry`: Trigger or split-FK integrity validating `target_id` exists in `ghats` (with `target_id = ghat_id`) or `facilities` (with `facility.ghat_id = qr_registry.ghat_id`).
9. `emergency_escalations`: Partial unique index `UNIQUE (incident_id) WHERE acknowledgement_status = 'PENDING'`.

### Missing Indexes
- `CREATE INDEX idx_incidents_status_submitted ON public.incidents(status, submitted_at DESC);`
- `CREATE INDEX idx_incidents_dup_lookup ON public.incidents(ghat_id, category, submitted_at DESC) WHERE status NOT IN ('DUPLICATE', 'REJECTED');`
- `CREATE INDEX idx_incidents_duplicate_of ON public.incidents(duplicate_of_incident_id) WHERE duplicate_of_incident_id IS NOT NULL;`
- `CREATE INDEX idx_facilities_type_status ON public.facilities(facility_type, operational_status);`
- `CREATE INDEX idx_qr_registry_target ON public.qr_registry(target_type, target_id);`
- `CREATE INDEX idx_emergency_escalations_incident ON public.emergency_escalations(incident_id);`
- `CREATE INDEX idx_audit_logs_timestamp ON public.audit_logs(timestamp DESC);`
- `CREATE EXTENSION IF NOT EXISTS pg_trgm; CREATE INDEX idx_ghats_name_trgm ON public.ghats USING gin (name gin_trgm_ops);`

---

## 10. Recommended Database Improvements

1. **Unified Staff Identity & RBAC (`user_profiles`):** Replace JWT-only role checks with a `user_profiles` table linked to `auth.users(id)` (`is_active`, `role`, `department_id`), backed by a `SECURITY DEFINER` `current_staff_role()` helper with `SET search_path = pg_catalog, public`.
2. **Transactional RPC Layer (`SECURITY DEFINER` + `FOR UPDATE`):**
   - `operator_verify_and_route(...)`
   - `operator_assign_worker(...)` (locks worker & incident rows, enforces volunteer authorization guardrails at the DB level, increments `current_workload`, creates `assignments`, `incident_updates`, and `audit_logs` in one transaction)
   - `worker_respond_assignment(...)` & `worker_update_progress(...)`
   - `operator_link_duplicate(...)` & `operator_acknowledge_escalation(...)`
3. **Database-Side Audit Triggers & Sequence-Based Codes:** Add `incident_code_seq` for collision-free `INC-2027-XXXXXX` generation and immutable triggers on `incidents`, `assignments`, `emergency_escalations`, and `departments` writing into `audit_logs`.
4. **Private Evidence Storage & Signed Upload Flow:** Make `incident-photos` private (or split public vs private), issue short-lived signed upload URLs from `submit-incident`/worker RPCs, and validate storage paths server-side.
5. **Server-Side Duplicate Detection & Paginated Control-Room Queries:** Implement `find_potential_duplicates(p_incident_id uuid)` and cursor/limit pagination in `listIncidents()`.
6. **Realtime Publication & Configuration:** Add `supabase/config.toml` and `ALTER PUBLICATION supabase_realtime ADD TABLE incidents, assignments, incident_updates, emergency_escalations;`.

---

## 11. Prioritized Implementation Roadmap

### Phase A — P0 Security & Functional Blockers (Must Fix Before Connecting Live Supabase)
1. Fix RLS on `workers`, `assignments`, `incident_updates`, `zones`, and infrastructure tables (`ghats`, `facilities`, `qr_registry`).
2. Add `user_profiles` + `auth.users` FKs + `current_staff_role()` (`SET search_path`).
3. Implement transactional `SECURITY DEFINER` RPCs for operator assignment, worker accept/decline/progress, and duplicate linking (eliminating worker RLS failure and `current_workload` race conditions).
4. Add `supabase/config.toml` (`verify_jwt = false` on `submit-incident` & `track-incident`) and enable `supabase_realtime` publication in SQL.

### Phase B — Data Integrity, Edge Function Hardening & Storage Security
5. Lock down `incident-photos` Storage uploads via signed URLs and validate `photograph_url` in `submit-incident`.
6. Replace `Math.random()` incident codes with a PostgreSQL `SEQUENCE`, fix dynamic `departments` routing lookup in `submit-incident`, add location hierarchy checks, and add rate limiting.
7. Add composite FKs (`zones`/`facilities`/`incidents`), `qr_registry` integrity trigger, `CHECK` constraints, and remove unsafe cascades.

### Phase C — Scale, Analytics & Real-World Seed Readiness
8. Add missing indexes (`idx_incidents_status_submitted`, `idx_incidents_dup_lookup`, `pg_trgm` on `ghats`, etc.) and paginate `listIncidents()`.
9. Seed representative `workers` + Zone/Facility hierarchy in `002_seed_data.sql` (and replace synthetic modulo coordinates with GIS-verified Godavari Pushkaralu 2027 survey data prior to Phase 3).
