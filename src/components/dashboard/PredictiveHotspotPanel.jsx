import { useMemo, useState } from 'react'
import { Flame, TrendingUp, Users, Volume2, Droplets, HeartPulse, Sparkles } from 'lucide-react'
import {
  analyzePredictiveHotspots,
  DEMAND_DOMAINS,
  PEAK_WINDOWS,
} from '../../utils/predictiveHotspots'
import { GhatLeafletMap } from '../map/GhatLeafletMap'
import { useAppState } from '../../hooks/useAppState'
import { AI_MODEL_ID, summarizeOperationsWithAi } from '../../services/aiAssistService'

const RISK_BADGE_CLASS = {
  CRITICAL: 'border-red-500 bg-red-100 text-red-950',
  HIGH: 'border-orange-500 bg-orange-100 text-orange-950',
  MODERATE: 'border-amber-400 bg-amber-100 text-amber-950',
  LOW: 'border-teal-400 bg-teal-50 text-teal-950',
}

export function PredictiveHotspotPanel({ incidents, workers }) {
  const { language, screenReader } = useAppState()
  const [peakWindowId, setPeakWindowId] = useState('MORNING_SNAN')
  const [domainFilter, setDomainFilter] = useState('ALL')
  const [includeHistorical, setIncludeHistorical] = useState(true)
  const [focusedGhatCode, setFocusedGhatCode] = useState('')
  const [aiBrief, setAiBrief] = useState(null)
  const [aiBriefLoading, setAiBriefLoading] = useState(false)

  const analysis = useMemo(
    () =>
      analyzePredictiveHotspots({
        liveIncidents: incidents,
        workers,
        peakWindowId,
        domainFilter,
        includeHistoricalBaseline: includeHistorical,
      }),
    [incidents, workers, peakWindowId, domainFilter, includeHistorical],
  )

  const topGhat = analysis.ghatForecasts[0]

  const speakForecastSummary = () => {
    if (!topGhat) {
      const emptyMsg =
        language === 'te'
          ? 'ప్రస్తుతం ఏ ఘాట్ వద్ద అధిక రద్దీ లేదా ప్రమాద సూచనలు లేవు.'
          : language === 'hi'
            ? 'अभी किसी भी घाट पर अधिक दबाव या जोखिम के संकेत नहीं हैं।'
            : 'Predictive Hotspot Engine has no active ghat risk hotspots right now.'
      screenReader.speak(emptyMsg)
      return
    }
    const msg =
      language === 'te'
        ? `${analysis.risingLocations.length} ఘాట్ల వద్ద సమస్యలు పెరిగే అవకాశం ఉంది. అత్యధిక ప్రమాద సూచిక ${topGhat.ghatCode} ${topGhat.ghatName} వద్ద 100 కు ${topGhat.riskScore} స్కోరుతో ఉంది.`
        : language === 'hi'
          ? `${analysis.risingLocations.length} घाटों पर शिकायतें बढ़ने की संभावना है। सबसे अधिक जोखिम ${topGhat.ghatCode} ${topGhat.ghatName} पर 100 में से ${topGhat.riskScore} अंक है।`
          : `Predictive Incident Hotspot Engine for ${analysis.peakWindow.label}. ${analysis.risingLocations.length} ghats show increasing complaint frequency. Highest risk ghat is ${topGhat.ghatCode} ${topGhat.ghatName} with risk score ${topGhat.riskScore} out of 100. ${topGhat.recommendationText}`
    screenReader.speak(msg)
  }

  const generateAiDispatchBrief = async () => {
    setAiBriefLoading(true)
    const openCount = incidents.filter(
      (i) => i.status !== 'VERIFIED_AND_RESOLVED' && i.status !== 'REJECTED',
    ).length
    const criticalCount = incidents.filter(
      (i) => i.priority === 'CRITICAL' && i.status !== 'VERIFIED_AND_RESOLVED',
    ).length
    const res = await summarizeOperationsWithAi({
      stats: { total: incidents.length, open: openCount, critical: criticalCount },
      hotspots: analysis.ghatForecasts,
      language,
    })
    setAiBrief(res)
    setAiBriefLoading(false)
  }

  return (
    <section
      aria-labelledby="predictive-hotspot-heading"
      className="space-y-5 rounded-3xl border-2 border-amber-300 bg-white p-5 sm:p-6 shadow-sm"
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-amber-200 pb-4">
        <div className="flex items-start gap-3">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#b45309] text-white">
            <Flame className="h-6 w-6" aria-hidden="true" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2
                id="predictive-hotspot-heading"
                className="text-xl sm:text-2xl font-black text-[#0b3f3c]"
              >
                Predictive Incident Hotspot Engine
              </h2>
              <span className="rounded-full bg-amber-100 px-3 py-0.5 text-xs font-black text-amber-900">
                Historical Pattern + Live Stream (Demo)
              </span>
            </div>
            <p className="mt-1 text-sm font-medium text-stone-700">
              Analyzes {analysis.totalAnalyzedIncidents} historical & live incidents to detect rising complaint velocity, predict Sanitation / Water / Medical spikes, and map geographic risk heatmaps.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={speakForecastSummary}
            className="flex min-h-[44px] items-center gap-2 rounded-2xl bg-[#0f5e59] px-4 py-2 text-sm font-extrabold text-white hover:bg-[#0b4743]"
          >
            <Volume2 className="h-4 w-4" aria-hidden="true" />
            <span>Speak Forecast</span>
          </button>

          <button
            type="button"
            disabled={aiBriefLoading}
            onClick={generateAiDispatchBrief}
            className="flex min-h-[44px] items-center gap-2 rounded-2xl border-2 border-[#b45309] bg-amber-50 px-4 py-2 text-sm font-extrabold text-amber-950 hover:bg-amber-100 disabled:opacity-50"
          >
            <Sparkles className="h-4 w-4 text-[#b45309]" aria-hidden="true" />
            <span>{aiBriefLoading ? 'Summarizing...' : 'AI Dispatch Brief'}</span>
          </button>
        </div>
      </div>

      {aiBrief?.reply && (
        <div className="space-y-2 rounded-2xl border-2 border-teal-300 bg-teal-50/70 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-black uppercase text-[#0b3f3c]">
              AI Dispatch Brief • {AI_MODEL_ID} ({aiBrief.fallback ? 'Demo Fallback' : 'OpenRouter Live'})
            </span>
            <button
              type="button"
              onClick={() => screenReader.speak(aiBrief.reply)}
              className="inline-flex min-h-[36px] items-center gap-1 rounded-xl border border-teal-400 bg-white px-3 py-1 text-xs font-extrabold text-teal-950 hover:bg-teal-100"
            >
              <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Read Brief</span>
            </button>
          </div>
          <p className="whitespace-pre-line text-sm font-semibold leading-relaxed text-stone-900">
            {aiBrief.reply}
          </p>
        </div>
      )}

      {/* Controls: Peak Period + Domain + Baseline Switch (No Dropdowns) */}
      <div className="space-y-3 rounded-2xl border border-stone-200 bg-[#fdfaf4] p-4">
        <div className="space-y-1.5">
          <div className="text-xs font-black uppercase tracking-wide text-stone-600">
            1. Forecast Peak Period Window
          </div>
          <div className="flex flex-wrap gap-2">
            {PEAK_WINDOWS.map((win) => (
              <button
                key={win.id}
                type="button"
                onClick={() => setPeakWindowId(win.id)}
                className={`rounded-xl border-2 px-3 py-1.5 text-xs font-extrabold transition ${
                  peakWindowId === win.id
                    ? 'border-[#0f5e59] bg-[#0f5e59] text-white shadow-sm'
                    : 'border-stone-300 bg-white text-stone-800 hover:bg-teal-50'
                }`}
              >
                {win.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1.5">
            <div className="text-xs font-black uppercase tracking-wide text-stone-600">
              2. Service Demand Focus
            </div>
            <div className="flex flex-wrap gap-2">
              {[
                { code: 'ALL', label: 'All Risk Domains' },
                { code: 'SANITATION', label: 'Sanitation & Waste' },
                { code: 'WATER', label: 'Drinking Water' },
                { code: 'MEDICAL', label: 'Medical Assistance' },
              ].map((d) => (
                <button
                  key={d.code}
                  type="button"
                  onClick={() => setDomainFilter(d.code)}
                  className={`rounded-xl border-2 px-3 py-1.5 text-xs font-extrabold transition ${
                    domainFilter === d.code
                      ? 'border-[#b45309] bg-[#b45309] text-white'
                      : 'border-stone-300 bg-white text-stone-800 hover:bg-amber-50'
                  }`}
                >
                  {d.label}
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={() => setIncludeHistorical((v) => !v)}
            aria-pressed={includeHistorical}
            className={`min-h-[42px] rounded-xl border-2 px-3.5 py-1.5 text-xs font-extrabold transition ${
              includeHistorical
                ? 'border-teal-700 bg-teal-50 text-teal-950'
                : 'border-stone-300 bg-white text-stone-700'
            }`}
          >
            {includeHistorical ? '✓ Historical Pattern + Live Data' : 'Live Incidents Only'}
          </button>
        </div>
      </div>

      {/* Predictive Summary KPI Strip */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border-2 border-orange-300 bg-orange-50 p-4">
          <div className="flex items-center gap-1.5 text-xs font-black uppercase text-orange-900">
            <TrendingUp className="h-4 w-4" aria-hidden="true" />
            <span>Rising Frequency Ghats</span>
          </div>
          <div className="mt-1 text-2xl font-black text-orange-950">
            {analysis.risingLocations.length}
          </div>
          <div className="text-xs font-semibold text-orange-900">
            Ghats with higher 2h surge vs 10h baseline
          </div>
        </div>

        <div className="rounded-2xl border-2 border-teal-300 bg-teal-50 p-4">
          <div className="flex items-center gap-1.5 text-xs font-black uppercase text-teal-900">
            <Users className="h-4 w-4" aria-hidden="true" />
            <span>Peak Sanitation Need</span>
          </div>
          <div className="mt-1 text-2xl font-black text-teal-950">
            +{analysis.domainWorkerTotals.SANITATION} workers
          </div>
          <div className="text-xs font-semibold text-teal-900">
            Extra Sanitation & Waste staff predicted
          </div>
        </div>

        <div className="rounded-2xl border-2 border-sky-300 bg-sky-50 p-4">
          <div className="flex items-center gap-1.5 text-xs font-black uppercase text-sky-900">
            <Droplets className="h-4 w-4" aria-hidden="true" />
            <span>Peak Water Supply Need</span>
          </div>
          <div className="mt-1 text-2xl font-black text-sky-950">
            +{analysis.domainWorkerTotals.WATER} technicians
          </div>
          <div className="text-xs font-semibold text-sky-900">
            Extra tap & drinking water support
          </div>
        </div>

        <div className="rounded-2xl border-2 border-red-300 bg-red-50 p-4">
          <div className="flex items-center gap-1.5 text-xs font-black uppercase text-red-900">
            <HeartPulse className="h-4 w-4" aria-hidden="true" />
            <span>Peak Medical Demand</span>
          </div>
          <div className="mt-1 text-2xl font-black text-red-950">
            +{analysis.domainWorkerTotals.MEDICAL} responders
          </div>
          <div className="text-xs font-semibold text-red-900">
            Extra first-aid & stretcher coverage
          </div>
        </div>
      </div>

      {/* Geographic Risk Heatmap */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-stone-700">
          <span className="font-black text-stone-950">
            Geographic Risk Heatmap ({analysis.peakWindow.label}) — Tap any heat zone
          </span>
          <div className="flex flex-wrap gap-3">
            <span className="flex items-center gap-1"><span className="h-3 w-3 rounded-full bg-red-600" /> Critical Risk (75+)</span>
            <span className="flex items-center gap-1"><span className="h-3 w-3 rounded-full bg-orange-600" /> High Risk (55–74)</span>
            <span className="flex items-center gap-1"><span className="h-3 w-3 rounded-full bg-amber-600" /> Moderate (35–54)</span>
            <span className="flex items-center gap-1"><span className="h-3 w-3 rounded-full bg-teal-700" /> Low (&lt;35)</span>
          </div>
        </div>

        <GhatLeafletMap
          center={[17.001, 81.77]}
          zoom={12}
          heatPoints={analysis.heatPoints}
          showHeatmap={true}
          onSelectHeatPoint={(pt) => setFocusedGhatCode(pt.ghatCode)}
          heightClass="h-72 sm:h-80"
        />
      </div>

      {/* Ghat Demand & Worker Allocation Forecast Cards */}
      <div className="space-y-3">
        <div className="flex items-center gap-2 text-sm font-black uppercase tracking-wide text-stone-700">
          <Sparkles className="h-4 w-4 text-[#b45309]" aria-hidden="true" />
          <span>Peak Staffing & Demand Predictions by Ghat</span>
        </div>

        <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-2">
          {analysis.ghatForecasts.map((row) => {
            const focused = focusedGhatCode === row.ghatCode
            return (
              <div
                key={row.ghatCode}
                className={`rounded-2xl border-2 p-4 space-y-3 transition ${
                  focused
                    ? 'border-[#b45309] bg-amber-50/60 ring-2 ring-amber-300'
                    : 'border-stone-200 bg-[#fdfaf4]'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-lg bg-stone-900 px-2 py-0.5 text-xs font-black text-white">
                        {row.ghatCode}
                      </span>
                      <span
                        className={`rounded-lg border px-2 py-0.5 text-xs font-black ${
                          RISK_BADGE_CLASS[row.riskLevel] || RISK_BADGE_CLASS.LOW
                        }`}
                      >
                        Risk {row.riskScore}/100 • {row.riskLevel}
                      </span>
                      {row.isAccelerating && (
                        <span className="rounded-lg bg-red-700 px-2 py-0.5 text-xs font-black text-white">
                          Rising +{row.growthPercent}%
                        </span>
                      )}
                    </div>
                    <div className="mt-1.5 text-base font-black text-stone-950">
                      {row.ghatName}
                    </div>
                    <div className="text-xs font-semibold text-stone-600">
                      {row.districtName} • {row.recentCount} reports (2h) vs {row.baselineCount} baseline (10h)
                    </div>
                  </div>

                  {row.recommendedWorkers > 0 && (
                    <span className="rounded-xl bg-[#0f5e59] px-3 py-1.5 text-xs font-black text-white">
                      +{row.recommendedWorkers} Staff Needed
                    </span>
                  )}
                </div>

                {/* Sanitation / Water / Medical Sub-Bars */}
                <div className="grid grid-cols-3 gap-2">
                  {row.domainEvaluations.map((d) => {
                    const domainStyle = DEMAND_DOMAINS[d.domain]
                    return (
                      <div
                        key={d.domain}
                        className={`rounded-xl border p-2 ${domainStyle.badgeClass}`}
                      >
                        <div className="text-[10px] font-black uppercase truncate">
                          {d.label}
                        </div>
                        <div className="mt-0.5 text-sm font-black">
                          {d.demandScore}/100
                        </div>
                        <div className="text-[10px] font-bold opacity-85">
                          {d.neededWorkers > 0 ? `+${d.neededWorkers} needed` : 'Covered'}
                        </div>
                      </div>
                    )
                  })}
                </div>

                <div className="rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs font-bold text-stone-800">
                  {row.recommendationText}
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}
