/**
 * Lightweight realtime & cross-tab event bus (architecture.md Section 15).
 * Syncs Public Reporting, Control Room Operations, and Worker Portal immediately.
 */

const CHANNEL_NAME = 'pushkaralu_connect_events_v1'
const listeners = new Set()

let broadcastChannel = null
if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
  broadcastChannel = new BroadcastChannel(CHANNEL_NAME)
  broadcastChannel.onmessage = (event) => {
    listeners.forEach((fn) => fn(event.data))
  }
}

if (typeof window !== 'undefined') {
  window.addEventListener('storage', (event) => {
    if (event.key === 'pushkaralu_incidents_v1' || event.key === 'pushkaralu_workers_v1') {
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
