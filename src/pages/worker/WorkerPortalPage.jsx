import { useState } from 'react'
import {
  Camera,
  CheckCircle2,
  LifeBuoy,
  LogOut,
  MapPin,
  Play,
  Volume2,
  XCircle,
} from 'lucide-react'
import { useAppState } from '../../hooks/useAppState'
import { logoutUser } from '../../services/authService'
import {
  updateWorkerAvailability,
  workerRequestAssistance,
  workerRespondToAssignment,
  workerUpdateTaskProgress,
} from '../../services/assignmentService'
import { compressImageToDataUrl } from '../../utils/imageCompress'
import { uploadEvidencePhoto } from '../../services/backendSync'
import { getCategoryCopy, getUiText } from '../../utils/i18n'
import { sortIncidentsByWorkPriority } from '../../utils/workSegregation'
import { NotificationCenter } from '../../components/common/NotificationCenter'
import { StatusBadge, PriorityBadge } from '../../components/common/StatusBadge'

const AVAILABILITY_STATES = [
  'Available',
  'Assigned',
  'Working',
  'Temporarily Unavailable',
  'Off Duty',
]

export function WorkerPortalPage() {
  const { currentUser, workers, incidents, language, refreshAll, screenReader } = useAppState()
  const [selectedWorkerId, setSelectedWorkerId] = useState(
    () => currentUser?.workerId || workers[1]?.id || workers[0]?.id,
  )
  const [declineReason, setDeclineReason] = useState('')
  const [assistReason, setAssistReason] = useState('')
  const [taskNotes, setTaskNotes] = useState({})
  const [beforePhotos, setBeforePhotos] = useState({})
  const [afterPhotos, setAfterPhotos] = useState({})
  const [photoErrors, setPhotoErrors] = useState({})

  const activeWorker = workers.find((w) => w.id === selectedWorkerId) || workers[0]
  const myTasks = sortIncidentsByWorkPriority(
    incidents.filter(
      (inc) =>
        inc.assignedWorkerId === activeWorker?.id &&
        inc.status !== 'VERIFIED_AND_RESOLVED' &&
        inc.status !== 'REJECTED',
    ),
  )

  const handleAvailabilityChange = (nextStatus) => {
    updateWorkerAvailability(activeWorker.id, nextStatus)
    refreshAll()
  }

  const handlePhotoUpload = async (incidentId, kind, file) => {
    if (!file) return
    setPhotoErrors((prev) => ({ ...prev, [incidentId]: '' }))
    try {
      const compressed = await compressImageToDataUrl(file)
      const uploadedUrl = await uploadEvidencePhoto(compressed)
      if (kind === 'before') {
        setBeforePhotos((prev) => ({ ...prev, [incidentId]: uploadedUrl }))
      } else {
        setAfterPhotos((prev) => ({ ...prev, [incidentId]: uploadedUrl }))
      }
    } catch (err) {
      setPhotoErrors((prev) => ({
        ...prev,
        [incidentId]: err.message || 'Could not process photo.',
      }))
    }
  }

  const readTasksAloud = () => {
    if (!myTasks.length) {
      const emptyMsg =
        language === 'te'
          ? `${activeWorker.name} గారు, ప్రస్తుతం మీకు ఏ పనీ కేటాయించబడలేదు.`
          : language === 'hi'
            ? `${activeWorker.name}, अभी आपके लिए कोई नया कार्य नहीं है।`
            : `Hello ${activeWorker.name}. You currently have no assigned tasks.`
      screenReader.speak(emptyMsg)
      return
    }
    const first = myTasks[0]
    const copy = getCategoryCopy(first.category, language)
    const uiText = getUiText(language)
    const statusLabel = uiText.statusLabels?.[first.status] || first.status.replace(/_/g, ' ')
    const msg =
      language === 'te'
        ? `${activeWorker.name} గారు, మీకు ${myTasks.length} పని కేటాయించాము. మొదటి పని ${first.ghatName}, ${first.facilityName} వద్ద ${copy.title}. ప్రస్తుత స్థితి ${statusLabel}.`
        : language === 'hi'
          ? `${activeWorker.name}, आपके पास ${myTasks.length} कार्य हैं। पहला कार्य ${first.ghatName}, ${first.facilityName} पर ${copy.title} है। वर्तमान स्थिति ${statusLabel} है।`
          : `Hello ${activeWorker.name}. You have ${myTasks.length} assigned task. First task is ${copy.title} at ${first.ghatName}, ${first.facilityName}. Status is ${statusLabel}.`
    screenReader.speak(msg)
  }

  return (
    <div className="space-y-6">
      {/* Worker Identity & Availability Bar */}
      <div className="rounded-3xl border-2 border-stone-200 bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-black text-stone-950">
              Field Worker Mobile Tasks
            </h1>
            <p className="text-sm font-medium text-stone-700">
              Accept allocations, upload before-and-after photos, and submit for Supervisor verification.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <NotificationCenter targetRole="WORKER" />
            <button
              type="button"
              onClick={readTasksAloud}
              className="flex min-h-[46px] items-center gap-2 rounded-2xl bg-[#0f5e59] px-4 py-2 text-sm font-bold text-white"
            >
              <Volume2 className="h-4 w-4" />
              <span>Read My Tasks</span>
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

        {/* Visual Worker Selector Chips */}
        <div className="space-y-1.5">
          <div className="text-xs font-extrabold uppercase text-stone-500">
            Field Worker Profile (Demo)
          </div>
          <div className="flex flex-wrap gap-2">
            {workers.map((w) => (
              <button
                key={w.id}
                type="button"
                onClick={() => setSelectedWorkerId(w.id)}
                className={`rounded-xl border-2 px-3 py-1.5 text-xs font-extrabold transition ${
                  activeWorker?.id === w.id
                    ? 'border-[#0f5e59] bg-[#0f5e59] text-white'
                    : 'border-stone-200 bg-stone-50 text-stone-800 hover:border-teal-400'
                }`}
              >
                {w.name} • {w.departmentCode}
              </button>
            ))}
          </div>
        </div>

        {/* Availability Toggle Buttons */}
        <div className="space-y-1.5">
          <div className="text-xs font-extrabold uppercase text-stone-500">
            My Availability
          </div>
          <div className="flex flex-wrap gap-2">
            {AVAILABILITY_STATES.map((state) => (
              <button
                key={state}
                type="button"
                onClick={() => handleAvailabilityChange(state)}
                className={`rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
                  activeWorker?.availabilityStatus === state
                    ? 'border-[#b45309] bg-[#b45309] text-white'
                    : 'border-stone-300 bg-white text-stone-700 hover:bg-amber-50'
                }`}
              >
                {state}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Assigned Tasks List */}
      {myTasks.length === 0 ? (
        <div className="rounded-3xl border-2 border-dashed border-stone-300 bg-white p-8 text-center">
          <div className="text-lg font-extrabold text-stone-800">
            No active tasks currently allocated to {activeWorker?.name}.
          </div>
          <p className="mt-1 text-sm text-stone-600">
            Supervisors allocate tasks from the Zone Supervisor Desk.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {myTasks.map((task) => {
            const copy = getCategoryCopy(task.category, language)
            const isAssignedToWorker =
              task.status === 'ASSIGNED_TO_WORKER' || task.status === 'ASSIGNED'
            const canWork =
              task.status === 'WORK_IN_PROGRESS' ||
              task.status === 'REWORK_REQUIRED' ||
              task.status === 'ACCEPTED_BY_SUPERVISOR'

            return (
              <div
                key={task.id}
                className="space-y-4 rounded-3xl border-2 border-stone-300 bg-white p-5 shadow-sm"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="text-xs font-extrabold uppercase text-stone-500">
                      {task.incidentCode} • {task.ghatCode}
                    </div>
                    <h2 className="mt-1 text-xl font-black text-stone-950">{copy.title}</h2>
                    <div className="text-sm font-bold text-stone-700">
                      {task.districtName} → {task.ghatName} → {task.zoneName} → {task.facilityName}
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <PriorityBadge priority={task.priority} />
                    <StatusBadge status={task.status} />
                  </div>
                </div>

                {task.description && (
                  <p className="rounded-2xl bg-stone-50 p-3 text-sm font-medium text-stone-800">
                    Instructions / Report: "{task.description}"
                  </p>
                )}

                {task.status === 'REWORK_REQUIRED' && task.reworkReason && (
                  <div className="rounded-2xl border-2 border-orange-400 bg-orange-50 p-3 text-sm font-bold text-orange-950">
                    Rework Requested: {task.reworkReason}
                  </div>
                )}

                <div className="flex flex-wrap gap-2">
                  <a
                    href={`https://maps.google.com/?q=${task.latitude},${task.longitude}`}
                    target="_blank"
                    rel="noreferrer"
                    className="flex min-h-[46px] items-center gap-2 rounded-2xl border-2 border-blue-300 bg-blue-50 px-4 py-2 text-sm font-extrabold text-blue-900"
                  >
                    <MapPin className="h-4 w-4" />
                    <span>Open Location Map</span>
                  </a>

                  {isAssignedToWorker && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          workerRespondToAssignment(task, activeWorker, true)
                          refreshAll()
                        }}
                        className="flex min-h-[46px] items-center gap-2 rounded-2xl bg-emerald-700 px-5 py-2 text-sm font-extrabold text-white hover:bg-emerald-800"
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        <span>Accept & Start Work</span>
                      </button>

                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={declineReason}
                          onChange={(e) => setDeclineReason(e.target.value)}
                          placeholder="Reason if declining..."
                          className="min-h-[44px] rounded-xl border border-stone-300 px-3 text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            workerRespondToAssignment(task, activeWorker, false, declineReason)
                            setDeclineReason('')
                            refreshAll()
                          }}
                          className="flex min-h-[46px] items-center gap-1 rounded-2xl border-2 border-red-300 bg-red-50 px-4 py-2 text-sm font-extrabold text-red-900"
                        >
                          <XCircle className="h-4 w-4" />
                          <span>Decline</span>
                        </button>
                      </div>
                    </>
                  )}
                </div>

                {canWork && (
                  <div className="space-y-4 rounded-2xl border border-stone-200 bg-stone-50 p-4">
                    <textarea
                      rows={2}
                      value={taskNotes[task.id] || ''}
                      onChange={(e) =>
                        setTaskNotes((prev) => ({ ...prev, [task.id]: e.target.value }))
                      }
                      placeholder="Describe work performed or issues observed..."
                      className="w-full rounded-xl border border-stone-300 bg-white p-3 text-sm font-medium"
                    />

                    {/* Before-and-After Photo Evidence Uploads */}
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div className="space-y-2">
                        <label className="flex min-h-[46px] cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-dashed border-stone-400 bg-white px-4 py-2 text-xs sm:text-sm font-bold">
                          <Camera className="h-4 w-4 text-amber-700" />
                          <span>Upload Before-Work Photo</span>
                          <input
                            type="file"
                            accept="image/jpeg,image/png,image/webp"
                            onChange={(e) =>
                              handlePhotoUpload(task.id, 'before', e.target.files?.[0])
                            }
                            className="sr-only"
                          />
                        </label>
                        {(beforePhotos[task.id] || task.beforePhotoUrl || task.photographUrl) && (
                          <img
                            src={beforePhotos[task.id] || task.beforePhotoUrl || task.photographUrl}
                            alt="Before work"
                            className="h-24 w-24 rounded-xl border object-cover"
                          />
                        )}
                      </div>

                      <div className="space-y-2">
                        <label className="flex min-h-[46px] cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-dashed border-teal-500 bg-white px-4 py-2 text-xs sm:text-sm font-bold text-teal-950">
                          <Camera className="h-4 w-4 text-teal-700" />
                          <span>Upload After-Work Completion Photo</span>
                          <input
                            type="file"
                            accept="image/jpeg,image/png,image/webp"
                            onChange={(e) =>
                              handlePhotoUpload(task.id, 'after', e.target.files?.[0])
                            }
                            className="sr-only"
                          />
                        </label>
                        {(afterPhotos[task.id] || task.afterPhotoUrl) && (
                          <img
                            src={afterPhotos[task.id] || task.afterPhotoUrl}
                            alt="After work"
                            className="h-24 w-24 rounded-xl border-2 border-emerald-500 object-cover"
                          />
                        )}
                      </div>
                    </div>

                    {photoErrors[task.id] && (
                      <div className="text-xs font-bold text-red-700">
                        {photoErrors[task.id]}
                      </div>
                    )}

                    {/* Progress & Submit for Supervisor Verification (NEVER auto-resolves) */}
                    <div className="flex flex-wrap items-center gap-2.5">
                      {task.status !== 'WORK_IN_PROGRESS' && (
                        <button
                          type="button"
                          onClick={() => {
                            workerUpdateTaskProgress(
                              task,
                              activeWorker,
                              'WORK_IN_PROGRESS',
                              taskNotes[task.id],
                              { beforePhotoUrl: beforePhotos[task.id] },
                            )
                            refreshAll()
                          }}
                          className="flex min-h-[46px] items-center gap-1.5 rounded-2xl bg-blue-700 px-5 py-2 text-sm font-extrabold text-white"
                        >
                          <Play className="h-4 w-4" />
                          <span>Mark Work in Progress</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => {
                          workerUpdateTaskProgress(
                            task,
                            activeWorker,
                            'AWAITING_SUPERVISOR_VERIFICATION',
                            taskNotes[task.id],
                            {
                              beforePhotoUrl: beforePhotos[task.id],
                              afterPhotoUrl: afterPhotos[task.id],
                            },
                          )
                          refreshAll()
                        }}
                        className="flex min-h-[46px] items-center gap-1.5 rounded-2xl bg-emerald-700 px-5 py-2 text-sm font-extrabold text-white hover:bg-emerald-800"
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        <span>Submit Completion for Supervisor Verification</span>
                      </button>
                    </div>

                    {/* Request Assistance */}
                    <div className="flex flex-wrap items-center gap-2 border-t border-stone-200 pt-3">
                      <input
                        type="text"
                        value={assistReason}
                        onChange={(e) => setAssistReason(e.target.value)}
                        placeholder="Need extra team, tanker, or equipment?..."
                        className="min-h-[42px] flex-1 min-w-[200px] rounded-xl border border-stone-300 bg-white px-3 text-xs font-semibold"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          workerRequestAssistance(task, activeWorker, assistReason)
                          setAssistReason('')
                          refreshAll()
                        }}
                        className="flex min-h-[42px] items-center gap-1.5 rounded-xl border-2 border-amber-400 bg-amber-50 px-4 py-1.5 text-xs font-extrabold text-amber-950 hover:bg-amber-100"
                      >
                        <LifeBuoy className="h-4 w-4" />
                        <span>Request Assistance</span>
                      </button>
                    </div>
                  </div>
                )}

                {task.status === 'AWAITING_SUPERVISOR_VERIFICATION' && (
                  <div className="rounded-2xl border border-violet-300 bg-violet-50 p-3 text-xs font-extrabold text-violet-950">
                    Work completed and submitted. Waiting for Zone Supervisor verification before final closure.
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
