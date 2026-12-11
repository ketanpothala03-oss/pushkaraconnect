import { metric } from '@vercel/functions'
import { authenticateAuthority, verifyAuthorityRequest } from './_lib/authToken.js'

export default {
  async fetch(request) {
    if (request.method === 'GET') {
      const check = verifyAuthorityRequest(request, [], process.env)
      if (!check.ok) {
        return Response.json({ ok: false, error: check.error }, { status: check.status })
      }
      return Response.json({
        ok: true,
        authenticated: true,
        user: check.user,
      })
    }

    if (request.method === 'POST') {
      const body = await request.json().catch(() => ({}))
      const result = authenticateAuthority(
        {
          profileId: body?.profileId,
          role: body?.role,
          passcode: body?.passcode,
        },
        process.env,
      )

      metric('auth.logins', 1, {
        role: String(body?.role || body?.profileId || 'unknown').slice(0, 24),
        outcome: result.ok ? 'success' : 'rejected',
      })

      if (!result.ok) {
        return Response.json({ ok: false, error: result.error }, { status: result.status })
      }

      return Response.json({
        ok: true,
        user: result.user,
        token: result.token,
      })
    }

    return Response.json({ error: 'Method not allowed' }, { status: 405 })
  },
}
