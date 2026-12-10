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
    name: 'Anand Kumar (Demo Coordinator)',
    role: ROLES.COORDINATOR,
    departmentCode: 'ALL',
    departmentName: 'District Operations Desk',
    assignedScope: 'Demonstration District A (All Ghats)',
    passcodeHint: 'Demo Access',
  },
  {
    id: 'usr-sup-01',
    name: 'Srinivas Rao (Demo Supervisor)',
    role: ROLES.SUPERVISOR,
    supervisorId: 'sup-01',
    departmentCode: 'SANITATION',
    departmentName: 'Sanitation & Water Zone Team',
    assignedScope: 'GH-001 • Rajahmundry Pushkar Ghat',
    passcodeHint: 'Demo Access',
  },
  {
    id: 'usr-wrk-01',
    name: 'Ramesh Babu K. (Demo Worker)',
    role: ROLES.WORKER,
    workerId: 'wrk-101',
    departmentCode: 'WATER',
    departmentName: 'Water Supply Department',
    assignedScope: 'GH-024 • Kotilingala Ghat',
    passcodeHint: 'Demo Access',
  },
  {
    id: 'usr-vol-01',
    name: 'Surya Teja P. (Demo Volunteer)',
    role: ROLES.VOLUNTEER,
    workerId: 'wrk-104',
    departmentCode: 'ACCESSIBILITY',
    departmentName: 'Pilgrim Assistance Volunteers',
    assignedScope: 'GH-001 • Zone A',
    passcodeHint: 'Demo Access',
  },
]

export function getCurrentUser() {
  if (typeof localStorage === 'undefined') return null
  try {
    const raw = localStorage.getItem(AUTH_SESSION_KEY)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

export function loginWithDemoProfile(profileId) {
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
