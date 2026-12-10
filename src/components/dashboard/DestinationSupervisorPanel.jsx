import { useMemo, useState } from 'react'
import { MapPin, UserCheck, UserMinus } from 'lucide-react'
import { listFeaturedGhats, listCustomQrLocations } from '../../services/facilityService'
import {
  assignSupervisorToDestination,
  removeSupervisorFromDestination,
} from '../../services/assignmentService'

export function DestinationSupervisorPanel({
  destinationSupervisors = {},
  supervisors = [],
  actorName = 'District Coordinator',
  onChanged,
}) {
  const [selectedDestCode, setSelectedDestCode] = useState('GH-001')

  const destinations = useMemo(() => {
    const map = new Map()
    listFeaturedGhats().forEach((g) => {
      map.set(g.ghatCode, { code: g.ghatCode, name: g.name, districtName: g.districtName })
    })
    listCustomQrLocations().forEach((qr) => {
      if (qr.ghatCode && !map.has(qr.ghatCode)) {
        map.set(qr.ghatCode, {
          code: qr.ghatCode,
          name: qr.ghatName || qr.ghatCode,
          districtName: qr.districtName || 'Demonstration District',
        })
      }
    })
    Object.values(destinationSupervisors).forEach((entry) => {
      if (entry?.destinationCode && !map.has(entry.destinationCode)) {
        map.set(entry.destinationCode, {
          code: entry.destinationCode,
          name: entry.destinationName || entry.destinationCode,
          districtName: '',
        })
      }
    })
    return Array.from(map.values())
  }, [destinationSupervisors])

  const activeDest =
    destinations.find((d) => d.code === selectedDestCode) || destinations[0]
  const activeAssignment = destinationSupervisors[activeDest?.code] || null

  const handleAssign = (supervisor) => {
    if (!activeDest) return
    assignSupervisorToDestination(activeDest.code, activeDest.name, supervisor, actorName)
    onChanged?.()
  }

  const handleRemove = (destCode) => {
    removeSupervisorFromDestination(destCode)
    onChanged?.()
  }

  return (
    <section
      aria-labelledby="dest-supervisor-heading"
      className="space-y-4 rounded-3xl border-2 border-teal-200 bg-white p-5 sm:p-6 shadow-sm"
    >
      <div className="flex flex-wrap items-start justify-between gap-2 border-b border-stone-200 pb-3">
        <div>
          <h2
            id="dest-supervisor-heading"
            className="text-xl font-black text-[#0b3f3c]"
          >
            Destination Supervisor Assignments
          </h2>
          <p className="text-sm font-medium text-stone-700">
            Each destination keeps its own independent supervisor assignment. Updating or removing one destination never alters others.
          </p>
        </div>
      </div>

      {/* Independent Destination Cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {destinations.map((dest) => {
          const current = destinationSupervisors[dest.code]
          const selected = activeDest?.code === dest.code
          return (
            <div
              key={dest.code}
              className={`rounded-2xl border-2 p-3.5 space-y-2 transition ${
                selected
                  ? 'border-[#0f5e59] bg-teal-50/70 ring-2 ring-teal-200'
                  : 'border-stone-200 bg-[#fdfaf4]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1 rounded-lg bg-stone-900 px-2 py-0.5 text-xs font-black text-white">
                  <MapPin className="h-3 w-3" aria-hidden="true" />
                  {dest.code}
                </span>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-black ${
                    current
                      ? 'bg-emerald-100 text-emerald-950'
                      : 'bg-stone-200 text-stone-700'
                  }`}
                >
                  {current ? 'Assigned' : 'Unassigned'}
                </span>
              </div>

              <div className="text-sm font-black text-stone-950">{dest.name}</div>
              <div className="text-xs font-semibold text-stone-700">
                Supervisor: <strong>{current ? current.supervisorName : 'None assigned'}</strong>
              </div>

              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setSelectedDestCode(dest.code)}
                  className={`flex-1 rounded-xl px-2.5 py-1.5 text-xs font-extrabold transition ${
                    selected
                      ? 'bg-[#0f5e59] text-white'
                      : 'border border-stone-300 bg-white text-stone-900 hover:bg-teal-50'
                  }`}
                >
                  {current ? 'Change Supervisor' : 'Assign Supervisor'}
                </button>
                {current && (
                  <button
                    type="button"
                    onClick={() => handleRemove(dest.code)}
                    aria-label={`Remove supervisor from ${dest.code}`}
                    className="flex items-center gap-1 rounded-xl border border-red-300 bg-red-50 px-2.5 py-1.5 text-xs font-bold text-red-900 hover:bg-red-100"
                  >
                    <UserMinus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Remove</span>
                  </button>
                )}
              </div>
            </div>
          )
        })}
      </div>

      {/* Assign / Change Supervisor for Active Selected Destination Only */}
      {activeDest && (
        <div className="rounded-2xl border-2 border-amber-300 bg-amber-50/50 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-sm font-black text-stone-950">
              Select Supervisor for {activeDest.code} — {activeDest.name}
            </div>
            {activeAssignment && (
              <span className="text-xs font-bold text-teal-900">
                Current: {activeAssignment.supervisorName}
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {supervisors.map((sup) => {
              const isAssignedHere = activeAssignment?.supervisorId === sup.id
              return (
                <div
                  key={sup.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-stone-200 bg-white p-3"
                >
                  <div>
                    <div className="text-sm font-extrabold text-stone-950">
                      {sup.name} ({sup.supervisorCode})
                    </div>
                    <div className="text-xs font-medium text-stone-600">
                      {sup.departmentName}
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={isAssignedHere}
                    onClick={() => handleAssign(sup)}
                    className={`flex min-h-[38px] items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-extrabold ${
                      isAssignedHere
                        ? 'bg-emerald-100 text-emerald-950'
                        : 'bg-[#0f5e59] text-white hover:bg-[#0b4743]'
                    }`}
                  >
                    <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{isAssignedHere ? 'Assigned' : 'Assign'}</span>
                  </button>
                </div>
              )
            })}
          </div>
        </div>
      )}
    </section>
  )
}
