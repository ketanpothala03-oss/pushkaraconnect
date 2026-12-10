import { supabase, isSupabaseConfigured, STORAGE_BUCKET } from './supabase';
import { getDemoState, mutateDemoState } from './demoStore';
import { CATEGORY_BY_CODE } from '../utils/constants';
import { enqueueOfflineReport } from '../utils/offlineQueue';

async function sha256Hex(value) {
  const bytes = new TextEncoder().encode(String(value).trim().toUpperCase());
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function generateTrackingToken() {
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  return (
    'PKC-' +
    Array.from(bytes)
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase()
  );
}

function generateUuid() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return '00000000-0000-4000-8000-' + Date.now().toString(16).padStart(12, '0');
}

export async function resolvePhotoUrlForStaff(pathOrUrl) {
  if (!pathOrUrl) return null;
  if (!isSupabaseConfigured || pathOrUrl.startsWith('http://') || pathOrUrl.startsWith('https://') || pathOrUrl.startsWith('data:')) {
    return pathOrUrl;
  }
  const { data } = await supabase.storage
    .from(STORAGE_BUCKET)
    .createSignedUrl(pathOrUrl, 300);
  return data?.signedUrl || null;
}

export async function uploadIncidentPhoto(file, dataUrl, { scope = 'public' } = {}) {
  if (!file) return null;
  if (!isSupabaseConfigured) {
    return dataUrl || null;
  }

  if (scope === 'worker') {
    const { data: userData } = await supabase.auth.getUser();
    const uid = userData?.user?.id;
    if (!uid) throw new Error('Authenticated worker session required to upload completion photo.');
    const path = `completions/${uid}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`;
    const { error } = await supabase.storage
      .from(STORAGE_BUCKET)
      .upload(path, file, { contentType: file.type, upsert: false });
    if (error) throw error;
    return path;
  }

  const { data: slot, error: slotErr } = await supabase.functions.invoke('create-upload-url', {
    body: { content_type: file.type },
  });
  if (slotErr || !slot?.path || !slot?.token) {
    throw new Error('Unable to obtain signed photo upload URL.');
  }

  const { error: uploadErr } = await supabase.storage
    .from(STORAGE_BUCKET)
    .uploadToSignedUrl(slot.path, slot.token, file, { contentType: file.type });
  if (uploadErr) throw uploadErr;

  return slot.path;
}

