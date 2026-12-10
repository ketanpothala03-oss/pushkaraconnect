import { useCallback, useEffect, useState } from 'react';
import {
  Wrench,
  CheckCircle2,
  XCircle,
  Play,
  Camera,
  Navigation,
  AlertTriangle,
} from 'lucide-react';
import {
  listAssignmentsForWorker,
  listWorkers,
  respondToAssignment,
  updateAssignmentProgress,
  updateWorkerAvailability,
} from '../../services/assignmentService';
import { useRealtimeRefresh } from '../../hooks/useRealtimeRefresh';
import { CATEGORY_BY_CODE, WORKER_AVAILABILITY } from '../../utils/constants';
import { PriorityBadge, StatusBadge, formatRelativeTime } from '../../components/common/StatusBadge';
import { compressImageFile } from '../../utils/imageCompressor';
import { useAuth } from '../../context/AuthContext';

export default function WorkerConsolePage() {
  const { isSupabaseConfigured, staffProfile } = useAuth();
  const [workers, setWorkers] = useState([]);
  const [selectedWorkerId, setSelectedWorkerId] = useState(() =>
    isSupabaseConfigured ? staffProfile?.worker?.id || '' : 'wrk-02'
  );
  const [assignments, setAssignments] = useState([]);
  const [notesByAsg, setNotesByAsg] = useState({});
  const [photoByAsg, setPhotoByAsg] = useState({});
  const [declineReasonByAsg, setDeclineReasonByAsg] = useState({});
  const [busyId, setBusyId] = useState(null);

  const effectiveWorkerId = isSupabaseConfigured
    ? staffProfile?.worker?.id || ''
    : selectedWorkerId;

  const loadData = useCallback(async () => {
    const wrks = await listWorkers();
    setWorkers(wrks);
    const activeId = effectiveWorkerId || (!isSupabaseConfigured ? wrks[0]?.id : '');
    if (activeId) {
      const asgs = await listAssignmentsForWorker(activeId);
      setAssignments(asgs);
    }
  }, [effectiveWorkerId, isSupabaseConfigured]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useRealtimeRefresh(loadData);

  const activeWorker =
    (isSupabaseConfigured
      ? workers.find((w) => w.id === effectiveWorkerId) || staffProfile?.worker
      : workers.find((w) => w.id === effectiveWorkerId) || workers[0]) || null;

  const handleAvailability = async (status) => {
    if (!activeWorker) return;
    await updateWorkerAvailability(activeWorker.id, status);
    await loadData();
  };

  const handlePhotoUpload = async (assignmentId, file) => {
    if (!file) return;
    const compressed = await compressImageFile(file);
    setPhotoByAsg((prev) => ({ ...prev, [assignmentId]: compressed }));
  };

  const runTaskAction = async (assignmentId, fn) => {
    setBusyId(assignmentId);
    try {
      await fn();
      await loadData();
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <section className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-extrabold text-stone-900 flex items-center gap-2">
              <Wrench className="h-5 w-5 text-amber-700" />
              Field Worker &amp; Volunteer Console
            </h1>
            <p className="text-xs text-stone-600">
              View assignments, update field progress, navigate to ghat facilities, and upload
              completion evidence.
            </p>
          </div>
          {!isSupabaseConfigured && (
            <select
              value={selectedWorkerId}
              onChange={(e) => setSelectedWorkerId(e.target.value)}
              className="rounded-lg border border-stone-300 bg-stone-50 px-3 py-2 text-xs font-semibold"
            >
              {workers.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name} — {w.department?.department_name}
                </option>
              ))}
            </select>
          )}
        </div>

        {activeWorker && (
          <div className="rounded-xl bg-stone-50 border border-stone-200 p-3 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="space-y-0.5">
              <div className="font-bold text-stone-900">
                {activeWorker.name} ({activeWorker.role})
                {activeWorker.is_volunteer && (
                  <span className="ml-2 rounded-full bg-amber-100 text-amber-900 px-2 py-0.5 text-[10px]">
                    Authorized Volunteer
                  </span>
                )}
              </div>
              <div className="text-stone-600">
                {activeWorker.department?.department_name} • Stationed:{' '}
                {activeWorker.ghat?.ghat_code || 'Mobile'} • Shift: {activeWorker.shift} • Active
                tasks: <strong>{activeWorker.current_workload || 0}</strong>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span className="font-semibold text-stone-600">Availability:</span>
              <select
                value={activeWorker.availability_status}
                onChange={(e) => handleAvailability(e.target.value)}
                className="rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs font-semibold"
              >
                {WORKER_AVAILABILITY.map((a) => (
                  <option key={a.value} value={a.value}>
                    {a.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="text-sm font-bold uppercase tracking-wide text-stone-600">
          Assigned Tasks ({assignments.length})
        </h2>

        {assignments.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-stone-300 bg-white p-8 text-center text-sm text-stone-500">
            No tasks assigned to {activeWorker?.name}. Assign a task from the Control Room to see
            it appear here live.
          </div>
        ) : (
          assignments.map((asg) => {
            const inc = asg.incident;
            if (!inc) return null;
            const catLabel = CATEGORY_BY_CODE[inc.category]?.label || inc.category;
            const lat = inc.reporter_latitude || inc.facility?.latitude || inc.ghat?.latitude;
            const lng = inc.reporter_longitude || inc.facility?.longitude || inc.ghat?.longitude;
            const isCompleted = asg.assignment_status === 'COMPLETED' || asg.assignment_status === 'DECLINED';
            const uploadedPhoto = photoByAsg[asg.id];

            return (
              <div
                key={asg.id}
                className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-stone-900">
                        {inc.incident_code}
                      </span>
                      <PriorityBadge priority={inc.priority} />
                      <StatusBadge status={inc.status} />
                    </div>
                    <h3 className="font-bold text-base text-stone-900 mt-1">{catLabel}</h3>
                    <p className="text-xs text-stone-600">
                      {inc.ghat?.ghat_code} — {inc.ghat?.name}
                      {inc.zone ? ` • ${inc.zone.zone_code}` : ''}
                      {inc.facility ? ` • ${inc.facility.facility_name}` : ''}
                    </p>
                  </div>

                  {lat && lng && (
                    <a
                      href={`https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=18/${lat}/${lng}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 rounded-lg border border-stone-300 bg-stone-50 px-2.5 py-1.5 text-xs font-semibold text-stone-700 hover:bg-stone-100"
                    >
                      <Navigation className="h-3.5 w-3.5 text-sky-700" />
                      Navigate
                    </a>
                  )}
                </div>

                <p className="text-sm text-stone-700 bg-stone-50 rounded-xl p-3 border border-stone-200">
                  {inc.description || 'No description provided.'}
                </p>

                <div className="text-[11px] text-stone-500">
                  Assigned {formatRelativeTime(asg.assigned_at)} • Assignment status:{' '}
                  <strong>{asg.assignment_status}</strong>
                </div>

                {asg.assignment_status === 'ASSIGNED' && (
                  <div className="space-y-2 border-t border-stone-100 pt-3">
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={busyId === asg.id}
                        onClick={() =>
                          runTaskAction(asg.id, () => respondToAssignment(asg.id, 'ACCEPT'))
                        }
                        className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-800"
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        Accept Assignment
                      </button>

                      <input
                        type="text"
                        value={declineReasonByAsg[asg.id] || ''}
                        onChange={(e) =>
                          setDeclineReasonByAsg((p) => ({ ...p, [asg.id]: e.target.value }))
                        }
                        placeholder="Reason if declining..."
                        className="flex-1 min-w-44 rounded-lg border border-stone-300 px-2.5 py-1.5 text-xs"
                      />
                      <button
                        type="button"
                        disabled={busyId === asg.id}
                        onClick={() =>
                          runTaskAction(asg.id, () =>
                            respondToAssignment(
                              asg.id,
                              'DECLINE',
                              declineReasonByAsg[asg.id] || 'Reassignment requested'
                            )
                          )
                        }
                        className="inline-flex items-center gap-1 rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-xs font-semibold text-red-800 hover:bg-red-100"
                      >
                        <XCircle className="h-4 w-4" />
                        Decline
                      </button>
                    </div>
                  </div>
                )}

                {!isCompleted && ['ACCEPTED', 'IN_PROGRESS'].includes(asg.assignment_status) && (
                  <div className="space-y-2.5 border-t border-stone-100 pt-3">
                    <input
                      type="text"
                      value={notesByAsg[asg.id] || ''}
                      onChange={(e) =>
                        setNotesByAsg((p) => ({ ...p, [asg.id]: e.target.value }))
                      }
                      placeholder="Add field response notes..."
                      className="w-full rounded-lg border border-stone-300 px-3 py-2 text-xs"
                    />

                    <div className="flex flex-wrap items-center gap-2">
                      <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-stone-300 bg-stone-50 px-3 py-1.5 text-xs font-semibold text-stone-700 hover:bg-stone-100">
                        <Camera className="h-3.5 w-3.5 text-amber-700" />
                        {uploadedPhoto ? 'Photo Ready' : 'Completion Photo'}
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          onChange={(e) => handlePhotoUpload(asg.id, e.target.files?.[0])}
                          className="hidden"
                        />
                      </label>

                      {asg.assignment_status === 'ACCEPTED' && (
                        <button
                          type="button"
                          disabled={busyId === asg.id}
                          onClick={() =>
                            runTaskAction(asg.id, () =>
                              updateAssignmentProgress(asg.id, {
                                nextStatus: 'IN_PROGRESS',
                                notes: notesByAsg[asg.id] || 'Arrived at site; work in progress.',
                              })
                            )
                          }
                          className="inline-flex items-center gap-1 rounded-lg bg-blue-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-800"
                        >
                          <Play className="h-3.5 w-3.5" />
                          Mark In Progress
                        </button>
                      )}

                      <button
                        type="button"
                        disabled={busyId === asg.id}
                        onClick={() =>
                          runTaskAction(asg.id, () =>
                            updateAssignmentProgress(asg.id, {
                              nextStatus: 'ESCALATED',
                              notes: notesByAsg[asg.id] || 'Requested additional field support.',
                            })
                          )
                        }
                        className="inline-flex items-center gap-1 rounded-lg border border-red-300 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-800 hover:bg-red-100"
                      >
                        <AlertTriangle className="h-3.5 w-3.5" />
                        Request Support
                      </button>

                      <button
                        type="button"
                        disabled={busyId === asg.id}
                        onClick={() =>
                          runTaskAction(asg.id, () =>
                            updateAssignmentProgress(asg.id, {
                              nextStatus: 'RESOLVED',
                              notes: notesByAsg[asg.id] || 'Issue resolved and verified on site.',
                              photoFile: uploadedPhoto?.file || null,
                              photoDataUrl: uploadedPhoto?.dataUrl || null,
                            })
                          )
                        }
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-800"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Mark Completed
                      </button>
                    </div>

                    {uploadedPhoto && (
                      <img
                        src={uploadedPhoto.dataUrl}
                        alt="Completion preview"
                        className="h-20 rounded-lg border border-stone-200 object-cover"
                      />
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}
      </section>
    </div>
  );
}
