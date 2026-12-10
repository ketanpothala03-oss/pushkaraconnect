import { supabase, isSupabaseConfigured } from './supabase';
import { getDemoState, mutateDemoState } from './demoStore';

function ensureDemoZonesAndFacilitiesForGhat(state, ghat) {
  let zones = state.zones.filter((z) => z.ghat_id === ghat.id);
  let facilities = state.facilities.filter((f) => f.ghat_id === ghat.id);

  if (zones.length === 0) {
    const za = {
      id: `${ghat.id}-za`,
      ghat_id: ghat.id,
      zone_code: 'ZONE-A',
      name: 'Zone A — Main Bathing & Entry Area',
      description: 'Primary ghat steps, washrooms, and drinking-water station.',
    };
    const zb = {
      id: `${ghat.id}-zb`,
      ghat_id: ghat.id,
      zone_code: 'ZONE-B',
      name: 'Zone B — Exit & Support Corridor',
      description: 'Exit gate, waste collection, and emergency access route.',
    };
    zones = [za, zb];

    const compact = ghat.ghat_code.replace('-', '');
    facilities = [
      {
        id: `${ghat.id}-wr01`,
        ghat_id: ghat.id,
        zone_id: za.id,
        facility_code: 'FAC-WR01',
        facility_name: 'Washroom 01',
        facility_type: 'SANITATION',
        latitude: Number((ghat.latitude + 0.0003).toFixed(6)),
        longitude: Number((ghat.longitude + 0.0002).toFixed(6)),
        public_qr_identifier: `QR-${compact}-ZA-WR01`,
        operational_status: 'OPERATIONAL',
      },
      {
        id: `${ghat.id}-dw01`,
        ghat_id: ghat.id,
        zone_id: za.id,
        facility_code: 'FAC-DW01',
        facility_name: 'Drinking-Water Station 01',
        facility_type: 'PUBLIC_UTILITY',
        latitude: Number((ghat.latitude + 0.0005).toFixed(6)),
        longitude: Number((ghat.longitude - 0.0002).toFixed(6)),
        public_qr_identifier: `QR-${compact}-ZA-DW01`,
        operational_status: 'OPERATIONAL',
      },
      {
        id: `${ghat.id}-med01`,
        ghat_id: ghat.id,
        zone_id: za.id,
        facility_code: 'FAC-MED01',
        facility_name: 'Medical Assistance Point',
        facility_type: 'EMERGENCY',
        latitude: Number((ghat.latitude - 0.0002).toFixed(6)),
        longitude: Number((ghat.longitude - 0.0003).toFixed(6)),
        public_qr_identifier: `QR-${compact}-ZA-MED01`,
        operational_status: 'OPERATIONAL',
      },
      {
        id: `${ghat.id}-eg02`,
        ghat_id: ghat.id,
        zone_id: zb.id,
        facility_code: 'FAC-EG02',
        facility_name: 'Exit Gate 02',
        facility_type: 'CROWD_MANAGEMENT',
        latitude: Number((ghat.latitude - 0.0004).toFixed(6)),
        longitude: Number((ghat.longitude + 0.0004).toFixed(6)),
        public_qr_identifier: `QR-${compact}-ZB-EG02`,
        operational_status: 'OPERATIONAL',
      },
    ];
  }

  return { zones, facilities };
}

export async function listDistricts() {
  if (isSupabaseConfigured) {
    const { data, error } = await supabase.from('districts').select('*').order('name');
    if (error) throw error;
    return data;
  }
  return getDemoState().districts;
}

export async function listDepartments() {
  if (isSupabaseConfigured) {
    const { data, error } = await supabase.from('departments').select('*').order('department_name');
    if (error) throw error;
    return data;
  }
  return getDemoState().departments;
}

export async function listGhats({ search = '', districtId = '', limit = 500 } = {}) {
  if (isSupabaseConfigured) {
    let query = supabase
      .from('ghats')
      .select('*, districts(id, name, code)')
      .order('ghat_code')
      .limit(limit);
    if (districtId) query = query.eq('district_id', districtId);
    if (search) query = query.or(`ghat_code.ilike.%${search}%,name.ilike.%${search}%`);
    const { data, error } = await query;
    if (error) throw error;
    return data.map((g) => ({ ...g, district: g.districts }));
  }

  const state = getDemoState();
  const districtMap = Object.fromEntries(state.districts.map((d) => [d.id, d]));
  const needle = search.trim().toLowerCase();

  return state.ghats
    .filter((g) => {
      if (districtId && g.district_id !== districtId) return false;
      if (needle) {
        const hay = `${g.ghat_code} ${g.name} ${g.address || ''}`.toLowerCase();
        if (!hay.includes(needle)) return false;
      }
      return true;
    })
    .slice(0, limit)
    .map((g) => ({ ...g, district: districtMap[g.district_id] || null }));
}

