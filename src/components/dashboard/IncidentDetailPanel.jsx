import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  UserCheck,
  AlertOctagon,
  GitMerge,
  Clock,
  MapPin,
  ShieldAlert,
} from 'lucide-react';
import {
  CATEGORY_BY_CODE,
  PRIORITIES,
  INCIDENT_STATUSES,
} from '../../utils/constants';
import { PriorityBadge, StatusBadge, formatRelativeTime } from '../common/StatusBadge';
import {
  acknowledgeEmergency,
  findPotentialDuplicates,
  linkDuplicateIncident,
  updateIncidentStatus,
} from '../../services/incidentService';
import {
  assignWorkerToIncident,
  getRecommendedWorkers,
} from '../../services/assignmentService';

export default function IncidentDetailPanel({
  incident,
  allIncidents = [],
  departments = [],
  workers = [],
  onUpdated,
}) {
  const [remarks, setRemarks] = useState('');
  const [selectedDeptId, setSelectedDeptId] = useState(incident?.department_id || '');
  const [selectedPriority, setSelectedPriority] = useState(incident?.priority || 'P3');
  const [busy, setBusy] = useState(false);

  const potentialDuplicates = useMemo(
    () => findPotentialDuplicates(incident, allIncidents),
    [incident, allIncidents]
  );

  const recommendedWorkers = useMemo(
    () => getRecommendedWorkers(incident, workers),
    [incident, workers]
  );

  if (!incident) {
    return (
      <div className="rounded-2xl border border-dashed border-stone-300 bg-white p-8 text-center text-sm text-stone-500">
        Select an incident from the live feed or map to inspect details, duplicates, and worker
        recommendations.
      </div>
    );
  }

  const categoryLabel = CATEGORY_BY_CODE[incident.category]?.label || incident.category;
  const activeDeptId = selectedDeptId || incident.department_id || '';
  const activePriority = selectedPriority || incident.priority;

  const runAction = async (fn) => {
    setBusy(true);
    try {
      await fn();
      setRemarks('');
      if (onUpdated) await onUpdated();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-2 border-b border-stone-100 pb-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-sm font-bold text-stone-900">
              {incident.incident_code}
            </span>
            <PriorityBadge priority={incident.priority} />
            <StatusBadge status={incident.status} />
            {incident.duplicateCount > 0 && (
              <span className="rounded-full bg-purple-100 text-purple-800 px-2 py-0.5 text-[11px] font-semibold">
                +{incident.duplicateCount} linked duplicate(s)
              </span>
            )}
          </div>
          <h3 className="font-bold text-base text-stone-900 mt-1">{categoryLabel}</h3>
          <p className="text-xs text-stone-600 flex items-center gap-1 mt-0.5">
            <MapPin className="h-3.5 w-3.5 text-amber-700" />
            {incident.district?.name || 'Godavari'} → {incident.ghat?.ghat_code}{' '}
            {incident.ghat?.name}
            {incident.zone ? ` → ${incident.zone.zone_code}` : ''}
            {incident.facility ? ` → ${incident.facility.facility_name}` : ''}
          </p>
        </div>
        <div className="text-right text-xs text-stone-500">
          <div>Submitted {formatRelativeTime(incident.submitted_at)}</div>
          <div>
            Coords: {Number(incident.latitude).toFixed(4)}, {Number(incident.longitude).toFixed(4)}
          </div>
        </div>
      </div>

      {incident.escalation && incident.escalation.acknowledgement_status === 'PENDING' && (
        <div className="rounded-xl border-2 border-red-400 bg-red-50 p-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-2 text-xs text-red-900">
            <ShieldAlert className="h-5 w-5 text-red-600 shrink-0" />
            <div>
              <div className="font-bold">Unacknowledged P0 Emergency Escalation</div>
              <div>Confirm operator acknowledgement and coordinate medical / 112 response.</div>
            </div>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={() => runAction(() => acknowledgeEmergency(incident.escalation.id))}
            className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-red-700 disabled:opacity-60"
          >
            Acknowledge Emergency
          </button>
        </div>
      )}

      <div className="space-y-2 text-sm">
        <div className="rounded-xl bg-stone-50 border border-stone-200 p-3">
          <div className="text-xs font-semibold text-stone-500 mb-1">Visitor Description</div>
          <p className="text-stone-800">
            {incident.description || 'No additional description provided.'}
          </p>
          {incident.photograph_url && (
            <img
              src={incident.photograph_url}
              alt="Incident evidence"
              className="mt-2.5 max-h-48 rounded-lg border border-stone-300 object-cover"
            />
          )}
        </div>
      </div>

      {/* Verification, Priority, Department Routing */}
      <div className="rounded-xl border border-stone-200 p-3 space-y-3">
        <div className="text-xs font-bold uppercase tracking-wide text-stone-600">
          Verification &amp; Routing Controls
        </div>
        <div className="grid gap-2 sm:grid-cols-2">
          <div>
            <label className="block text-[11px] font-semibold text-stone-600 mb-1">
              Responsible Department
            </label>
            <select
              value={activeDeptId}
              onChange={(e) => setSelectedDeptId(e.target.value)}
              className="w-full rounded-lg border border-stone-300 px-2.5 py-1.5 text-xs"
            >
              {departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.department_name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-stone-600 mb-1">
              Priority Level
            </label>
            <select
              value={activePriority}
              onChange={(e) => setSelectedPriority(e.target.value)}
              className="w-full rounded-lg border border-stone-300 px-2.5 py-1.5 text-xs"
            >
              {Object.values(PRIORITIES).map((p) => (
                <option key={p.code} value={p.code}>
                  {p.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <input
          type="text"
          value={remarks}
          onChange={(e) => setRemarks(e.target.value)}
          placeholder="Operator remarks (optional)..."
          className="w-full rounded-lg border border-stone-300 px-2.5 py-1.5 text-xs"
        />

        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            disabled={busy}
            onClick={() =>
              runAction(() =>
                updateIncidentStatus(incident.id, 'VERIFIED', {
                  departmentId: activeDeptId,
                  priority: activePriority,
                  remarks: remarks || 'Verified by Control Room operator.',
                })
              )
            }
            className="inline-flex items-center gap-1 rounded-lg bg-sky-700 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-sky-800"
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            Verify &amp; Save Routing
          </button>

          <button
            type="button"
            disabled={busy}
            onClick={() =>
              runAction(() =>
                updateIncidentStatus(incident.id, 'ESCALATED', {
                  departmentId: activeDeptId,
                  priority: 'P0',
                  remarks: remarks || 'Escalated to P0 supervisor attention.',
                })
              )
            }
            className="inline-flex items-center gap-1 rounded-lg bg-red-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-red-700"
          >
            <AlertOctagon className="h-3.5 w-3.5" />
            Escalate
          </button>

          <select
            aria-label="Manual status change"
            value=""
            onChange={(e) => {
              const next = e.target.value;
              if (!next) return;
              runAction(() =>
                updateIncidentStatus(incident.id, next, {
                  departmentId: activeDeptId,
                  priority: activePriority,
                  remarks,
                })
              );
            }}
            className="rounded-lg border border-stone-300 bg-stone-50 px-2 py-1.5 text-xs font-medium text-stone-700"
          >
            <option value="">Set Status...</option>
            {INCIDENT_STATUSES.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Duplicate Detection (Section 11) */}
      {potentialDuplicates.length > 0 && (
        <div className="rounded-xl border border-purple-200 bg-purple-50/60 p-3 space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-bold text-purple-900">
            <GitMerge className="h-4 w-4" />
            Potential Duplicate Reports Detected ({potentialDuplicates.length})
          </div>
          <div className="space-y-1.5">
            {potentialDuplicates.map((cand) => (
              <div
                key={cand.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white border border-purple-200 px-2.5 py-2 text-xs"
              >
                <div>
                  <span className="font-mono font-bold">{cand.incident_code}</span> •{' '}
                  <span className="text-stone-600">{cand.status}</span> •{' '}
                  <span className="text-stone-500">{formatRelativeTime(cand.submitted_at)}</span>
                  <div className="text-stone-600 truncate max-w-xs">{cand.description}</div>
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => runAction(() => linkDuplicateIncident(incident.id, cand.id))}
                  className="rounded bg-purple-700 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-purple-800"
                >
                  Link as Duplicate of {cand.incident_code}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Ranked Worker Recommendations (Section 7 — Human-in-the-loop approval) */}
      <div className="rounded-xl border border-stone-200 p-3 space-y-2.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-stone-700">
            <UserCheck className="h-4 w-4 text-amber-700" />
            Recommended Workers &amp; Volunteers
          </div>
          <span className="text-[11px] text-stone-500">Operator approval required</span>
        </div>

        <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
          {recommendedWorkers.map(({ worker, eligible, reasons }) => (
            <div
              key={worker.id}
              className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border p-2.5 text-xs ${
                eligible ? 'border-stone-200 bg-stone-50/70' : 'border-stone-200 bg-stone-100 opacity-65'
              }`}
            >
              <div>
                <div className="font-semibold text-stone-900">
                  {worker.name}{' '}
                  <span className="font-normal text-stone-500">
                    • {worker.department?.department_name}
                  </span>
                </div>
                <div className="text-[11px] text-stone-600 mt-0.5">
                  {reasons.join(' • ')} • Active tasks: {worker.current_workload || 0}
                </div>
              </div>
              <button
                type="button"
                disabled={busy || !eligible}
                onClick={() => runAction(() => assignWorkerToIncident(incident.id, worker.id))}
                className="rounded-lg bg-amber-700 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-amber-800 disabled:bg-stone-300 disabled:text-stone-500"
              >
                Approve &amp; Assign
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Audit Timeline (Section 10) */}
      <div className="rounded-xl border border-stone-200 p-3 space-y-2">
        <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-stone-600">
          <Clock className="h-4 w-4" />
          Lifecycle History ({incident.updates?.length || 0})
        </div>
        <div className="space-y-2">
          {(incident.updates || []).map((upd) => (
            <div key={upd.id} className="border-l-2 border-amber-400 pl-2.5 text-xs space-y-0.5">
              <div className="font-semibold text-stone-900">
                {upd.previous_status ? `${upd.previous_status} → ` : ''}
                {upd.new_status}{' '}
                <span className="font-normal text-stone-500">
                  ({formatRelativeTime(upd.created_at)} • {upd.actor_id})
                </span>
              </div>
              <div className="text-stone-700">{upd.update_description}</div>
              {upd.photograph_url && (
                <img
                  src={upd.photograph_url}
                  alt="Update attachment"
                  className="mt-1 h-20 rounded border border-stone-200 object-cover"
                />
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
