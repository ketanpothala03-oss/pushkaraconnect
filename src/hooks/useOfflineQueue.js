import { useCallback, useEffect, useState } from 'react'

const DRAFT_KEY = 'pushkaralu_report_draft_v1'
const QUEUE_KEY = 'pushkaralu_offline_queue_v1'

export function useOfflineQueue(onSubmitOnline) {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  )
  const [queuedReports, setQueuedReports] = useState(() => {
    try {
      const raw = localStorage.getItem(QUEUE_KEY)
      return raw ? JSON.parse(raw) : []
    } catch {
      return []
    }
  })

  useEffect(() => {
    const goOnline = () => setIsOnline(true)
    const goOffline = () => setIsOnline(false)
    window.addEventListener('online', goOnline)
    window.addEventListener('offline', goOffline)
    return () => {
      window.removeEventListener('online', goOnline)
      window.removeEventListener('offline', goOffline)
    }
  }, [])

  const saveDraft = useCallback((draft) => {
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify(draft))
    } catch {
      // Ignore quota issues
    }
  }, [])

  const loadDraft = useCallback(() => {
    try {
      const raw = localStorage.getItem(DRAFT_KEY)
      return raw ? JSON.parse(raw) : null
    } catch {
      return null
    }
  }, [])

  const clearDraft = useCallback(() => {
    localStorage.removeItem(DRAFT_KEY)
  }, [])

  const enqueueOfflineReport = useCallback((payload) => {
    const item = {
      queueId: `q-${Date.now()}`,
      payload,
      syncState: 'PENDING_SYNC',
      queuedAt: new Date().toISOString(),
    }
    setQueuedReports((prev) => {
      const next = [item, ...prev]
      localStorage.setItem(QUEUE_KEY, JSON.stringify(next))
      return next
    })
    return item
  }, [])

  const flushQueue = useCallback(async () => {
    if (!isOnline || !onSubmitOnline || queuedReports.length === 0) return []
    const synced = []
    const remaining = []

    for (const item of queuedReports) {
      try {
        const created = await onSubmitOnline(item.payload)
        synced.push(created)
      } catch {
        remaining.push({ ...item, syncState: 'FAILED' })
      }
    }

    setQueuedReports(remaining)
    localStorage.setItem(QUEUE_KEY, JSON.stringify(remaining))
    return synced
  }, [isOnline, onSubmitOnline, queuedReports])

  return {
    isOnline,
    queuedReports,
    saveDraft,
    loadDraft,
    clearDraft,
    enqueueOfflineReport,
    flushQueue,
  }
}