export async function resolveGhatOrQr(identifier) {
  const normalized = String(identifier || '').trim().toUpperCase();
  if (!normalized) throw new Error('QR or Ghat identifier is required.');

  if (isSupabaseConfigured) {
    const { data: qr } = await supabase
      .from('qr_registry')
      .select('*')
      .eq('public_qr_identifier', normalized)
      .eq('active_status', true)
      .maybeSingle();

    let ghatId = qr?.ghat_id || null;
    let selectedFacilityId = qr?.target_type === 'FACILITY' ? qr.target_id : null;

    if (!ghatId) {
      const { data: ghatByCode } = await supabase
        .from('ghats')
        .select('id')
        .eq('ghat_code', normalized)
        .maybeSingle();
      if (ghatByCode) ghatId = ghatByCode.id;
    }

    if (!ghatId) throw new Error(`No registered ghat or QR found for "${normalized}".`);

    const [{ data: ghat }, { data: zones }, { data: facilities }] = await Promise.all([
      supabase.from('ghats').select('*, districts(*)').eq('id', ghatId).single(),
      supabase.from('zones').select('*').eq('ghat_id', ghatId).order('zone_code'),
      supabase.from('facilities').select('*').eq('ghat_id', ghatId).order('facility_code'),
    ]);

    const selectedFacility =
      facilities?.find((f) => f.id === selectedFacilityId || f.public_qr_identifier === normalized) || null;

    return {
      ghat: { ...ghat, district: ghat.districts },
      zones: zones ?? [],
      facilities: facilities ?? [],
      selectedFacility,
      qrType: selectedFacility ? 'FACILITY' : 'GHAT',
    };
  }

  const state = getDemoState();
  const districtMap = Object.fromEntries(state.districts.map((d) => [d.id, d]));

  const qrEntry = state.qrRegistry.find(
    (q) => q.public_qr_identifier.toUpperCase() === normalized && q.active_status
  );

  let ghat = null;
  let selectedFacility = null;

  if (qrEntry) {
    ghat = state.ghats.find((g) => g.id === qrEntry.ghat_id) || null;
    if (qrEntry.target_type === 'FACILITY') {
      selectedFacility = state.facilities.find((f) => f.id === qrEntry.target_id) || null;
    }
  } else {
    ghat = state.ghats.find((g) => g.ghat_code.toUpperCase() === normalized) || null;
    if (!ghat) {
      selectedFacility =
        state.facilities.find((f) => f.public_qr_identifier.toUpperCase() === normalized) || null;
      if (selectedFacility) {
        ghat = state.ghats.find((g) => g.id === selectedFacility.ghat_id) || null;
      }
    }
  }

  if (!ghat) {
    throw new Error(`No registered ghat or QR identifier found for "${normalized}".`);
  }

  const { zones, facilities } = ensureDemoZonesAndFacilitiesForGhat(state, ghat);
  if (!selectedFacility && qrEntry?.target_type === 'FACILITY') {
    selectedFacility = facilities.find((f) => f.id === qrEntry.target_id) || null;
  }

  return {
    ghat: { ...ghat, district: districtMap[ghat.district_id] || null },
    zones,
    facilities,
    selectedFacility,
    qrType: selectedFacility ? 'FACILITY' : 'GHAT',
  };
}

export async function listQrRegistry({ search = '', limit = 100 } = {}) {
  if (isSupabaseConfigured) {
    let query = supabase
      .from('qr_registry')
      .select('*, ghats(ghat_code, name)')
      .order('public_qr_identifier')
      .limit(limit);
    if (search) query = query.ilike('public_qr_identifier', `%${search}%`);
    const { data, error } = await query;
    if (error) throw error;

    const facilityIds = (data || [])
      .filter((item) => item.target_type === 'FACILITY' && item.target_id)
      .map((item) => item.target_id);

    let facMap = {};
    if (facilityIds.length > 0) {
      const { data: facs } = await supabase
        .from('facilities')
        .select('id, facility_code, facility_name, facility_type')
        .in('id', facilityIds);
      facMap = Object.fromEntries((facs || []).map((f) => [f.id, f]));
    }

    return (data || []).map((item) => ({
      ...item,
      ghat: item.ghats || null,
      facility: item.target_type === 'FACILITY' ? facMap[item.target_id] || null : null,
    }));
  }

  const state = getDemoState();
  const ghatMap = Object.fromEntries(state.ghats.map((g) => [g.id, g]));
  const facMap = Object.fromEntries(state.facilities.map((f) => [f.id, f]));
  const needle = search.trim().toLowerCase();

  return state.qrRegistry
    .filter((item) => {
      if (!needle) return true;
      const g = ghatMap[item.ghat_id];
      const f = facMap[item.target_id];
      return `${item.public_qr_identifier} ${g?.ghat_code || ''} ${g?.name || ''} ${f?.facility_name || ''}`
        .toLowerCase()
        .includes(needle);
    })
    .slice(0, limit)
    .map((item) => ({
      ...item,
      ghat: ghatMap[item.ghat_id] || null,
      facility: item.target_type === 'FACILITY' ? facMap[item.target_id] || null : null,
    }));
}

