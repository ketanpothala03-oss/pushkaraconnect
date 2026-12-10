import { supabase, isSupabaseConfigured } from './supabase';
import { getDemoState, mutateDemoState } from './demoStore';
import { CATEGORY_BY_CODE } from '../utils/constants';
import { uploadIncidentPhoto } from './incidentService';

export async function listWorkers() {
  if (isSupabaseConfigured) {
    const { data, error } = await supabase
      .from('workers')
      .select('*, departments(*), ghats(ghat_code, name), zones(zone_code, name)')
      .order('name');
    if (error) throw error;
    return (data || []).map((w) => ({
      ...w,
      department: w.departments,
      ghat: w.ghats,
      zone: w.zones,
    }));
  }

  const state = getDemoState();
  const deptMap = Object.fromEntries(state.departments.map((d) => [d.id, d]));
  const ghatMap = Object.fromEntries(state.ghats.map((g) => [g.id, g]));
  const zoneMap = Object.fromEntries(state.zones.map((z) => [z.id, z]));

  return state.workers.map((w) => ({
    ...w,
    department: deptMap[w.department_id] || null,
    ghat: ghatMap[w.assigned_ghat_id] || null,
    zone: zoneMap[w.assigned_zone_id] || null,
  }));
}

export function getRecommendedWorkers(incident, workers) {
  if (!incident) return [];
  const categoryMeta = CATEGORY_BY_CODE[incident.category];
  const requiresAuthorized = Boolean(categoryMeta?.requiresAuthorizedStaff);

  return workers
    .map((worker) => {
      let score = 0;
      const reasons = [];

      // Safety guardrail from Section 9: Volunteers cannot receive medical/hazardous repairs
      const blockedForVolunteer = worker.is_volunteer && requiresAuthorized;
      if (blockedForVolunteer) {
        return {
          worker,
          score: -999,
          eligible: false,
          reasons: ['Volunteer restricted from hazardous/medical procedure'],
        };
      }

      if (worker.availability_status === 'AVAILABLE') {
        score += 45;
        reasons.push('Available now');
      } else if (worker.availability_status === 'ASSIGNED' || worker.availability_status === 'WORKING') {
        score += 15;
        reasons.push('On active shift');
      } else {
        score -= 50;
        reasons.push(worker.availability_status.replaceAll('_', ' '));
      }

      if (worker.department_id === incident.department_id) {
        score += 35;
        reasons.push('Department match');
      }

      if (worker.assigned_ghat_id === incident.ghat_id) {
        score += 25;
        reasons.push('Stationed at same ghat');
        if (worker.assigned_zone_id && worker.assigned_zone_id === incident.zone_id) {
          score += 10;
          reasons.push('Same zone');
        }
      }

      score -= (worker.current_workload || 0) * 12;
      if ((worker.current_workload || 0) === 0) {
        reasons.push('Zero active tasks');
      }

      const eligible =
        worker.availability_status !== 'OFF_DUTY' &&
        worker.availability_status !== 'TEMPORARILY_UNAVAILABLE';

      return { worker, score, eligible, reasons };
    })
    .sort((a, b) => b.score - a.score);
}