export async function submitIncident(payload, { bypassOfflineQueue = false } = {}) {
  const categoryMeta = CATEGORY_BY_CODE[payload.category];
  if (!categoryMeta) throw new Error('Please choose a valid incident category.');
  if (!payload.ghat_id) throw new Error('A registered ghat is required.');

  const clientRequestId = payload.client_request_id || generateUuid();

  if (!bypassOfflineQueue && typeof navigator !== 'undefined' && navigator.onLine === false) {
    const queued = enqueueOfflineReport({ ...payload, client_request_id: clientRequestId });
    return { queuedOffline: true, offlineEntry: queued };
  }

  let photographPath = payload.photograph_url || null;
  if (payload.photoFile) {
    photographPath = await uploadIncidentPhoto(payload.photoFile, payload.photoDataUrl, {
      scope: 'public',
    });
  } else if (payload.photoDataUrl && !isSupabaseConfigured) {
    photographPath = payload.photoDataUrl;
  }

  if (isSupabaseConfigured) {
    const { data, error } = await supabase.functions.invoke('submit-incident', {
      body: {
        client_request_id: clientRequestId,
        ghat_id: payload.ghat_id,
        zone_id: payload.zone_id || null,
        facility_id: payload.facility_id || null,
        category: payload.category,
        description: payload.description || '',
        photograph_url: photographPath,
        reporter_latitude: payload.reporter_latitude ?? null,
        reporter_longitude: payload.reporter_longitude ?? null,
      },
    });
    if (error) throw error;
    return {
      queuedOffline: false,
      idempotentReplay: Boolean(data.idempotent_replay),
      incident: data.incident,
      tracking_token: data.tracking_token,
    };
  }

  const token = generateTrackingToken();
  const tokenHash = await sha256Hex(token);

  return mutateDemoState((state) => {
    const existing = state.incidents.find((i) => i.client_request_id === clientRequestId);
    if (existing) {
      return {
        queuedOffline: false,
        idempotentReplay: true,
        incident: existing,
        tracking_token: existing.tracking_token_plain_demo || null,
      };
    }

    const dept =
      state.departments.find((d) =>
        d.supported_categories.includes(payload.category)
      ) ||
      state.departments.find((d) => d.department_code === categoryMeta.departmentCode) ||
      null;

    const codeNum = 100001 + state.incidents.length;
    const nowIso = new Date().toISOString();

    const incident = {
      id: `inc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      client_request_id: clientRequestId,
      incident_code: `INC-2027-${codeNum}`,
      ghat_id: payload.ghat_id,
      zone_id: payload.zone_id || null,
      facility_id: payload.facility_id || null,
      department_id: dept?.id || null,
      category: payload.category,
      description: String(payload.description || '').trim(),
      photograph_url: photographPath,
      priority: categoryMeta.defaultPriority,
      status: 'NEW',
      tracking_token_plain_demo: token,
      tracking_token_hash: tokenHash,
      duplicate_of_incident_id: null,
      reporter_latitude: payload.reporter_latitude ?? null,
      reporter_longitude: payload.reporter_longitude ?? null,
      submitted_at: nowIso,
      verified_at: null,
      resolved_at: null,
    };

    state.incidents.unshift(incident);
    state.incidentUpdates.push({
      id: `upd-${Date.now()}`,
      incident_id: incident.id,
      actor_id: 'public-visitor',
      previous_status: null,
      new_status: 'NEW',
      update_description: 'Incident submitted via public QR reporting interface.',
      photograph_url: photographPath,
      created_at: nowIso,
    });

    if (incident.priority === 'P0') {
      state.emergencyEscalations.unshift({
        id: `esc-${Date.now()}`,
        incident_id: incident.id,
        escalation_type: incident.category,
        responsible_operator: 'Medical Desk Operator',
        acknowledgement_status: 'PENDING',
        escalation_time: nowIso,
        acknowledgement_time: null,
        contact_action: 'Awaiting operator acknowledgement',
        outcome: null,
      });
    }

    return {
      queuedOffline: false,
      incident,
      tracking_token: token,
    };
  });
}

export async function trackIncident(incidentCode, trackingToken) {
  const cleanCode = String(incidentCode || '').trim().toUpperCase();
  const cleanToken = String(trackingToken || '').trim().toUpperCase();
  if (!cleanCode || !cleanToken) {
    throw new Error('Both Incident ID and Tracking Token are required.');
  }

  if (isSupabaseConfigured) {
    const { data, error } = await supabase.functions.invoke('track-incident', {
      body: { incident_code: cleanCode, tracking_token: cleanToken },
    });
    if (error) throw error;
    return data;
  }

  const state = getDemoState();
  const tokenHash = await sha256Hex(cleanToken);
  const incident = state.incidents.find(
    (inc) =>
      inc.incident_code.toUpperCase() === cleanCode &&
      (inc.tracking_token_plain_demo?.toUpperCase() === cleanToken ||
        inc.tracking_token_hash === tokenHash)
  );

  if (!incident) {
    throw new Error('No incident matched that Incident ID and Tracking Token.');
  }

  const ghat = state.ghats.find((g) => g.id === incident.ghat_id) || null;
  const zone = state.zones.find((z) => z.id === incident.zone_id) || null;
  const facility = state.facilities.find((f) => f.id === incident.facility_id) || null;
  const department = state.departments.find((d) => d.id === incident.department_id) || null;
  const updates = state.incidentUpdates
    .filter((u) => u.incident_id === incident.id)
    .sort((a, b) => new Date(a.created_at) - new Date(b.created_at));

  return {
    incident: {
      ...incident,
      ghat,
      zone,
      facility,
      department,
    },
    updates,
  };
}

function hydrateDemoIncidents(state) {
  const districtMap = Object.fromEntries(state.districts.map((d) => [d.id, d]));
  const ghatMap = Object.fromEntries(state.ghats.map((g) => [g.id, g]));
  const zoneMap = Object.fromEntries(state.zones.map((z) => [z.id, z]));
  const facilityMap = Object.fromEntries(state.facilities.map((f) => [f.id, f]));
  const deptMap = Object.fromEntries(state.departments.map((d) => [d.id, d]));
  const workerMap = Object.fromEntries(state.workers.map((w) => [w.id, w]));

  return state.incidents
    .map((inc) => {
      const ghat = ghatMap[inc.ghat_id] || null;
      const district = ghat ? districtMap[ghat.district_id] || null : null;
      const facility = facilityMap[inc.facility_id] || null;
      const zone = zoneMap[inc.zone_id] || null;
      const department = deptMap[inc.department_id] || null;
      const assignments = state.assignments
        .filter((a) => a.incident_id === inc.id)
        .map((a) => ({ ...a, worker: workerMap[a.worker_id] || null }));
      const updates = state.incidentUpdates
        .filter((u) => u.incident_id === inc.id)
        .sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
      const escalation =
        state.emergencyEscalations.find((e) => e.incident_id === inc.id) || null;
      const duplicateCount = state.incidents.filter(
        (other) => other.duplicate_of_incident_id === inc.id
      ).length;

      return {
        ...inc,
        ghat,
        district,
        zone,
        facility,
        department,
        assignments,
        updates,
        escalation,
        duplicateCount,
        latitude: inc.reporter_latitude || facility?.latitude || ghat?.latitude || 16.98,
        longitude: inc.reporter_longitude || facility?.longitude || ghat?.longitude || 81.78,
      };
    })
    .sort((a, b) => new Date(b.submitted_at) - new Date(a.submitted_at));
}

export async function listIncidents({ limit = 100, offset = 0, status = null } = {}) {
  if (isSupabaseConfigured) {
    let query = supabase
      .from('incidents')
      .select(`
        *,
        ghats(*, districts(*)),
        zones(*),
        facilities(*),
        departments(*),
        assignments(*, workers(*)),
        incident_updates(*),
        emergency_escalations(*)
      `)
      .order('submitted_at', { ascending: false })
      .range(offset, offset + limit - 1);

    if (status) {
      query = query.eq('status', status);
    }

    const { data, error } = await query;
    if (error) throw error;

    const dupIds = (data || []).map((i) => i.id);
    const dupCountMap = {};
    if (dupIds.length > 0) {
      const { data: dups } = await supabase
        .from('incidents')
        .select('duplicate_of_incident_id')
        .in('duplicate_of_incident_id', dupIds);
      for (const row of dups || []) {
        dupCountMap[row.duplicate_of_incident_id] =
          (dupCountMap[row.duplicate_of_incident_id] || 0) + 1;
      }
    }

    return Promise.all(
      (data || []).map(async (inc) => ({
        ...inc,
        photograph_url: await resolvePhotoUrlForStaff(inc.photograph_url),
        ghat: inc.ghats,
        district: inc.ghats?.districts || null,
        zone: inc.zones,
        facility: inc.facilities,
        department: inc.departments,
        assignments: (inc.assignments || []).map((a) => ({ ...a, worker: a.workers })),
        updates: await Promise.all(
          (inc.incident_updates || [])
            .sort((a, b) => new Date(a.created_at) - new Date(b.created_at))
            .map(async (u) => ({
              ...u,
              photograph_url: await resolvePhotoUrlForStaff(u.photograph_url),
            }))
        ),
        escalation: inc.emergency_escalations?.[0] || null,
        duplicateCount: dupCountMap[inc.id] || 0,
        latitude: inc.reporter_latitude || inc.facilities?.latitude || inc.ghats?.latitude,
        longitude: inc.reporter_longitude || inc.facilities?.longitude || inc.ghats?.longitude,
      }))
    );
  }

  const all = hydrateDemoIncidents(getDemoState());
  const filtered = status ? all.filter((i) => i.status === status) : all;
  return filtered.slice(offset, offset + limit);
}

export async function updateIncidentStatus(
  incidentId,
  newStatus,
  { actorId = 'operator-control-room', remarks = '', departmentId = null, priority = null } = {}
) {
  if (isSupabaseConfigured) {
    const { data, error } = await supabase.rpc('operator_verify_and_update_incident', {
      p_incident_id: incidentId,
      p_new_status: newStatus,
      p_remarks: remarks || '',
      p_department_id: departmentId || null,
      p_priority: priority || null,
    });
    if (error) throw error;
    return data;
  }

  mutateDemoState((state) => {
    const inc = state.incidents.find((i) => i.id === incidentId);
    if (!inc) throw new Error('Incident not found.');
    const prevStatus = inc.status;
    inc.status = newStatus;
    if (departmentId) inc.department_id = departmentId;
    if (priority) inc.priority = priority;
    if (newStatus === 'VERIFIED' && !inc.verified_at) inc.verified_at = new Date().toISOString();
    if (newStatus === 'RESOLVED') inc.resolved_at = new Date().toISOString();

    state.incidentUpdates.push({
      id: `upd-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      incident_id: incidentId,
      actor_id: actorId,
      previous_status: prevStatus,
      new_status: newStatus,
      update_description: remarks || `Status updated from ${prevStatus} to ${newStatus}.`,
      photograph_url: null,
      created_at: new Date().toISOString(),
    });

    state.auditLogs.unshift({
      id: `aud-${Date.now()}`,
      actor_id: actorId,
      action_type: 'STATUS_TRANSITION',
      entity_type: 'incident',
      entity_id: incidentId,
      timestamp: new Date().toISOString(),
      details: { previous_status: prevStatus, new_status: newStatus, remarks },
    });
  });
}