export async function registerFacilityAndQr({
  ghatId,
  zoneId,
  facilityCode,
  facilityName,
  facilityType,
  latitude,
  longitude,
}) {
  const cleanCode = String(facilityCode || '').trim().toUpperCase();
  if (!ghatId) throw new Error('A registered ghat is required.');
  if (!cleanCode || !String(facilityName || '').trim()) {
    throw new Error('Facility code and name are required.');
  }

  if (isSupabaseConfigured) {
    let resolvedZoneId = zoneId || null;
    if (!resolvedZoneId) {
      const { data: firstZone } = await supabase
        .from('zones')
        .select('id')
        .eq('ghat_id', ghatId)
        .order('zone_code')
        .limit(1)
        .maybeSingle();
      resolvedZoneId = firstZone?.id || null;
    }
    if (!resolvedZoneId) {
      throw new Error('Selected ghat has no zones configured. Create a zone first.');
    }

    const { data: ghatRow, error: ghatErr } = await supabase
      .from('ghats')
      .select('ghat_code')
      .eq('id', ghatId)
      .single();
    if (ghatErr) throw ghatErr;

    const compact = (ghatRow?.ghat_code || 'GH').replace('-', '');
    const qrId = `QR-${compact}-${cleanCode}`;
    const { data: fac, error } = await supabase
      .from('facilities')
      .insert({
        ghat_id: ghatId,
        zone_id: resolvedZoneId,
        facility_code: cleanCode,
        facility_name: facilityName.trim(),
        facility_type: facilityType,
        latitude: Number(latitude),
        longitude: Number(longitude),
        public_qr_identifier: qrId,
      })
      .select()
      .single();
    if (error) throw error;
    const { error: qrError } = await supabase.from('qr_registry').insert({
      public_qr_identifier: qrId,
      target_type: 'FACILITY',
      target_id: fac.id,
      ghat_id: ghatId,
    });
    if (qrError) throw qrError;
    return fac;
  }

  return mutateDemoState((state) => {
    const ghat = state.ghats.find((g) => g.id === ghatId);
    if (!ghat) throw new Error('Selected ghat does not exist.');
    const resolvedZoneId = zoneId || `${ghat.id}-za`;
    const compact = ghat.ghat_code.replace('-', '');
    const qrId = `QR-${compact}-${cleanCode}`;
    const fac = {
      id: `${ghat.id}-${cleanCode.toLowerCase()}-${Date.now()}`,
      ghat_id: ghatId,
      zone_id: resolvedZoneId,
      facility_code: cleanCode,
      facility_name: facilityName.trim(),
      facility_type: facilityType,
      latitude: Number(latitude) || ghat.latitude,
      longitude: Number(longitude) || ghat.longitude,
      public_qr_identifier: qrId,
      operational_status: 'OPERATIONAL',
    };
    state.facilities.push(fac);
    state.qrRegistry.unshift({
      id: `qr-${fac.id}`,
      public_qr_identifier: qrId,
      target_type: 'FACILITY',
      target_id: fac.id,
      ghat_id: ghatId,
      active_status: true,
      created_at: new Date().toISOString(),
    });
    return fac;
  });
}

export async function updateDepartmentCategories(departmentId, supportedCategories) {
  if (isSupabaseConfigured) {
    const { data, error } = await supabase
      .from('departments')
      .update({ supported_categories: supportedCategories })
      .eq('id', departmentId)
      .select()
      .single();
    if (error) throw error;
    return data;
  }

  return mutateDemoState((state) => {
    const dept = state.departments.find((d) => d.id === departmentId);
    if (!dept) throw new Error('Department not found.');
    dept.supported_categories = supportedCategories;
    return dept;
  });
}
