import { useMemo, useState } from 'react'
import { Radio, Volume2 } from 'lucide-react'
import { useAppState } from '../../hooks/useAppState'
import { KPISummaryGrid } from '../../components/dashboard/KPISummaryGrid'
import { IncidentDetailDrawer } from '../../components/dashboard/IncidentDetailDrawer'
import { AnalyticsSummary } from '../../components/dashboard/AnalyticsSummary'
import { GhatLeafletMap } from '../../components/map/GhatLeafletMap'
import { StatusBadge, PriorityBadge } from '../../components/common/StatusBadge'
import { getCategoryCopy } from '../../utils/i18n'
import {
  acknowledgeEmergency,
  linkDuplicateIncident,
  transitionIncident,
} from '../../services/incidentService'
import { assignWorkerToIncident } from '../../services/assignmentService'

export function OperationsDashboardPage() {
  const { incidents, workers, language, refreshAll, screenReader } = useAppState()
  const [selectedId, setSelectedId] = useState(() => incidents[0]?.id || null)
  const [statusFilter, setStatusFilter] = useState('ALL')
  const [priorityFilter, setPriorityFilter] = useState('ALL')
  const [searchGhat, setSearchGhat] = useState('')

  const filteredIncidents = useMemo(() => {
    const q = searchGhat.trim().toLowerCase()
    return incidents.filter((inc) => {
      if (statusFilter !== 'ALL' && inc.status !== statusFilter) return false
      if (priorityFilter !== 'ALL' && inc.priority !== priorityFilter) return false
      if (
        q &&
        !inc.ghatCode.toLowerCase().includes(q) &&
        !inc.ghatName.toLowerCase().includes(q) &&
        !inc.incidentCode.toLowerCase().includes(q)
      ) {
        return false
      }
      return true
    })
  }, [incidents, statusFilter, priorityFilter, searchGhat])

  const selectedIncident =
    incidents.find((i) => i.id === selectedId) || filteredIncidents[0] || null

  const handleVerify = (id) => {
    transitionIncident(id, {
      status: 'VERIFIED',
      actor: 'Control Room Operator',
      remarks: 'Incident verified and queued for department assignment.',
    })
    refreshAll()
  }

  const handleChangePriority = (id, priority) => {
    transitionIncident(id, {
      priority,
      actor: 'Control Room Operator',
      remarks: `Priority adjusted to ${priority}.`,
    })
    refreshAll()
  }

  const handleAssignWorker = (id, worker, dept) => {
    assignWorkerToIncident(id, worker, dept)
    refreshAll()
  }

  const handleAckEmergency = (id) => {
    acknowledgeEmergency(id)
    refreshAll()
  }

  const handleLinkDuplicate = (dupId, primaryCode) => {
    linkDuplicateIncident(dupId, primaryCode)
    refreshAll()
  }

  const handleReject = (id) => {
    transitionIncident(id, {
      status: 'REJECTED',
      actor: 'Control Room Operator',
      remarks: 'Marked invalid / duplicate outside scope.',
    })
    refreshAll()
  }

  const readOperationsSummary = () => {
    const activeP0 = incidents.filter(
      (i) => i.priority === 'P0' && i.status !== 'RESOLVED' && i.status !== 'CLOSED',
    ).length
    const openTotal = incidents.filter(
      (i) => i.status !== 'RESOLVED' && i.status !== 'CLOSED' && i.status !== 'REJECTED',
    ).length
    screenReader.speak(
      `Central Operations Control Room. Total reports: ${incidents.length}. Open incidents: ${openTotal}. Active P0 emergencies: ${activeP0}.`,
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border-2 border-teal-200 bg-white p-5">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-800 text-white">
            <Radio className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-2xl font-black text-stone-950">
              Central Operations Control Room
            </h1>
            <p className="text-sm font-medium text-stone-700">
              Live situational awareness across 500 ghats • Human-supervised routing & dispatch
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={readOperationsSummary}
          className="flex min-h-[46px] items-center gap-2 rounded-2xl bg-teal-700 px-4 py-2 text-sm font-bold text-white"
        >
          <Volume2 className="h-4 w-4" />
          <span>Read Summary</span>
        </button>
      </div>

      <KPISummaryGrid incidents={incidents} />

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-stone-200 bg-white p-3.5">
        <input
          type="text"
          value={searchGhat}
          onChange={(e) => setSearchGhat(e.target.value)}
          placeholder="Filter by Ghat (GH-024) or Incident ID..."
          className="min-h-[44px] flex-1 min-w-[200px] rounded-xl border border-stone-300 px-3 text-sm font-semibold"
        />
        <select
          value={priorityFilter}
          onChange={(e) => setPriorityFilter(e.target.value)}
          className="min-h-[44px] rounded-xl border border-stone-300 bg-white px-3 text-sm font-bold"
        >
          <option value="ALL">All Priorities</option>
          <option value="P0">P0 — Emergency</option>
          <option value="P1">P1 — Critical</option>
          <option value="P2">P2 — High</option>
          <option value="P3">P3 — Normal</option>
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="min-h-[44px] rounded-xl border border-stone-300 bg-white px-3 text-sm font-bold"
        >
          <option value="ALL">All Statuses</option>
          <option value="NEW">NEW</option>
          <option value="ESCALATED">ESCALATED</option>
          <option value="VERIFIED">VERIFIED</option>
          <option value="ASSIGNED">ASSIGNED</option>
          <option value="IN_PROGRESS">IN PROGRESS</option>
          <option value="RESOLVED">RESOLVED</option>
        </select>
      </div>

      {/* Interactive Incident Map */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-stone-700">
          <span>Interactive Incident Map (Tap any marker to inspect)</span>
          <div className="flex flex-wrap gap-3">
            <span className="flex items-center gap-1"><span className="h-3 w-3 rounded-full bg-red-600" /> P0 Emergency</span>
            <span className="flex items-center gap-1"><span className="h-3 w-3 rounded-full bg-orange-600" /> P1/P2 High</span>
            <span className="flex items-center gap-1"><span className="h-3 w-3 rounded-full bg-yellow-500" /> P3 Normal</span>
            <span className="flex items-center gap-1"><span className="h-3 w-3 rounded-full bg-blue-600" /> Assigned / Active</span>
            <span className="flex items-center gap-1"><span className="h-3 w-3 rounded-full bg-green-600" /> Resolved</span>
          </div>
        </div>
        <GhatLeafletMap
          center={[17.001, 81.77]}
          zoom={12}
          incidents={filteredIncidents}
          onSelectIncident={(inc) => setSelectedId(inc.id)}
          heightClass="h-72 sm:h-80"
        />
      </div>

      {/* Split Live Incident Feed + Detail Drawer */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="space-y-2.5 lg:col-span-5">
          <h2 className="text-lg font-black text-stone-950">
            Live Incident Feed ({filteredIncidents.length})
          </h2>
          <div className="space-y-2.5 max-h-[680px] overflow-y-auto pr-1">
            {filteredIncidents.map((inc) => {
              const active = selectedIncident?.id === inc.id
              const copy = getCategoryCopy(inc.category, language)
              return (
                <button
                  key={inc.id}
                  type="button"
                  onClick={() => setSelectedId(inc.id)}
                  className={`w-full rounded-2xl border-2 p-4 text-left transition ${
                    active
                      ? 'border-teal-700 bg-teal-50 ring-2 ring-teal-300'
                      : 'border-stone-200 bg-white hover:border-stone-400'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-1">
                    <span className="text-xs font-extrabold text-stone-500">
                      {inc.incidentCode} • {inc.ghatCode}
                    </span>
                    <PriorityBadge priority={inc.priority} />
                  </div>
                  <div className="mt-1 text-base font-black text-stone-950">
                    {copy.title}
                  </div>
                  <div className="text-xs font-semibold text-stone-700">
                    {inc.ghatName} • {inc.facilityName}
                  </div>
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                    <StatusBadge status={inc.status} />
                    <span className="text-xs font-bold text-stone-500">
                      {inc.assignedWorkerName || 'Unassigned'}
                    </span>
                  </div>
                </button>
              )
            })}
          </div>
        </div>

        <div className="lg:col-span-7">
          <IncidentDetailDrawer
            incident={selectedIncident}
            allIncidents={incidents}
            workers={workers}
            language={language}
            onVerify={handleVerify}
            onChangePriority={handleChangePriority}
            onAssignWorker={handleAssignWorker}
            onAcknowledgeEmergency={handleAckEmergency}
            onLinkDuplicate={handleLinkDuplicate}
            onReject={handleReject}
          />
        </div>
      </div>

      {/* Analytics (Section 17) */}
      <AnalyticsSummary incidents={incidents} workers={workers} />
    </div>
  )
}
