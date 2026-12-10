-- Pushkaralu Connect — Initial Seed Data (Districts, Departments, Featured Ghats, Zones, Facilities, QR Registry, Workers)

insert into public.districts (name, code) values
  ('East Godavari', 'EG'),
  ('West Godavari', 'WG'),
  ('Konaseema', 'KN'),
  ('Kakinada', 'KK'),
  ('Eluru', 'EL')
on conflict (code) do nothing;

insert into public.departments (department_code, department_name, supported_categories) values
  ('SANITATION', 'Sanitation Department', array['TOILET_CLEANING', 'TOILET_OVERFLOW']),
  ('WASTE', 'Waste-Management Team', array['GARBAGE_ACCUMULATION']),
  ('WATER', 'Water-Supply Department', array['DRINKING_WATER_SHORTAGE', 'WATER_LEAKAGE']),
  ('FOOD', 'Food & Distribution Team', array['FOOD_DISTRIBUTION_ISSUE']),
  ('CROWD', 'Crowd-Management / Infrastructure Team', array['BARRICADE_DAMAGE', 'BLOCKED_ENTRY_EXIT']),
  ('MAINTENANCE', 'Repair & Maintenance Team', array['GENERAL_INFRASTRUCTURE', 'OTHER']),
  ('ACCESSIBILITY', 'Accessibility Assistance Team', array['ACCESSIBILITY_ASSISTANCE', 'WHEELCHAIR_ASSISTANCE']),
  ('MEDICAL', 'Authorized Medical Response Team', array['STRETCHER_ASSISTANCE', 'MEDICAL_ASSISTANCE', 'AMBULANCE_ASSISTANCE'])
on conflict (department_code) do nothing;

-- Seed 500 Ghats (GH-001 through GH-500) along the Godavari river corridor
insert into public.ghats (ghat_code, name, district_id, latitude, longitude, address, operational_status)
select
  'GH-' || lpad(gs::text, 3, '0') as ghat_code,
  case
    when gs = 1 then 'Rajahmundry Pushkar Ghat (Main)'
    when gs = 2 then 'Kotilingala Ghat'
    when gs = 24 then 'Saraswati Ghat (GH-024)'
    when gs = 50 then 'Kovvur Goshpada Ghat'
    when gs = 120 then 'Pattiseema Ghat'
    else 'Godavari Ghat ' || lpad(gs::text, 3, '0')
  end as name,
  (select id from public.districts order by code limit 1 offset ((gs - 1) % 5)),
  16.95 + ((gs % 40) * 0.0045),
  81.72 + ((gs % 50) * 0.0052),
  'Godavari Riverfront Sector ' || ((gs - 1) / 25 + 1),
  'ACTIVE'
from generate_series(1, 500) as gs
on conflict (ghat_code) do nothing;

-- Register Ghat-level QR entries for all 500 ghats
insert into public.qr_registry (public_qr_identifier, target_type, target_id, ghat_id)
select
  g.ghat_code,
  'GHAT',
  g.id,
  g.id
from public.ghats g
on conflict (public_qr_identifier) do nothing;

-- Seed detailed Zones & Facilities for featured demonstration ghats (GH-001, GH-002, GH-024)
with target_ghats as (
  select id, ghat_code, latitude, longitude from public.ghats where ghat_code in ('GH-001', 'GH-002', 'GH-024')
)
insert into public.zones (ghat_id, zone_code, name, description)
select id, z.zone_code, z.name, z.description
from target_ghats
cross join (
  values
    ('ZONE-A', 'Zone A — Main Bathing & Entry Corridor', 'Primary pilgrim bathing steps, washrooms, and drinking water.'),
    ('ZONE-B', 'Zone B — Exit & Utility Plaza', 'Exit gates, waste collection, and emergency access lane.')
) as z(zone_code, name, description)
on conflict (ghat_id, zone_code) do nothing;

-- Seed sample facilities on GH-024 (matching architecture.md Section 3.1)
with gh24 as (
  select g.id as ghat_id, g.latitude, g.longitude,
    (select id from public.zones where ghat_id = g.id and zone_code = 'ZONE-A') as zone_a,
    (select id from public.zones where ghat_id = g.id and zone_code = 'ZONE-B') as zone_b
  from public.ghats g where g.ghat_code = 'GH-024'
)
insert into public.facilities (ghat_id, zone_id, facility_code, facility_name, facility_type, latitude, longitude, public_qr_identifier)
select ghat_id, zone_a, 'FAC-WR01', 'Washroom 01', 'SANITATION', latitude + 0.0004, longitude + 0.0003, 'QR-GH024-ZA-WR01' from gh24
union all
select ghat_id, zone_a, 'FAC-DW01', 'Drinking-Water Station 01', 'PUBLIC_UTILITY', latitude + 0.0006, longitude + 0.0001, 'QR-GH024-ZA-DW01' from gh24
union all
select ghat_id, zone_a, 'FAC-BG01', 'Barricade Gate 01', 'CROWD_MANAGEMENT', latitude - 0.0003, longitude + 0.0005, 'QR-GH024-ZA-BG01' from gh24
union all
select ghat_id, zone_a, 'FAC-MED01', 'Medical Assistance Point', 'EMERGENCY', latitude + 0.0002, longitude - 0.0004, 'QR-GH024-ZA-MED01' from gh24
union all
select ghat_id, zone_b, 'FAC-MT02', 'Mobile Toilet 02', 'SANITATION', latitude - 0.0005, longitude - 0.0002, 'QR-GH024-ZB-MT02' from gh24
on conflict (public_qr_identifier) do nothing;

insert into public.qr_registry (public_qr_identifier, target_type, target_id, ghat_id)
select public_qr_identifier, 'FACILITY', id, ghat_id
from public.facilities
on conflict (public_qr_identifier) do nothing;
