/**
 * Persistent in-app notifications & cross-tab realtime event bus (Sections 11 & 15).
 */

const CHANNEL_NAME = 'pushkaralu_connect_events_v1'
const NOTIFICATIONS_KEY = 'pushkaralu_notifications_v1'
const listeners = new Set()
let memoryNotifications = []

let broadcastChannel = null
if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
  broadcastChannel = new BroadcastChannel(CHANNEL_NAME)
  broadcastChannel.onmessage = (event) => {
    listeners.forEach((fn) => fn(event.data))
  }
}

if (typeof window !== 'undefined') {
  window.addEventListener('storage', (event) => {
    if (
      event.key === 'pushkaralu_incidents_v1' ||
      event.key === 'pushkaralu_workers_v1' ||
      event.key === 'pushkaralu_supervisors_v1' ||
      event.key === NOTIFICATIONS_KEY
    ) {
      listeners.forEach((fn) => fn({ type: 'SYNC_STORAGE', key: event.key }))
    }
  })
}

export function subscribeRealtime(callback) {
  listeners.add(callback)
  return () => listeners.delete(callback)
}

export function emitRealtimeEvent(payload) {
  listeners.forEach((fn) => fn(payload))
  if (broadcastChannel) {
    try {
      broadcastChannel.postMessage(payload)
    } catch {
      // Ignore cross-tab serialization errors
    }
  }
}

export function getNotifications(targetRole = null) {
  let list = memoryNotifications
  if (typeof localStorage !== 'undefined') {
    try {
      const raw = localStorage.getItem(NOTIFICATIONS_KEY)
      const parsed = raw ? JSON.parse(raw) : []
      if (Array.isArray(parsed)) {
        list = parsed
      }
    } catch {
      list = memoryNotifications
    }
  }
  return targetRole
    ? list.filter((n) => n.targetRole === 'ALL' || n.targetRole === targetRole)
    : list
}

export function createNotification({
  type,
  title,
  message,
  incidentCode = null,
  targetRole = 'COORDINATOR',
}) {
  const entry = {
    id: `ntf-${Date.now()}-${Math.floor(Math.random() * 999)}`,
    type,
    title,
    message,
    incidentCode,
    targetRole,
    read: false,
    createdAt: new Date().toISOString(),
  }

  const existing = getNotifications()
  const next = [entry, ...existing].slice(0, 50)
  memoryNotifications = next

  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(NOTIFICATIONS_KEY, JSON.stringify(next))
    } catch {
      // Ignore storage quota errors
    }
  }

  emitRealtimeEvent({ type: 'NOTIFICATION_CREATED', notification: entry })
  return entry
}

export function markNotificationRead(notificationId) {
  const next = getNotifications().map((n) =>
    n.id === notificationId ? { ...n, read: true } : n,
  )
  memoryNotifications = next
  if (typeof localStorage !== 'undefined') {
    localStorage.setItem(NOTIFICATIONS_KEY, JSON.stringify(next))
  }
  emitRealtimeEvent({ type: 'NOTIFICATIONS_UPDATED' })
}

export function hydrateNotificationsFromServer(items) {
  if (!Array.isArray(items) || items.length === 0) return
  memoryNotifications = items
  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(NOTIFICATIONS_KEY, JSON.stringify(items))
    } catch {
      // Ignore storage quota errors
    }
  }
}

export function markAllNotificationsRead(targetRole = null) {
  const next = getNotifications().map((n) =>
    !targetRole || n.targetRole === 'ALL' || n.targetRole === targetRole
      ? { ...n, read: true }
      : n,
  )
  memoryNotifications = next
  if (typeof localStorage !== 'undefined') {
    localStorage.setItem(NOTIFICATIONS_KEY, JSON.stringify(next))
  }
  emitRealtimeEvent({ type: 'NOTIFICATIONS_UPDATED' })
}
