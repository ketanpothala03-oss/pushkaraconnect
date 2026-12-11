/**
 * Incident CRUD, 12-stage lifecycle, escalation, duplicate linking & notifications.
 */

import { INITIAL_INCIDENTS } from '../utils/mockSeedData.js'
import { normalizePriority, suggestRoutingForCategory } from '../utils/routingRules.js'
import { sanitizeTextInput } from '../utils/qrParser.js'
import { createNotification, emitRealtimeEvent } from './notificationService.js'
import { pushIncidentUpdate, remoteCreateIncident, uploadEvidencePhoto } from './backendSync.js'

const STORAGE_KEY = 'pushkaralu_incidents_v2'
const MY_TOKENS_KEY = 'pushkaralu_my_tokens_v1'
let memoryIncidents = null

function normalizeLegacyIncident(inc) {
  const statusMap = {
    NEW: 'SUBMITTED',
    VERIFIED: 'UNDER_REVIEW',
    ACCEPTED: 'ACCEPTED_BY_SUPERVISOR',
    IN_PROGRESS: 'WORK_IN_PROGRESS',
    RESOLVED: 'VERIFIED_AND_RESOLVED',
    CLOSED: 'VERIFIED_AND_RESOLVED',
  }
  return {
    ...inc,
    priority: normalizePriority(inc.priority),
    status: statusMap[inc.status] || inc.status || 'SUBMITTED',
  }
}

function loadIncidents() {
  if (typeof localStorage === 'undefined') {
    if (!memoryIncidents) {
      memoryIncidents = [...INITIAL_INCIDENTS]
    }
    return memoryIncidents
  }
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed.map(normalizeLegacyIncident)
      }
    }
  } catch {
    // Fallback to seed data
  }
  localStorage.setItem(STORAGE_KEY, JSON.stringify(INITIAL_INCIDENTS))
  return INITIAL_INCIDENTS
}

function saveIncidents(incidents) {
  memoryIncidents = incidents
  if (typeof localStorage !== 'undefined') {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(incidents))
  }
  emitRealtimeEvent({ type: 'INCIDENTS_UPDATED', count: incidents.length })
}

