import { findRecurringHotspots } from '../../utils/routingRules'
import { PredictiveHotspotPanel } from './PredictiveHotspotPanel'

export function AnalyticsSummary({ incidents, workers, supervisors = [] }) {
  const byDepartment = incidents.reduce((acc, inc) => {
    const key = inc.departmentName || 'Unassigned'
    acc[key] = (acc[key] || 0) + 1
    return acc
  }, {})

  const byCategory = incidents.reduce((acc, inc) => {
    const key = String(inc.category || 'other').replace(/-/g, ' ')
    acc[key] = (acc[key] || 0) + 1
    return acc
  }, {})

  const byGhat = incidents.reduce((acc, inc) => {
    const key = `${inc.ghatCode} ${inc.ghatName}`
    acc[key] = (acc[key] || 0) + 1
    return acc
  }, {})

  const resolvedCount = incidents.filter((i) => i.status === 'VERIFIED_AND_RESOLVED').length
  const pendingCount = incidents.filter(
    (i) => i.status !== 'VERIFIED_AND_RESOLVED' && i.status !== 'REJECTED',
  ).length

  const resolvedTimes = incidents
    .filter((i) => i.resolvedAt && i.submittedAt)
    .map((i) => (new Date(i.resolvedAt).getTime() - new Date(i.submittedAt).getTime()) / 60000)
  const avgResolutionMinutes = resolvedTimes.length
    ? Math.round(resolvedTimes.reduce((s, v) => s + v, 0) / resolvedTimes.length)
    : 0

  const hotspots = findRecurringHotspots(incidents)
  const deptEntries = Object.entries(byDepartment).sort((a, b) => b[1] - a[1])
  const categoryEntries = Object.entries(byCategory).sort((a, b) => b[1] - a[1]).slice(0, 6)
  const ghatEntries = Object.entries(byGhat).sort((a, b) => b[1] - a[1]).slice(0, 5)
  const maxDept = Math.max(1, ...deptEntries.map(([, v]) => v))
  const maxCat = Math.max(1, ...categoryEntries.map(([, v]) => v))

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-xl font-black text-stone-950">
          District Analytics & Recurring Hotspots
        </h2>
        <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-extrabold text-amber-900">
          Demonstration Data Analytics
        </span>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Department Workload */}
        <div className="rounded-3xl border-2 border-stone-200 bg-white p-5">
          <h3 className="text-base font-extrabold text-stone-950">Department-Wise Workload</h3>
          <div className="mt-3 space-y-2.5">
            {deptEntries.map(([dept, count]) => (
              <div key={dept}>
                <div className="flex justify-between text-xs font-bold text-stone-700">
                  <span>{dept}</span>
                  <span>{count}</span>
                </div>
                <div className="mt-1 h-2.5 overflow-hidden rounded-full bg-stone-100">
                  <div
                    className="h-full rounded-full bg-[#0f5e59]"
                    style={{ width: `${Math.round((count / maxDept) * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Incidents by Category */}
        <div className="rounded-3xl border-2 border-stone-200 bg-white p-5">
          <h3 className="text-base font-extrabold text-stone-950">Incidents by Category</h3>
          <div className="mt-3 space-y-2.5">
            {categoryEntries.map(([cat, count]) => (
              <div key={cat}>
                <div className="flex justify-between text-xs font-bold capitalize text-stone-700">
                  <span>{cat}</span>
                  <span>{count}</span>
                </div>
                <div className="mt-1 h-2.5 overflow-hidden rounded-full bg-stone-100">
                  <div
                    className="h-full rounded-full bg-[#b45309]"
                    style={{ width: `${Math.round((count / maxCat) * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Recurring Problem Locations */}
        <div className="rounded-3xl border-2 border-orange-200 bg-orange-50/40 p-5">
          <h3 className="text-base font-extrabold text-stone-950">
            Recurring Problem Locations (2+ Reports)
          </h3>
          {hotspots.length === 0 ? (
            <p className="mt-2 text-xs font-semibold text-stone-600">
              No repeated category hotspots in the same ghat/zone yet.
            </p>
          ) : (
            <div className="mt-3 space-y-2">
              {hotspots.map((spot) => (
                <div
                  key={spot.key}
                  className="flex items-center justify-between rounded-xl border border-orange-200 bg-white px-3 py-2 text-xs font-bold"
                >
                  <div>
                    <div className="text-stone-950">
                      {spot.ghatCode} • {spot.zoneName}
                    </div>
                    <div className="capitalize text-stone-600">
                      {spot.category.replace(/-/g, ' ')} ({spot.departmentName})
                    </div>
                  </div>
                  <span className="rounded-lg bg-red-100 px-2.5 py-1 font-black text-red-900">
                    {spot.count} reports
                  </span>
                </div>
              ))}
            </div>
          )}

          <h4 className="mt-4 text-xs font-extrabold uppercase text-stone-600">
            Incidents by Ghat
          </h4>
          <div className="mt-2 space-y-1.5">
            {ghatEntries.map(([ghat, count]) => (
              <div
                key={ghat}
                className="flex items-center justify-between rounded-xl bg-white px-3 py-1.5 text-xs font-bold"
              >
                <span className="truncate pr-2 text-stone-800">{ghat}</span>
                <span className="rounded bg-stone-100 px-2 py-0.5 text-stone-900">{count}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Pending vs Resolved & Resolution Metrics */}
        <div className="rounded-3xl border-2 border-stone-200 bg-white p-5 space-y-3">
          <h3 className="text-base font-extrabold text-stone-950">
            Resolution & Personnel Load
          </h3>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-2xl bg-amber-50 p-3">
              <div className="text-[11px] font-bold text-amber-900">Pending</div>
              <div className="mt-1 text-2xl font-black text-amber-950">{pendingCount}</div>
            </div>
            <div className="rounded-2xl bg-emerald-50 p-3">
              <div className="text-[11px] font-bold text-emerald-900">Resolved</div>
              <div className="mt-1 text-2xl font-black text-emerald-950">{resolvedCount}</div>
            </div>
            <div className="rounded-2xl bg-teal-50 p-3">
              <div className="text-[11px] font-bold text-teal-900">Avg Resolution</div>
              <div className="mt-1 text-2xl font-black text-teal-950">
                {avgResolutionMinutes || '—'}m
              </div>
            </div>
            <div className="rounded-2xl bg-blue-50 p-3">
              <div className="text-[11px] font-bold text-blue-900">Available Staff</div>
              <div className="mt-1 text-2xl font-black text-blue-950">
                {workers.filter((w) => w.availabilityStatus === 'Available').length}/{workers.length}
              </div>
            </div>
          </div>

          {supervisors.length > 0 && (
            <div className="space-y-1.5 pt-2">
              <div className="text-xs font-extrabold uppercase text-stone-500">
                Supervisor Pending Load
              </div>
              <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                {supervisors.map((s) => (
                  <div
                    key={s.id}
                    className="flex items-center justify-between rounded-xl bg-stone-50 px-3 py-2 text-xs font-bold"
                  >
                    <span className="truncate pr-2 text-stone-800">{s.name}</span>
                    <span className="rounded bg-teal-100 px-2 py-0.5 text-teal-950">
                      {s.pendingTasks || 0} pending
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
      <PredictiveHotspotPanel incidents={incidents} workers={workers} />
    </section>
  )
}
