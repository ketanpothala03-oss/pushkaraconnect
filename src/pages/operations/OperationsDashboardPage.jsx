import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { LogOut, QrCode, Radio, Volume2 } from 'lucide-react'
import { useAppState } from '../../hooks/useAppState'
import { KPISummaryGrid } from '../../components/dashboard/KPISummaryGrid'
import { IncidentDetailDrawer } from '../../components/dashboard/IncidentDetailDrawer'
import { AnalyticsSummary } from '../../components/dashboard/AnalyticsSummary'
import { AiWorkSegregationPanel } from '../../components/dashboard/AiWorkSegregationPanel'
import { DestinationSupervisorPanel } from '../../components/dashboard/DestinationSupervisorPanel'
import { FeedbackManagementSection } from '../../components/dashboard/FeedbackManagementSection'
import { GhatLeafletMap } from '../../components/map/GhatLeafletMap'
import { LocationQrGenerator } from '../../components/reporting/LocationQrGenerator'
import { NotificationCenter } from '../../components/common/NotificationCenter'
import { StatusBadge, PriorityBadge } from '../../components/common/StatusBadge'
import { getCategoryCopy } from '../../utils/i18n'
import { normalizePriority } from '../../utils/routingRules'
import { classifyLifeSafetySignal, sortIncidentsByWorkPriority } from '../../utils/workSegregation'
import { analyzePredictiveHotspots } from '../../utils/predictiveHotspots'
import { logoutUser } from '../../services/authService'
import {
  acknowledgeEmergency,
  coordinatorFinalVerification,
  escalateIncident,
  linkDuplicateIncident,
  transitionIncident,
} from '../../services/incidentService'
import {
  assignSupervisorToIncident,
  removeSupervisorFromIncident,
} from '../../services/assignmentService'