export function getAllIncidents() {
  return loadIncidents().sort(
    (a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime(),
  )
}

export function getMySavedTokens() {
  if (typeof localStorage === 'undefined') return []
  try {
    const raw = localStorage.getItem(MY_TOKENS_KEY)
    return raw ? JSON.parse(raw) : []
  } catch {
    return []
  }
}

function saveMyToken(incident) {
  if (typeof localStorage === 'undefined') return
  try {
    const list = getMySavedTokens()
    const next = [
      {
        incidentCode: incident.incidentCode,
        trackingToken: incident.trackingToken,
        ghatName: incident.ghatName,
        category: incident.category,
        submittedAt: incident.submittedAt,
      },
      ...list.filter((item) => item.trackingToken !== incident.trackingToken),
    ].slice(0, 12)
    localStorage.setItem(MY_TOKENS_KEY, JSON.stringify(next))
  } catch {
    // Ignore storage quota errors
  }
}

function generateCodeAndToken() {
  const randomNum = Math.floor(1000 + Math.random() * 8999)
  const alpha = Math.random().toString(36).substring(2, 4).toUpperCase()
  const tokenNum = Math.floor(1000 + Math.random() * 8999)
  return {
    id: `inc-${Date.now()}-${randomNum}`,
    incidentCode: `PK-2027-${randomNum}`,
    trackingToken: `TRK-${tokenNum}-${alpha}`,
  }
}

export function createIncident(payload) {
  const incidents = loadIncidents()
  const routing = suggestRoutingForCategory(payload.category)
  const { id, incidentCode, trackingToken } = generateCodeAndToken()
  const timestamp = new Date().toISOString()

  const requestedPriority = payload.priority ? normalizePriority(payload.priority) : routing.priority
  const isCriticalIncident = routing.isEmergency || requestedPriority === 'CRITICAL'
  const status = isCriticalIncident ? 'ESCALATED' : 'SUBMITTED'
  const submittedByRole = payload.submittedByRole === 'VOLUNTEER' ? 'VOLUNTEER' : 'PILGRIM'
  const volunteerName =
    submittedByRole === 'VOLUNTEER'
      ? sanitizeTextInput(payload.volunteerName || 'Registered Volunteer', 80)
      : null

  const newIncident = {
    id,
    incidentCode,
    trackingToken,
    ghatCode: payload.ghatCode,
    ghatName: sanitizeTextInput(payload.ghatName, 120),
    districtName: sanitizeTextInput(payload.districtName, 120),
    zoneCode: sanitizeTextInput(payload.zoneCode || 'ZA', 16),
    zoneName: sanitizeTextInput(payload.zoneName || 'Zone A', 120),
    facilityCode: payload.facilityCode || null,
    facilityName: sanitizeTextInput(payload.facilityName || 'General Ghat Area', 160),
    qrIdentifier: payload.qrIdentifier || null,
    latitude: payload.latitude,
    longitude: payload.longitude,
    category: payload.category,
    description: sanitizeTextInput(payload.description || '', 500),
    photographUrl: payload.photographUrl || null,
    priority: requestedPriority,
    status,
    departmentCode: routing.departmentCode,
    departmentName: routing.departmentName,
    assignedSupervisorId: null,
    assignedSupervisorName: null,
    assignedWorkerId: null,
    assignedWorkerName: null,
    submittedByRole,
    volunteerName,
    pilgrimConsentConfirmed:
      submittedByRole === 'VOLUNTEER' ? Boolean(payload.pilgrimConsentConfirmed) : true,
    submittedAt: timestamp,
    verifiedAt: null,
    resolvedAt: null,
    syncState: 'SUBMITTED',
    emergencyAcknowledged: false,
    history: [
      {
        previousStatus: null,
        newStatus: 'SUBMITTED',
        timestamp,
        actor:
          submittedByRole === 'VOLUNTEER'
            ? `Volunteer (${volunteerName}) with Pilgrim Consent`
            : payload.sourceQr
              ? `Public QR (${payload.sourceQr})`
              : 'Public Mobile Report',
        remarks:
          submittedByRole === 'VOLUNTEER'
            ? 'Assisted report registered with pilgrim consent.'
            : 'Incident submitted without registration.',
      },
      ...(isCriticalIncident
        ? [
            {
              previousStatus: 'SUBMITTED',
              newStatus: 'ESCALATED',
              timestamp,
              actor: 'Priority Engine (CRITICAL)',
              remarks: 'Immediate emergency escalation to Coordinator & Life-Safety Desk.',
            },
          ]
        : []),
    ],
  }

  saveIncidents([newIncident, ...incidents])
  saveMyToken(newIncident)

  createNotification({
    type: isCriticalIncident ? 'INCIDENT_ESCALATED' : 'NEW_INCIDENT',
    title: isCriticalIncident
      ? `Critical Alert: ${incidentCode}`
      : `New Incident: ${incidentCode}`,
    message: `${newIncident.ghatName} • ${newIncident.facilityName}`,
    incidentCode,
    targetRole: 'COORDINATOR',
  })

  return newIncident
}

export function findIncidentByTokenOrCode(query) {
  const clean = String(query || '').trim().toUpperCase()
  if (!clean) return null
  return (
    getAllIncidents().find(
      (inc) =>
        inc.trackingToken.toUpperCase() === clean ||
        inc.incidentCode.toUpperCase() === clean,
    ) || null
  )
}

export function transitionIncident(incidentId, updates) {
  const incidents = loadIncidents()
  const timestamp = new Date().toISOString()

  const next = incidents.map((inc) => {
    if (inc.id !== incidentId) return inc
    const newStatus = updates.status || inc.status
    const historyEntry =
      newStatus !== inc.status || updates.remarks
        ? [
            {
              previousStatus: inc.status,
              newStatus,
              timestamp,
              actor: updates.actor || 'Coordinator',
              remarks: updates.remarks || `Status changed to ${newStatus}`,
              photographUrl: updates.completionPhotoUrl || null,
            },
          ]
        : []

    return {
      ...inc,
      ...updates,
      status: newStatus,
      verifiedAt:
        newStatus === 'VERIFIED_AND_RESOLVED' && !inc.verifiedAt ? timestamp : inc.verifiedAt,
      resolvedAt:
        newStatus === 'VERIFIED_AND_RESOLVED' && !inc.resolvedAt ? timestamp : inc.resolvedAt,
      history: [...(inc.history || []), ...historyEntry],
    }
  })

  saveIncidents(next)
  const updated = next.find((inc) => inc.id === incidentId) || null
  if (updated) {
    void pushIncidentUpdate(updated)
  }
  return updated
}

export function upsertIncidentFromServer(serverIncident) {
  if (!serverIncident?.incidentCode) return null
  const existing = loadIncidents()
  const filtered = existing.filter(
    (inc) =>
      inc.id !== serverIncident.id &&
      String(inc.incidentCode || '').toUpperCase() !== String(serverIncident.incidentCode).toUpperCase(),
  )
  saveIncidents([serverIncident, ...filtered])
  saveMyToken(serverIncident)
  return serverIncident
}

export function hydrateIncidentsFromServer(serverList) {
  if (!Array.isArray(serverList) || serverList.length === 0) return loadIncidents()
  saveIncidents(serverList.map(normalizeLegacyIncident))
  return loadIncidents()
}

export async function createIncidentWithBackend(payload) {
  const clientRequestId =
    payload.clientRequestId || `req-${Date.now()}-${Math.floor(Math.random() * 10000)}`
  const photoUrl = await uploadEvidencePhoto(payload.photographUrl)
  const res = await remoteCreateIncident({
    ...payload,
    photographUrl: photoUrl,
    clientRequestId,
  })
  if (res?.incident) {
    upsertIncidentFromServer(res.incident)
    return res.incident
  }
  throw new Error('Server did not confirm incident submission.')
}

export function acknowledgeEmergency(incidentId, operatorName = 'District Coordinator') {
  return transitionIncident(incidentId, {
    emergencyAcknowledged: true,
    status: 'UNDER_REVIEW',
    actor: operatorName,
    remarks: 'Critical escalation acknowledged by Coordinator.',
  })
}

export function escalateIncident(incidentId, reason = 'Delayed response escalation', actorName = 'Coordinator') {
  const updated = transitionIncident(incidentId, {
    status: 'ESCALATED',
    priority: 'CRITICAL',
    actor: actorName,
    remarks: sanitizeTextInput(reason, 200),
  })
  if (updated) {
    createNotification({
      type: 'INCIDENT_ESCALATED',
      title: `Escalated: ${updated.incidentCode}`,
      message: `${updated.ghatName} • ${reason}`,
      incidentCode: updated.incidentCode,
      targetRole: 'COORDINATOR',
    })
  }
  return updated
}

export function linkDuplicateIncident(duplicateId, primaryIncidentCode, actorName = 'Coordinator') {
  return transitionIncident(duplicateId, {
    status: 'DUPLICATE',
    duplicateOf: primaryIncidentCode,
    actor: actorName,
    remarks: `Linked as duplicate of ${primaryIncidentCode}. Supporting evidence preserved.`,
  })
}

/**
 * Steps 9 & 10: Coordinator performs final resolution verification.
 * Can APPROVE (-> VERIFIED_AND_RESOLVED), REWORK (-> REWORK_REQUIRED),
 * or REQUEST_EVIDENCE (-> AWAITING_SUPERVISOR_VERIFICATION).
 */
export function coordinatorFinalVerification(
  incidentId,
  decision,
  remarks = '',
  coordinatorName = 'District Coordinator',
) {
  const target = getAllIncidents().find((i) => i.id === incidentId)
  if (!target) return null

  const cleanRemarks = sanitizeTextInput(remarks, 240)
  const timestamp = new Date().toISOString()
  const existingRecords = Array.isArray(target.verificationRecords)
    ? target.verificationRecords
    : []

  if (decision === 'APPROVE') {
    createNotification({
      type: 'INCIDENT_RESOLVED',
      title: `Resolved: ${target.incidentCode}`,
      message: `Coordinator verified and closed ${target.ghatName} issue.`,
      incidentCode: target.incidentCode,
      targetRole: 'ALL',
    })

    return transitionIncident(incidentId, {
      status: 'VERIFIED_AND_RESOLVED',
      reworkReason: null,
      verificationRecords: [
        ...existingRecords,
        {
          id: `ver-${Date.now()}`,
          verifierRole: 'COORDINATOR',
          verifierName: coordinatorName,
          decision: 'APPROVED',
          remarks: cleanRemarks || 'Final resolution verified and approved by Coordinator.',
          timestamp,
        },
      ],
      actor: coordinatorName,
      remarks: cleanRemarks || 'Final resolution verified and approved by District Coordinator.',
    })
  }

  if (decision === 'REQUEST_EVIDENCE') {
    const note = cleanRemarks || 'Coordinator requested clearer completion evidence.'
    createNotification({
      type: 'VERIFICATION_REQUIRED',
      title: `Evidence Requested: ${target.incidentCode}`,
      message: `${coordinatorName}: ${note}`,
      incidentCode: target.incidentCode,
      targetRole: 'SUPERVISOR',
    })

    return transitionIncident(incidentId, {
      status: 'AWAITING_SUPERVISOR_VERIFICATION',
      reworkReason: note,
      verificationRecords: [
        ...existingRecords,
        {
          id: `ver-${Date.now()}`,
          verifierRole: 'COORDINATOR',
          verifierName: coordinatorName,
          decision: 'EVIDENCE_REQUESTED',
          remarks: note,
          timestamp,
        },
      ],
      actor: coordinatorName,
      remarks: `Coordinator requested additional evidence: ${note}`,
    })
  }

  const reworkNote = cleanRemarks || 'Coordinator rejected resolution and returned task for rework.'
  createNotification({
    type: 'REWORK_REQUESTED',
    title: `Coordinator Rework: ${target.incidentCode}`,
    message: `${coordinatorName}: ${reworkNote}`,
    incidentCode: target.incidentCode,
    targetRole: 'SUPERVISOR',
  })

  return transitionIncident(incidentId, {
    status: 'REWORK_REQUIRED',
    reworkReason: reworkNote,
    verificationRecords: [
      ...existingRecords,
      {
        id: `ver-${Date.now()}`,
        verifierRole: 'COORDINATOR',
        verifierName: coordinatorName,
        decision: 'REWORK_REQUESTED',
        remarks: reworkNote,
        timestamp,
      },
    ],
    actor: coordinatorName,
    remarks: `Coordinator rejected resolution — rework required: ${reworkNote}`,
  })
}