export async function assignWorkerToIncident(
  incidentId,
  workerId,
  operatorId = 'operator-control-room',
  { allowReassign = true } = {}
) {
  if (isSupabaseConfigured) {
    const { data, error } = await supabase.rpc('operator_assign_worker', {
      p_incident_id: incidentId,
      p_worker_id: workerId,
      p_allow_reassign: allowReassign,
    });
    if (error) throw error;
    return data;
  }

  return mutateDemoState((state) => {
    const inc = state.incidents.find((i) => i.id === incidentId);
    const worker = state.workers.find((w) => w.id === workerId);
    if (!inc || !worker) throw new Error('Incident or worker not found.');

    const nowIso = new Date().toISOString();
    const prevStatus = inc.status;

    for (const oldAsg of state.assignments) {
      if (oldAsg.incident_id === incidentId && ['ASSIGNED', 'ACCEPTED', 'IN_PROGRESS'].includes(oldAsg.assignment_status)) {
        if (!allowReassign) {
          throw new Error('Incident already has an active assignment.');
        }
        oldAsg.assignment_status = 'REASSIGNED';
        const prevWorker = state.workers.find((w) => w.id === oldAsg.worker_id);
        if (prevWorker) {
          prevWorker.current_workload = Math.max(0, (prevWorker.current_workload || 1) - 1);
          if (prevWorker.current_workload === 0) prevWorker.availability_status = 'AVAILABLE';
        }
      }
    }

    const assignment = {
      id: `asg-${Date.now()}`,
      incident_id: incidentId,
      worker_id: workerId,
      department_id: worker.department_id,
      assigned_by: operatorId,
      assigned_at: nowIso,
      accepted_at: null,
      completed_at: null,
      assignment_status: 'ASSIGNED',
      decline_reason: null,
    };

    state.assignments.unshift(assignment);
    inc.status = 'ASSIGNED';
    inc.department_id = worker.department_id;
    if (!inc.verified_at) inc.verified_at = nowIso;

    worker.availability_status = 'ASSIGNED';
    worker.current_workload = (worker.current_workload || 0) + 1;

    state.incidentUpdates.push({
      id: `upd-${Date.now()}`,
      incident_id: incidentId,
      actor_id: operatorId,
      previous_status: prevStatus,
      new_status: 'ASSIGNED',
      update_description: `Operator assigned task to ${worker.name} (${worker.role}).`,
      photograph_url: null,
      created_at: nowIso,
    });

    state.auditLogs.unshift({
      id: `aud-${Date.now()}`,
      actor_id: operatorId,
      action_type: 'ASSIGN_WORKER',
      entity_type: 'incident',
      entity_id: incidentId,
      timestamp: nowIso,
      details: { worker_id: worker.id, worker_name: worker.name },
    });

    return assignment;
  });
}

export async function listAssignmentsForWorker(workerId) {
  if (isSupabaseConfigured) {
    const { data, error } = await supabase
      .from('assignments')
      .select('*, incidents(*, ghats(*), zones(*), facilities(*), departments(*))')
      .eq('worker_id', workerId)
      .order('assigned_at', { ascending: false });
    if (error) throw error;
    return (data || []).map((a) => ({
      ...a,
      incident: a.incidents
        ? {
            ...a.incidents,
            ghat: a.incidents.ghats,
            zone: a.incidents.zones,
            facility: a.incidents.facilities,
            department: a.incidents.departments,
          }
        : null,
    }));
  }

  const state = getDemoState();
  const ghatMap = Object.fromEntries(state.ghats.map((g) => [g.id, g]));
  const zoneMap = Object.fromEntries(state.zones.map((z) => [z.id, z]));
  const facMap = Object.fromEntries(state.facilities.map((f) => [f.id, f]));
  const deptMap = Object.fromEntries(state.departments.map((d) => [d.id, d]));

  return state.assignments
    .filter((a) => a.worker_id === workerId)
    .map((a) => {
      const inc = state.incidents.find((i) => i.id === a.incident_id);
      return {
        ...a,
        incident: inc
          ? {
              ...inc,
              ghat: ghatMap[inc.ghat_id] || null,
              zone: zoneMap[inc.zone_id] || null,
              facility: facMap[inc.facility_id] || null,
              department: deptMap[inc.department_id] || null,
            }
          : null,
      };
    })
    .sort((a, b) => new Date(b.assigned_at) - new Date(a.assigned_at));
}

export async function updateWorkerAvailability(workerId, availabilityStatus) {
  if (isSupabaseConfigured) {
    const { data, error } = await supabase.rpc('worker_set_availability', {
      p_status: availabilityStatus,
    });
    if (error) throw error;
    return data;
  }

  mutateDemoState((state) => {
    const worker = state.workers.find((w) => w.id === workerId);
    if (!worker) throw new Error('Worker not found.');
    worker.availability_status = availabilityStatus;
  });
}

