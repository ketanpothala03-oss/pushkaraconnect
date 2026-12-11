import { useEffect, useState } from 'react'
import { CheckCircle2, ClipboardCheck, LogOut, MapPin, Sparkles, UserCheck, Volume2 } from 'lucide-react'
import { AI_MODEL_ID, adviseIncidentActionWithAi } from '../../services/aiAssistService'
import { useAppState } from '../../hooks/useAppState'
import { DEPARTMENTS } from '../../utils/mockSeedData'
import { rankWorkersForIncident } from '../../utils/routingRules'
import { classifyLifeSafetySignal, sortIncidentsByWorkPriority } from '../../utils/workSegregation'
import { getCategoryCopy } from '../../utils/i18n'
import { logoutUser } from '../../services/authService'
import {
  assignWorkerToIncident,
  supervisorAcceptAssignment,
  supervisorVerifyCompletion,
} from '../../services/assignmentService'
import { NotificationCenter } from '../../components/common/NotificationCenter'
import { StatusBadge, PriorityBadge } from '../../components/common/StatusBadge'

export function SupervisorDashboardPage() {
  const {
    currentUser,
    supervisors,
    destinationSupervisors,
    workers,
    incidents,
    language,
    refreshAll,
    screenReader,
  } = useAppState()

  const defaultSupId =
    currentUser?.supervisorId || supervisors[0]?.id || 'sup-01'
  const [selectedSupervisorId, setSelectedSupervisorId] = useState(defaultSupId)
  const [selectedIncidentId, setSelectedIncidentId] = useState(null)
  const [verifyNotes, setVerifyNotes] = useState('')
  const [aiCheck, setAiCheck] = useState(null)
  const [checkingAi, setCheckingAi] = useState(false)

  useEffect(() => {
    setAiCheck(null)
  }, [selectedIncidentId])

  const activeSupervisor =
    supervisors.find((s) => s.id === selectedSupervisorId) || supervisors[0]

  const supervisorIncidents = sortIncidentsByWorkPriority(
    incidents.filter(
      (inc) =>
        inc.assignedSupervisorId === activeSupervisor?.id ||
        (!inc.assignedSupervisorId &&
          destinationSupervisors?.[inc.ghatCode]?.supervisorId === activeSupervisor?.id) ||
        (inc.status === 'ASSIGNED' &&
          !inc.assignedSupervisorId &&
          activeSupervisor?.departmentCodes?.includes(inc.departmentCode)),
    ),
  )

  const selectedIncident =
    supervisorIncidents.find((i) => i.id === selectedIncidentId) ||
    supervisorIncidents[0] ||
    null

  const rankedWorkers = selectedIncident
    ? rankWorkersForIncident(selectedIncident, workers)
    : []

  const assignedDept =
    DEPARTMENTS.find((d) => d.departmentCode === selectedIncident?.departmentCode) ||
    DEPARTMENTS[0]

  const readSupervisorSummary = () => {
    const waitingAlloc = supervisorIncidents.filter(
      (i) => i.status === 'ASSIGNED' || i.status === 'ACCEPTED_BY_SUPERVISOR',
    ).length
    const awaitingVerify = supervisorIncidents.filter(
      (i) => i.status === 'AWAITING_SUPERVISOR_VERIFICATION',
    ).length
    const msg =
      language === 'te'
        ? `సూపర్‌వైజర్ ${activeSupervisor?.name} డెస్క్. కేటాయించిన సమస్యలు ${supervisorIncidents.length}. సిబ్బందికి అప్పగించాల్సినవి ${waitingAlloc}. తనిఖీ కోసం వేచి ఉన్నవి ${awaitingVerify}.`
        : language === 'hi'
          ? `सुपरवाइज़र ${activeSupervisor?.name} डैशबोर्ड। कुल सौंपे गए मामले ${supervisorIncidents.length}। कार्यकर्ता आवंटन बाकी ${waitingAlloc}। सत्यापन बाकी ${awaitingVerify}।`
          : `Supervisor Desk for ${activeSupervisor?.name}. Assigned incidents: ${supervisorIncidents.length}. Need worker allocation: ${waitingAlloc}. Awaiting verification: ${awaitingVerify}.`
    screenReader.speak(msg)
  }

  return (
    <div className="space-y-6">
      {/* Supervisor Header */}
      <div className="rounded-3xl border-2 border-teal-300 bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#0f5e59] text-white">
              <ClipboardCheck className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-2xl font-black text-stone-950">
                Zone Supervisor Dashboard
              </h1>
              <p className="text-sm font-medium text-stone-700">
                Accept assignments, allocate available field workers, and inspect before/after evidence.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <NotificationCenter
              targetRole="SUPERVISOR"
              onSelectIncidentCode={(code) => {
                const match = supervisorIncidents.find((i) => i.incidentCode === code)
                if (match) setSelectedIncidentId(match.id)
              }}
            />

            <button
              type="button"
              onClick={readSupervisorSummary}
              className="flex min-h-[46px] items-center gap-2 rounded-2xl bg-[#0f5e59] px-4 py-2 text-sm font-bold text-white"
            >
              <Volume2 className="h-4 w-4" />
              <span>Summary</span>
            </button>

            <button
              type="button"
              onClick={() => {
                logoutUser()
                refreshAll()
              }}
              className="flex min-h-[46px] items-center gap-1.5 rounded-2xl border border-stone-300 bg-white px-3.5 py-2 text-xs font-extrabold text-stone-700 hover:bg-stone-100"
            >
              <LogOut className="h-4 w-4" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>

        {/* Visual Supervisor Switcher Chips */}
        <div className="flex flex-wrap gap-2">
          {supervisors.map((sup) => (
            <button
              key={sup.id}
              type="button"
              onClick={() => setSelectedSupervisorId(sup.id)}
              className={`rounded-2xl border-2 px-3.5 py-2 text-left text-xs font-extrabold transition ${
                activeSupervisor?.id === sup.id
                  ? 'border-[#0f5e59] bg-[#0f5e59] text-white'
                  : 'border-stone-200 bg-stone-50 text-stone-800 hover:border-teal-500'
              }`}
            >
              <div>{sup.name}</div>
              <div className="opacity-80">
                {sup.ghatCode} • {sup.departmentName}
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Split Incident List & Worker Allocation / Evidence Panel */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="space-y-3 lg:col-span-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-black text-stone-950">
              Assigned to {activeSupervisor?.name} ({supervisorIncidents.length})
            </h2>
            <span className="rounded-xl border border-red-300 bg-red-50 px-2.5 py-1 text-[11px] font-black text-red-950">
              AI Priority-First Queue
            </span>
          </div>

          {supervisorIncidents.length === 0 ? (
            <div className="rounded-3xl border-2 border-dashed border-stone-300 bg-white p-6 text-center text-sm font-semibold text-stone-600">
              No incidents currently assigned to this supervisor. Assign one from the Coordinator Desk.
            </div>
          ) : (
            <div className="space-y-2.5">
              {supervisorIncidents.map((inc, idx) => {
                const copy = getCategoryCopy(inc.category, language)
                const active = selectedIncident?.id === inc.id
                const safety = classifyLifeSafetySignal(inc)
                return (
                  <button
                    key={inc.id}
                    type="button"
                    onClick={() => setSelectedIncidentId(inc.id)}
                    className={`w-full rounded-2xl border-2 p-4 text-left transition ${
                      active
                        ? 'border-[#0f5e59] bg-teal-50 ring-2 ring-teal-200'
                        : safety.isLifeSafety
                          ? 'border-red-300 bg-red-50/40 hover:border-red-500'
                          : 'border-stone-200 bg-white hover:border-stone-400'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-extrabold text-stone-500">
                        #{idx + 1} • {inc.incidentCode} • {inc.ghatCode}
                      </span>
                      <div className="flex items-center gap-1.5">
                        {safety.isLifeSafety && (
                          <span className="rounded bg-red-700 px-1.5 py-0.5 text-[10px] font-black text-white">
                            {safety.isMissingChild ? 'MISSING CHILD' : 'SOLVE 1ST'}
                          </span>
                        )}
                        <PriorityBadge priority={inc.priority} />
                      </div>
                    </div>
                    <div className="mt-1 text-base font-black text-stone-950">{copy.title}</div>
                    <div className="text-xs font-semibold text-stone-700">
                      {inc.zoneName} • {inc.facilityName}
                    </div>
                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                      <StatusBadge status={inc.status} />
                      <span className="text-xs font-bold text-stone-600">
                        {inc.assignedWorkerName || 'Needs Worker'}
                      </span>
                    </div>
                  </button>
                )
              })}
            </div>
          )}
        </div>

        <div className="lg:col-span-7">
          {!selectedIncident ? (
            <div className="flex min-h-[260px] items-center justify-center rounded-3xl border-2 border-dashed border-stone-300 bg-white p-8 text-center text-stone-600">
              Select an incident to accept, allocate a field worker, or inspect evidence.
            </div>
          ) : (
            <div className="space-y-5 rounded-3xl border-2 border-stone-300 bg-white p-5 shadow-sm">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-stone-200 pb-4">
                <div>
                  <div className="text-xs font-extrabold uppercase text-stone-500">
                    {selectedIncident.incidentCode} • {selectedIncident.ghatName}
                  </div>
                  <h3 className="mt-1 text-xl font-black text-stone-950">
                    {getCategoryCopy(selectedIncident.category, language).title}
                  </h3>
                  <div className="mt-1 text-sm font-semibold text-stone-700">
                    <MapPin className="mr-1 inline h-4 w-4 text-teal-700" />
                    {selectedIncident.districtName} → {selectedIncident.zoneName} →{' '}
                    {selectedIncident.facilityName}
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <PriorityBadge priority={selectedIncident.priority} />
                  <StatusBadge status={selectedIncident.status} />
                </div>
              </div>

              {selectedIncident.description && (
                <div className="rounded-2xl bg-stone-50 p-3.5 text-sm font-medium text-stone-900">
                  {selectedIncident.description}
                </div>
              )}

              {/* Accept Assignment Button */}
              {selectedIncident.status === 'ASSIGNED' && (
                <button
                  type="button"
                  onClick={() => {
                    supervisorAcceptAssignment(selectedIncident.id, activeSupervisor)
                    refreshAll()
                  }}
                  className="flex min-h-[48px] items-center gap-2 rounded-2xl bg-[#0f5e59] px-5 py-2.5 text-sm font-extrabold text-white hover:bg-[#0b4743]"
                >
                  <CheckCircle2 className="h-5 w-5" />
                  <span>Accept Supervisor Assignment</span>
                </button>
              )}

              {/* Before & After Completion Evidence Inspection */}
              {(selectedIncident.photographUrl ||
                selectedIncident.beforePhotoUrl ||
                selectedIncident.afterPhotoUrl ||
                selectedIncident.completionPhotoUrl) && (
                <div className="space-y-2 rounded-2xl border border-stone-200 bg-stone-50 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs font-extrabold uppercase text-stone-600">
                      Before & After Field Evidence
                    </div>
                    <button
                      type="button"
                      disabled={checkingAi}
                      onClick={async () => {
                        setCheckingAi(true)
                        const res = await adviseIncidentActionWithAi({
                          incident: selectedIncident,
                          stage: 'SUPERVISOR',
                          language,
                        })
                        setAiCheck(res)
                        setCheckingAi(false)
                      }}
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border-2 border-[#0f5e59] bg-white px-3 py-1 text-xs font-extrabold text-teal-950 hover:bg-teal-50 disabled:opacity-50"
                    >
                      <Sparkles className="h-3.5 w-3.5 text-[#0f5e59]" aria-hidden="true" />
                      <span>{checkingAi ? 'Checking...' : 'AI Evidence Check'}</span>
                    </button>
                  </div>

                  {aiCheck?.reply && (
                    <div className="rounded-xl border border-teal-300 bg-white p-3 text-xs sm:text-sm font-semibold text-stone-900 space-y-1">
                      <div className="text-[11px] font-black uppercase text-[#0f5e59]">
                        Supervisor Inspection Helper • {AI_MODEL_ID} ({aiCheck.fallback ? 'Demo' : 'OpenRouter Live'})
                      </div>
                      <p className="whitespace-pre-line leading-relaxed">{aiCheck.reply}</p>
                    </div>
                  )}
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {(selectedIncident.beforePhotoUrl || selectedIncident.photographUrl) && (
                      <div className="space-y-1">
                        <div className="text-xs font-bold text-stone-600">Before / Reported</div>
                        <img
                          src={selectedIncident.beforePhotoUrl || selectedIncident.photographUrl}
                          alt="Before work"
                          className="max-h-44 w-full rounded-xl border border-stone-300 object-cover"
                        />
                      </div>
                    )}
                    {(selectedIncident.afterPhotoUrl || selectedIncident.completionPhotoUrl) && (
                      <div className="space-y-1">
                        <div className="text-xs font-bold text-emerald-800">After / Completion</div>
                        <img
                          src={selectedIncident.afterPhotoUrl || selectedIncident.completionPhotoUrl}
                          alt="After work"
                          className="max-h-44 w-full rounded-xl border-2 border-emerald-400 object-cover"
                        />
                      </div>
                    )}
                  </div>
                  {selectedIncident.workerCompletionNotes && (
                    <div className="text-xs font-semibold text-stone-800">
                      Worker Notes: "{selectedIncident.workerCompletionNotes}"
                    </div>
                  )}
                </div>
              )}

              {/* Supervisor Verification & Rework Panel (Step 8) */}
              {selectedIncident.status === 'AWAITING_SUPERVISOR_VERIFICATION' && (
                <div className="space-y-3 rounded-2xl border-2 border-violet-300 bg-violet-50 p-4">
                  <div className="text-sm font-black text-violet-950">
                    Supervisor Evidence Verification
                  </div>
                  <textarea
                    rows={2}
                    value={verifyNotes}
                    onChange={(e) => setVerifyNotes(e.target.value)}
                    placeholder="Enter verification notes or rework instructions..."
                    className="w-full rounded-xl border border-stone-300 bg-white p-3 text-sm font-medium"
                  />
                  <div className="flex flex-wrap gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        supervisorVerifyCompletion(
                          selectedIncident,
                          activeSupervisor,
                          true,
                          verifyNotes,
                        )
                        setVerifyNotes('')
                        refreshAll()
                      }}
                      className="flex min-h-[46px] items-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2 text-xs sm:text-sm font-extrabold text-white hover:bg-emerald-800"
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      <span>Approve & Forward to Coordinator</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        supervisorVerifyCompletion(
                          selectedIncident,
                          activeSupervisor,
                          false,
                          verifyNotes,
                        )
                        setVerifyNotes('')
                        refreshAll()
                      }}
                      className="flex min-h-[46px] items-center gap-1.5 rounded-xl border-2 border-orange-500 bg-orange-100 px-4 py-2 text-xs sm:text-sm font-extrabold text-orange-950 hover:bg-orange-200"
                    >
                      <span>Reject & Return for Rework</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Worker Allocation List */}
              {selectedIncident.status !== 'VERIFIED_AND_RESOLVED' &&
                selectedIncident.status !== 'AWAITING_SUPERVISOR_VERIFICATION' && (
                  <div className="space-y-2.5">
                    <h4 className="text-sm font-extrabold uppercase tracking-wide text-stone-700">
                      Allocate Field Worker ({assignedDept.departmentName})
                    </h4>
                    <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                      {rankedWorkers.map((worker) => {
                        const isAssigned = selectedIncident.assignedWorkerId === worker.id
                        return (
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
                                {worker.departmentName} • {worker.ghatCode} • Active tasks:{' '}
                                {worker.currentWorkload} •{' '}
                                <span className="font-bold text-teal-800">
                                  {worker.availabilityStatus}
                                </span>
                              </div>
                              <div className="text-[11px] text-stone-500">
                                {worker.matchReasons.join(' • ')}
                              </div>
                            </div>

                            <button
                              type="button"
                              disabled={isAssigned}
                              onClick={() => {
                                assignWorkerToIncident(
                                  selectedIncident.id,
                                  worker,
                                  assignedDept,
                                  activeSupervisor?.name,
                                )
                                refreshAll()
                              }}
                              className={`flex min-h-[40px] items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-extrabold transition ${
                                isAssigned
                                  ? 'bg-emerald-100 text-emerald-900'
                                  : 'bg-[#b45309] text-white hover:bg-[#92400e]'
                              }`}
                            >
                              <UserCheck className="h-4 w-4" />
                              {isAssigned ? 'Allocated' : 'Allocate Worker'}
                            </button>
                          </div>
                        )
                      })}
                    </div>
                  </div>
                )}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
