/**
 * Supervisor & Field Worker assignment, progress & completion evidence service.
 */

import { INITIAL_SUPERVISORS, INITIAL_WORKERS } from '../utils/mockSeedData.js'
import { sanitizeTextInput } from '../utils/qrParser.js'
import { getAllIncidents, transitionIncident } from './incidentService.js'
import { createNotification, emitRealtimeEvent } from './notificationService.js'
import {
  pushDestinationAssignment,
  pushIncidentUpdate,
  pushWorkerAvailability,
  removeDestinationAssignmentRemote,
} from './backendSync.js'

const WORKERS_STORAGE_KEY = 'pushkaralu_workers_v1'
const SUPERVISORS_STORAGE_KEY = 'pushkaralu_supervisors_v1'
const DESTINATION_SUPERVISORS_KEY = 'pushkaralu_destination_supervisors_v1'
let memoryWorkers = null
let memorySupervisors = null
let memoryDestinationSupervisors = null

function buildInitialDestinationAssignments() {
  return {
    'GH-001': {
      destinationCode: 'GH-001',
      destinationName: 'Rajahmundry Pushkar Ghat',
      supervisorId: INITIAL_SUPERVISORS[0].id,
      supervisorName: INITIAL_SUPERVISORS[0].name,
      supervisorCode: INITIAL_SUPERVISORS[0].supervisorCode,
      departmentName: INITIAL_SUPERVISORS[0].departmentName,
      assignedBy: 'System Demo Seed',
      updatedAt: new Date().toISOString(),
    },
    'GH-024': {
      destinationCode: 'GH-024',
      destinationName: 'Kotilingala Ghat',
      supervisorId: INITIAL_SUPERVISORS[2].id,
      supervisorName: INITIAL_SUPERVISORS[2].name,
      supervisorCode: INITIAL_SUPERVISORS[2].supervisorCode,
      departmentName: INITIAL_SUPERVISORS[2].departmentName,
      assignedBy: 'System Demo Seed',
      updatedAt: new Date().toISOString(),
    },
    'GH-215': {
      destinationCode: 'GH-215',
      destinationName: 'Dowleswaram Barrage Ghat',
      supervisorId: INITIAL_SUPERVISORS[3].id,
      supervisorName: INITIAL_SUPERVISORS[3].name,
      supervisorCode: INITIAL_SUPERVISORS[3].supervisorCode,
      departmentName: INITIAL_SUPERVISORS[3].departmentName,
      assignedBy: 'System Demo Seed',
      updatedAt: new Date().toISOString(),
    },
  }
}

export function getDestinationSupervisorAssignments() {
  if (typeof localStorage === 'undefined') {
    if (!memoryDestinationSupervisors) {
      memoryDestinationSupervisors = buildInitialDestinationAssignments()
    }
    return { ...memoryDestinationSupervisors }
  }
  try {
    const raw = localStorage.getItem(DESTINATION_SUPERVISORS_KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return { ...parsed }
      }
    }
  } catch {
    // Fallback to initial seed
  }
  const initial = buildInitialDestinationAssignments()
  localStorage.setItem(DESTINATION_SUPERVISORS_KEY, JSON.stringify(initial))
  return { ...initial }
}

function saveDestinationSupervisorAssignments(mapObj) {
  memoryDestinationSupervisors = { ...mapObj }
  if (typeof localStorage !== 'undefined') {
    localStorage.setItem(DESTINATION_SUPERVISORS_KEY, JSON.stringify(memoryDestinationSupervisors))
  }
  emitRealtimeEvent({ type: 'DESTINATION_SUPERVISORS_UPDATED' })
}

/**
 * Assigns or changes the supervisor for a single destination independently.
 * All other destinations keep their previously saved supervisors untouched.
 */
