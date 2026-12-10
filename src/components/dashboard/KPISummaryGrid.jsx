export function KPISummaryGrid({ incidents }) {
  const newCount = incidents.filter((i) => i.status === 'NEW' || i.status === 'UNDER_REVIEW').length
  const verifiedCount = incidents.filter((i) => i.status === 'VERIFIED').length
  const assignedCount = incidents.filter((i) => i.status === 'ASSIGNED' || i.status === 'ACCEPTED').length
  const inProgressCount = incidents.filter((i) => i.status === 'IN_PROGRESS').length
  const resolvedCount = incidents.filter((i) => i.status === 'RESOLVED' || i.status === 'CLOSED').length
  const emergencyCount = incidents.filter(
    (i) => i.priority === 'P0' && i.status !== 'RESOLVED' && i.status !== 'CLOSED',
  ).length

  const cards = [
    { label: 'Registered Ghats', value: 500, tone: 'border-stone-300 bg-white text-stone-900' },
    { label: 'Total Reports', value: incidents.length, tone: 'border-stone-300 bg-white text-stone-900' },
    { label: 'New / Review', value: newCount, tone: 'border-amber-300 bg-amber-50 text-amber-950' },
    { label: 'Verified', value: verifiedCount, tone: 'border-indigo-300 bg-indigo-50 text-indigo-950' },
    { label: 'Assigned / Work', value: assignedCount + inProgressCount, tone: 'border-blue-300 bg-blue-50 text-blue-950' },
    { label: 'Resolved', value: resolvedCount, tone: 'border-emerald-300 bg-emerald-50 text-emerald-950' },
    { label: 'Active P0 Emergency', value: emergencyCount, tone: 'border-red-400 bg-red-50 text-red-950' },
  ]

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
      {cards.map((card) => (
        <div
          key={card.label}
          className={`rounded-2xl border-2 p-3.5 shadow-sm ${card.tone}`}
        >
          <div className="text-xs font-bold uppercase tracking-wide opacity-80">
            {card.label}
          </div>
          <div className="mt-1 text-2xl sm:text-3xl font-black">{card.value}</div>
        </div>
      ))}
    </div>
  )
}
