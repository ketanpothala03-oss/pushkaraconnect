const QUEUE_KEY = 'pushkaralu_offline_report_queue_v1';
const DRAFT_KEY = 'pushkaralu_report_draft_v1';

export function getOfflineQueue() {
  try {
    const raw = localStorage.getItem(QUEUE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveOfflineQueue(items) {
  localStorage.setItem(QUEUE_KEY, JSON.stringify(items));
  window.dispatchEvent(new CustomEvent('pushkaralu:offline-queue-changed'));
}

export function enqueueOfflineReport(payload) {
  const queue = getOfflineQueue();
  const clientRequestId =
    payload.client_request_id ||
    (typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID()
      : undefined);
  const entry = {
    localId: `LOCAL-${Date.now()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
    payload: { ...payload, client_request_id: clientRequestId },
    syncStatus: 'pending_sync',
    errorMessage: null,
    createdAt: new Date().toISOString(),
  };
  queue.unshift(entry);
  saveOfflineQueue(queue);
  return entry;
}

export function removeQueuedReport(localId) {
  const queue = getOfflineQueue().filter((item) => item.localId !== localId);
  saveOfflineQueue(queue);
}

export async function flushOfflineQueue(submitFn) {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return { synced: [], failed: [] };
  const queue = getOfflineQueue();
  if (queue.length === 0) return { synced: [], failed: [] };

  const remaining = [];
  const synced = [];
  const failed = [];

  for (const item of queue) {
    try {
      const receipt = await submitFn(item.payload, { bypassOfflineQueue: true });
      synced.push({ localId: item.localId, receipt });
    } catch (err) {
      const updated = {
        ...item,
        syncStatus: 'failed',
        errorMessage: err?.message || 'Sync failed',
      };
      remaining.push(updated);
      failed.push(updated);
    }
  }

  saveOfflineQueue(remaining);
  return { synced, failed };
}

export function saveReportDraft(ghatCode, draft) {
  try {
    const all = JSON.parse(localStorage.getItem(DRAFT_KEY) || '{}');
    all[ghatCode] = { ...draft, savedAt: new Date().toISOString() };
    localStorage.setItem(DRAFT_KEY, JSON.stringify(all));
  } catch {
    // Ignore storage quota errors for drafts
  }
}

export function loadReportDraft(ghatCode) {
  try {
    const all = JSON.parse(localStorage.getItem(DRAFT_KEY) || '{}');
    return all[ghatCode] || null;
  } catch {
    return null;
  }
}

export function clearReportDraft(ghatCode) {
  try {
    const all = JSON.parse(localStorage.getItem(DRAFT_KEY) || '{}');
    delete all[ghatCode];
    localStorage.setItem(DRAFT_KEY, JSON.stringify(all));
  } catch {
    // Ignore
  }
}
