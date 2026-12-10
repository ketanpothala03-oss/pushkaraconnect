import { AlertTriangle, CheckCircle2, CopyCheck, UserCheck, ShieldAlert } from 'lucide-react'
import { DEPARTMENTS } from '../../utils/mockSeedData'
import {
  findPotentialDuplicates,
  PRIORITY_LEVELS,
  rankWorkersForIncident,
} from '../../utils/routingRules'
import { getCategoryCopy } from '../../utils/i18n'
import { StatusBadge, PriorityBadge } from '../common/StatusBadge'

export function IncidentDetailDrawer({
  incident,
  allIncidents,
  workers,
  language,
  onVerify,
  onChangePriority,
  onAssignWorker,
  onAcknowledgeEmergency,
  onLinkDuplicate,
  onReject,
}) {
  if (!incident) {
    return (
      <div className="flex h-full min-h-[300px] items-center justify-center rounded-3xl border-2 border-dashed border-stone-300 bg-white p-8 text-center text-stone-600">
        Select an incident from the live feed or map to inspect details, duplicates, and worker recommendations.
      </div>
    )
  }

  const copy = getCategoryCopy(incident.category, language)
  const potentialDuplicates = findPotentialDuplicates(incident, allIncidents)
  const rankedWorkers = rankWorkersForIncident(incident, workers)
  const assignedDept =
    DEPARTMENTS.find((d) => d.departmentCode === incident.departmentCode) || DEPARTMENTS[0]

  return (
    <div className="space-y-5 rounded-3xl border-2 border-stone-300 bg-white p-5 shadow-sm">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-stone-200 pb-4">
        <div>
          <div className="text-xs font-extrabold uppercase tracking-wider text-stone-500">
            {incident.incidentCode} • Token: {incident.trackingToken}
          </div>
          <h3 className="mt-1 text-xl font-black text-stone-950">{copy.title}</h3>
          <div className="mt-1 text-sm font-semibold text-stone-700">
            {incident.ghatName} ({incident.ghatCode}) • {incident.zoneName} • {incident.facilityName}
          </div>
          <div className="text-xs text-stone-500">
            GPS: {incident.latitude}, {incident.longitude} • Dept: {incident.departmentName}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <PriorityBadge priority={incident.priority} />
          <StatusBadge status={incident.status} />
        </div>
      </div>

      {/* P0 Emergency Escalation Alert */}
      {incident.priority === 'P0' && !incident.emergencyAcknowledged && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-red-500 bg-red-50 p-4">
          <div className="flex items-start gap-2.5 text-red-950">
            <ShieldAlert className="h-6 w-6 shrink-0 text-red-700" />
            <div>
              <div className="font-extrabold">Unacknowledged P0 Emergency Escalation</div>
              <div className="text-sm">
                Human operator acknowledgement is required before medical team coordination.
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onAcknowledgeEmergency(incident.id)}
            className="min-h-[44px] rounded-xl bg-red-700 px-4 py-2 text-sm font-extrabold text-white hover:bg-red-800"
          >
            Acknowledge Emergency
          </button>
        </div>
      )}

      {/* Description & Photo */}
      <div className="space-y-3 rounded-2xl bg-stone-50 p-4">
        <div className="text-xs font-extrabold uppercase text-stone-500">Visitor Report</div>
        <p className="text-sm font-medium text-stone-900">
          {incident.description || 'No written description provided.'}
        </p>
        {incident.photographUrl && (
          <img
            src={incident.photographUrl}
            alt="Incident evidence"
            className="max-h-52 rounded-xl border border-stone-300 object-cover"
          />
        )}
      </div>

      {/* Verification & Priority Controls */}
      <div className="flex flex-wrap items-center gap-2">
        {incident.status === 'NEW' && (
          <button
            type="button"
            onClick={() => onVerify(incident.id)}
            className="flex min-h-[44px] items-center gap-1.5 rounded-xl bg-indigo-700 px-4 py-2 text-sm font-bold text-white hover:bg-indigo-800"
          >
            <CheckCircle2 className="h-4 w-4" />
            Verify Incident
          </button>
        )}

        <label className="flex items-center gap-2 rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm font-bold">
          <span>Priority:</span>
          <select
            value={incident.priority}
            onChange={(e) => onChangePriority(incident.id, e.target.value)}
            className="bg-transparent font-extrabold text-stone-900"
          >
            {Object.values(PRIORITY_LEVELS).map((p) => (
              <option key={p.code} value={p.code}>
                {p.code} — {p.label}
              </option>
            ))}
          </select>
        </label>

        {incident.status !== 'REJECTED' && incident.status !== 'RESOLVED' && (
          <button
            type="button"
            onClick={() => onReject(incident.id)}
            className="min-h-[44px] rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm font-bold text-stone-700 hover:bg-stone-100"
          >
            Reject Invalid
          </button>
        )}
      </div>

      {/* Potential Duplicate Detection (Section 11) */}
      {potentialDuplicates.length > 0 && incident.status !== 'DUPLICATE' && (
        <div className="space-y-2 rounded-2xl border-2 border-purple-300 bg-purple-50 p-4">
          <div className="flex items-center gap-2 text-sm font-extrabold text-purple-950">
            <AlertTriangle className="h-5 w-5 text-purple-700" />
            <span>Potential Duplicate Reports Found ({potentialDuplicates.length})</span>
          </div>
          {potentialDuplicates.map((dup) => (
            <div
              key={dup.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white p-2.5 text-xs"
            >
              <div>
                <span className="font-extrabold">{dup.incidentCode}</span> • {dup.matchReason}
              </div>
              <button
                type="button"
                onClick={() => onLinkDuplicate(incident.id, dup.incidentCode)}
                className="inline-flex items-center gap-1 rounded-lg bg-purple-700 px-3 py-1.5 font-bold text-white hover:bg-purple-800"
              >
                <CopyCheck className="h-3.5 w-3.5" />
                Link to {dup.incidentCode}
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Recommended Workers (Section 7) */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h4 className="text-sm font-extrabold uppercase tracking-wide text-stone-700">
            Recommended Workers & Volunteers ({assignedDept.departmentName})
          </h4>
        </div>
        <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
          {rankedWorkers.slice(0, 5).map((worker) => (
            <div
              key={worker.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-stone-200 bg-stone-50 p-3"
            >
              <div>
                <div className="text-sm font-extrabold text-stone-950">
                  {worker.name}{' '}
                  <span className="rounded bg-stone-200 px-1.5 py-0.5 text-xs font-bold">
                    {worker.role}
                  </span>
                </div>
                <div className="text-xs font-medium text-stone-600">
                  {worker.departmentName} • {worker.ghatCode} • Load: {worker.currentWorkload} •{' '}
                  <span className="font-bold text-teal-800">{worker.availabilityStatus}</span>
                </div>
                <div className="mt-0.5 text-[11px] text-stone-500">
                  {worker.matchReasons.join(' • ')}
                </div>
              </div>

              <button
                type="button"
                disabled={incident.assignedWorkerId === worker.id}
                onClick={() => onAssignWorker(incident.id, worker, assignedDept)}
                className={`flex min-h-[40px] items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-extrabold transition ${
                  incident.assignedWorkerId === worker.id
                    ? 'bg-emerald-100 text-emerald-900'
                    : 'bg-teal-700 text-white hover:bg-teal-800'
                }`}
              >
                <UserCheck className="h-4 w-4" />
                {incident.assignedWorkerId === worker.id ? 'Assigned' : 'Assign'}
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Audit & Status History (Section 10) */}
      <div className="space-y-2 border-t border-stone-200 pt-4">
        <h4 className="text-xs font-extrabold uppercase tracking-wide text-stone-500">
          Lifecycle Audit Trail
        </h4>
        <ol className="space-y-2 text-xs">
          {(incident.history || []).map((entry, idx) => (
            <li
              key={`${entry.timestamp}-${idx}`}
              className="rounded-xl border border-stone-200 bg-stone-50 p-2.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-1 font-bold text-stone-900">
                <span>
                  {entry.previousStatus ? `${entry.previousStatus} → ` : ''}
                  {entry.newStatus}
                </span>
                <span className="text-stone-500">
                  {new Date(entry.timestamp).toLocaleTimeString()}
                </span>
              </div>
              <div className="text-stone-700">{entry.remarks}</div>
              <div className="text-[11px] text-stone-500">Actor: {entry.actor}</div>
            </li>
          ))}
        </ol>
      </div>
    </div>
  )
}
