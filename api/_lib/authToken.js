import crypto from 'node:crypto'

export const AUTHORITY_PROFILES = [
  {
    id: 'usr-coord-01',
    name: 'Anand Kumar (District Coordinator)',
    role: 'COORDINATOR',
    departmentCode: 'ALL',
    departmentName: 'District Operations Desk',
    assignedScope: 'Demonstration District A (All Ghats)',
  },
  {
    id: 'usr-sup-01',
    name: 'Srinivas Rao (Zone Supervisor)',
    role: 'SUPERVISOR',
    supervisorId: 'sup-01',
    departmentCode: 'SANITATION',
    departmentName: 'Sanitation & Water Zone Team',
    assignedScope: 'GH-001 • Rajahmundry Pushkar Ghat',
  },
  {
    id: 'usr-wrk-01',
    name: 'Ramesh Babu K. (Field Worker)',
    role: 'WORKER',
    workerId: 'wrk-101',
    departmentCode: 'WATER',
    departmentName: 'Water Supply Department',
    assignedScope: 'GH-024 • Kotilingala Ghat',
  },
  {
    id: 'usr-vol-01',
    name: 'Surya Teja P. (Authorized Volunteer)',
    role: 'VOLUNTEER',
    workerId: 'wrk-104',
    departmentCode: 'ACCESSIBILITY',
    departmentName: 'Pilgrim Assistance Volunteers',
    assignedScope: 'GH-001 • Zone A',
  },
]

const ROLE_ENV_KEYS = {
  COORDINATOR: 'STAFF_COORDINATOR_PIN',
  SUPERVISOR: 'STAFF_SUPERVISOR_PIN',
  WORKER: 'STAFF_WORKER_PIN',
  VOLUNTEER: 'STAFF_VOLUNTEER_PIN',
}

function getSigningSecret() {
  return process.env.AUTH_SESSION_SECRET || ''
}

function sha256Buffer(value) {
  return crypto.createHash('sha256').update(String(value || '')).digest()
}

function constantTimeMatch(a, b) {
  if (!a || !b) return false
  return crypto.timingSafeEqual(sha256Buffer(a), sha256Buffer(b))
}

export function authenticateAuthority({ profileId = '', role = '', passcode = '' }, env = process.env) {
  const cleanCode = String(passcode || '').trim()
  if (!cleanCode) {
    return { ok: false, status: 400, error: 'Authority passcode is required.' }
  }

  const profile =
    AUTHORITY_PROFILES.find((p) => p.id === profileId) ||
    AUTHORITY_PROFILES.find((p) => p.role === String(role || '').toUpperCase())

  if (!profile) {
    return { ok: false, status: 400, error: 'Selected authority role was not found.' }
  }

  const envKey = ROLE_ENV_KEYS[profile.role]
  const configuredPin = String(env[envKey] || process.env[envKey] || '').trim()
  const signingSecret = String(env.AUTH_SESSION_SECRET || getSigningSecret() || '').trim()

  if (!configuredPin || !signingSecret) {
    return {
      ok: false,
      status: 503,
      error: 'Authority passcodes are not configured on this server.',
    }
  }

  if (!constantTimeMatch(cleanCode, configuredPin)) {
    return { ok: false, status: 401, error: 'Invalid Authority ID or Passcode.' }
  }

  const issuedAt = Date.now()
  const expiresAt = issuedAt + 12 * 60 * 60 * 1000 // 12 hours
  const sessionUser = {
    ...profile,
    isAuthorityVerified: true,
    signedInAt: new Date(issuedAt).toISOString(),
    expiresAt: new Date(expiresAt).toISOString(),
  }

  const payloadB64 = Buffer.from(
    JSON.stringify({ ...sessionUser, exp: expiresAt }),
    'utf8',
  ).toString('base64url')
  const sig = crypto.createHmac('sha256', signingSecret).update(payloadB64).digest('hex')

  return {
    ok: true,
    status: 200,
    user: sessionUser,
    token: `${payloadB64}.${sig}`,
  }
}

export function verifyAuthorityToken(rawToken, env = process.env) {
  const secret = String(env.AUTH_SESSION_SECRET || getSigningSecret() || '').trim()
  if (!secret || !rawToken || typeof rawToken !== 'string') return null

  const parts = rawToken.trim().split('.')
  if (parts.length !== 2) return null

  const [payloadB64, providedSig] = parts
  if (!payloadB64 || !providedSig) return null

  const expectedSig = crypto.createHmac('sha256', secret).update(payloadB64).digest('hex')
  const bufA = Buffer.from(providedSig, 'utf8')
  const bufB = Buffer.from(expectedSig, 'utf8')
  if (bufA.length !== bufB.length || !crypto.timingSafeEqual(bufA, bufB)) {
    return null
  }

  try {
    const parsed = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8'))
    if (!parsed?.role || !parsed?.exp || Date.now() > Number(parsed.exp)) {
      return null
    }
    return parsed
  } catch {
    return null
  }
}

export function verifyAuthorityRequest(request, allowedRoles = [], env = process.env) {
  const authHeader = request.headers.get('authorization') || ''
  const match = authHeader.match(/^Bearer\s+(.+)$/i)
  if (!match) {
    return {
      ok: false,
      status: 401,
      error: 'Authority login required to access controller operations.',
    }
  }

  const user = verifyAuthorityToken(match[1], env)
  if (!user) {
    return {
      ok: false,
      status: 401,
      error: 'Authority session expired or invalid. Please sign in again.',
    }
  }

  if (allowedRoles.length > 0 && !allowedRoles.includes(user.role)) {
    return {
      ok: false,
      status: 403,
      error: `Forbidden: requires ${allowedRoles.join(' or ')} authority.`,
    }
  }

  return { ok: true, status: 200, user }
}
