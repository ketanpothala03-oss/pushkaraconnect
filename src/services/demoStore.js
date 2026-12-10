import { buildInitialDemoState } from './demoData';

const STORAGE_KEY = 'pushkaralu_connect_demo_db_v1';
const CHANNEL_NAME = 'pushkaralu_connect_realtime_v1';

let channel = null;
try {
  if (typeof BroadcastChannel !== 'undefined') {
    channel = new BroadcastChannel(CHANNEL_NAME);
  }
} catch {
  channel = null;
}

export function getDemoState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      return JSON.parse(raw);
    }
  } catch {
    // Re-seed below
  }
  const initial = buildInitialDemoState();
  saveDemoState(initial, { broadcast: false });
  return initial;
}

export function saveDemoState(nextState, { broadcast = true } = {}) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(nextState));
  if (broadcast) {
    window.dispatchEvent(new CustomEvent('pushkaralu:demo-updated'));
    if (channel) {
      channel.postMessage({ type: 'STATE_UPDATED', ts: Date.now() });
    }
  }
}

export function mutateDemoState(mutator) {
  const current = getDemoState();
  const result = mutator(current);
  saveDemoState(current);
  return result;
}

export function resetDemoState() {
  const initial = buildInitialDemoState();
  saveDemoState(initial);
  return initial;
}

export function subscribeDemoUpdates(callback) {
  const onLocal = () => callback();
  const onStorage = (e) => {
    if (e.key === STORAGE_KEY) callback();
  };
  const onChannel = () => callback();

  window.addEventListener('pushkaralu:demo-updated', onLocal);
  window.addEventListener('storage', onStorage);
  if (channel) {
    channel.addEventListener('message', onChannel);
  }

  return () => {
    window.removeEventListener('pushkaralu:demo-updated', onLocal);
    window.removeEventListener('storage', onStorage);
    if (channel) {
      channel.removeEventListener('message', onChannel);
    }
  };
}
