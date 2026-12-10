import { normalizePriority } from '../../utils/routingRules'

export function KPISummaryGrid({ incidents }) {
  const newReports = incidents.filter((i) => i.status === 'SUBMITTED').length
  const pendingReports = incidents.filter(
    (i) =>
      i.status !== 'VERIFIED_AND_RESOLVED' &&
      i.status !== 'REJECTED' &&
      i.status !== 'DUPLICATE',
  ).length
  const highPriority = incidents.filter((i) => {
    const p = normalizePriority(i.priority)
    return (p === 'CRITICAL' || p === 'HIGH') && i.status !== 'VERIFIED_AND_RESOLVED'
  }).length
  const assignedReports = incidents.filter(
    (i) =>
      i.status === 'ASSIGNED' ||
      i.status === 'ACCEPTED_BY_SUPERVISOR' ||
      i.status === 'ASSIGNED_TO_WORKER' ||
      i.status === 'WORK_IN_PROGRESS',
  ).length
  const completedReports = incidents.filter(
    (i) =>
      i.status === 'WORK_COMPLETED' ||
      i.status === 'AWAITING_SUPERVISOR_VERIFICATION' ||
      i.status === 'AWAITING_COORDINATOR_VERIFICATION',
  ).length
  const verifiedResolved = incidents.filter((i) => i.status === 'VERIFIED_AND_RESOLVED').length
  const rejectedReports = incidents.filter((i) => i.status === 'REJECTED').length

  const cards = [
    { label: 'Total Reports', value: incidents.length, tone: 'border-stone-300 bg-white text-stone-900' },
    { label: 'New Reports', value: newReports, tone: 'border-amber-300 bg-amber-50 text-amber-950' },
    { label: 'Pending', value: pendingReports, tone: 'border-yellow-300 bg-yellow-50 text-yellow-950' },
    { label: 'High / Critical', value: highPriority, tone: 'border-red-400 bg-red-50 text-red-950' },
    { label: 'Assigned / Active', value: assignedReports, tone: 'border-blue-300 bg-blue-50 text-blue-950' },
    { label: 'Completed (Verify)', value: completedReports, tone: 'border-violet-300 bg-violet-50 text-violet-950' },
    { label: 'Verified & Resolved', value: verifiedResolved, tone: 'border-emerald-300 bg-emerald-50 text-emerald-950' },
    { label: 'Rejected', value: rejectedReports, tone: 'border-stone-300 bg-stone-100 text-stone-800' },
  ]

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-8">
      {cards.map((card) => (
        <div
          key={card.label}
          className={`rounded-2xl border-2 p-3.5 shadow-sm ${card.tone}`}
        >
          <div className="text-[11px] font-bold uppercase tracking-wide opacity-80">
            {card.label}
          </div>
          <div className="mt-1 text-2xl font-black">{card.value}</div>
        </div>
      ))}
    </div>
  )
}
