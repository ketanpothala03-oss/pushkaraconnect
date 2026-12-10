const DISTRICTS = [
  { id: 'dist-eg', name: 'East Godavari', code: 'EG' },
  { id: 'dist-wg', name: 'West Godavari', code: 'WG' },
  { id: 'dist-kn', name: 'Konaseema', code: 'KN' },
  { id: 'dist-kk', name: 'Kakinada', code: 'KK' },
  { id: 'dist-el', name: 'Eluru', code: 'EL' },
];

const FEATURED_GHAT_NAMES = {
  1: 'Rajahmundry Pushkar Ghat (Main)',
  2: 'Kotilingala Ghat',
  3: 'Markandeya Ghat',
  4: 'Gowthami Ghat',
  24: 'Saraswati Ghat (GH-024)',
  50: 'Kovvur Goshpada Ghat',
  120: 'Pattiseema Devastanam Ghat',
  200: 'Narasapuram Vasishta Ghat',
  310: 'Antarvedi Sangam Ghat',
  500: 'Yanam Godavari Point Ghat',
};

const DEPARTMENTS = [
  {
    id: 'dept-sanitation',
    department_code: 'SANITATION',
    department_name: 'Sanitation Department',
    supported_categories: ['TOILET_CLEANING', 'TOILET_OVERFLOW'],
    active_status: true,
  },
  {
    id: 'dept-waste',
    department_code: 'WASTE',
    department_name: 'Waste-Management Team',
    supported_categories: ['GARBAGE_ACCUMULATION'],
    active_status: true,
  },
  {
    id: 'dept-water',
    department_code: 'WATER',
    department_name: 'Water-Supply Department',
    supported_categories: ['DRINKING_WATER_SHORTAGE', 'WATER_LEAKAGE'],
    active_status: true,
  },
  {
    id: 'dept-food',
    department_code: 'FOOD',
    department_name: 'Food & Distribution Team',
    supported_categories: ['FOOD_DISTRIBUTION_ISSUE'],
    active_status: true,
  },
  {
    id: 'dept-crowd',
    department_code: 'CROWD',
    department_name: 'Crowd-Management / Infrastructure Team',
    supported_categories: ['BARRICADE_DAMAGE', 'BLOCKED_ENTRY_EXIT'],
    active_status: true,
  },
  {
    id: 'dept-maintenance',
    department_code: 'MAINTENANCE',
    department_name: 'Repair & Maintenance Team',
    supported_categories: ['GENERAL_INFRASTRUCTURE', 'OTHER'],
    active_status: true,
  },
  {
    id: 'dept-accessibility',
    department_code: 'ACCESSIBILITY',
    department_name: 'Accessibility Assistance Team',
    supported_categories: ['ACCESSIBILITY_ASSISTANCE', 'WHEELCHAIR_ASSISTANCE'],
    active_status: true,
  },
  {
    id: 'dept-medical',
    department_code: 'MEDICAL',
    department_name: 'Authorized Medical Response Team',
    supported_categories: ['STRETCHER_ASSISTANCE', 'MEDICAL_ASSISTANCE', 'AMBULANCE_ASSISTANCE'],
    active_status: true,
  },
];

function buildGhats500() {
  const ghats = [];
  for (let i = 1; i <= 500; i += 1) {
    const num = String(i).padStart(3, '0');
    const code = `GH-${num}`;
    const district = DISTRICTS[(i - 1) % DISTRICTS.length];
    const lat = Number((16.952 + (i % 35) * 0.0042 + Math.floor(i / 100) * 0.011).toFixed(6));
    const lng = Number((81.724 + (i % 45) * 0.0048 - Math.floor(i / 150) * 0.012).toFixed(6));

    ghats.push({
      id: `ghat-${num}`,
      ghat_code: code,
      name: FEATURED_GHAT_NAMES[i] || `Godavari Ghat ${num}`,
      district_id: district.id,
      latitude: lat,
      longitude: lng,
      address: `${district.name} Riverfront Sector ${Math.ceil(i / 25)}`,
      operational_status: i === 412 ? 'MAINTENANCE' : 'ACTIVE',
      created_at: '2026-12-01T06:00:00.000Z',
    });
  }
  return ghats;
}