export function assignSupervisorToDestination(
  destinationCode,
  destinationName,
  supervisor,
  actorName = 'District Coordinator',
) {
  const key = sanitizeTextInput(destinationCode, 24).toUpperCase()
  if (!key || !supervisor?.id) {
    throw new Error('Valid destination code and supervisor are required.')
  }

  const currentMap = getDestinationSupervisorAssignments()
  const updatedMap = {
    ...currentMap,
    [key]: {
      destinationCode: key,
      destinationName: sanitizeTextInput(destinationName || key, 120),
      supervisorId: supervisor.id,
      supervisorName: supervisor.name,
      supervisorCode: supervisor.supervisorCode || '',
      departmentName: supervisor.departmentName || '',
      assignedBy: actorName,
      updatedAt: new Date().toISOString(),
    },
  }
  saveDestinationSupervisorAssignments(updatedMap)
  void pushDestinationAssignment(updatedMap[key])

  createNotification({
    type: 'SUPERVISOR_ASSIGNED',
    title: `Destination Supervisor Updated: ${key}`,
    message: `${supervisor.name} assigned independently to ${destinationName || key}.`,
    targetRole: 'SUPERVISOR',
  })

  return updatedMap
}

/**
 * Removes the supervisor assignment from only the selected destination.
 * Preserves all other destination assignments.
 */
export function removeSupervisorFromDestination(destinationCode) {
  const key = sanitizeTextInput(destinationCode, 24).toUpperCase()
  if (!key) return getDestinationSupervisorAssignments()

  const currentMap = getDestinationSupervisorAssignments()
  if (!Object.prototype.hasOwnProperty.call(currentMap, key)) {
    return currentMap
  }

  const updatedMap = { ...currentMap }
  delete updatedMap[key]
  saveDestinationSupervisorAssignments(updatedMap)
  void removeDestinationAssignmentRemote(key)
  return updatedMap
}

export function hydrateDestinationAssignmentsFromServer(mapObj) {
  if (!mapObj || typeof mapObj !== 'object' || Array.isArray(mapObj)) return
  saveDestinationSupervisorAssignments(mapObj)
}

export function hydrateWorkersAndSupervisorsFromServer({ workers, supervisors } = {}) {
  if (Array.isArray(supervisors) && supervisors.length > 0) saveSupervisors(supervisors)
  if (Array.isArray(workers) && workers.length > 0) saveWorkers(workers)
}

export function getAllSupervisors() {
  if (typeof localStorage === 'undefined') {
    if (!memorySupervisors) memorySupervisors = [...INITIAL_SUPERVISORS]
    return memorySupervisors
  }
  try {
    const raw = localStorage.getItem(SUPERVISORS_STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      if (Array.isArray(parsed) && parsed.length > 0) return parsed
    }
  } catch {
    // Fallback
  }
  localStorage.setItem(SUPERVISORS_STORAGE_KEY, JSON.stringify(INITIAL_SUPERVISORS))
  return INITIAL_SUPERVISORS
}

function saveSupervisors(supervisors) {
  memorySupervisors = supervisors
  if (typeof localStorage !== 'undefined') {
    localStorage.setItem(SUPERVISORS_STORAGE_KEY, JSON.stringify(supervisors))
  }
  emitRealtimeEvent({ type: 'SUPERVISORS_UPDATED' })
}

export function getAllWorkers() {
  if (typeof localStorage === 'undefined') {
    if (!memoryWorkers) memoryWorkers = [...INITIAL_WORKERS]
    return memoryWorkers
  }
  try {
    const raw = localStorage.getItem(WORKERS_STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      if (Array.isArray(parsed) && parsed.length > 0) return parsed
    }
  } catch {
    // Fallback
  }
  localStorage.setItem(WORKERS_STORAGE_KEY, JSON.stringify(INITIAL_WORKERS))
  return INITIAL_WORKERS
}

function saveWorkers(workers) {
  memoryWorkers = workers
  if (typeof localStorage !== 'undefined') {
    localStorage.setItem(WORKERS_STORAGE_KEY, JSON.stringify(workers))
  }
  emitRealtimeEvent({ type: 'WORKERS_UPDATED' })
}

export function updateWorkerAvailability(workerId, availabilityStatus) {
  const workers = getAllWorkers().map((w) =>
    w.id === workerId ? { ...w, availabilityStatus } : w,
  )
  saveWorkers(workers)
  void pushWorkerAvailability(workerId, availabilityStatus)
  return workers
}

