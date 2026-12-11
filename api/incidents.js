import crypto from 'node:crypto'
import { metric } from '@vercel/functions'
import {
  INITIAL_INCIDENTS,
  INITIAL_SUPERVISORS,
  INITIAL_WORKERS,
} from '../src/utils/mockSeedData.js'
import { normalizePriority, suggestRoutingForCategory } from '../src/utils/routingRules.js'
import { sanitizeTextInput } from '../src/utils/qrParser.js'
import { classifyLifeSafetySignal } from '../src/utils/workSegregation.js'
import { getJson, isBlobConfigured, listJsonPrefix, putJson } from './_lib/blobStore.js'
import { verifyAuthorityRequest } from './_lib/authToken.js'

const INCIDENTS_PREFIX = 'db/incidents/'
const ASSIGNMENTS_KEY = 'db/meta/assignments.json'
const WORKERS_KEY = 'db/meta/workers.json'
const SUPERVISORS_KEY = 'db/meta/supervisors.json'
const NOTIFICATIONS_KEY = 'db/meta/notifications.json'

const ALLOWED_STATUSES = new Set([
  'SUBMITTED',
  'UNDER_REVIEW',
  'ASSIGNED',
  'ACCEPTED_BY_SUPERVISOR',
  'ASSIGNED_TO_WORKER',
  'WORK_IN_PROGRESS',
  'WORK_COMPLETED',
  'AWAITING_SUPERVISOR_VERIFICATION',
  'AWAITING_COORDINATOR_VERIFICATION',
  'REWORK_REQUIRED',
  'VERIFIED_AND_RESOLVED',
  'ESCALATED',
  'DUPLICATE',
  'REJECTED',
])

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
      updatedAt: '2026-12-09T09:00:00.000Z',
    },
    'GH-024': {
      destinationCode: 'GH-024',
      destinationName: 'Kotilingala Ghat',
      supervisorId: INITIAL_SUPERVISORS[2].id,
      supervisorName: INITIAL_SUPERVISORS[2].name,
      supervisorCode: INITIAL_SUPERVISORS[2].supervisorCode,
      departmentName: INITIAL_SUPERVISORS[2].departmentName,
      assignedBy: 'System Demo Seed',
      updatedAt: '2026-12-09T09:00:00.000Z',
    },
    'GH-215': {
      destinationCode: 'GH-215',
      destinationName: 'Dowleswaram Barrage Ghat',
      supervisorId: INITIAL_SUPERVISORS[3].id,
      supervisorName: INITIAL_SUPERVISORS[3].name,
      supervisorCode: INITIAL_SUPERVISORS[3].supervisorCode,
      departmentName: INITIAL_SUPERVISORS[3].departmentName,
      assignedBy: 'System Demo Seed',
      updatedAt: '2026-12-09T09:00:00.000Z',
    },
  }
}

