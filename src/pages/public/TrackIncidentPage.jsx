import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search, CheckCircle2, Clock, MapPin, AlertCircle } from 'lucide-react';
import { trackIncident } from '../../services/incidentService';
import { CATEGORY_BY_CODE, LIFECYCLE_STEPS } from '../../utils/constants';
import { PriorityBadge, StatusBadge, formatRelativeTime } from '../../components/common/StatusBadge';
import { useRealtimeRefresh } from '../../hooks/useRealtimeRefresh';

export default function TrackIncidentPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [incidentCode, setIncidentCode] = useState(searchParams.get('code') || 'INC-2027-100001');
  const [trackingToken, setTrackingToken] = useState(searchParams.get('token') || 'DEMO-TOKEN-01');
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const runLookup = async (code = incidentCode, token = trackingToken) => {
    if (!code || !token) return;
    setLoading(true);
    setError('');
    try {
      const data = await trackIncident(code, token);
      setResult(data);
    } catch (err) {
      setResult(null);
      setError(err.message || 'Unable to locate complaint.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (searchParams.get('code') && searchParams.get('token')) {
      runLookup(searchParams.get('code'), searchParams.get('token'));
    }
  }, []);

  useRealtimeRefresh(() => {
    if (result?.incident) {
      runLookup(incidentCode, trackingToken);
    }
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    setSearchParams({ code: incidentCode.trim(), token: trackingToken.trim() });
    runLookup();
  };

  const activeStepIndex = result?.incident
    ? LIFECYCLE_STEPS.indexOf(result.incident.status)
    : -1;

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm space-y-4">
        <div>
          <h1 className="text-xl font-extrabold text-stone-900">Public Complaint Tracking</h1>
          <p className="text-xs text-stone-600 mt-0.5">
            Enter your Incident ID and unguessable Tracking Token to view real-time progress without
            creating an account.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="grid gap-3 sm:grid-cols-12">
          <div className="sm:col-span-5">
            <label className="block text-xs font-semibold text-stone-700 mb-1">Incident ID</label>
            <input
              type="text"
              value={incidentCode}
              onChange={(e) => setIncidentCode(e.target.value)}
              placeholder="INC-2027-100001"
              className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm font-mono uppercase focus:border-amber-600 focus:outline-none"
            />
          </div>
          <div className="sm:col-span-5">
            <label className="block text-xs font-semibold text-stone-700 mb-1">
              Tracking Token
            </label>
            <input
              type="text"
              value={trackingToken}
              onChange={(e) => setTrackingToken(e.target.value)}
              placeholder="PKC-..."
              className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm font-mono uppercase focus:border-amber-600 focus:outline-none"
            />
          </div>
          <div className="sm:col-span-2 flex items-end">
            <button
              type="submit"
              disabled={loading}
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-amber-700 px-3 py-2 text-sm font-semibold text-white hover:bg-amber-800"
            >
              <Search className="h-4 w-4" />
              Track
            </button>
          </div>
        </form>

        <div className="flex flex-wrap items-center gap-2 text-xs text-stone-500">
          <span>Demo samples:</span>
          {[
            ['INC-2027-100001', 'DEMO-TOKEN-01'],
            ['INC-2027-100002', 'DEMO-TOKEN-02'],
            ['INC-2027-100005', 'DEMO-TOKEN-05'],
          ].map(([c, t]) => (
            <button
              key={c}
              type="button"
              onClick={() => {
                setIncidentCode(c);
                setTrackingToken(t);
                setSearchParams({ code: c, token: t });
                runLookup(c, t);
              }}
              className="rounded-full border border-stone-300 bg-stone-50 px-2.5 py-0.5 font-mono hover:bg-amber-50"
            >
              {c}
            </button>
          ))}
        </div>
      </section>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800 flex items-center gap-2">
          <AlertCircle className="h-5 w-5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {result?.incident && (
        <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-2 border-b border-stone-100 pb-3">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono font-bold text-stone-900">
                  {result.incident.incident_code}
                </span>
                <PriorityBadge priority={result.incident.priority} />
                <StatusBadge status={result.incident.status} />
              </div>
              <h2 className="text-lg font-bold text-stone-900 mt-1">
                {CATEGORY_BY_CODE[result.incident.category]?.label || result.incident.category}
              </h2>
              <p className="text-xs text-stone-600 flex items-center gap-1 mt-0.5">
                <MapPin className="h-3.5 w-3.5 text-amber-700" />
                {result.incident.ghat?.ghat_code || result.incident.ghats?.ghat_code} —{' '}
                {result.incident.ghat?.name || result.incident.ghats?.name}
                {result.incident.facility?.facility_name
                  ? ` • ${result.incident.facility.facility_name}`
                  : ''}
              </p>
            </div>
            <div className="text-right text-xs text-stone-500">
              <div>Submitted {formatRelativeTime(result.incident.submitted_at)}</div>
              <div>
                Dept:{' '}
                <strong className="text-stone-800">
                  {result.incident.department?.department_name ||
                    result.incident.departments?.department_name ||
                    'Routing'}
                </strong>
              </div>
            </div>
          </div>

          {/* Lifecycle Progress Bar */}
          <div className="space-y-2">
            <div className="text-xs font-bold uppercase tracking-wide text-stone-600">
              Incident Lifecycle Progress
            </div>
            <div className="grid grid-cols-4 sm:grid-cols-8 gap-1.5">
              {LIFECYCLE_STEPS.map((step, idx) => {
                const completed = activeStepIndex >= idx;
                return (
                  <div
                    key={step}
                    className={`rounded-lg border px-1.5 py-2 text-center text-[10px] font-semibold ${
                      completed
                        ? 'border-emerald-500 bg-emerald-50 text-emerald-900'
                        : 'border-stone-200 bg-stone-50 text-stone-400'
                    }`}
                  >
                    <CheckCircle2
                      className={`h-3.5 w-3.5 mx-auto mb-1 ${
                        completed ? 'text-emerald-600' : 'text-stone-300'
                      }`}
                    />
                    {step.replace('_', ' ')}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Timeline */}
          <div className="space-y-2.5">
            <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-stone-600">
              <Clock className="h-4 w-4" />
              Resolution Timeline
            </div>
            <div className="space-y-2.5">
              {result.updates.map((upd) => (
                <div
                  key={upd.id}
                  className="border-l-2 border-amber-500 pl-3 py-0.5 text-xs space-y-1"
                >
                  <div className="font-semibold text-stone-900">
                    {upd.new_status}{' '}
                    <span className="font-normal text-stone-500">
                      • {formatRelativeTime(upd.created_at)}
                    </span>
                  </div>
                  <div className="text-stone-700">{upd.update_description}</div>
                  {upd.photograph_url && (
                    <img
                      src={upd.photograph_url}
                      alt="Resolution evidence"
                      className="mt-1 max-h-40 rounded-lg border border-stone-200 object-cover"
                    />
                  )}
                </div>
              ))}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
