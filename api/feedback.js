import crypto from 'node:crypto'
import { metric } from '@vercel/functions'
import { sanitizeTextInput } from '../src/utils/qrParser.js'
import { isBlobConfigured, listJsonPrefix, putJson, getJson } from './_lib/blobStore.js'
import { verifyAuthorityRequest } from './_lib/authToken.js'

const FEEDBACK_PREFIX = 'db/feedback/'
const ALLOWED_TYPES = new Set(['SUGGESTION', 'EXPERIENCE', 'COMPLAINT'])
const ALLOWED_STATUSES = new Set(['NEW', 'REVIEWED', 'RESOLVED', 'ARCHIVED'])

const BASELINE_FEEDBACK = [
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
    createdAt: '2026-12-09T09:00:00.000Z',
    updatedAt: '2026-12-09T10:00:00.000Z',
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
    createdAt: '2026-12-10T08:00:00.000Z',
    updatedAt: '2026-12-10T08:00:00.000Z',
    isDemoData: true,
  },
]

async function loadAllFeedback() {
  const stored = await listJsonPrefix(FEEDBACK_PREFIX)
  const map = new Map(BASELINE_FEEDBACK.map((f) => [f.feedbackCode, f]))
  for (const item of stored) {
    if (item?.data?.feedbackCode) {
      map.set(item.data.feedbackCode, item.data)
    }
  }
  return Array.from(map.values()).sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  )
}

export default {
  async fetch(request) {
    try {
      if (request.method === 'GET') {
        const auth = verifyAuthorityRequest(request, ['COORDINATOR', 'SUPERVISOR'])
        if (!auth.ok) {
          return Response.json({ error: auth.error }, { status: auth.status })
        }
        const items = await loadAllFeedback()
        return Response.json({
          ok: true,
          storage: isBlobConfigured() ? 'vercel-blob' : 'memory',
          items,
        })
      }

      if (request.method === 'POST') {
        const body = await request.json().catch(() => ({}))
        const message = sanitizeTextInput(body?.message || '', 800)
        const subject = sanitizeTextInput(body?.subject || '', 120)
        if (!message && !subject) {
          return Response.json(
            { error: 'Please write a short feedback subject or message.' },
            { status: 400 },
          )
        }

        const safeType = ALLOWED_TYPES.has(String(body?.type || '').toUpperCase())
          ? String(body.type).toUpperCase()
          : 'EXPERIENCE'
        const numericRating = Math.min(5, Math.max(1, Number(body?.rating || 5)))
        const randomCode = crypto.randomInt(200, 9999)
        const feedbackCode = sanitizeTextInput(body?.feedbackCode || `FB-2027-${randomCode}`, 32).toUpperCase()
        const now = new Date().toISOString()

        const entry = {
          id: sanitizeTextInput(body?.id || `fb-${Date.now()}-${randomCode}`, 64),
          feedbackCode,
          type: safeType,
          rating: Number.isFinite(numericRating) ? numericRating : 5,
          locationHint: sanitizeTextInput(body?.locationHint || '', 120) || 'General Platform',
          subject: subject || message.slice(0, 60),
          message: message || subject,
          submittedByName: sanitizeTextInput(body?.submittedByName || '', 80) || 'Anonymous Visitor',
          status: 'NEW',
          adminNotes: '',
          createdAt: body?.createdAt || now,
          updatedAt: now,
          isDemoData: false,
        }

        await putJson(`${FEEDBACK_PREFIX}${feedbackCode}.json`, entry)
        metric('feedback.operations', 1, { method: 'POST', outcome: 'success' })
        return Response.json({ ok: true, entry }, { status: 201 })
      }

      if (request.method === 'PATCH') {
        const auth = verifyAuthorityRequest(request, ['COORDINATOR', 'SUPERVISOR'])
        if (!auth.ok) {
          return Response.json({ error: auth.error }, { status: auth.status })
        }
        const body = await request.json().catch(() => ({}))
        const feedbackCode = sanitizeTextInput(body?.feedbackCode || '', 32).toUpperCase()
        if (!feedbackCode) {
          return Response.json({ error: 'feedbackCode is required.' }, { status: 400 })
        }

        const existing =
          (await getJson(`${FEEDBACK_PREFIX}${feedbackCode}.json`)) ||
          BASELINE_FEEDBACK.find((f) => f.feedbackCode === feedbackCode)

        if (!existing) {
          return Response.json({ error: 'Feedback entry not found.' }, { status: 404 })
        }

        const nextStatus = ALLOWED_STATUSES.has(String(body?.status || '').toUpperCase())
          ? String(body.status).toUpperCase()
          : existing.status

        const updated = {
          ...existing,
          status: nextStatus,
          adminNotes:
            body?.adminNotes !== undefined
              ? sanitizeTextInput(body.adminNotes, 400)
              : existing.adminNotes,
          updatedAt: new Date().toISOString(),
        }

        await putJson(`${FEEDBACK_PREFIX}${feedbackCode}.json`, updated)
        metric('feedback.operations', 1, { method: 'PATCH', outcome: 'success' })
        return Response.json({ ok: true, entry: updated })
      }

      return Response.json({ error: 'Method not allowed' }, { status: 405 })
    } catch (err) {
      console.error('Feedback API error:', err)
      metric('feedback.operations', 1, { method: request.method || 'UNKNOWN', outcome: 'error' })
      return Response.json({ error: 'Feedback service error' }, { status: 500 })
    }
  },
}