function buildZonesAndFacilities(ghats) {
  const zones = [];
  const facilities = [];
  const qrRegistry = [];

  for (const ghat of ghats) {
    qrRegistry.push({
      id: `qr-${ghat.ghat_code}`,
      public_qr_identifier: ghat.ghat_code,
      target_type: 'GHAT',
      target_id: ghat.id,
      ghat_id: ghat.id,
      active_status: true,
      created_at: ghat.created_at,
    });

    const isDetailed = ['GH-001', 'GH-002', 'GH-024', 'GH-050', 'GH-120'].includes(ghat.ghat_code);
    if (!isDetailed) continue;

    const zoneA = {
      id: `${ghat.id}-za`,
      ghat_id: ghat.id,
      zone_code: 'ZONE-A',
      name: 'Zone A — Main Bathing & Pilgrim Corridor',
      description: 'Primary bathing steps, washrooms, drinking water, and medical booth.',
    };
    const zoneB = {
      id: `${ghat.id}-zb`,
      ghat_id: ghat.id,
      zone_code: 'ZONE-B',
      name: 'Zone B — Exit Gates & Utility Plaza',
      description: 'Exit corridor, mobile toilets, waste collection, and emergency lane.',
    };
    zones.push(zoneA, zoneB);

    const compactCode = ghat.ghat_code.replace('-', '');
    const specs = [
      { zone: zoneA, code: 'WR01', name: 'Washroom 01', type: 'SANITATION', dLat: 0.0004, dLng: 0.0003 },
      { zone: zoneA, code: 'WR02', name: 'Accessible Washroom 02', type: 'SANITATION', dLat: 0.0005, dLng: -0.0002 },
      { zone: zoneA, code: 'DW01', name: 'Drinking-Water Station 01', type: 'PUBLIC_UTILITY', dLat: 0.0006, dLng: 0.0001 },
      { zone: zoneA, code: 'BG01', name: 'Barricade Gate 01', type: 'CROWD_MANAGEMENT', dLat: -0.0003, dLng: 0.0005 },
      { zone: zoneA, code: 'ACC01', name: 'Accessibility Assistance Point', type: 'ACCESSIBILITY', dLat: -0.0001, dLng: -0.0004 },
      { zone: zoneA, code: 'MED01', name: 'Medical Assistance Point', type: 'EMERGENCY', dLat: 0.0002, dLng: -0.0004 },
      { zone: zoneB, code: 'MT02', name: 'Mobile Toilet 02', type: 'SANITATION', dLat: -0.0005, dLng: -0.0002 },
      { zone: zoneB, code: 'GC02', name: 'Garbage Collection Point 02', type: 'SANITATION', dLat: -0.0006, dLng: 0.0003 },
      { zone: zoneB, code: 'EG02', name: 'Entry / Exit Gate 02', type: 'CROWD_MANAGEMENT', dLat: 0.0001, dLng: 0.0007 },
    ];

    for (const s of specs) {
      const facId = `${ghat.id}-${s.code.toLowerCase()}`;
      const qrId = `QR-${compactCode}-${s.zone.zone_code === 'ZONE-A' ? 'ZA' : 'ZB'}-${s.code}`;
      facilities.push({
        id: facId,
        ghat_id: ghat.id,
        zone_id: s.zone.id,
        facility_code: `FAC-${s.code}`,
        facility_name: s.name,
        facility_type: s.type,
        latitude: Number((ghat.latitude + s.dLat).toFixed(6)),
        longitude: Number((ghat.longitude + s.dLng).toFixed(6)),
        public_qr_identifier: qrId,
        operational_status: 'OPERATIONAL',
      });
      qrRegistry.push({
        id: `qr-${facId}`,
        public_qr_identifier: qrId,
        target_type: 'FACILITY',
        target_id: facId,
        ghat_id: ghat.id,
        active_status: true,
        created_at: ghat.created_at,
      });
    }
  }

  return { zones, facilities, qrRegistry };
}