export async function respondToAssignment(assignmentId, action, reason = '') {
  if (isSupabaseConfigured) {
    const { data, error } = await supabase.rpc('worker_respond_assignment', {
      p_assignment_id: assignmentId,
      p_action: action,
      p_reason: reason || '',
    });
    if (error) throw error;
    return data;
  }

  mutateDemoState((state) => {
    const asg = state.assignments.find((a) => a.id === assignmentId);
    if (!asg) throw new Error('Assignment not found.');
    const inc = state.incidents.find((i) => i.id === asg.incident_id);
    const worker = state.workers.find((w) => w.id === asg.worker_id);
    const nowIso = new Date().toISOString();

    if (action === 'ACCEPT') {
      asg.assignment_status = 'ACCEPTED';
      asg.accepted_at = nowIso;
      if (inc) inc.status = 'ACCEPTED';
      state.incidentUpdates.push({
        id: `upd-${Date.now()}`,
        incident_id: asg.incident_id,
        actor_id: worker?.id || asg.worker_id,
        previous_status: 'ASSIGNED',
        new_status: 'ACCEPTED',
        update_description: `${worker?.name || 'Worker'} accepted the assignment.`,
        photograph_url: null,
        created_at: nowIso,
      });
    } else {
      asg.assignment_status = 'DECLINED';
      asg.decline_reason = reason || 'Unavailable for this task';
      if (inc) inc.status = 'VERIFIED';
      if (worker) {
        worker.current_workload = Math.max(0, (worker.current_workload || 1) - 1);
        worker.availability_status = worker.current_workload === 0 ? 'AVAILABLE' : 'WORKING';
      }
      state.incidentUpdates.push({
        id: `upd-${Date.now()}`,
        incident_id: asg.incident_id,
        actor_id: worker?.id || asg.worker_id,
        previous_status: 'ASSIGNED',
        new_status: 'VERIFIED',
        update_description: `Declined by ${worker?.name || 'worker'}: ${asg.decline_reason}`,
        photograph_url: null,
        created_at: nowIso,
      });
    }
  });
}

export async function updateAssignmentProgress(
  assignmentId,
  { nextStatus, notes = '', photoFile = null, photoDataUrl = null }
) {
  let uploadedPath = photoDataUrl || null;
  if (photoFile) {
    uploadedPath = await uploadIncidentPhoto(photoFile, photoDataUrl, { scope: 'worker' });
  }

  if (isSupabaseConfigured) {
    const { data, error } = await supabase.rpc('worker_update_progress', {
      p_assignment_id: assignmentId,
      p_next_status: nextStatus,
      p_notes: notes || '',
      p_photo_url: uploadedPath,
    });
    if (error) throw error;
    return data;
  }

  mutateDemoState((state) => {
    const asg = state.assignments.find((a) => a.id === assignmentId);
    if (!asg) throw new Error('Assignment not found.');
    const inc = state.incidents.find((i) => i.id === asg.incident_id);
    const worker = state.workers.find((w) => w.id === asg.worker_id);
    const nowIso = new Date().toISOString();
    const prevStatus = inc?.status || null;

    if (nextStatus === 'RESOLVED') {
      asg.assignment_status = 'COMPLETED';
      asg.completed_at = nowIso;
      if (inc) {
        inc.status = 'RESOLVED';
        inc.resolved_at = nowIso;
      }
      if (worker) {
        worker.current_workload = Math.max(0, (worker.current_workload || 1) - 1);
        worker.availability_status = worker.current_workload === 0 ? 'AVAILABLE' : 'WORKING';
      }
    } else if (nextStatus === 'ESCALATED') {
      if (inc) inc.status = 'ESCALATED';
      state.emergencyEscalations.unshift({
        id: `esc-${Date.now()}`,
        incident_id: asg.incident_id,
        escalation_type: 'FIELD_SUPPORT_REQUEST',
        responsible_operator: 'Control Room Supervisor',
        acknowledgement_status: 'PENDING',
        escalation_time: nowIso,
        acknowledgement_time: null,
        contact_action: `Field support requested by ${worker?.name || 'worker'}`,
        outcome: null,
      });
    } else {
      asg.assignment_status = 'IN_PROGRESS';
      if (inc) inc.status = 'IN_PROGRESS';
      if (worker) worker.availability_status = 'WORKING';
    }

    state.incidentUpdates.push({
      id: `upd-${Date.now()}`,
      incident_id: asg.incident_id,
      actor_id: worker?.id || asg.worker_id,
      previous_status: prevStatus,
      new_status: nextStatus,
      update_description: notes || `Field update: ${nextStatus}.`,
      photograph_url: uploadedPath,
      created_at: nowIso,
    });
  });
}
