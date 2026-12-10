/**
 * Worker & volunteer assignment service (architecture.md Sections 7, 9 & 18).
 */

import { INITIAL_WORKERS } from '../utils/mockSeedData'
import { transitionIncident } from './incidentService'
import { emitRealtimeEvent } from './notificationService'

const WORKERS_STORAGE_KEY = 'pushkaralu_workers_v1'

export function getAllWorkers() {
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
  localStorage.setItem(WORKERS_STORAGE_KEY, JSON.stringify(workers))
  emitRealtimeEvent({ type: 'WORKERS_UPDATED' })
}

export function updateWorkerAvailability(workerId, availabilityStatus) {
  const workers = getAllWorkers().map((w) =>
    w.id === workerId ? { ...w, availabilityStatus } : w,
  )
  saveWorkers(workers)
  return workers
}

export function assignWorkerToIncident(incidentId, worker, department) {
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

  return transitionIncident(incidentId, {
    status: 'ASSIGNED',
    assignedWorkerId: worker.id,
    assignedWorkerName: worker.name,
    departmentCode: department?.departmentCode || worker.departmentCode,
    departmentName: department?.departmentName || worker.departmentName,
    actor: 'Control Room Operator',
    remarks: `Assigned to ${worker.name} (${worker.role}, ${worker.departmentName}).`,
  })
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

    return transitionIncident(incident.id, {
      status: 'VERIFIED',
      assignedWorkerId: null,
      assignedWorkerName: null,
      actor: worker.name,
      remarks: `Assignment declined by ${worker.name}: ${reason || 'Unavailable for task'}. Needs reassignment.`,
    })
  }

  const workers = getAllWorkers().map((w) =>
    w.id === worker.id ? { ...w, availabilityStatus: 'Working' } : w,
  )
  saveWorkers(workers)

  return transitionIncident(incident.id, {
    status: 'ACCEPTED',
    actor: worker.name,
    remarks: `${worker.name} accepted the task and is heading to ${incident.facilityName}.`,
  })
}

export function workerUpdateTaskProgress(incident, worker, newStatus, notes = '', completionPhotoUrl = null) {
  const workers = getAllWorkers().map((w) => {
    if (w.id !== worker.id) return w
    if (newStatus === 'RESOLVED') {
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

  return transitionIncident(incident.id, {
    status: newStatus,
    completionPhotoUrl: completionPhotoUrl || incident.completionPhotoUrl || null,
    actor: worker.name,
    remarks:
      notes ||
      (newStatus === 'IN_PROGRESS'
        ? `${worker.name} started work on site.`
        : `${worker.name} marked task resolved.`),
  })
}