const WORKERS = [
  {
    id: 'wrk-01',
    name: 'Dr. Kavitha Rao',
    department_id: 'dept-medical',
    role: 'Medical Officer',
    is_volunteer: false,
    skills: ['EMERGENCY_TRIAGE', 'FIRST_AID', 'STRETCHER_COORDINATION'],
    assigned_ghat_id: 'ghat-001',
    assigned_zone_id: 'ghat-001-za',
    shift: 'SHIFT_A (06:00-14:00)',
    availability_status: 'AVAILABLE',
    current_workload: 0,
    contact_information: '+91-94401-10101',
  },
  {
    id: 'wrk-02',
    name: 'Suresh Babu N.',
    department_id: 'dept-medical',
    role: 'EMT / Stretcher Lead',
    is_volunteer: false,
    skills: ['STRETCHER_COORDINATION', 'AMBULANCE_ESCORT'],
    assigned_ghat_id: 'ghat-024',
    assigned_zone_id: 'ghat-024-za',
    shift: 'SHIFT_A (06:00-14:00)',
    availability_status: 'ASSIGNED',
    current_workload: 1,
    contact_information: '+91-94401-10102',
  },
  {
    id: 'wrk-03',
    name: 'Ramesh Varma',
    department_id: 'dept-water',
    role: 'Water Tanker & Pipeline Tech',
    is_volunteer: false,
    skills: ['WATER_REFILL', 'PIPELINE_REPAIR'],
    assigned_ghat_id: 'ghat-024',
    assigned_zone_id: 'ghat-024-za',
    shift: 'SHIFT_A (06:00-14:00)',
    availability_status: 'AVAILABLE',
    current_workload: 0,
    contact_information: '+91-94401-10201',
  },
  {
    id: 'wrk-04',
    name: 'Lakshmi Narayana',
    department_id: 'dept-sanitation',
    role: 'Sanitation Supervisor',
    is_volunteer: false,
    skills: ['TOILET_CLEANING', 'PLUMBING_FIRST_RESPONSE'],
    assigned_ghat_id: 'ghat-024',
    assigned_zone_id: 'ghat-024-zb',
    shift: 'SHIFT_A (06:00-14:00)',
    availability_status: 'WORKING',
    current_workload: 1,
    contact_information: '+91-94401-10301',
  },
  {
    id: 'wrk-05',
    name: 'Anitha Kumari',
    department_id: 'dept-sanitation',
    role: 'Sanitation Worker',
    is_volunteer: false,
    skills: ['TOILET_CLEANING', 'HYGIENE_REFILL'],
    assigned_ghat_id: 'ghat-001',
    assigned_zone_id: 'ghat-001-za',
    shift: 'SHIFT_A (06:00-14:00)',
    availability_status: 'AVAILABLE',
    current_workload: 0,
    contact_information: '+91-94401-10302',
  },
  {
    id: 'wrk-06',
    name: 'Prakash Reddy',
    department_id: 'dept-crowd',
    role: 'Crowd-Management Marshal',
    is_volunteer: false,
    skills: ['BARRICADE_REPAIR', 'GATE_CLEARANCE'],
    assigned_ghat_id: 'ghat-001',
    assigned_zone_id: 'ghat-001-zb',
    shift: 'SHIFT_A (06:00-14:00)',
    availability_status: 'AVAILABLE',
    current_workload: 0,
    contact_information: '+91-94401-10401',
  },
  {
    id: 'wrk-07',
    name: 'Srikanth Goud',
    department_id: 'dept-waste',
    role: 'Waste Collection Crew Lead',
    is_volunteer: false,
    skills: ['WASTE_CLEARANCE', 'BIN_SWAP'],
    assigned_ghat_id: 'ghat-024',
    assigned_zone_id: 'ghat-024-zb',
    shift: 'SHIFT_A (06:00-14:00)',
    availability_status: 'AVAILABLE',
    current_workload: 0,
    contact_information: '+91-94401-10501',
  },
  {
    id: 'wrk-08',
    name: 'Padmavathi Devi (Volunteer)',
    department_id: 'dept-accessibility',
    role: 'Accessibility Volunteer',
    is_volunteer: true,
    skills: ['WHEELCHAIR_ASSIST', 'ELDERLY_GUIDANCE'],
    assigned_ghat_id: 'ghat-024',
    assigned_zone_id: 'ghat-024-za',
    shift: 'SHIFT_A (06:00-14:00)',
    availability_status: 'AVAILABLE',
    current_workload: 0,
    contact_information: '+91-94401-10601',
  },
  {
    id: 'wrk-09',
    name: 'Harish Chandra',
    department_id: 'dept-maintenance',
    role: 'Electrical & Structural Tech',
    is_volunteer: false,
    skills: ['ELECTRICAL_REPAIR', 'LIGHTING', 'BARRICADE_WELDING'],
    assigned_ghat_id: 'ghat-002',
    assigned_zone_id: 'ghat-002-za',
    shift: 'SHIFT_A (06:00-14:00)',
    availability_status: 'AVAILABLE',
    current_workload: 0,
    contact_information: '+91-94401-10701',
  },
  {
    id: 'wrk-10',
    name: 'Meena S. (Volunteer)',
    department_id: 'dept-food',
    role: 'Annadanam Distribution Volunteer',
    is_volunteer: true,
    skills: ['FOOD_QUEUE_SUPPORT', 'WATER_DISTRIBUTION'],
    assigned_ghat_id: 'ghat-001',
    assigned_zone_id: 'ghat-001-zb',
    shift: 'SHIFT_A (06:00-14:00)',
    availability_status: 'AVAILABLE',
    current_workload: 0,
    contact_information: '+91-94401-10801',
  },
];

