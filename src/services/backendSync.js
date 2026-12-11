/**
 * Browser-safe REST synchronization helper connecting frontend actions
 * to the Vercel Serverless Backend (/api/qr, /api/incidents, /api/feedback, /api/photo).
 * Never runs network calls during Node unit tests (typeof window === 'undefined').
 */

import { getAuthToken } from './authService.js'

export function canUseBackendApi() {
  return typeof window !== 'undefined' && typeof fetch === 'function'
}

async function apiJson(path, options = {}) {
  if (!canUseBackendApi()) return null
  const token = getAuthToken()
  const headers = {
    'Content-Type': 'application/json',
    ...options.headers,
  }
  if (token && !headers.Authorization) {
    headers.Authorization = `Bearer ${token}`
  }
  const response = await fetch(path, {
    ...options,
    headers,
  })
  if (!response.ok) {
    const body = await response.json().catch(() => ({}))
    throw new Error(body?.error || `Backend API error (${response.status})`)
  }
  return response.json()
}

export async function uploadEvidencePhoto(photographUrl) {
  if (!photographUrl || typeof photographUrl !== 'string') return null
  if (!photographUrl.startsWith('data:image/')) return photographUrl
  if (!canUseBackendApi()) return photographUrl
  try {
    const res = await apiJson('/api/photo', {
      method: 'POST',
      body: JSON.stringify({ dataUrl: photographUrl }),
    })
    return res?.url || photographUrl
  } catch {
    return photographUrl
  }
}

export async function remoteFetchQrList() {
  return apiJson('/api/qr')
}

export async function remoteLookupQrById(qrIdentifier) {
  return apiJson(`/api/qr?id=${encodeURIComponent(qrIdentifier)}`)
}

export async function pushQrEntry(entry) {
  if (!canUseBackendApi()) return null
  try {
    return await apiJson('/api/qr', {
      method: 'POST',
      body: JSON.stringify(entry),
    })
  } catch {
    return null
  }
}

export async function pushQrStatus(qrIdentifier, active) {
  if (!canUseBackendApi()) return null
  try {
    return await apiJson('/api/qr', {
      method: 'PATCH',
      body: JSON.stringify({ qrIdentifier, active }),
    })
  } catch {
    return null
  }
}

export async function removeQrEntry(qrIdentifier) {
  if (!canUseBackendApi()) return null
  try {
    return await apiJson(`/api/qr?id=${encodeURIComponent(qrIdentifier)}`, {
      method: 'DELETE',
    })
  } catch {
    return null
  }
}

export async function remoteFetchIncidentsPayload() {
  return apiJson('/api/incidents')
}

export async function fetchIncidentByTrackingRemote(query) {
  if (!canUseBackendApi() || !query) return null
  try {
    const res = await apiJson(`/api/incidents?code=${encodeURIComponent(query)}`)
    return res?.incident || null
  } catch {
    return null
  }
}

export async function remoteCreateIncident(payload) {
  return apiJson('/api/incidents', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export async function pushIncidentUpdate(incident, extras = {}) {
  if (!canUseBackendApi() || !incident) return null
  try {
    return await apiJson('/api/incidents', {
      method: 'PATCH',
      body: JSON.stringify({
        action: 'upsert_incident',
        incident,
        ...extras,
      }),
    })
  } catch {
    return null
  }
}

export async function pushDestinationAssignment(assignment) {
  if (!canUseBackendApi() || !assignment) return null
  try {
    return await apiJson('/api/incidents', {
      method: 'PATCH',
      body: JSON.stringify({
        action: 'upsert_destination_supervisor',
        assignment,
      }),
    })
  } catch {
    return null
  }
}

export async function removeDestinationAssignmentRemote(destinationCode) {
  if (!canUseBackendApi() || !destinationCode) return null
  try {
    return await apiJson('/api/incidents', {
      method: 'PATCH',
      body: JSON.stringify({
        action: 'remove_destination_supervisor',
        destinationCode,
      }),
    })
  } catch {
    return null
  }
}

export async function pushWorkerAvailability(workerId, availabilityStatus) {
  if (!canUseBackendApi() || !workerId) return null
  try {
    return await apiJson('/api/incidents', {
      method: 'PATCH',
      body: JSON.stringify({
        action: 'update_worker_availability',
        workerId,
        availabilityStatus,
      }),
    })
  } catch {
    return null
  }
}

export async function remoteFetchFeedback() {
  return apiJson('/api/feedback')
}

export async function pushFeedbackCreate(entry) {
  if (!canUseBackendApi() || !entry) return null
  try {
    return await apiJson('/api/feedback', {
      method: 'POST',
      body: JSON.stringify(entry),
    })
  } catch {
    return null
  }
}

export async function pushFeedbackUpdate(feedbackCode, updates) {
  if (!canUseBackendApi() || !feedbackCode) return null
  try {
    return await apiJson('/api/feedback', {
      method: 'PATCH',
      body: JSON.stringify({ feedbackCode, ...updates }),
    })
  } catch {
    return null
  }
}