async function loadAllIncidentsMerged() {
  const stored = await listJsonPrefix(INCIDENTS_PREFIX)
  const map = new Map(INITIAL_INCIDENTS.map((inc) => [inc.incidentCode.toUpperCase(), inc]))
  for (const rec of stored) {
    const inc = rec?.data
    if (inc?.incidentCode) {
      map.set(String(inc.incidentCode).toUpperCase(), inc)
    }
  }
  return Array.from(map.values()).sort(
    (a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime(),
  )
}

async function appendNotification(entry) {
  const current = (await getJson(NOTIFICATIONS_KEY)) || []
  const next = [
    {
      id: `notif-${Date.now()}-${crypto.randomInt(100, 999)}`,
      timestamp: new Date().toISOString(),
      read: false,
      ...entry,
    },
    ...current,
  ].slice(0, 50)
  await putJson(NOTIFICATIONS_KEY, next)
  return next
}

export default {
  async fetch(request) {
    const startedAt = performance.now()
    const url = new URL(request.url)

    try {
      if (request.method === 'GET') {
        const lookup = sanitizeTextInput(
          url.searchParams.get('code') || url.searchParams.get('token') || '',
          48,
        ).toUpperCase()

        const incidents = await loadAllIncidentsMerged()
        if (lookup) {
          const match =
            incidents.find(
              (inc) =>
                String(inc.incidentCode).toUpperCase() === lookup ||
                String(inc.trackingToken).toUpperCase() === lookup,
            ) || null
          if (!match) {
            return Response.json({ error: 'Tracking token or incident code not found' }, { status: 404 })
          }
          metric('incidents.operations', 1, { method: 'GET_TRACK', outcome: 'success' })
          return Response.json({ ok: true, incident: match })
        }

        const auth = verifyAuthorityRequest(request, ['COORDINATOR', 'SUPERVISOR', 'WORKER'])
        if (!auth.ok) {
          return Response.json({ error: auth.error }, { status: auth.status })
        }

        const [destinationSupervisors, workers, supervisors, notifications] = await Promise.all([
          getJson(ASSIGNMENTS_KEY),
          getJson(WORKERS_KEY),
          getJson(SUPERVISORS_KEY),
          getJson(NOTIFICATIONS_KEY),
        ])

        return Response.json({
          ok: true,
          storage: isBlobConfigured() ? 'vercel-blob' : 'memory',
          incidents,
          destinationSupervisors: destinationSupervisors || buildInitialDestinationAssignments(),
          workers: workers || INITIAL_WORKERS,
          supervisors: supervisors || INITIAL_SUPERVISORS,
          notifications: notifications || [],
        })
      }

      if (request.method === 'POST') {
        const body = await request.json().catch(() => ({}))
        const clientRequestId = sanitizeTextInput(body?.clientRequestId || '', 80)

        const existingIncidents = await loadAllIncidentsMerged()
        if (clientRequestId) {
          const existingDup = existingIncidents.find((i) => i.clientRequestId === clientRequestId)
          if (existingDup) {
            return Response.json({ ok: true, incident: existingDup, deduplicated: true })
          }
        }

        const description = sanitizeTextInput(body?.description || '', 500)
        const category = sanitizeTextInput(body?.category || 'infrastructure-repair', 60)
        const routing = suggestRoutingForCategory(category)
        const safety = classifyLifeSafetySignal({ category, description })

        const requestedPriority = body?.priority
          ? normalizePriority(body.priority)
          : routing.priority
        const finalPriority = safety.isLifeSafety ? 'CRITICAL' : requestedPriority
        const isCritical = routing.isEmergency || finalPriority === 'CRITICAL'
        const status = isCritical ? 'ESCALATED' : 'SUBMITTED'

        const codeSuffix = String(crypto.randomInt(100000, 999999))
        const incidentCode = sanitizeTextInput(body?.incidentCode || `PK-2027-${codeSuffix}`, 40).toUpperCase()
        const tokenAlpha = crypto.randomBytes(2).toString('hex').toUpperCase().slice(0, 2)
        const tokenNum = String(crypto.randomInt(1000, 9999))
        const trackingToken = sanitizeTextInput(
          body?.trackingToken || `TRK-${tokenNum}-${tokenAlpha}`,
          40,
        ).toUpperCase()

        const timestamp = body?.submittedAt || new Date().toISOString()
        const submittedByRole = body?.submittedByRole === 'VOLUNTEER' ? 'VOLUNTEER' : 'PILGRIM'
        const volunteerName =
          submittedByRole === 'VOLUNTEER'
            ? sanitizeTextInput(body?.volunteerName || 'Registered Volunteer', 80)
            : null

        const newIncident = {
          id: sanitizeTextInput(body?.id || `inc-${Date.now()}-${codeSuffix}`, 80),
          clientRequestId: clientRequestId || null,
          incidentCode,
          trackingToken,
          ghatCode: sanitizeTextInput(body?.ghatCode || 'GH-001', 24).toUpperCase(),
          ghatName: sanitizeTextInput(body?.ghatName || 'Godavari Pushkar Ghat', 120),
          districtName: sanitizeTextInput(body?.districtName || 'East Godavari', 120),
          zoneCode: sanitizeTextInput(body?.zoneCode || 'Z01', 16),
          zoneName: sanitizeTextInput(body?.zoneName || 'Zone A', 120),
          facilityCode: body?.facilityCode ? sanitizeTextInput(body.facilityCode, 64) : null,
          facilityName: sanitizeTextInput(body?.facilityName || 'General Ghat Area', 160),
          qrIdentifier: body?.qrIdentifier ? sanitizeTextInput(body.qrIdentifier, 64).toUpperCase() : null,
          latitude: Number.isFinite(Number(body?.latitude)) ? Number(body.latitude) : 17.0005,
          longitude: Number.isFinite(Number(body?.longitude)) ? Number(body.longitude) : 81.7716,
          category,
          description,
          photographUrl: body?.photographUrl || null,
          priority: finalPriority,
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
            submittedByRole === 'VOLUNTEER' ? Boolean(body?.pilgrimConsentConfirmed) : true,
          submittedAt: timestamp,
          verifiedAt: null,
          resolvedAt: null,
          syncState: 'SUBMITTED',
          emergencyAcknowledged: false,
          history:
            Array.isArray(body?.history) && body.history.length > 0
              ? body.history
              : [
                  {
                    previousStatus: null,
                    newStatus: 'SUBMITTED',
                    timestamp,
                    actor:
                      submittedByRole === 'VOLUNTEER'
                        ? `Volunteer (${volunteerName}) with Pilgrim Consent`
                        : body?.sourceQr
                          ? `Public QR (${sanitizeTextInput(body.sourceQr, 80)})`
                          : 'Public Mobile Report',
                    remarks:
                      submittedByRole === 'VOLUNTEER'
                        ? 'Assisted report registered with pilgrim consent.'
                        : 'Incident submitted without registration.',
                  },
                  ...(isCritical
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

        await putJson(`${INCIDENTS_PREFIX}${incidentCode}.json`, newIncident)
        await appendNotification({
          type: isCritical ? 'INCIDENT_ESCALATED' : 'NEW_INCIDENT',
          title: isCritical ? `Critical Alert: ${incidentCode}` : `New Incident: ${incidentCode}`,
          message: `${newIncident.ghatName} • ${newIncident.facilityName}`,
          incidentCode,
          targetRole: 'COORDINATOR',
        })

        metric('incidents.operations', 1, { method: 'POST', outcome: 'success' })
        metric('incidents.latency_ms', Math.round(performance.now() - startedAt))
        return Response.json({ ok: true, incident: newIncident }, { status: 201 })
      }

      if (request.method === 'PATCH') {
        const auth = verifyAuthorityRequest(request, ['COORDINATOR', 'SUPERVISOR', 'WORKER'])
        if (!auth.ok) {
          return Response.json({ error: auth.error }, { status: auth.status })
        }
        const body = await request.json().catch(() => ({}))
        const action = sanitizeTextInput(body?.action || '', 48)

        if (action === 'upsert_incident') {
          const incoming = body?.incident
          const code = sanitizeTextInput(incoming?.incidentCode || '', 40).toUpperCase()
          if (!code || !ALLOWED_STATUSES.has(String(incoming?.status || ''))) {
            return Response.json({ error: 'Valid incident and status are required.' }, { status: 400 })
          }

          await putJson(`${INCIDENTS_PREFIX}${code}.json`, {
            ...incoming,
            incidentCode: code,
            updatedAt: new Date().toISOString(),
          })

          if (Array.isArray(body?.workers)) {
            await putJson(WORKERS_KEY, body.workers)
          }
          if (Array.isArray(body?.supervisors)) {
            await putJson(SUPERVISORS_KEY, body.supervisors)
          }
          if (body?.notification) {
            await appendNotification(body.notification)
          }

          metric('incidents.operations', 1, { method: 'PATCH', outcome: 'success' })
          return Response.json({ ok: true, incidentCode: code })
        }

        if (action === 'upsert_destination_supervisor') {
          if (auth.user.role !== 'COORDINATOR') {
            return Response.json({ error: 'Coordinator authority required.' }, { status: 403 })
          }
          const assignment = body?.assignment
          const key = sanitizeTextInput(assignment?.destinationCode || '', 24).toUpperCase()
          if (!key || !assignment?.supervisorId) {
            return Response.json({ error: 'Valid destination assignment is required.' }, { status: 400 })
          }
          const current = (await getJson(ASSIGNMENTS_KEY)) || buildInitialDestinationAssignments()
          const next = { ...current, [key]: { ...assignment, destinationCode: key } }
          await putJson(ASSIGNMENTS_KEY, next)
          return Response.json({ ok: true, destinationSupervisors: next })
        }

        if (action === 'remove_destination_supervisor') {
          if (auth.user.role !== 'COORDINATOR') {
            return Response.json({ error: 'Coordinator authority required.' }, { status: 403 })
          }
          const key = sanitizeTextInput(body?.destinationCode || '', 24).toUpperCase()
          const current = (await getJson(ASSIGNMENTS_KEY)) || buildInitialDestinationAssignments()
          const next = { ...current }
          delete next[key]
          await putJson(ASSIGNMENTS_KEY, next)
          return Response.json({ ok: true, destinationSupervisors: next })
        }

        if (action === 'update_worker_availability') {
          const workerId = sanitizeTextInput(body?.workerId || '', 64)
          const availabilityStatus = sanitizeTextInput(body?.availabilityStatus || '', 32)
          const currentWorkers = (await getJson(WORKERS_KEY)) || INITIAL_WORKERS
          const nextWorkers = currentWorkers.map((w) =>
            w.id === workerId ? { ...w, availabilityStatus } : w,
          )
          await putJson(WORKERS_KEY, nextWorkers)
          return Response.json({ ok: true, workers: nextWorkers })
        }

        return Response.json({ error: 'Unsupported PATCH action' }, { status: 400 })
      }

      return Response.json({ error: 'Method not allowed' }, { status: 405 })
    } catch (err) {
      console.error('Incidents API error:', err)
      metric('incidents.operations', 1, { method: request.method || 'UNKNOWN', outcome: 'error' })
      metric('incidents.latency_ms', Math.round(performance.now() - startedAt))
      return Response.json({ error: 'Incidents backend error' }, { status: 500 })
    }
  },
}