export function OperationsDashboardPage() {
  const {
    currentUser,
    incidents,
    supervisors,
    destinationSupervisors,
    workers,
    feedbackEntries,
    language,
    refreshAll,
    screenReader,
  } = useAppState()
  const navigate = useNavigate()
  const [selectedId, setSelectedId] = useState(() => incidents[0]?.id || null)
  const [statusFilter, setStatusFilter] = useState('ALL')
  const [priorityFilter, setPriorityFilter] = useState('ALL')
  const [searchGhat, setSearchGhat] = useState('')
  const [showQrGenerator, setShowQrGenerator] = useState(false)
  const [showMapHeatmap, setShowMapHeatmap] = useState(true)
  const [sortByPriority, setSortByPriority] = useState(true)

  const actorName = currentUser?.name || 'District Coordinator'

  const mapHeatAnalysis = useMemo(
    () => analyzePredictiveHotspots({ liveIncidents: incidents, workers }),
    [incidents, workers],
  )

  const filteredIncidents = useMemo(() => {
    const q = searchGhat.trim().toLowerCase()
    const matched = incidents.filter((inc) => {
      if (statusFilter !== 'ALL' && inc.status !== statusFilter) return false
      if (priorityFilter !== 'ALL' && normalizePriority(inc.priority) !== priorityFilter) {
        return false
      }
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
    return sortByPriority ? sortIncidentsByWorkPriority(matched) : matched
  }, [incidents, statusFilter, priorityFilter, searchGhat, sortByPriority])

  const selectedIncident =
    incidents.find((i) => i.id === selectedId) || filteredIncidents[0] || null

  const handleMarkUnderReview = (id) => {
    transitionIncident(id, {
      status: 'UNDER_REVIEW',
      actor: actorName,
      remarks: 'Coordinator started reviewing location & evidence.',
    })
    refreshAll()
  }

  const handleChangePriority = (id, priority) => {
    transitionIncident(id, {
      priority,
      actor: actorName,
      remarks: `Priority set to ${priority}.`,
    })
    refreshAll()
  }

  const handleChangeDepartment = (id, dept) => {
    transitionIncident(id, {
      departmentCode: dept.departmentCode,
      departmentName: dept.departmentName,
      actor: actorName,
      remarks: `Department routed to ${dept.departmentName}.`,
    })
    refreshAll()
  }

  const handleAssignSupervisor = (id, supervisor, dept) => {
    assignSupervisorToIncident(id, supervisor, dept, actorName)
    refreshAll()
  }

  const handleRemoveSupervisor = (id) => {
    removeSupervisorFromIncident(id, actorName)
    refreshAll()
  }

  const handleAckEmergency = (id) => {
    acknowledgeEmergency(id, actorName)
    refreshAll()
  }

  const handleEscalate = (id) => {
    escalateIncident(id, 'Delayed or urgent escalation triggered by Coordinator.', actorName)
    refreshAll()
  }

  const handleFinalVerify = (id, decision, remarks) => {
    coordinatorFinalVerification(id, decision, remarks, actorName)
    refreshAll()
  }

  const handleLinkDuplicate = (dupId, primaryCode) => {
    linkDuplicateIncident(dupId, primaryCode, actorName)
    refreshAll()
  }

  const handleReject = (id) => {
    transitionIncident(id, {
      status: 'REJECTED',
      actor: actorName,
      remarks: 'Marked invalid / outside operational scope.',
    })
    refreshAll()
  }

  const readOperationsSummary = () => {
    const activeCritical = incidents.filter(
      (i) =>
        normalizePriority(i.priority) === 'CRITICAL' &&
        i.status !== 'VERIFIED_AND_RESOLVED',
    ).length
    const openTotal = incidents.filter(
      (i) => i.status !== 'VERIFIED_AND_RESOLVED' && i.status !== 'REJECTED',
    ).length
    const msg =
      language === 'te'
        ? `జిల్లా కోఆర్డినేటర్ డెస్క్. మొత్తం రిపోర్టులు ${incidents.length}. పెండింగ్ సమస్యలు ${openTotal}. తక్షణ వైద్య లేదా అత్యవసర సమస్యలు ${activeCritical}.`
        : language === 'hi'
          ? `ज़िला कोऑर्डिनेटर कंट्रोल रूम। कुल रिपोर्ट ${incidents.length}। लंबित मामले ${openTotal}। गंभीर आपात स्थिति ${activeCritical}।`
          : `District Coordinator Dashboard. Total reports: ${incidents.length}. Open incidents: ${openTotal}. Active critical emergencies: ${activeCritical}.`
    screenReader.speak(msg)
  }

  return (
    <div className="space-y-6">
      {/* Coordinator Header + Notifications + Sign Out */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border-2 border-teal-200 bg-white p-5">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#0f5e59] text-white">
            <Radio className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-2xl font-black text-stone-950">
              Coordinator Operations Desk
            </h1>
            <p className="text-sm font-medium text-stone-700">
              {currentUser?.name} ({currentUser?.role}) • Demonstration District Coordination
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <NotificationCenter
            targetRole="COORDINATOR"
            onSelectIncidentCode={(code) => {
              const match = incidents.find((i) => i.incidentCode === code)
              if (match) setSelectedId(match.id)
            }}
          />

          <button
            type="button"
            onClick={() => setShowQrGenerator((v) => !v)}
            className="flex min-h-[46px] items-center gap-2 rounded-2xl border-2 border-teal-700 bg-teal-50 px-4 py-2 text-sm font-extrabold text-teal-900 hover:bg-teal-100"
          >
            <QrCode className="h-4 w-4" />
            <span>{showQrGenerator ? 'Hide QR Generator' : 'Location QR'}</span>
          </button>

          <button
            type="button"
            onClick={readOperationsSummary}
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

      {showQrGenerator && (
        <LocationQrGenerator
          onOpenProblemPortal={(info) =>
            navigate(`/ghat/${encodeURIComponent(info.qrIdentifier || info.ghatCode || 'GH-001')}`)
          }
        />
      )}

      <KPISummaryGrid incidents={incidents} />

      {/* AI Work Priority Segregation (Missing Child & Medical Emergencies Solved 1st) */}
      <AiWorkSegregationPanel
        incidents={incidents}
        onSelectIncident={(inc) => setSelectedId(inc.id)}
        onApplyPriority={handleChangePriority}
      />

      {/* Search & Filter Chips (No crowded dropdowns) */}
      <div className="space-y-3 rounded-2xl border border-stone-200 bg-white p-4">
        <input
          type="text"
          value={searchGhat}
          onChange={(e) => setSearchGhat(e.target.value)}
          placeholder="Search by Ghat (GH-024), Name, or Incident ID (PK-2027-...)..."
          className="min-h-[44px] w-full rounded-xl border border-stone-300 px-3.5 text-sm font-semibold"
        />

        <div className="flex flex-wrap gap-2">
          {['ALL', 'CRITICAL', 'HIGH', 'MEDIUM', 'LOW'].map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setPriorityFilter(p)}
              className={`rounded-xl border px-3 py-1.5 text-xs font-extrabold ${
                priorityFilter === p
                  ? 'border-stone-950 bg-stone-950 text-white'
                  : 'border-stone-300 bg-stone-50 text-stone-800'
              }`}
            >
              {p === 'ALL' ? 'All Priorities' : p}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap gap-2">
          {[
            'ALL',
            'SUBMITTED',
            'UNDER_REVIEW',
            'ESCALATED',
            'ASSIGNED',
            'WORK_IN_PROGRESS',
            'AWAITING_COORDINATOR_VERIFICATION',
            'VERIFIED_AND_RESOLVED',
          ].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`rounded-xl border px-3 py-1.5 text-xs font-bold ${
                statusFilter === st
                  ? 'border-[#0f5e59] bg-[#0f5e59] text-white'
                  : 'border-stone-300 bg-white text-stone-700'
              }`}
            >
              {st === 'ALL' ? 'All Statuses' : st.replace(/_/g, ' ')}
            </button>
          ))}
        </div>
      </div>

      {/* Interactive Incident Map + Geographic Risk Heatmap Toggle */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-stone-700">
          <div className="flex flex-wrap items-center gap-2">
            <span>District Incident Map (Tap any marker or risk zone to inspect)</span>
            <button
              type="button"
              onClick={() => setShowMapHeatmap((v) => !v)}
              aria-pressed={showMapHeatmap}
              className={`rounded-lg border px-2.5 py-1 text-[11px] font-black transition ${
                showMapHeatmap
                  ? 'border-orange-500 bg-orange-100 text-orange-950'
                  : 'border-stone-300 bg-white text-stone-700 hover:bg-stone-100'
              }`}
            >
              {showMapHeatmap ? 'Risk Heatmap: ON' : 'Risk Heatmap: OFF'}
            </button>
          </div>
          <div className="flex flex-wrap gap-3">
            <span className="flex items-center gap-1"><span className="h-3 w-3 rounded-full bg-red-600" /> Critical / Escalated</span>
            <span className="flex items-center gap-1"><span className="h-3 w-3 rounded-full bg-orange-600" /> High / Medium</span>
            <span className="flex items-center gap-1"><span className="h-3 w-3 rounded-full bg-yellow-500" /> Submitted / Low</span>
            <span className="flex items-center gap-1"><span className="h-3 w-3 rounded-full bg-blue-600" /> Assigned / Active</span>
            <span className="flex items-center gap-1"><span className="h-3 w-3 rounded-full bg-green-600" /> Verified & Resolved</span>
          </div>
        </div>
        <GhatLeafletMap
          center={[17.001, 81.77]}
          zoom={12}
          incidents={filteredIncidents}
          heatPoints={mapHeatAnalysis.heatPoints}
          showHeatmap={showMapHeatmap}
          onSelectIncident={(inc) => setSelectedId(inc.id)}
          heightClass="h-72 sm:h-80"
        />
      </div>

      {/* Split Live Incident Feed + Coordinator Detail Drawer */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="space-y-2.5 lg:col-span-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-black text-stone-950">
              Live Incident Feed ({filteredIncidents.length})
            </h2>
            <button
              type="button"
              onClick={() => setSortByPriority((v) => !v)}
              className={`rounded-xl border px-3 py-1 text-xs font-extrabold ${
                sortByPriority
                  ? 'border-red-400 bg-red-50 text-red-950'
                  : 'border-stone-300 bg-white text-stone-700'
              }`}
            >
              {sortByPriority ? 'Order: AI Solve 1st' : 'Order: Latest Time'}
            </button>
          </div>
          <div className="space-y-2.5 max-h-[680px] overflow-y-auto pr-1">
            {filteredIncidents.map((inc, idx) => {
              const active = selectedIncident?.id === inc.id
              const copy = getCategoryCopy(inc.category, language)
              const safety = classifyLifeSafetySignal(inc)
              return (
                <button
                  key={inc.id}
                  type="button"
                  onClick={() => setSelectedId(inc.id)}
                  className={`w-full rounded-2xl border-2 p-4 text-left transition ${
                    active
                      ? 'border-teal-700 bg-teal-50 ring-2 ring-teal-300'
                      : safety.isLifeSafety
                        ? 'border-red-300 bg-red-50/40 hover:border-red-500'
                        : 'border-stone-200 bg-white hover:border-stone-400'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-1">
                    <span className="text-xs font-extrabold text-stone-500">
                      {sortByPriority ? `#${idx + 1} • ` : ''}
                      {inc.incidentCode} • {inc.ghatCode}
                    </span>
                    <div className="flex items-center gap-1.5">
                      {safety.isLifeSafety && (
                        <span className="rounded bg-red-700 px-1.5 py-0.5 text-[10px] font-black text-white">
                          {safety.isMissingChild ? 'MISSING CHILD #1' : 'SOLVE 1ST'}
                        </span>
                      )}
                      <PriorityBadge priority={inc.priority} />
                    </div>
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
                      {inc.assignedSupervisorName || 'No Supervisor'}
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
            supervisors={supervisors}
            language={language}
            onMarkUnderReview={handleMarkUnderReview}
            onChangePriority={handleChangePriority}
            onChangeDepartment={handleChangeDepartment}
            onAssignSupervisor={handleAssignSupervisor}
            onRemoveSupervisor={handleRemoveSupervisor}
            onAcknowledgeEmergency={handleAckEmergency}
            onEscalate={handleEscalate}
            onFinalVerify={handleFinalVerify}
            onLinkDuplicate={handleLinkDuplicate}
            onReject={handleReject}
          />
        </div>
      </div>

      <DestinationSupervisorPanel
        destinationSupervisors={destinationSupervisors}
        supervisors={supervisors}
        actorName={actorName}
        onChanged={refreshAll}
      />

      <AnalyticsSummary incidents={incidents} workers={workers} supervisors={supervisors} />

      <FeedbackManagementSection
        feedbackEntries={feedbackEntries}
        actorName={actorName}
        onUpdated={refreshAll}
      />
    </div>
  )
}