export function findPotentialDuplicates(targetIncident, allIncidents) {
  if (!targetIncident) return [];
  const targetWords = new Set(
    String(targetIncident.description || '')
      .toLowerCase()
      .split(/\W+/)
      .filter((w) => w.length > 3)
  );
  const targetTime = new Date(targetIncident.submitted_at).getTime();

  return allIncidents
    .filter((other) => {
      if (other.id === targetIncident.id) return false;
      if (other.status === 'DUPLICATE' || other.status === 'REJECTED') return false;
      if (other.ghat_id !== targetIncident.ghat_id) return false;
      if (other.category !== targetIncident.category) return false;

      const timeDiffMinutes = Math.abs(new Date(other.submitted_at).getTime() - targetTime) / 60000;
      if (timeDiffMinutes > 180) return false;

      const sameFacility =
        targetIncident.facility_id && other.facility_id === targetIncident.facility_id;
      const otherWords = String(other.description || '')
        .toLowerCase()
        .split(/\W+/)
        .filter((w) => w.length > 3);
      const overlap = otherWords.filter((w) => targetWords.has(w)).length;

      return sameFacility || overlap >= 1 || timeDiffMinutes <= 45;
    })
    .slice(0, 5);
}

export async function linkDuplicateIncident(duplicateId, primaryIncidentId) {
  if (isSupabaseConfigured) {
    const { data, error } = await supabase.rpc('operator_link_duplicate', {
      p_duplicate_id: duplicateId,
      p_primary_id: primaryIncidentId,
    });
    if (error) throw error;
    return data;
  }

  mutateDemoState((state) => {
    const dup = state.incidents.find((i) => i.id === duplicateId);
    const primary = state.incidents.find((i) => i.id === primaryIncidentId);
    if (!dup || !primary) throw new Error('Incident not found.');
    const prev = dup.status;
    dup.status = 'DUPLICATE';
    dup.duplicate_of_incident_id = primary.id;
    state.incidentUpdates.push({
      id: `upd-${Date.now()}`,
      incident_id: dup.id,
      actor_id: 'operator-control-room',
      previous_status: prev,
      new_status: 'DUPLICATE',
      update_description: `Linked as duplicate of ${primary.incident_code}.`,
      photograph_url: null,
      created_at: new Date().toISOString(),
    });
  });
}

