import { useMemo, useState } from 'react'
import { AlertOctagon, ArrowUpRight, CheckCircle2, ShieldAlert, Sparkles, Volume2 } from 'lucide-react'
import { AI_MODEL_ID, segregateWorksWithAi } from '../../services/aiAssistService'
import { segregateWorksLocally } from '../../utils/workSegregation'
import { getCategoryCopy } from '../../utils/i18n'
import { useAppState } from '../../hooks/useAppState'

export function AiWorkSegregationPanel({
  incidents = [],
  onSelectIncident,
  onApplyPriority,
}) {
  const { language, screenReader } = useAppState()
  const [aiResult, setAiResult] = useState(null)
  const [running, setRunning] = useState(false)

  const localSegregation = useMemo(
    () => segregateWorksLocally(incidents, language),
    [incidents, language],
  )

  // Always re-apply against live incidents so closed/updated statuses stay accurate
  const activeSegregation = useMemo(() => {
    if (!aiResult || aiResult.items?.length === 0) {
      return localSegregation
    }
    const aiNotesByCode = new Map(
      aiResult.items.map((x) => [x.incident.incidentCode, x.signal]),
    )
    const items = localSegregation.items.map((entry) => {
      const override = aiNotesByCode.get(entry.incident.incidentCode)
      if (!override) return entry
      return {
        ...entry,
        signal: {
          ...entry.signal,
          reason: override.reason || entry.signal.reason,
          tierTitle: entry.signal.isLifeSafety ? entry.signal.tierTitle : override.tierTitle,
        },
      }
    })
    return {
      ...localSegregation,
      configured: aiResult.configured,
      fallback: aiResult.fallback,
      summary: aiResult.summary || localSegregation.summary,
      items,
      buckets: {
        ...localSegregation.buckets,
        solveFirst: items.filter((x) => x.signal.tierCode === 'SOLVE_1ST'),
        urgentHigh: items.filter(
          (x) => x.signal.tierCode === 'URGENT_HIGH' || x.signal.tierCode === 'ESSENTIAL_UTILITY',
        ),
        standardQueue: items.filter((x) => x.signal.tierCode === 'STANDARD'),
      },
    }
  }, [aiResult, localSegregation])

  const handleRunAiSegregation = async () => {
    setRunning(true)
    const res = await segregateWorksWithAi({ incidents, language })
    setAiResult(res)
    setRunning(false)
    if (screenReader.speakOnTap && res?.summary) {
      screenReader.speak(res.summary)
    }
  }

  const speakSolveOrder = () => {
    const first = activeSegregation.items[0]
    if (!first) {
      screenReader.speak('All incidents are resolved. No open works pending.')
      return
    }
    const copy = getCategoryCopy(first.incident.category, language)
    screenReader.speak(
      `${activeSegregation.summary} First to solve is ${first.incident.incidentCode}, ${copy.title} at ${first.incident.ghatName}. ${first.signal.reason}`,
    )
  }

  const mismatchedCritical = activeSegregation.buckets.solveFirst.filter(
    (entry) => entry.incident.priority !== 'CRITICAL',
  )

  return (
    <section
      aria-labelledby="ai-segregation-heading"
      className="space-y-4 rounded-3xl border-2 border-red-300 bg-white p-5 sm:p-6 shadow-sm"
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-stone-200 pb-4">
        <div className="flex items-start gap-3">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-red-700 text-white">
            <ShieldAlert className="h-6 w-6" aria-hidden="true" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2
                id="ai-segregation-heading"
                className="text-xl sm:text-2xl font-black text-stone-950"
              >
                AI Work Priority Segregation (Solve 1st Order)
              </h2>
              <span className="rounded-full bg-teal-100 px-2.5 py-0.5 text-[11px] font-black text-teal-950">
                {AI_MODEL_ID} ({aiResult && !aiResult.fallback ? 'OpenRouter Live' : 'Safety Engine Active'})
              </span>
            </div>
            <p className="mt-1 text-sm font-medium text-stone-700">
              {activeSegregation.summary}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={running}
            onClick={handleRunAiSegregation}
            className="flex min-h-[44px] items-center gap-2 rounded-2xl bg-[#0f5e59] px-4 py-2 text-sm font-extrabold text-white hover:bg-[#0b4743] disabled:opacity-50"
          >
            <Sparkles className="h-4 w-4 text-amber-300" aria-hidden="true" />
            <span>{running ? 'Segregating Works...' : 'AI Segregate Queue'}</span>
          </button>

          <button
            type="button"
            onClick={speakSolveOrder}
            className="flex min-h-[44px] items-center gap-1.5 rounded-2xl border-2 border-teal-300 bg-teal-50 px-3.5 py-2 text-sm font-extrabold text-teal-950 hover:bg-teal-100"
          >
            <Volume2 className="h-4 w-4" aria-hidden="true" />
            <span>Hear Order</span>
          </button>
        </div>
      </div>

      {/* Auto-Upgrade Button if any Missing Child / Medical report arrived with non-CRITICAL priority */}
      {mismatchedCritical.length > 0 && onApplyPriority && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border-2 border-red-500 bg-red-50 px-4 py-3">
          <div className="text-xs sm:text-sm font-extrabold text-red-950">
            <AlertOctagon className="mr-1.5 inline h-4 w-4 text-red-700" aria-hidden="true" />
            {mismatchedCritical.length} life-safety report(s) (missing child / medical) detected below CRITICAL priority.
          </div>
          <button
            type="button"
            onClick={() =>
              mismatchedCritical.forEach((e) => onApplyPriority(e.incident.id, 'CRITICAL'))
            }
            className="rounded-xl bg-red-700 px-3.5 py-1.5 text-xs font-black text-white hover:bg-red-800"
          >
            Upgrade All to CRITICAL (#1)
          </button>
        </div>
      )}

      {/* 3 Segregated Buckets */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* Bucket 1: SOLVE 1ST */}
        <div className="space-y-2.5 rounded-2xl border-2 border-red-400 bg-red-50/70 p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-black uppercase tracking-wide text-red-900">
              1. Solve 1st • Missing Child & Medical
            </span>
            <span className="rounded-full bg-red-700 px-2.5 py-0.5 text-xs font-black text-white">
              {activeSegregation.buckets.solveFirst.length}
            </span>
          </div>

          {activeSegregation.buckets.solveFirst.length === 0 ? (
            <div className="rounded-xl border border-red-200 bg-white/80 p-3 text-xs font-semibold text-stone-600">
              No active Missing Child or Medical Critical alerts right now.
            </div>
          ) : (
            <div className="space-y-2">
              {activeSegregation.buckets.solveFirst.slice(0, 4).map((entry) => {
                const copy = getCategoryCopy(entry.incident.category, language)
                return (
                  <div
                    key={entry.incident.id}
                    className="rounded-xl border-2 border-red-300 bg-white p-3 shadow-2xs space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded-md bg-red-700 px-2 py-0.5 text-[11px] font-black text-white">
                        #{entry.rank} • {entry.signal.isMissingChild ? 'MISSING CHILD' : 'MEDICAL / P0'}
                      </span>
                      <span className="text-[11px] font-extrabold text-stone-600">
                        {entry.incident.incidentCode}
                      </span>
                    </div>
                    <div className="text-sm font-black text-stone-950">{copy.title}</div>
                    <div className="text-xs font-bold text-stone-700">
                      {entry.incident.ghatCode} • {entry.incident.facilityName}
                    </div>
                    {entry.incident.description && (
                      <p className="line-clamp-2 text-xs font-medium text-stone-700">
                        "{entry.incident.description}"
                      </p>
                    )}
                    <div className="text-[11px] font-bold text-red-900">
                      {entry.signal.reason}
                    </div>
                    <button
                      type="button"
                      onClick={() => onSelectIncident?.(entry.incident)}
                      className="flex w-full items-center justify-center gap-1 rounded-lg bg-red-700 px-3 py-1.5 text-xs font-extrabold text-white hover:bg-red-800"
                    >
                      <span>Dispatch #1 Now</span>
                      <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                )
              })}
            </div>
          )}
        </div>

        {/* Bucket 2: URGENT SAFETY & ESSENTIAL UTILITIES */}
        <div className="space-y-2.5 rounded-2xl border-2 border-amber-300 bg-amber-50/60 p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-black uppercase tracking-wide text-amber-950">
              2. Urgent High • Crowd, Water & Overflow
            </span>
            <span className="rounded-full bg-[#b45309] px-2.5 py-0.5 text-xs font-black text-white">
              {activeSegregation.buckets.urgentHigh.length}
            </span>
          </div>

          {activeSegregation.buckets.urgentHigh.length === 0 ? (
            <div className="rounded-xl border border-amber-200 bg-white/80 p-3 text-xs font-semibold text-stone-600">
              No pending High/Utility queue items.
            </div>
          ) : (
            <div className="space-y-2">
              {activeSegregation.buckets.urgentHigh.slice(0, 4).map((entry) => {
                const copy = getCategoryCopy(entry.incident.category, language)
                return (
                  <button
                    key={entry.incident.id}
                    type="button"
                    onClick={() => onSelectIncident?.(entry.incident)}
                    className="w-full rounded-xl border border-amber-300 bg-white p-3 text-left transition hover:border-amber-600 space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded bg-amber-100 px-2 py-0.5 text-[11px] font-black text-amber-950">
                        #{entry.rank} • {entry.signal.enforcedPriority}
                      </span>
                      <span className="text-[11px] font-bold text-stone-500">
                        {entry.incident.incidentCode}
                      </span>
                    </div>
                    <div className="text-sm font-black text-stone-950">{copy.title}</div>
                    <div className="text-xs font-semibold text-stone-700">
                      {entry.incident.ghatCode} • {entry.signal.recommendedDept}
                    </div>
                  </button>
                )
              })}
            </div>
          )}
        </div>

        {/* Bucket 3: STANDARD / ROUTINE WORK QUEUE */}
        <div className="space-y-2.5 rounded-2xl border-2 border-teal-200 bg-[#fdfaf4] p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-black uppercase tracking-wide text-teal-950">
              3. Routine Queue • Cleaning & Repair
            </span>
            <span className="rounded-full bg-[#0f5e59] px-2.5 py-0.5 text-xs font-black text-white">
              {activeSegregation.buckets.standardQueue.length}
            </span>
          </div>

          {activeSegregation.buckets.standardQueue.length === 0 ? (
            <div className="rounded-xl border border-stone-200 bg-white p-3 text-xs font-semibold text-stone-600">
              No routine cleaning/repair backlog right now.
            </div>
          ) : (
            <div className="space-y-2">
              {activeSegregation.buckets.standardQueue.slice(0, 4).map((entry) => {
                const copy = getCategoryCopy(entry.incident.category, language)
                return (
                  <button
                    key={entry.incident.id}
                    type="button"
                    onClick={() => onSelectIncident?.(entry.incident)}
                    className="w-full rounded-xl border border-stone-300 bg-white p-3 text-left transition hover:border-teal-600 space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded bg-stone-100 px-2 py-0.5 text-[11px] font-black text-stone-800">
                        #{entry.rank} • {entry.signal.enforcedPriority}
                      </span>
                      <span className="text-[11px] font-bold text-stone-500">
                        {entry.incident.incidentCode}
                      </span>
                    </div>
                    <div className="text-sm font-black text-stone-950">{copy.title}</div>
                    <div className="text-xs font-semibold text-stone-700">
                      {entry.incident.ghatCode} • {entry.signal.recommendedDept}
                    </div>
                  </button>
                )
              })}
            </div>
          )}

          {activeSegregation.buckets.resolved.length > 0 && (
            <div className="flex items-center gap-1.5 rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs font-bold text-emerald-900">
              <CheckCircle2 className="h-4 w-4 text-emerald-700 shrink-0" aria-hidden="true" />
              <span>{activeSegregation.buckets.resolved.length} verified & resolved work(s)</span>
            </div>
          )}
        </div>
      </div>
    </section>
  )
}
