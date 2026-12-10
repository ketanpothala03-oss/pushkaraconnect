export function AnalyticsSummary({ incidents, workers }) {
  const byDepartment = incidents.reduce((acc, inc) => {
    const key = inc.departmentName || 'Unassigned'
    acc[key] = (acc[key] || 0) + 1
    return acc
  }, {})

  const byGhat = incidents.reduce((acc, inc) => {
    const key = `${inc.ghatCode} ${inc.ghatName}`
    acc[key] = (acc[key] || 0) + 1
    return acc
  }, {})

  const resolvedTimes = incidents
    .filter((i) => i.resolvedAt && i.submittedAt)
    .map((i) => (new Date(i.resolvedAt).getTime() - new Date(i.submittedAt).getTime()) / 60000)
  const avgResolutionMinutes = resolvedTimes.length
    ? Math.round(resolvedTimes.reduce((s, v) => s + v, 0) / resolvedTimes.length)
    : 0

  const deptEntries = Object.entries(byDepartment).sort((a, b) => b[1] - a[1])
  const ghatEntries = Object.entries(byGhat).sort((a, b) => b[1] - a[1]).slice(0, 5)
  const maxDept = Math.max(1, ...deptEntries.map(([, v]) => v))

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
      <div className="rounded-3xl border-2 border-stone-200 bg-white p-5">
        <h3 className="text-base font-extrabold text-stone-950">Department Workload</h3>
        <div className="mt-3 space-y-2.5">
          {deptEntries.map(([dept, count]) => (
            <div key={dept}>
              <div className="flex justify-between text-xs font-bold text-stone-700">
                <span>{dept}</span>
                <span>{count}</span>
              </div>
              <div className="mt-1 h-2.5 overflow-hidden rounded-full bg-stone-100">
                <div
                  className="h-full rounded-full bg-teal-600"
                  style={{ width: `${Math.round((count / maxDept) * 100)}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="rounded-3xl border-2 border-stone-200 bg-white p-5">
        <h3 className="text-base font-extrabold text-stone-950">Top Ghats by Reports</h3>
        <div className="mt-3 space-y-2">
          {ghatEntries.map(([ghat, count]) => (
            <div
              key={ghat}
              className="flex items-center justify-between rounded-xl bg-stone-50 px-3 py-2 text-sm font-bold"
            >
              <span className="truncate pr-2 text-stone-800">{ghat}</span>
              <span className="rounded-lg bg-orange-100 px-2 py-0.5 text-orange-900">
                {count}
              </span>
            </div>
          ))}
        </div>
      </div>

      <div className="rounded-3xl border-2 border-stone-200 bg-white p-5">
        <h3 className="text-base font-extrabold text-stone-950">Response & Workforce</h3>
        <div className="mt-3 grid grid-cols-2 gap-3">
          <div className="rounded-2xl bg-emerald-50 p-3">
            <div className="text-xs font-bold text-emerald-800">Avg Resolution</div>
            <div className="mt-1 text-2xl font-black text-emerald-950">
              {avgResolutionMinutes || '—'} min
            </div>
          </div>
          <div className="rounded-2xl bg-blue-50 p-3">
            <div className="text-xs font-bold text-blue-800">Available Staff</div>
            <div className="mt-1 text-2xl font-black text-blue-950">
              {workers.filter((w) => w.availabilityStatus === 'Available').length}/{workers.length}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
