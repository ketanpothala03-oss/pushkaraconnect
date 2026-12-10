import { useState } from 'react'
import { Camera, CheckCircle2, MapPin, Play, Volume2, XCircle } from 'lucide-react'
import { useAppState } from '../../hooks/useAppState'
import {
  updateWorkerAvailability,
  workerRespondToAssignment,
  workerUpdateTaskProgress,
} from '../../services/assignmentService'
import { compressImageToDataUrl } from '../../utils/imageCompress'
import { getCategoryCopy } from '../../utils/i18n'
import { StatusBadge, PriorityBadge } from '../../components/common/StatusBadge'

const AVAILABILITY_STATES = [
  'Available',
  'Assigned',
  'Working',
  'Temporarily Unavailable',
  'Off Duty',
]

export function WorkerPortalPage() {
  const { workers, incidents, language, refreshAll, screenReader } = useAppState()
  const [selectedWorkerId, setSelectedWorkerId] = useState(() => workers[1]?.id || workers[0]?.id)
  const [declineReason, setDeclineReason] = useState('')
  const [taskNotes, setTaskNotes] = useState({})
  const [taskPhotos, setTaskPhotos] = useState({})

  const activeWorker = workers.find((w) => w.id === selectedWorkerId) || workers[0]
  const myTasks = incidents.filter(
    (inc) => inc.assignedWorkerId === activeWorker?.id && inc.status !== 'CLOSED',
  )

  const handleAvailabilityChange = (nextStatus) => {
    updateWorkerAvailability(activeWorker.id, nextStatus)
    refreshAll()
  }

  const handleCompletionPhoto = async (incidentId, file) => {
    if (!file) return
    try {
      const compressed = await compressImageToDataUrl(file)
      setTaskPhotos((prev) => ({ ...prev, [incidentId]: compressed }))
    } catch {
      // Ignore invalid image
    }
  }

  const readTasksAloud = () => {
    if (!myTasks.length) {
      screenReader.speak(`Hello ${activeWorker.name}. You currently have no assigned tasks.`)
      return
    }
    const first = myTasks[0]
    const copy = getCategoryCopy(first.category, language)
    screenReader.speak(
      `Hello ${activeWorker.name}. You have ${myTasks.length} assigned task. First task is ${copy.title} at ${first.ghatName}, ${first.facilityName}. Status is ${first.status}.`,
    )
  }

  return (
    <div className="space-y-6">
      {/* Worker Identity & Availability Bar */}
      <div className="rounded-3xl border-2 border-stone-200 bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-black text-stone-950">
              Worker & Volunteer Mobile Tasks
            </h1>
            <p className="text-sm font-medium text-stone-700">
              Accept assignments, navigate to ghat spots, and upload completion proof.
            </p>
          </div>

          <button
            type="button"
            onClick={readTasksAloud}
            className="flex min-h-[46px] items-center gap-2 rounded-2xl bg-teal-700 px-4 py-2 text-sm font-bold text-white"
          >
            <Volume2 className="h-4 w-4" />
            <span>Read My Tasks</span>
          </button>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="block">
            <span className="text-xs font-extrabold uppercase text-stone-500">
              Active Worker / Volunteer Profile
            </span>
            <select
              value={activeWorker?.id}
              onChange={(e) => setSelectedWorkerId(e.target.value)}
              className="mt-1 min-h-[48px] w-full rounded-2xl border-2 border-stone-300 bg-stone-50 px-3 text-base font-extrabold text-stone-950"
            >
              {workers.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name} ({w.role} — {w.departmentName})
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="text-xs font-extrabold uppercase text-stone-500">
              Availability Status
            </span>
            <select
              value={activeWorker?.availabilityStatus}
              onChange={(e) => handleAvailabilityChange(e.target.value)}
              className="mt-1 min-h-[48px] w-full rounded-2xl border-2 border-stone-300 bg-stone-50 px-3 text-base font-extrabold text-teal-900"
            >
              {AVAILABILITY_STATES.map((state) => (
                <option key={state} value={state}>
                  {state}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      {/* Assigned Tasks List */}
      {myTasks.length === 0 ? (
        <div className="rounded-3xl border-2 border-dashed border-stone-300 bg-white p-8 text-center">
          <div className="text-lg font-extrabold text-stone-800">
            No tasks currently assigned to {activeWorker?.name}.
          </div>
          <p className="mt-1 text-sm text-stone-600">
            Assign an incident to this worker from the Control Room tab to test field updates.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {myTasks.map((task) => {
            const copy = getCategoryCopy(task.category, language)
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
                      {task.ghatName} • {task.zoneName} • {task.facilityName}
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <PriorityBadge priority={task.priority} />
                    <StatusBadge status={task.status} />
                  </div>
                </div>

                {task.description && (
                  <p className="rounded-2xl bg-stone-50 p-3 text-sm font-medium text-stone-800">
                    "{task.description}"
                  </p>
                )}

                <div className="flex flex-wrap gap-2">
                  <a
                    href={`https://maps.google.com/?q=${task.latitude},${task.longitude}`}
                    target="_blank"
                    rel="noreferrer"
                    className="flex min-h-[46px] items-center gap-2 rounded-2xl border-2 border-blue-300 bg-blue-50 px-4 py-2 text-sm font-extrabold text-blue-900"
                  >
                    <MapPin className="h-4 w-4" />
                    <span>Open Navigation</span>
                  </a>

                  {task.status === 'ASSIGNED' && (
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
                        <span>Accept Assignment</span>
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

                {(task.status === 'ACCEPTED' || task.status === 'IN_PROGRESS') && (
                  <div className="space-y-3 rounded-2xl border border-stone-200 bg-stone-50 p-4">
                    <textarea
                      rows={2}
                      value={taskNotes[task.id] || ''}
                      onChange={(e) =>
                        setTaskNotes((prev) => ({ ...prev, [task.id]: e.target.value }))
                      }
                      placeholder="Add field update notes or support needed..."
                      className="w-full rounded-xl border border-stone-300 bg-white p-3 text-sm"
                    />

                    <div className="flex flex-wrap items-center gap-3">
                      <label className="flex min-h-[46px] cursor-pointer items-center gap-2 rounded-xl border-2 border-dashed border-stone-400 bg-white px-4 py-2 text-sm font-bold">
                        <Camera className="h-4 w-4 text-teal-700" />
                        <span>Upload Completion Photo</span>
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          onChange={(e) =>
                            handleCompletionPhoto(task.id, e.target.files?.[0])
                          }
                          className="sr-only"
                        />
                      </label>

                      {taskPhotos[task.id] && (
                        <img
                          src={taskPhotos[task.id]}
                          alt="Completion proof"
                          className="h-14 w-14 rounded-xl border object-cover"
                        />
                      )}

                      {task.status === 'ACCEPTED' && (
                        <button
                          type="button"
                          onClick={() => {
                            workerUpdateTaskProgress(
                              task,
                              activeWorker,
                              'IN_PROGRESS',
                              taskNotes[task.id],
                            )
                            refreshAll()
                          }}
                          className="flex min-h-[46px] items-center gap-1.5 rounded-2xl bg-blue-700 px-5 py-2 text-sm font-extrabold text-white"
                        >
                          <Play className="h-4 w-4" />
                          <span>Start Work</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => {
                          workerUpdateTaskProgress(
                            task,
                            activeWorker,
                            'RESOLVED',
                            taskNotes[task.id],
                            taskPhotos[task.id],
                          )
                          refreshAll()
                        }}
                        className="flex min-h-[46px] items-center gap-1.5 rounded-2xl bg-emerald-700 px-5 py-2 text-sm font-extrabold text-white"
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        <span>Mark Resolved</span>
                      </button>
                    </div>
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