export function assignSupervisorToIncident(
  incidentId,
  supervisor,
  department,
  actorName = 'District Coordinator',
) {
  const existingIncident = getAllIncidents().find((inc) => inc.id === incidentId)
  const previousSupervisorId = existingIncident?.assignedSupervisorId || null

  const updated = transitionIncident(incidentId, {
    status: 'ASSIGNED',
    assignedSupervisorId: supervisor.id,
    assignedSupervisorName: supervisor.name,
    departmentCode: department?.departmentCode || supervisor.departmentCodes[0],
    departmentName: department?.departmentName || supervisor.departmentName,
    actor: actorName,
    remarks: `Assigned by Coordinator to Supervisor ${supervisor.name} (${department?.departmentName || supervisor.departmentName}).`,
  })

  if (updated) {
    if (previousSupervisorId !== supervisor.id) {
      const supervisors = getAllSupervisors().map((s) => {
        if (s.id === supervisor.id) {
          return { ...s, pendingTasks: (s.pendingTasks || 0) + 1 }
        }
        if (previousSupervisorId && s.id === previousSupervisorId) {
          return { ...s, pendingTasks: Math.max(0, (s.pendingTasks || 1) - 1) }
        }
        return s
      })
      saveSupervisors(supervisors)
      void pushIncidentUpdate(updated, { supervisors })
    }

    createNotification({
      type: 'SUPERVISOR_ASSIGNED',
      title: `Supervisor Assigned: ${updated.incidentCode}`,
      message: `Assigned to ${supervisor.name} at ${updated.ghatName}.`,
      incidentCode: updated.incidentCode,
      targetRole: 'SUPERVISOR',
    })
  }

  return updated
}

export function removeSupervisorFromIncident(
  incidentId,
  actorName = 'District Coordinator',
) {
  const existingIncident = getAllIncidents().find((inc) => inc.id === incidentId)
  const previousSupervisorId = existingIncident?.assignedSupervisorId || null

  const updated = transitionIncident(incidentId, {
    status: 'UNDER_REVIEW',
    assignedSupervisorId: null,
    assignedSupervisorName: null,
    actor: actorName,
    remarks: 'Supervisor assignment removed for this incident by Coordinator.',
  })

  if (updated && previousSupervisorId) {
    const supervisors = getAllSupervisors().map((s) =>
      s.id === previousSupervisorId
        ? { ...s, pendingTasks: Math.max(0, (s.pendingTasks || 1) - 1) }
        : s,
    )
    saveSupervisors(supervisors)
  }

  return updated
}

export function supervisorAcceptAssignment(incidentId, supervisor) {
  const updated = transitionIncident(incidentId, {
    status: 'ACCEPTED_BY_SUPERVISOR',
    actor: supervisor?.name || 'Zone Supervisor',
    remarks: `${supervisor?.name || 'Supervisor'} accepted incident and is allocating field worker.`,
  })

  if (updated) {
    createNotification({
      type: 'TASK_ACCEPTED',
      title: `Supervisor Accepted: ${updated.incidentCode}`,
      message: `${supervisor?.name || 'Supervisor'} accepted ${updated.ghatName} task.`,
      incidentCode: updated.incidentCode,
      targetRole: 'COORDINATOR',
    })
  }

  return updated
}

export function assignWorkerToIncident(incidentId, worker, department, actorName = 'Zone Supervisor') {
  const workers = getAllWorkers().map((w) =>
    w.id === worker.id
      ? {
          ...w,
          availabilityStatus: 'Assigned',
          currentWorkload: (w.currentWorkload || 0) + 1,
        }
      : w,
  )
  saveWorkers(workers)

  const updated = transitionIncident(incidentId, {
    status: 'ASSIGNED_TO_WORKER',
    assignedWorkerId: worker.id,
    assignedWorkerName: worker.name,
    departmentCode: department?.departmentCode || worker.departmentCode,
    departmentName: department?.departmentName || worker.departmentName,
    actor: actorName,
    remarks: `Allocated to ${worker.name} (${worker.role}, ${worker.departmentName}).`,
  })

  if (updated) {
    createNotification({
      type: 'WORKER_ASSIGNED',
      title: `Worker Assigned: ${updated.incidentCode}`,
      message: `${worker.name} assigned at ${updated.facilityName}.`,
      incidentCode: updated.incidentCode,
      targetRole: 'WORKER',
    })
  }

  return updated
}

