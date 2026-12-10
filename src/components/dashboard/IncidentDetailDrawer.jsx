import { useEffect, useState } from 'react'
import {
  AlertTriangle,
  CheckCircle2,
  CopyCheck,
  ShieldAlert,
  Sparkles,
  TrendingUp,
  UserCheck,
  UserMinus,
} from 'lucide-react'
import { AI_MODEL_ID, adviseIncidentActionWithAi } from '../../services/aiAssistService'
import { DEPARTMENTS } from '../../utils/mockSeedData'
import {
  findPotentialDuplicates,
  normalizePriority,
  PRIORITY_LEVELS,
  rankSupervisorsForIncident,
} from '../../utils/routingRules'
import { getCategoryCopy } from '../../utils/i18n'
import { StatusBadge, PriorityBadge } from '../common/StatusBadge'

export function IncidentDetailDrawer({
  incident,
  allIncidents,
  supervisors = [],
  language,
  onMarkUnderReview,
  onChangePriority,
  onChangeDepartment,
  onAssignSupervisor,
  onRemoveSupervisor,
  onAcknowledgeEmergency,
  onEscalate,
  onFinalVerify,
  onLinkDuplicate,
  onReject,
}) {
  const [finalNotes, setFinalNotes] = useState('')
  const [aiAdvice, setAiAdvice] = useState(null)
  const [advising, setAdvising] = useState(false)

  useEffect(() => {
    setAiAdvice(null)
  }, [incident?.id])

  if (!incident) {
    return (
      <div className="flex h-full min-h-[300px] items-center justify-center rounded-3xl border-2 border-dashed border-stone-300 bg-white p-8 text-center text-stone-600">
        Select an incident from the live feed or map to review details, set priority/department, and assign a Supervisor.
      </div>
    )
  }

  const copy = getCategoryCopy(incident.category, language)
  const potentialDuplicates = findPotentialDuplicates(incident, allIncidents)
  const rankedSupervisors = rankSupervisorsForIncident(incident, supervisors)
  const assignedDept =
    DEPARTMENTS.find((d) => d.departmentCode === incident.departmentCode) || DEPARTMENTS[0]
  const currentPriority = normalizePriority(incident.priority)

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
            {incident.districtName} → {incident.ghatName} ({incident.ghatCode}) → {incident.zoneName} → {incident.facilityName}
          </div>
          <div className="text-xs text-stone-500">
            QR: {incident.qrIdentifier || 'N/A'} • Dept: {assignedDept.departmentName}
            {incident.submittedByRole === 'VOLUNTEER' && (
              <span className="ml-2 rounded bg-amber-100 px-1.5 py-0.5 font-bold text-amber-900">
                Assisted by {incident.volunteerName || 'Volunteer'} (Consent Confirmed)
              </span>
            )}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <PriorityBadge priority={currentPriority} />
          <StatusBadge status={incident.status} />
        </div>
      </div>

      {/* Critical Escalation Alert */}
      {currentPriority === 'CRITICAL' && !incident.emergencyAcknowledged && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-red-500 bg-red-50 p-4">
          <div className="flex items-start gap-2.5 text-red-950">
            <ShieldAlert className="h-6 w-6 shrink-0 text-red-700" />
            <div>
              <div className="font-extrabold">Unacknowledged Critical Escalation</div>
              <div className="text-sm">
                Coordinator acknowledgement is required before medical/emergency coordination.
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onAcknowledgeEmergency(incident.id)}
            className="min-h-[44px] rounded-xl bg-red-700 px-4 py-2 text-sm font-extrabold text-white hover:bg-red-800"
          >
            Acknowledge Critical Alert
          </button>
        </div>
      )}

      {/* Description & Evidence Photo */}
      <div className="space-y-3 rounded-2xl bg-stone-50 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs font-extrabold uppercase text-stone-500">
            Reported Description & Evidence
          </div>
          <button
            type="button"
            disabled={advising}
            onClick={async () => {
              setAdvising(true)
              const res = await adviseIncidentActionWithAi({
                incident,
                stage: 'COORDINATOR',
                language,
              })
              setAiAdvice(res)
              setAdvising(false)
            }}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border-2 border-[#0f5e59] bg-teal-50 px-3 py-1 text-xs font-extrabold text-teal-950 hover:bg-teal-100 disabled:opacity-50"
          >
            <Sparkles className="h-3.5 w-3.5 text-[#0f5e59]" aria-hidden="true" />
            <span>{advising ? 'Analyzing...' : 'AI Field Advice'}</span>
          </button>
        </div>

        {aiAdvice?.reply && (
          <div className="rounded-xl border border-teal-300 bg-white p-3 text-xs sm:text-sm font-semibold text-stone-900 space-y-1">
            <div className="text-[11px] font-black uppercase text-[#0f5e59]">
              Coordinator Advisory • {AI_MODEL_ID} ({aiAdvice.fallback ? 'Demo' : 'OpenRouter Live'})
            </div>
            <p className="whitespace-pre-line leading-relaxed">{aiAdvice.reply}</p>
          </div>
        )}
        <p className="text-sm font-medium text-stone-900">
          {incident.description || 'No written description provided.'}
        </p>
        {(incident.photographUrl || incident.beforePhotoUrl || incident.afterPhotoUrl || incident.completionPhotoUrl) && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {(incident.beforePhotoUrl || incident.photographUrl) && (
              <div className="space-y-1">
                <div className="text-[11px] font-bold uppercase text-stone-500">
                  Reported / Before Photo
                </div>
                <img
                  src={incident.beforePhotoUrl || incident.photographUrl}
                  alt="Incident evidence before"
                  className="max-h-48 w-full rounded-xl border border-stone-300 object-cover"
                />
              </div>
            )}
            {(incident.afterPhotoUrl || incident.completionPhotoUrl) && (
              <div className="space-y-1">
                <div className="text-[11px] font-bold uppercase text-emerald-700">
                  Completion / After Photo
                </div>
                <img
                  src={incident.afterPhotoUrl || incident.completionPhotoUrl}
                  alt="Incident completion after"
                  className="max-h-48 w-full rounded-xl border-2 border-emerald-400 object-cover"
                />
              </div>
            )}
          </div>
        )}
      </div>

      {/* Step 9 & 10: Coordinator Final Approval / Evidence Request / Rework */}
      {incident.status === 'AWAITING_COORDINATOR_VERIFICATION' && (
        <div className="space-y-3 rounded-2xl border-2 border-emerald-400 bg-emerald-50 p-4">
          <div className="text-sm font-black text-emerald-950">
            Final Coordinator Resolution Review
          </div>
          <textarea
            rows={2}
            value={finalNotes}
            onChange={(e) => setFinalNotes(e.target.value)}
            placeholder="Enter final verification remarks, evidence request, or rework note..."
            className="w-full rounded-xl border border-stone-300 bg-white p-3 text-sm font-medium"
          />
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                onFinalVerify(incident.id, 'APPROVE', finalNotes)
                setFinalNotes('')
              }}
              className="flex min-h-[44px] items-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2 text-xs sm:text-sm font-extrabold text-white hover:bg-emerald-800"
            >
              <CheckCircle2 className="h-4 w-4" />
              <span>Approve & Mark Verified and Resolved</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onFinalVerify(incident.id, 'REQUEST_EVIDENCE', finalNotes)
                setFinalNotes('')
              }}
              className="min-h-[44px] rounded-xl border border-indigo-400 bg-white px-3.5 py-2 text-xs font-extrabold text-indigo-900 hover:bg-indigo-50"
            >
              Request Additional Evidence
            </button>

            <button
              type="button"
              onClick={() => {
                onFinalVerify(incident.id, 'REWORK', finalNotes)
                setFinalNotes('')
              }}
              className="min-h-[44px] rounded-xl border-2 border-orange-500 bg-orange-100 px-3.5 py-2 text-xs font-extrabold text-orange-950 hover:bg-orange-200"
            >
              Reject & Return for Rework
            </button>
          </div>
        </div>
      )}

      {/* Review, Priority & Escalation Controls */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          {incident.status === 'SUBMITTED' && (
            <button
              type="button"
              onClick={() => onMarkUnderReview(incident.id)}
              className="flex min-h-[42px] items-center gap-1.5 rounded-xl bg-indigo-700 px-4 py-2 text-xs font-extrabold text-white hover:bg-indigo-800"
            >
              <CheckCircle2 className="h-4 w-4" />
              Move to Under Review
            </button>
          )}

          {incident.status !== 'ESCALATED' && incident.status !== 'VERIFIED_AND_RESOLVED' && (
            <button
              type="button"
              onClick={() => onEscalate(incident.id)}
              className="flex min-h-[42px] items-center gap-1.5 rounded-xl border-2 border-red-400 bg-red-50 px-3.5 py-2 text-xs font-extrabold text-red-900 hover:bg-red-100"
            >
              <TrendingUp className="h-4 w-4" />
              Escalate Delayed / Urgent
            </button>
          )}

          {incident.status !== 'REJECTED' && incident.status !== 'VERIFIED_AND_RESOLVED' && (
            <button
              type="button"
              onClick={() => onReject(incident.id)}
              className="min-h-[42px] rounded-xl border border-stone-300 bg-white px-3.5 py-2 text-xs font-bold text-stone-700 hover:bg-stone-100"
            >
              Reject Invalid
            </button>
          )}
        </div>

        {/* Visual Priority Selector (No Dropdowns) */}
        <div className="space-y-1.5">
          <div className="text-xs font-extrabold uppercase text-stone-500">
            Set Priority Level
          </div>
          <div className="flex flex-wrap gap-2">
            {Object.values(PRIORITY_LEVELS).map((p) => (
              <button
                key={p.code}
                type="button"
                onClick={() => onChangePriority(incident.id, p.code)}
                className={`rounded-xl border-2 px-3 py-1.5 text-xs font-extrabold transition ${
                  currentPriority === p.code
                    ? 'border-stone-950 bg-stone-950 text-white'
                    : 'border-stone-300 bg-white text-stone-800 hover:bg-stone-100'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        {/* Visual Department Selector */}
        <div className="space-y-1.5">
          <div className="text-xs font-extrabold uppercase text-stone-500">
            Responsible Department
          </div>
          <div className="flex flex-wrap gap-1.5">
            {DEPARTMENTS.map((dept) => (
              <button
                key={dept.departmentCode}
                type="button"
                onClick={() => onChangeDepartment(incident.id, dept)}
                className={`rounded-xl border px-2.5 py-1 text-xs font-bold transition ${
                  incident.departmentCode === dept.departmentCode
                    ? 'border-teal-700 bg-teal-700 text-white'
                    : 'border-stone-300 bg-stone-50 text-stone-700 hover:bg-teal-50'
                }`}
              >
                {dept.departmentName}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Potential Duplicate Detection */}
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
                Group with {dup.incidentCode}
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Assign / Reassign Supervisor (Section 7 & 8 Step 4) */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="text-sm font-extrabold uppercase tracking-wide text-stone-700">
            Assign / Reassign Zone Supervisor ({assignedDept.departmentName})
          </h4>
          {incident.assignedSupervisorId && onRemoveSupervisor && (
            <button
              type="button"
              onClick={() => onRemoveSupervisor(incident.id)}
              className="flex items-center gap-1 rounded-xl border border-red-300 bg-red-50 px-2.5 py-1 text-xs font-extrabold text-red-900 hover:bg-red-100"
            >
              <UserMinus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Remove Supervisor</span>
            </button>
          )}
        </div>
        <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
          {rankedSupervisors.map((sup) => {
            const isAssigned = incident.assignedSupervisorId === sup.id
            return (
              <div
                key={sup.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-stone-200 bg-stone-50 p-3"
              >
                <div>
                  <div className="text-sm font-extrabold text-stone-950">
                    {sup.name}{' '}
                    <span className="rounded bg-teal-100 px-1.5 py-0.5 text-xs font-bold text-teal-900">
                      {sup.supervisorCode}
                    </span>
                  </div>
                  <div className="text-xs font-medium text-stone-600">
                    {sup.departmentName} • {sup.ghatCode}
                  </div>
                  <div className="mt-0.5 text-[11px] text-stone-500">
                    {sup.matchReasons.join(' • ')}
                  </div>
                </div>

                <button
                  type="button"
                  disabled={isAssigned}
                  onClick={() => onAssignSupervisor(incident.id, sup, assignedDept)}
                  className={`flex min-h-[40px] items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-extrabold transition ${
                    isAssigned
                      ? 'bg-emerald-100 text-emerald-900'
                      : 'bg-[#0f5e59] text-white hover:bg-[#0b4743]'
                  }`}
                >
                  <UserCheck className="h-4 w-4" />
                  {isAssigned
                    ? 'Assigned'
                    : incident.assignedSupervisorId
                      ? 'Reassign'
                      : 'Assign Supervisor'}
                </button>
              </div>
            )
          })}
        </div>
      </div>

      {/* Audit & Status History */}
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
                  {entry.newStatus.replace(/_/g, ' ')}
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