export async function acknowledgeEmergency(escalationId, contactAction = 'Contacted medical team & 112 desk') {
  if (isSupabaseConfigured) {
    const { data, error } = await supabase.rpc('operator_acknowledge_escalation', {
      p_escalation_id: escalationId,
      p_contact_action: contactAction,
    });
    if (error) throw error;
    return data;
  }

  mutateDemoState((state) => {
    const esc = state.emergencyEscalations.find((e) => e.id === escalationId);
    if (!esc) return;
    esc.acknowledgement_status = 'ACKNOWLEDGED';
    esc.acknowledgement_time = new Date().toISOString();
    esc.contact_action = contactAction;
  });
}

export function computeOperationalAnalytics(incidents, workers, departments) {
  const total = incidents.length;
  const verified = incidents.filter((i) => i.verified_at).length;
  const resolved = incidents.filter((i) => ['RESOLVED', 'CLOSED'].includes(i.status)).length;
  const unresolved = incidents.filter(
    (i) => !['RESOLVED', 'CLOSED', 'REJECTED', 'DUPLICATE'].includes(i.status)
  ).length;
  const p0Pending = incidents.filter(
    (i) => i.priority === 'P0' && !['RESOLVED', 'CLOSED'].includes(i.status)
  ).length;

  const verifyDurations = incidents
    .filter((i) => i.verified_at && i.submitted_at)
    .map((i) => (new Date(i.verified_at) - new Date(i.submitted_at)) / 60000);
  const resolveDurations = incidents
    .filter((i) => i.resolved_at && i.submitted_at)
    .map((i) => (new Date(i.resolved_at) - new Date(i.submitted_at)) / 60000);

  const avgAckMinutes = verifyDurations.length
    ? Math.round(verifyDurations.reduce((a, b) => a + b, 0) / verifyDurations.length)
    : 0;
  const avgResolveMinutes = resolveDurations.length
    ? Math.round(resolveDurations.reduce((a, b) => a + b, 0) / resolveDurations.length)
    : 0;

  const byCategory = {};
  const byGhat = {};
  for (const inc of incidents) {
    byCategory[inc.category] = (byCategory[inc.category] || 0) + 1;
    const ghatLabel = inc.ghat ? `${inc.ghat.ghat_code} ${inc.ghat.name}` : inc.ghat_id;
    byGhat[ghatLabel] = (byGhat[ghatLabel] || 0) + 1;
  }

  const departmentWorkload = departments.map((dept) => {
    const deptWorkers = workers.filter((w) => w.department_id === dept.id);
    const activeIncidents = incidents.filter(
      (i) =>
        i.department_id === dept.id &&
        !['RESOLVED', 'CLOSED', 'REJECTED', 'DUPLICATE'].includes(i.status)
    ).length;
    const availableWorkers = deptWorkers.filter(
      (w) => w.availability_status === 'AVAILABLE'
    ).length;
    return {
      ...dept,
      activeIncidents,
      totalWorkers: deptWorkers.length,
      availableWorkers,
    };
  });

  return {
    total,
    verified,
    resolved,
    unresolved,
    p0Pending,
    avgAckMinutes,
    avgResolveMinutes,
    byCategory,
    byGhat,
    departmentWorkload,
  };
}