export function workerRespondToAssignment(incident, worker, accepted, reason = '') {
  if (!accepted) {
    const workers = getAllWorkers().map((w) =>
      w.id === worker.id
        ? {
            ...w,
            availabilityStatus: 'Available',
            currentWorkload: Math.max(0, (w.currentWorkload || 1) - 1),
          }
        : w,
    )
    saveWorkers(workers)

    createNotification({
      type: 'WORKER_DECLINED',
      title: `Reallocation Needed: ${incident.incidentCode}`,
      message: `${worker.name} declined task: ${sanitizeTextInput(reason, 120) || 'Unavailable'}.`,
      incidentCode: incident.incidentCode,
      targetRole: 'SUPERVISOR',
    })

    return transitionIncident(incident.id, {
      status: 'ACCEPTED_BY_SUPERVISOR',
      assignedWorkerId: null,
      assignedWorkerName: null,
      actor: worker.name,
      remarks: `Assignment declined by ${worker.name}: ${sanitizeTextInput(reason, 140) || 'Unavailable for task'}. Needs reallocation.`,
    })
  }

  const workers = getAllWorkers().map((w) =>
    w.id === worker.id ? { ...w, availabilityStatus: 'Working' } : w,
  )
  saveWorkers(workers)

  createNotification({
    type: 'WORK_STARTED',
    title: `Work Started: ${incident.incidentCode}`,
    message: `${worker.name} started work at ${incident.facilityName}.`,
    incidentCode: incident.incidentCode,
    targetRole: 'SUPERVISOR',
  })

  return transitionIncident(incident.id, {
    status: 'WORK_IN_PROGRESS',
    actor: worker.name,
    remarks: `${worker.name} accepted and started work at ${incident.facilityName}.`,
  })
}

export function workerRequestAssistance(incident, worker, helpDetails) {
  const cleanDetails = sanitizeTextInput(helpDetails, 240) || 'Additional field support requested.'
  createNotification({
    type: 'ASSISTANCE_REQUESTED',
    title: `Assistance Requested: ${incident.incidentCode}`,
    message: `${worker.name}: ${cleanDetails}`,
    incidentCode: incident.incidentCode,
    targetRole: 'SUPERVISOR',
  })

  return transitionIncident(incident.id, {
    status: incident.status,
    actor: worker.name,
    remarks: `Field assistance requested by ${worker.name}: ${cleanDetails}`,
  })
}

/**
 * Worker submits completion evidence.
 * Strictly transitions to AWAITING_SUPERVISOR_VERIFICATION (NEVER auto-resolves).
 */
export function workerUpdateTaskProgress(
  incident,
  worker,
  newStatus,
  notes = '',
  evidence = {},
) {
  const completionPhotoUrl =
    typeof evidence === 'string' ? evidence : evidence?.afterPhotoUrl || null
  const beforePhotoUrl =
    typeof evidence === 'object' ? evidence?.beforePhotoUrl || incident.beforePhotoUrl || null : null

  const requestedCompletion =
    newStatus === 'RESOLVED' ||
    newStatus === 'WORK_COMPLETED' ||
    newStatus === 'AWAITING_SUPERVISOR_VERIFICATION'

  const safeStatus = requestedCompletion ? 'AWAITING_SUPERVISOR_VERIFICATION' : 'WORK_IN_PROGRESS'

  const workers = getAllWorkers().map((w) => {
    if (w.id !== worker.id) return w
    if (safeStatus === 'AWAITING_SUPERVISOR_VERIFICATION') {
      const nextLoad = Math.max(0, (w.currentWorkload || 1) - 1)
      return {
        ...w,
        currentWorkload: nextLoad,
        availabilityStatus: nextLoad === 0 ? 'Available' : 'Assigned',
      }
    }
    return { ...w, availabilityStatus: 'Working' }
  })
  saveWorkers(workers)

  if (safeStatus === 'AWAITING_SUPERVISOR_VERIFICATION') {
    createNotification({
      type: 'VERIFICATION_REQUIRED',
      title: `Supervisor Verification Needed: ${incident.incidentCode}`,
      message: `${worker.name} uploaded completion evidence at ${incident.facilityName}.`,
      incidentCode: incident.incidentCode,
      targetRole: 'SUPERVISOR',
    })
  }

  const cleanNotes = sanitizeTextInput(notes, 300)

  return transitionIncident(incident.id, {
    status: safeStatus,
    beforePhotoUrl,
    afterPhotoUrl: completionPhotoUrl || incident.afterPhotoUrl || null,
    completionPhotoUrl: completionPhotoUrl || incident.completionPhotoUrl || null,
    workerCompletionNotes: cleanNotes || incident.workerCompletionNotes || '',
    actor: worker.name,
    remarks:
      cleanNotes ||
      (safeStatus === 'WORK_IN_PROGRESS'
        ? `${worker.name} updated progress on site.`
        : `${worker.name} marked Work Completed — Awaiting Supervisor Verification.`),
  })
}