// Deterministic SHA-256 hex hashes for pre-seeded demo tokens so /track works immediately
// Demo token for INC-2027-100001 -> "DEMO-TOKEN-01"
// Demo token for INC-2027-100002 -> "DEMO-TOKEN-02"
// Demo token for INC-2027-100003 -> "DEMO-TOKEN-03"
export function buildInitialDemoState() {
  const ghats = buildGhats500();
  const { zones, facilities, qrRegistry } = buildZonesAndFacilities(ghats);

  const now = Date.now();
  const minsAgo = (m) => new Date(now - m * 60 * 1000).toISOString();

  const incidents = [
    {
      id: 'inc-demo-1',
      incident_code: 'INC-2027-100001',
      ghat_id: 'ghat-024',
      zone_id: 'ghat-024-za',
      facility_id: 'ghat-024-med01',
      department_id: 'dept-medical',
      category: 'STRETCHER_ASSISTANCE',
      description: 'Elderly pilgrim experienced heat exhaustion near Zone A bathing steps; needs stretcher transfer to Medical Point.',
      photograph_url: null,
      priority: 'P0',
      status: 'ASSIGNED',
      tracking_token_plain_demo: 'DEMO-TOKEN-01',
      tracking_token_hash: '',
      duplicate_of_incident_id: null,
      reporter_latitude: 17.0488,
      reporter_longitude: 81.8392,
      submitted_at: minsAgo(18),
      verified_at: minsAgo(15),
      resolved_at: null,
    },
    {
      id: 'inc-demo-2',
      incident_code: 'INC-2027-100002',
      ghat_id: 'ghat-024',
      zone_id: 'ghat-024-za',
      facility_id: 'ghat-024-dw01',
      department_id: 'dept-water',
      category: 'DRINKING_WATER_SHORTAGE',
      description: 'Drinking-water dispenser tank at Zone A Station 01 is empty and queue is building up.',
      photograph_url: null,
      priority: 'P2',
      status: 'NEW',
      tracking_token_plain_demo: 'DEMO-TOKEN-02',
      tracking_token_hash: '',
      duplicate_of_incident_id: null,
      reporter_latitude: 17.0494,
      reporter_longitude: 81.8397,
      submitted_at: minsAgo(9),
      verified_at: null,
      resolved_at: null,
    },
    {
      id: 'inc-demo-3',
      incident_code: 'INC-2027-100003',
      ghat_id: 'ghat-001',
      zone_id: 'ghat-001-zb',
      facility_id: 'ghat-001-eg02',
      department_id: 'dept-crowd',
      category: 'BLOCKED_ENTRY_EXIT',
      description: 'Exit Gate 02 corridor partially blocked by fallen temporary railing and parked supply cart.',
      photograph_url: null,
      priority: 'P1',
      status: 'VERIFIED',
      tracking_token_plain_demo: 'DEMO-TOKEN-03',
      tracking_token_hash: '',
      duplicate_of_incident_id: null,
      reporter_latitude: 16.9563,
      reporter_longitude: 81.7295,
      submitted_at: minsAgo(26),
      verified_at: minsAgo(20),
      resolved_at: null,
    },
    {
      id: 'inc-demo-4',
      incident_code: 'INC-2027-100004',
      ghat_id: 'ghat-024',
      zone_id: 'ghat-024-zb',
      facility_id: 'ghat-024-mt02',
      department_id: 'dept-sanitation',
      category: 'TOILET_OVERFLOW',
      description: 'Mobile Toilet 02 drain clogged and water spilling near Zone B path.',
      photograph_url: null,
      priority: 'P1',
      status: 'IN_PROGRESS',
      tracking_token_plain_demo: 'DEMO-TOKEN-04',
      tracking_token_hash: '',
      duplicate_of_incident_id: null,
      reporter_latitude: 17.0481,
      reporter_longitude: 81.839,
      submitted_at: minsAgo(45),
      verified_at: minsAgo(40),
      resolved_at: null,
    },
    {
      id: 'inc-demo-5',
      incident_code: 'INC-2027-100005',
      ghat_id: 'ghat-002',
      zone_id: 'ghat-002-za',
      facility_id: 'ghat-002-wr01',
      department_id: 'dept-sanitation',
      category: 'TOILET_CLEANING',
      description: 'Washroom 01 needs urgent mopping and soap refill.',
      photograph_url: null,
      priority: 'P3',
      status: 'RESOLVED',
      tracking_token_plain_demo: 'DEMO-TOKEN-05',
      tracking_token_hash: '',
      duplicate_of_incident_id: null,
      reporter_latitude: 16.9608,
      reporter_longitude: 81.7339,
      submitted_at: minsAgo(90),
      verified_at: minsAgo(84),
      resolved_at: minsAgo(35),
    },
  ];

  const assignments = [
    {
      id: 'asg-demo-1',
      incident_id: 'inc-demo-1',
      worker_id: 'wrk-02',
      department_id: 'dept-medical',
      assigned_by: 'operator-control-room',
      assigned_at: minsAgo(14),
      accepted_at: null,
      completed_at: null,
      assignment_status: 'ASSIGNED',
      decline_reason: null,
    },
    {
      id: 'asg-demo-4',
      incident_id: 'inc-demo-4',
      worker_id: 'wrk-04',
      department_id: 'dept-sanitation',
      assigned_by: 'operator-control-room',
      assigned_at: minsAgo(38),
      accepted_at: minsAgo(36),
      completed_at: null,
      assignment_status: 'IN_PROGRESS',
      decline_reason: null,
    },
  ];

  const incidentUpdates = [
    {
      id: 'upd-1',
      incident_id: 'inc-demo-1',
      actor_id: 'public-visitor',
      previous_status: null,
      new_status: 'NEW',
      update_description: 'Submitted via QR code at Saraswati Ghat (GH-024), Zone A.',
      photograph_url: null,
      created_at: minsAgo(18),
    },
    {
      id: 'upd-2',
      incident_id: 'inc-demo-1',
      actor_id: 'operator-control-room',
      previous_status: 'NEW',
      new_status: 'VERIFIED',
      update_description: 'Verified P0 emergency request and escalated to Medical Response.',
      photograph_url: null,
      created_at: minsAgo(15),
    },
    {
      id: 'upd-3',
      incident_id: 'inc-demo-1',
      actor_id: 'operator-control-room',
      previous_status: 'VERIFIED',
      new_status: 'ASSIGNED',
      update_description: 'Assigned to Suresh Babu N. (EMT / Stretcher Lead).',
      photograph_url: null,
      created_at: minsAgo(14),
    },
    {
      id: 'upd-4',
      incident_id: 'inc-demo-2',
      actor_id: 'public-visitor',
      previous_status: null,
      new_status: 'NEW',
      update_description: 'Submitted via Facility QR QR-GH024-ZA-DW01.',
      photograph_url: null,
      created_at: minsAgo(9),
    },
    {
      id: 'upd-5',
      incident_id: 'inc-demo-3',
      actor_id: 'public-visitor',
      previous_status: null,
      new_status: 'NEW',
      update_description: 'Reported blocked passage near Exit Gate 02.',
      photograph_url: null,
      created_at: minsAgo(26),
    },
    {
      id: 'upd-6',
      incident_id: 'inc-demo-3',
      actor_id: 'operator-control-room',
      previous_status: 'NEW',
      new_status: 'VERIFIED',
      update_description: 'Verified by Control Room; awaiting Crowd-Management assignment.',
      photograph_url: null,
      created_at: minsAgo(20),
    },
    {
      id: 'upd-7',
      incident_id: 'inc-demo-4',
      actor_id: 'wrk-04',
      previous_status: 'ACCEPTED',
      new_status: 'IN_PROGRESS',
      update_description: 'Sanitation crew on site clearing Mobile Toilet 02 blockage.',
      photograph_url: null,
      created_at: minsAgo(30),
    },
    {
      id: 'upd-8',
      incident_id: 'inc-demo-5',
      actor_id: 'wrk-05',
      previous_status: 'IN_PROGRESS',
      new_status: 'RESOLVED',
      update_description: 'Washroom 01 cleaned, disinfected, and restocked.',
      photograph_url: null,
      created_at: minsAgo(35),
    },
  ];

  const emergencyEscalations = [
    {
      id: 'esc-demo-1',
      incident_id: 'inc-demo-1',
      escalation_type: 'STRETCHER_ASSISTANCE',
      responsible_operator: 'Medical Desk Operator 01',
      acknowledgement_status: 'PENDING',
      escalation_time: minsAgo(18),
      acknowledgement_time: null,
      contact_action: 'Awaiting operator acknowledgement & dispatch confirmation',
      outcome: null,
    },
  ];

  const auditLogs = [
    {
      id: 'aud-demo-1',
      actor_id: 'operator-control-room',
      action_type: 'ASSIGN_WORKER',
      entity_type: 'incident',
      entity_id: 'inc-demo-1',
      timestamp: minsAgo(14),
      details: { worker_id: 'wrk-02', department_id: 'dept-medical' },
    },
  ];

  return {
    districts: DISTRICTS,
    departments: DEPARTMENTS,
    ghats,
    zones,
    facilities,
    qrRegistry,
    workers: WORKERS,
    incidents,
    assignments,
    incidentUpdates,
    emergencyEscalations,
    auditLogs,
  };
}
