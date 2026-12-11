/**
 * Role-based demonstration authentication & authorization service (Sections 7, 10 & 14).
 * Uses clear demonstration staff profiles when Supabase Auth is not configured.
 */

import { emitRealtimeEvent } from './notificationService.js'

const AUTH_SESSION_KEY = 'pushkaralu_auth_session_v1'

export const ROLES = {
  PILGRIM: 'PILGRIM',
  VOLUNTEER: 'VOLUNTEER',
  COORDINATOR: 'COORDINATOR',
  SUPERVISOR: 'SUPERVISOR',
  WORKER: 'WORKER',
}

export const DEMO_STAFF_PROFILES = [
  {
    id: 'usr-coord-01',
    name: 'Anand Kumar (District Coordinator)',
    role: ROLES.COORDINATOR,
    departmentCode: 'ALL',
    departmentName: 'District Operations Desk',
    assignedScope: 'Demonstration District A (All Ghats)',
  },
  {
    id: 'usr-sup-01',
    name: 'Srinivas Rao (Zone Supervisor)',
    role: ROLES.SUPERVISOR,
    supervisorId: 'sup-01',
    departmentCode: 'SANITATION',
    departmentName: 'Sanitation & Water Zone Team',
    assignedScope: 'GH-001 • Rajahmundry Pushkar Ghat',
  },
  {
    id: 'usr-wrk-01',
    name: 'Ramesh Babu K. (Field Worker)',
    role: ROLES.WORKER,
    workerId: 'wrk-101',
    departmentCode: 'WATER',
    departmentName: 'Water Supply Department',
    assignedScope: 'GH-024 • Kotilingala Ghat',
  },
  {
    id: 'usr-vol-01',
    name: 'Surya Teja P. (Authorized Volunteer)',
    role: ROLES.VOLUNTEER,
    workerId: 'wrk-104',
    departmentCode: 'ACCESSIBILITY',
    departmentName: 'Pilgrim Assistance Volunteers',
    assignedScope: 'GH-001 • Zone A',
  },
]

export function getCurrentUser() {
  if (typeof localStorage === 'undefined') return null
  try {
    const raw = localStorage.getItem(AUTH_SESSION_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    if (parsed?.expiresAt && Date.now() > new Date(parsed.expiresAt).getTime()) {
      localStorage.removeItem(AUTH_SESSION_KEY)
      return null
    }
    return parsed
  } catch {
    return null
  }
}

export function getAuthToken() {
  const user = getCurrentUser()
  return user?.token || ''
}

export async function loginWithAuthorityPasscode({ profileId, role, passcode }) {
  const cleanCode = String(passcode || '').trim()
  if (!cleanCode) {
    throw new Error('Please enter your Authority Passcode.')
  }

  const response = await fetch('/api/auth', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ profileId, role, passcode: cleanCode }),
  })
  const data = await response.json().catch(() => ({}))
  if (!response.ok || !data?.ok || !data?.token || !data?.user) {
    throw new Error(data?.error || 'Invalid Authority ID or Passcode.')
  }

  const session = {
    ...data.user,
    token: data.token,
  }
  if (typeof localStorage !== 'undefined') {
    localStorage.setItem(AUTH_SESSION_KEY, JSON.stringify(session))
  }
  emitRealtimeEvent({ type: 'AUTH_CHANGED', user: session })
  return session
}

export function loginWithDemoProfile(profileId) {
  if (typeof window !== 'undefined') {
    throw new Error('Authority passcode login is required in browser sessions.')
  }
  const profile = DEMO_STAFF_PROFILES.find((p) => p.id === profileId)
  if (!profile) {
    throw new Error('Selected demonstration profile was not found.')
  }
  const session = {
    ...profile,
    isDemoAccount: true,
    signedInAt: new Date().toISOString(),
  }
  if (typeof localStorage !== 'undefined') {
    localStorage.setItem(AUTH_SESSION_KEY, JSON.stringify(session))
  }
  emitRealtimeEvent({ type: 'AUTH_CHANGED', user: session })
  return session
}

export function logoutUser() {
  if (typeof localStorage !== 'undefined') {
    localStorage.removeItem(AUTH_SESSION_KEY)
  }
  emitRealtimeEvent({ type: 'AUTH_CHANGED', user: null })
}

export function hasRoleAccess(user, allowedRoles = []) {
  if (!allowedRoles || allowedRoles.length === 0) return true
  if (!user || !user.role) return false
  return allowedRoles.includes(user.role)
}