/**
 * Step 8: Zone Supervisor inspects worker completion evidence and either
 * forwards to Coordinator verification or returns for rework.
 */
export function supervisorVerifyCompletion(incident, supervisor, approved, remarks = '') {
  const cleanRemarks = sanitizeTextInput(remarks, 240)
  const timestamp = new Date().toISOString()
  const supName = supervisor?.name || 'Zone Supervisor'
  const existingRecords = Array.isArray(incident.verificationRecords)
    ? incident.verificationRecords
    : []

  if (approved) {
    const supervisors = getAllSupervisors().map((s) =>
      s.id === supervisor?.id
        ? { ...s, pendingTasks: Math.max(0, (s.pendingTasks || 1) - 1) }
        : s,
    )
    saveSupervisors(supervisors)

    createNotification({
      type: 'VERIFICATION_REQUIRED',
      title: `Coordinator Final Approval Needed: ${incident.incidentCode}`,
      message: `${supName} verified field work at ${incident.ghatName}.`,
      incidentCode: incident.incidentCode,
      targetRole: 'COORDINATOR',
    })

    return transitionIncident(incident.id, {
      status: 'AWAITING_COORDINATOR_VERIFICATION',
      reworkReason: null,
      verificationRecords: [
        ...existingRecords,
        {
          id: `ver-${Date.now()}`,
          verifierRole: 'SUPERVISOR',
          verifierName: supName,
          decision: 'APPROVED',
          remarks: cleanRemarks || 'Completion evidence verified by Zone Supervisor.',
          timestamp,
        },
      ],
      actor: supName,
      remarks:
        cleanRemarks ||
        `Supervisor ${supName} approved completion. Awaiting Coordinator verification.`,
    })
  }

  // Rework requested: re-allocate back to assigned worker
  const reworkReason = cleanRemarks || 'Work quality unsatisfactory. Please revisit and upload updated proof.'
  if (incident.assignedWorkerId) {
    const workers = getAllWorkers().map((w) =>
      w.id === incident.assignedWorkerId
        ? {
            ...w,
            availabilityStatus: 'Assigned',
            currentWorkload: (w.currentWorkload || 0) + 1,
          }
        : w,
    )
    saveWorkers(workers)
  }

  createNotification({
    type: 'REWORK_REQUESTED',
    title: `Rework Required: ${incident.incidentCode}`,
    message: `${supName}: ${reworkReason}`,
    incidentCode: incident.incidentCode,
    targetRole: 'WORKER',
  })

  return transitionIncident(incident.id, {
    status: 'REWORK_REQUIRED',
    reworkReason,
    verificationRecords: [
      ...existingRecords,
      {
        id: `ver-${Date.now()}`,
        verifierRole: 'SUPERVISOR',
        verifierName: supName,
        decision: 'REWORK_REQUESTED',
        remarks: reworkReason,
        timestamp,
      },
    ],
    actor: supName,
    remarks: `Supervisor returned task for rework: ${reworkReason}`,
  })
}
