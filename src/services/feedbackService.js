/**
 * Dedicated Feedback Management Service — strictly separate from Incident Reporting.
 * Persists visitor/user suggestions, experience ratings, and service feedback in localStorage.
 */

import { sanitizeTextInput } from '../utils/qrParser.js'
import { emitRealtimeEvent } from './notificationService.js'
import { pushFeedbackCreate, pushFeedbackUpdate } from './backendSync.js'

const FEEDBACK_STORAGE_KEY = 'pushkaralu_feedback_v1'

export const FEEDBACK_TYPES = [
  { code: 'SUGGESTION', label: 'Suggestion' },
  { code: 'EXPERIENCE', label: 'Experience Feedback' },
  { code: 'COMPLAINT', label: 'Service Complaint' },
]

export const FEEDBACK_STATUSES = ['NEW', 'REVIEWED', 'RESOLVED', 'ARCHIVED']

const SEED_FEEDBACK = [
  {
    id: 'fb-demo-001',
    feedbackCode: 'FB-2027-101',
    type: 'SUGGESTION',
    rating: 5,
    locationHint: 'Rajahmundry Pushkar Ghat',
    subject: 'Telugu audio guide helped elderly pilgrims',
    message:
      'The Listen to Screen voice guide in Telugu was very clear for elders traveling with our family. More directional boards near East Gate would make it even better.',
    submittedByName: 'Venkateswara Rao (Demo)',
    status: 'REVIEWED',
    adminNotes: 'Noted for ghat signage expansion in Zone C.',
    createdAt: new Date(Date.now() - 3 * 3600000).toISOString(),
    updatedAt: new Date(Date.now() - 2 * 3600000).toISOString(),
    isDemoData: true,
  },
  {
    id: 'fb-demo-002',
    feedbackCode: 'FB-2027-102',
    type: 'EXPERIENCE',
    rating: 4,
    locationHint: 'Kotilingala Ghat',
    subject: 'QR scan opened reporting page quickly',
    message:
      'Scanning the QR board near the drinking water stand identified our ghat immediately without needing typing or login.',
    submittedByName: 'Padma Lakshmi (Demo)',
    status: 'NEW',
    adminNotes: '',
    createdAt: new Date(Date.now() - 55 * 60000).toISOString(),
    updatedAt: new Date(Date.now() - 55 * 60000).toISOString(),
    isDemoData: true,
  },
]

let memoryFeedback = null

function loadFeedback() {
  if (typeof localStorage === 'undefined') {
    if (!memoryFeedback) memoryFeedback = [...SEED_FEEDBACK]
    return memoryFeedback
  }
  try {
    const raw = localStorage.getItem(FEEDBACK_STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      if (Array.isArray(parsed)) return parsed
    }
  } catch {
    // Fallback to initial seed
  }
  localStorage.setItem(FEEDBACK_STORAGE_KEY, JSON.stringify(SEED_FEEDBACK))
  return [...SEED_FEEDBACK]
}

function saveFeedback(list) {
  memoryFeedback = list
  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(FEEDBACK_STORAGE_KEY, JSON.stringify(list))
    } catch {
      // Ignore storage quota errors
    }
  }
  emitRealtimeEvent({ type: 'FEEDBACK_UPDATED', count: list.length })
}

export function getAllFeedback() {
  return loadFeedback().sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  )
}

export function submitFeedback({
  type = 'EXPERIENCE',
  rating = 5,
  locationHint = '',
  subject = '',
  message = '',
  submittedByName = '',
}) {
  const cleanMessage = sanitizeTextInput(message, 800)
  if (!cleanMessage) {
    throw new Error('Please write your feedback message before submitting.')
  }

  const validTypes = new Set(FEEDBACK_TYPES.map((t) => t.code))
  const safeType = validTypes.has(type) ? type : 'EXPERIENCE'
  const safeRating = Math.min(5, Math.max(1, Number(rating) || 5))
  const nowIso = new Date().toISOString()
  const codeNum = Math.floor(200 + Math.random() * 799)

  const entry = {
    id: `fb-${Date.now()}-${codeNum}`,
    feedbackCode: `FB-2027-${codeNum}`,
    type: safeType,
    rating: safeRating,
    locationHint: sanitizeTextInput(locationHint, 120),
    subject:
      sanitizeTextInput(subject, 120) ||
      `${FEEDBACK_TYPES.find((t) => t.code === safeType)?.label || 'Platform'} Feedback`,
    message: cleanMessage,
    submittedByName: sanitizeTextInput(submittedByName, 80) || 'Anonymous Visitor',
    status: 'NEW',
    adminNotes: '',
    createdAt: nowIso,
    updatedAt: nowIso,
    isDemoData: false,
  }

  const next = [entry, ...loadFeedback()]
  saveFeedback(next)
  void pushFeedbackCreate(entry)
  return entry
}

export function hydrateFeedbackFromServer(items) {
  if (!Array.isArray(items) || items.length === 0) return loadFeedback()
  saveFeedback(items)
  return items
}

export function updateFeedbackEntry(feedbackId, { status, adminNotes, actorName = 'Administrator' }) {
  const nextStatus = FEEDBACK_STATUSES.includes(status) ? status : undefined
  const cleanNotes = adminNotes !== undefined ? sanitizeTextInput(adminNotes, 400) : undefined
  const nowIso = new Date().toISOString()

  const next = loadFeedback().map((item) => {
    if (item.id !== feedbackId) return item
    return {
      ...item,
      status: nextStatus || item.status,
      adminNotes: cleanNotes !== undefined ? cleanNotes : item.adminNotes,
      reviewedBy: actorName,
      updatedAt: nowIso,
    }
  })

  saveFeedback(next)
  const updated = next.find((item) => item.id === feedbackId) || null
  if (updated) {
    void pushFeedbackUpdate(updated.feedbackCode, {
      status: updated.status,
      adminNotes: updated.adminNotes,
    })
  }
  return updated
}

export function deleteFeedbackEntry(feedbackId) {
  const existing = loadFeedback()
  const next = existing.filter((item) => item.id !== feedbackId)
  if (next.length === existing.length) return false
  saveFeedback(next)
  return true
}
