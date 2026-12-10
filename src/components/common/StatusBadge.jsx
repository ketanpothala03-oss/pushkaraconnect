import { PRIORITY_LEVELS } from '../../utils/routingRules'

const STATUS_STYLES = {
  NEW: 'bg-amber-100 text-amber-950 border-amber-400',
  UNDER_REVIEW: 'bg-yellow-100 text-yellow-950 border-yellow-400',
  VERIFIED: 'bg-indigo-100 text-indigo-950 border-indigo-400',
  ASSIGNED: 'bg-blue-100 text-blue-950 border-blue-400',
  ACCEPTED: 'bg-sky-100 text-sky-950 border-sky-400',
  IN_PROGRESS: 'bg-cyan-100 text-cyan-950 border-cyan-500',
  RESOLVED: 'bg-emerald-100 text-emerald-950 border-emerald-500',
  CLOSED: 'bg-stone-200 text-stone-900 border-stone-400',
  REJECTED: 'bg-stone-200 text-stone-700 border-stone-400',
  DUPLICATE: 'bg-purple-100 text-purple-950 border-purple-400',
  ESCALATED: 'bg-red-100 text-red-950 border-red-500',
  REOPENED: 'bg-orange-100 text-orange-950 border-orange-500',
}

export function StatusBadge({ status }) {
  const style = STATUS_STYLES[status] || 'bg-stone-100 text-stone-900 border-stone-300'
  return (
    <span className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-extrabold tracking-wide ${style}`}>
      {String(status || 'NEW').replace(/_/g, ' ')}
    </span>
  )
}

export function PriorityBadge({ priority }) {
  const info = PRIORITY_LEVELS[priority] || PRIORITY_LEVELS.P3
  return (
    <span className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-extrabold ${info.badgeClass}`}>
      {info.code} • {info.label}
    </span>
  )
}
