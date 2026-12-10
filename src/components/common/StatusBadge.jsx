import { PRIORITIES, STATUS_META } from '../../utils/constants';

export function PriorityBadge({ priority }) {
  const meta = PRIORITIES[priority] || PRIORITIES.P3;
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold ${meta.badgeClass}`}
    >
      {meta.shortLabel}
    </span>
  );
}

export function StatusBadge({ status }) {
  const meta = STATUS_META[status] || {
    label: status,
    badgeClass: 'bg-stone-100 text-stone-700 border-stone-300',
  };
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold ${meta.badgeClass}`}
    >
      {meta.label}
    </span>
  );
}

export function formatRelativeTime(iso) {
  if (!iso) return '—';
  const diffMin = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (diffMin < 1) return 'Just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  const hrs = Math.floor(diffMin / 60);
  if (hrs < 24) return `${hrs}h ${diffMin % 60}m ago`;
  return new Date(iso).toLocaleDateString();
}
