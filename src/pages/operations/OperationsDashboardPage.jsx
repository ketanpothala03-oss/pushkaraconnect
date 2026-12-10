import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ShieldAlert,
  BarChart3,
  Map as MapIcon,
  RefreshCw,
  AlertTriangle,
} from 'lucide-react';
import {
  acknowledgeEmergency,
  computeOperationalAnalytics,
  listIncidents,
} from '../../services/incidentService';
import { listDepartments, listDistricts } from '../../services/facilityService';
import { listWorkers } from '../../services/assignmentService';
import { useRealtimeRefresh } from '../../hooks/useRealtimeRefresh';
import { CATEGORY_BY_CODE, INCIDENT_CATEGORIES, INCIDENT_STATUSES } from '../../utils/constants';
import { PriorityBadge, StatusBadge, formatRelativeTime } from '../../components/common/StatusBadge';
import IncidentMap from '../../components/map/IncidentMap';
import IncidentDetailPanel from '../../components/dashboard/IncidentDetailPanel';

export default function OperationsDashboardPage() {
  const [incidents, setIncidents] = useState([]);
  const [districts, setDistricts] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [workers, setWorkers] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [activeTab, setActiveTab] = useState('dispatch');
  const [loading, setLoading] = useState(true);

  const [filters, setFilters] = useState({
    districtId: '',
    departmentId: '',
    category: '',
    priority: '',
    status: '',
    search: '',
  });

  const loadAll = useCallback(async () => {
    const [incData, distData, deptData, wrkData] = await Promise.all([
      listIncidents(),
      listDistricts(),
      listDepartments(),
      listWorkers(),
    ]);
    setIncidents(incData);
    setDistricts(distData);
    setDepartments(deptData);
    setWorkers(wrkData);
    setSelectedId((prev) => prev || incData[0]?.id || null);
    setLoading(false);
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useRealtimeRefresh(loadAll);

  const filteredIncidents = useMemo(() => {
    const needle = filters.search.trim().toLowerCase();
    return incidents.filter((inc) => {
      if (filters.districtId && inc.district?.id !== filters.districtId) return false;
      if (filters.departmentId && inc.department_id !== filters.departmentId) return false;
      if (filters.category && inc.category !== filters.category) return false;
      if (filters.priority && inc.priority !== filters.priority) return false;
      if (filters.status && inc.status !== filters.status) return false;
      if (needle) {
        const hay = `${inc.incident_code} ${inc.ghat?.ghat_code || ''} ${inc.ghat?.name || ''} ${inc.description || ''}`.toLowerCase();
        if (!hay.includes(needle)) return false;
      }
      return true;
    });
  }, [incidents, filters]);

  const selectedIncident = useMemo(
    () => incidents.find((i) => i.id === selectedId) || filteredIncidents[0] || null,
    [incidents, filteredIncidents, selectedId]
  );

  const analytics = useMemo(
    () => computeOperationalAnalytics(incidents, workers, departments),
    [incidents, workers, departments]
  );

  const pendingEscalations = useMemo(
    () => incidents.filter((i) => i.escalation?.acknowledgement_status === 'PENDING'),
    [incidents]
  );

  const kpis = [
    { label: 'Registered Ghats', value: '500', tone: 'text-stone-900' },
    { label: 'Total Reports', value: analytics.total, tone: 'text-stone-900' },
    {
      label: 'New / Pending',
      value: incidents.filter((i) => i.status === 'NEW').length,
      tone: 'text-amber-700',
    },
    {
      label: 'Verified',
      value: incidents.filter((i) => i.status === 'VERIFIED').length,
      tone: 'text-sky-700',
    },
    {
      label: 'In Progress',
      value: incidents.filter((i) => ['ASSIGNED', 'ACCEPTED', 'IN_PROGRESS'].includes(i.status)).length,
      tone: 'text-blue-700',
    },
    { label: 'Resolved', value: analytics.resolved, tone: 'text-emerald-700' },
    { label: 'P0 Emergency Active', value: analytics.p0Pending, tone: 'text-red-700' },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold text-stone-900 flex items-center gap-2">
            <ShieldAlert className="h-5 w-5 text-amber-700" />
            Central Operations Control Room
          </h1>
          <p className="text-xs text-stone-600">
            Live multi-ghat monitoring, verification, department routing, and human-approved dispatch.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('dispatch')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold ${
              activeTab === 'dispatch'
                ? 'bg-amber-700 text-white'
                : 'bg-white border border-stone-300 text-stone-700'
            }`}
          >
            <MapIcon className="h-3.5 w-3.5" />
            Live Map &amp; Dispatch
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('analytics')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold ${
              activeTab === 'analytics'
                ? 'bg-amber-700 text-white'
                : 'bg-white border border-stone-300 text-stone-700'
            }`}
          >
            <BarChart3 className="h-3.5 w-3.5" />
            Departments &amp; Analytics
          </button>
          <button
            type="button"
            onClick={loadAll}
            className="inline-flex items-center gap-1 rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* Unacknowledged P0 Emergency Banner (Section 15) */}
      {pendingEscalations.length > 0 && (
        <div className="rounded-2xl border-2 border-red-500 bg-red-50 p-3.5 shadow-sm flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-red-950 text-xs sm:text-sm">
            <AlertTriangle className="h-5 w-5 text-red-600 shrink-0" />
            <div>
              <strong>{pendingEscalations.length} P0 Emergency Escalation(s)</strong> awaiting
              operator acknowledgement:{' '}
              {pendingEscalations.map((p) => p.incident_code).join(', ')}
            </div>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                setSelectedId(pendingEscalations[0].id);
                setActiveTab('dispatch');
              }}
              className="rounded-lg bg-white border border-red-300 px-3 py-1.5 text-xs font-semibold text-red-800 hover:bg-red-100"
            >
              Inspect P0
            </button>
            <button
              type="button"
              onClick={async () => {
                await acknowledgeEmergency(pendingEscalations[0].escalation.id);
                await loadAll();
              }}
              className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-red-700"
            >
              Acknowledge Now
            </button>
          </div>
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
        {kpis.map((k) => (
          <div
            key={k.label}
            className="rounded-xl border border-stone-200 bg-white px-3 py-2.5 shadow-sm"
          >
            <div className="text-[11px] font-medium text-stone-500">{k.label}</div>
            <div className={`text-xl font-extrabold mt-0.5 ${k.tone}`}>{k.value}</div>
          </div>
        ))}
      </div>

      {activeTab === 'dispatch' ? (
        <>
          {/* Filter Bar */}
          <div className="rounded-2xl border border-stone-200 bg-white p-3 shadow-sm grid gap-2 sm:grid-cols-3 lg:grid-cols-6">
            <input
              type="text"
              value={filters.search}
              onChange={(e) => setFilters((f) => ({ ...f, search: e.target.value }))}
              placeholder="Search ID, Ghat, notes..."
              className="rounded-lg border border-stone-300 px-2.5 py-1.5 text-xs"
            />
            <select
              value={filters.districtId}
              onChange={(e) => setFilters((f) => ({ ...f, districtId: e.target.value }))}
              className="rounded-lg border border-stone-300 px-2 py-1.5 text-xs"
            >
              <option value="">All Districts</option>
              {districts.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
            <select
              value={filters.departmentId}
              onChange={(e) => setFilters((f) => ({ ...f, departmentId: e.target.value }))}
              className="rounded-lg border border-stone-300 px-2 py-1.5 text-xs"
            >
              <option value="">All Departments</option>
              {departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.department_name}
                </option>
              ))}
            </select>
            <select
              value={filters.category}
              onChange={(e) => setFilters((f) => ({ ...f, category: e.target.value }))}
              className="rounded-lg border border-stone-300 px-2 py-1.5 text-xs"
            >
              <option value="">All Categories</option>
              {INCIDENT_CATEGORIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.label}
                </option>
              ))}
            </select>
            <select
              value={filters.priority}
              onChange={(e) => setFilters((f) => ({ ...f, priority: e.target.value }))}
              className="rounded-lg border border-stone-300 px-2 py-1.5 text-xs"
            >
              <option value="">All Priorities</option>
              <option value="P0">P0 — Emergency</option>
              <option value="P1">P1 — Critical</option>
              <option value="P2">P2 — High</option>
              <option value="P3">P3 — Normal</option>
            </select>
            <select
              value={filters.status}
              onChange={(e) => setFilters((f) => ({ ...f, status: e.target.value }))}
              className="rounded-lg border border-stone-300 px-2 py-1.5 text-xs"
            >
              <option value="">All Statuses</option>
              {INCIDENT_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          {/* Map + Live Feed + Detail Inspector */}
          <div className="grid gap-4 lg:grid-cols-12">
            <div className="lg:col-span-5 space-y-4">
              <div className="rounded-2xl border border-stone-200 bg-white p-3 shadow-sm space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-bold text-stone-800">
                    Interactive Incident Map ({filteredIncidents.length})
                  </span>
                  <div className="flex flex-wrap gap-2 text-[10px] text-stone-600">
                    <span className="inline-flex items-center gap-1">
                      <span className="h-2.5 w-2.5 rounded-full bg-red-600" /> P0/P1
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="h-2.5 w-2.5 rounded-full bg-orange-600" /> P2
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="h-2.5 w-2.5 rounded-full bg-yellow-500" /> P3
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="h-2.5 w-2.5 rounded-full bg-blue-600" /> In Progress
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="h-2.5 w-2.5 rounded-full bg-emerald-600" /> Resolved
                    </span>
                  </div>
                </div>
                <IncidentMap
                  incidents={filteredIncidents}
                  selectedIncidentId={selectedIncident?.id}
                  onSelectIncident={(inc) => setSelectedId(inc.id)}
                  heightClass="h-72"
                />
              </div>

              <div className="rounded-2xl border border-stone-200 bg-white p-3 shadow-sm space-y-2">
                <div className="text-xs font-bold uppercase tracking-wide text-stone-600">
                  Live Incident Feed ({filteredIncidents.length})
                </div>
                <div className="space-y-2 max-h-[26rem] overflow-y-auto pr-1">
                  {filteredIncidents.map((inc) => {
                    const active = selectedIncident?.id === inc.id;
                    return (
                      <button
                        key={inc.id}
                        type="button"
                        onClick={() => setSelectedId(inc.id)}
                        className={`w-full text-left rounded-xl border p-3 transition space-y-1.5 ${
                          active
                            ? 'border-amber-700 bg-amber-50/70 ring-1 ring-amber-700'
                            : 'border-stone-200 bg-white hover:border-amber-400'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-xs font-bold text-stone-900">
                            {inc.incident_code}
                          </span>
                          <span className="text-[11px] text-stone-500">
                            {formatRelativeTime(inc.submitted_at)}
                          </span>
                        </div>
                        <div className="text-xs font-semibold text-stone-900">
                          {CATEGORY_BY_CODE[inc.category]?.label || inc.category}
                        </div>
                        <div className="text-[11px] text-stone-600">
                          {inc.ghat?.ghat_code} — {inc.ghat?.name}
                          {inc.facility ? ` • ${inc.facility.facility_name}` : ''}
                        </div>
                        <div className="flex flex-wrap gap-1.5 pt-0.5">
                          <PriorityBadge priority={inc.priority} />
                          <StatusBadge status={inc.status} />
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="lg:col-span-7">
              <IncidentDetailPanel
                incident={selectedIncident}
                allIncidents={incidents}
                departments={departments}
                workers={workers}
                onUpdated={loadAll}
              />
            </div>
          </div>
        </>
      ) : (
        /* Departments & Operational Analytics (Section 6E & Section 17) */
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-stone-200 bg-white p-4">
              <div className="text-xs text-stone-500">Submitted vs Verified vs Resolved</div>
              <div className="text-lg font-bold text-stone-900 mt-1">
                {analytics.total} / {analytics.verified} / {analytics.resolved}
              </div>
            </div>
            <div className="rounded-xl border border-stone-200 bg-white p-4">
              <div className="text-xs text-stone-500">Unresolved Active Queue</div>
              <div className="text-lg font-bold text-amber-800 mt-1">{analytics.unresolved}</div>
            </div>
            <div className="rounded-xl border border-stone-200 bg-white p-4">
              <div className="text-xs text-stone-500">Avg. Acknowledgement Time</div>
              <div className="text-lg font-bold text-stone-900 mt-1">
                {analytics.avgAckMinutes} min
              </div>
            </div>
            <div className="rounded-xl border border-stone-200 bg-white p-4">
              <div className="text-xs text-stone-500">Avg. Resolution Time</div>
              <div className="text-lg font-bold text-emerald-700 mt-1">
                {analytics.avgResolveMinutes} min
              </div>
            </div>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <div className="rounded-2xl border border-stone-200 bg-white p-4 space-y-3">
              <h2 className="text-sm font-bold text-stone-900">Department Workload &amp; Staffing</h2>
              <div className="space-y-2">
                {analytics.departmentWorkload.map((d) => (
                  <div
                    key={d.id}
                    className="flex items-center justify-between rounded-xl border border-stone-200 px-3 py-2.5 text-xs"
                  >
                    <div>
                      <div className="font-semibold text-stone-900">{d.department_name}</div>
                      <div className="text-stone-500">
                        Available staff: {d.availableWorkers} / {d.totalWorkers}
                      </div>
                    </div>
                    <span className="rounded-full bg-amber-100 px-2.5 py-1 font-bold text-amber-900">
                      {d.activeIncidents} active
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border border-stone-200 bg-white p-4 space-y-3">
              <h2 className="text-sm font-bold text-stone-900">Reports by Ghat &amp; Category</h2>
              <div className="space-y-2 text-xs">
                {Object.entries(analytics.byGhat).map(([ghatName, count]) => (
                  <div
                    key={ghatName}
                    className="flex items-center justify-between rounded-lg bg-stone-50 px-3 py-2"
                  >
                    <span className="font-medium text-stone-800">{ghatName}</span>
                    <span className="font-bold text-stone-900">{count} reports</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
