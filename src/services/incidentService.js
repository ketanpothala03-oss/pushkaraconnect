/**
 * Incident CRUD, tracking, verification, duplicate linking & emergency escalation service.
 */

import { INITIAL_INCIDENTS } from '../utils/mockSeedData'
import { suggestRoutingForCategory } from '../utils/routingRules'
import { emitRealtimeEvent } from './notificationService'

const STORAGE_KEY = 'pushkaralu_incidents_v1'
const MY_TOKENS_KEY = 'pushkaralu_my_tokens_v1'

function loadIncidents() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      if (Array.isArray(parsed) && parsed.length > 0) return parsed
    }
  } catch {
    // Fallback to seed data
  }
  localStorage.setItem(STORAGE_KEY, JSON.stringify(INITIAL_INCIDENTS))
  return INITIAL_INCIDENTS
}

function saveIncidents(incidents) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(incidents))
  emitRealtimeEvent({ type: 'INCIDENTS_UPDATED', count: incidents.length })
}

export function getAllIncidents() {
  return loadIncidents().sort(
    (a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime(),
  )
}

export function getMySavedTokens() {
  try {
    const raw = localStorage.getItem(MY_TOKENS_KEY)
    return raw ? JSON.parse(raw) : []
  } catch {
    return []
  }
}

function saveMyToken(incident) {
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

  const status = routing.isEmergency ? 'ESCALATED' : 'NEW'

  const newIncident = {
    id,
    incidentCode,
    trackingToken,
    ghatCode: payload.ghatCode,
    ghatName: payload.ghatName,
    districtName: payload.districtName,
    zoneCode: payload.zoneCode || 'ZA',
    zoneName: payload.zoneName || 'Zone A',
    facilityCode: payload.facilityCode || null,
    facilityName: payload.facilityName || 'General Ghat Area',
    latitude: payload.latitude,
    longitude: payload.longitude,
    category: payload.category,
    description: payload.description || '',
    photographUrl: payload.photographUrl || null,
    priority: payload.priority || routing.priority,
    status,
    departmentCode: routing.departmentCode,
    departmentName: routing.departmentName,
    assignedWorkerId: null,
    assignedWorkerName: null,
    submittedAt: timestamp,
    verifiedAt: null,
    resolvedAt: null,
    syncState: 'SUBMITTED',
    emergencyAcknowledged: false,
    history: [
      {
        previousStatus: null,
        newStatus: 'NEW',
        timestamp,
        actor: payload.sourceQr ? `Public QR (${payload.sourceQr})` : 'Public Mobile Report',
        remarks: 'Incident submitted without registration.',
      },
      ...(routing.isEmergency
        ? [
            {
              previousStatus: 'NEW',
              newStatus: 'ESCALATED',
              timestamp,
              actor: 'Priority Engine (P0)',
              remarks: 'Immediate emergency escalation to Medical Response Operator.',
            },
          ]
        : []),
    ],
  }

  saveIncidents([newIncident, ...incidents])
  saveMyToken(newIncident)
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
              actor: updates.actor || 'Control Room Operator',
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
        newStatus === 'VERIFIED' && !inc.verifiedAt ? timestamp : inc.verifiedAt,
      resolvedAt:
        (newStatus === 'RESOLVED' || newStatus === 'CLOSED') && !inc.resolvedAt
          ? timestamp
          : inc.resolvedAt,
      history: [...(inc.history || []), ...historyEntry],
    }
  })

  saveIncidents(next)
  return next.find((inc) => inc.id === incidentId) || null
}

export function acknowledgeEmergency(incidentId, operatorName = 'Medical Duty Officer') {
  return transitionIncident(incidentId, {
    emergencyAcknowledged: true,
    status: 'VERIFIED',
    actor: operatorName,
    remarks: 'Emergency escalation acknowledged by duty medical operator.',
  })
}

export function linkDuplicateIncident(duplicateId, primaryIncidentCode) {
  return transitionIncident(duplicateId, {
    status: 'DUPLICATE',
    duplicateOf: primaryIncidentCode,
    actor: 'Control Room Operator',
    remarks: `Linked as duplicate of ${primaryIncidentCode}. Supporting evidence preserved.`,
  })
}
