import { metric } from '@vercel/functions'
import { executeAiAssist, sanitizeText } from './_lib/aiCore.js'

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
}

export default {
  async fetch(request) {
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: CORS_HEADERS })
    }
    if (request.method !== 'POST') {
      return Response.json({ error: 'Method not allowed' }, { status: 405, headers: CORS_HEADERS })
    }

    const startedAt = performance.now()
    let actionTag = 'unknown'

    try {
      const body = await request.json().catch(() => ({}))
      actionTag = sanitizeText(body?.action || 'unknown', 32) || 'unknown'
      const result = await executeAiAssist(body, process.env)
      metric('ai.requests', 1, {
        action: actionTag,
        outcome: result.payload?.fallback ? 'fallback' : 'success',
      })
      metric('ai.latency_ms', Math.round(performance.now() - startedAt), { action: actionTag })
      return Response.json(result.payload, { status: result.status, headers: CORS_HEADERS })
    } catch (err) {
      console.error('AI assist endpoint failure:', err)
      metric('ai.requests', 1, { action: actionTag, outcome: 'error' })
      metric('ai.latency_ms', Math.round(performance.now() - startedAt), { action: actionTag })
      return Response.json(
        { error: 'AI service temporarily unavailable', fallback: true },
        { status: 500, headers: CORS_HEADERS },
      )
    }
  },
}
