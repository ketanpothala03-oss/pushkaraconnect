import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Search, Volume2 } from 'lucide-react'
import { useAppState } from '../../hooks/useAppState'
import {
  findIncidentByTokenOrCode,
  getMySavedTokens,
} from '../../services/incidentService'
import { getCategoryCopy } from '../../utils/i18n'
import { StatusBadge, PriorityBadge } from '../../components/common/StatusBadge'

const LIFECYCLE_STEPS = [
  'SUBMITTED',
  'UNDER_REVIEW',
  'ASSIGNED',
  'WORK_IN_PROGRESS',
  'VERIFIED_AND_RESOLVED',
]

export function TrackComplaintPage() {
  const [searchParams] = useSearchParams()
  const { language, text, incidents, screenReader, readCurrentScreen } = useAppState()
  const [query, setQuery] = useState(searchParams.get('token') || '')
  const [foundIncident, setFoundIncident] = useState(() =>
    searchParams.get('token') ? findIncidentByTokenOrCode(searchParams.get('token')) : null,
  )
  const [searched, setSearched] = useState(Boolean(searchParams.get('token')))
  const savedTokens = getMySavedTokens()

  const liveIncident = foundIncident
    ? incidents.find((inc) => inc.id === foundIncident.id) || foundIncident
    : null

  const handleSearch = (tokenToCheck) => {
    const val = (tokenToCheck ?? query).trim()
    if (!val) return
    setQuery(val)
    setSearched(true)
    const match = findIncidentByTokenOrCode(val)
    setFoundIncident(match)
  }

  const handleReadStatus = () => {
    if (!liveIncident) return
    const copy = getCategoryCopy(liveIncident.category, language)
    const statusText = text.statusLabels?.[liveIncident.status] || liveIncident.status
    const summary = text.spokenMessages.statusSummary
      .replace('{code}', liveIncident.incidentCode)
      .replace('{status}', statusText)

    let spoken = `${summary} (${copy.title} at ${liveIncident.ghatName}).`
    if (language === 'te') {
      spoken = `${summary} ఇది ${copy.title} కోసం ${liveIncident.ghatName} వద్ద నమోదు అయింది.`
    } else if (language === 'hi') {
      spoken = `${summary} यह रिपोर्ट ${copy.title} के लिए ${liveIncident.ghatName} पर दर्ज की गई है।`
    }

    screenReader.speak(spoken, {
      fallbackAudioKey: 'track_intro',
    })
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border-2 border-stone-200 bg-white p-5">
        <div className="flex items-center gap-3">
          <img
            src="/images/buttons/track.jpg"
            alt=""
            className="h-14 w-14 rounded-2xl border border-stone-200 object-cover"
          />
          <div>
            <h1 className="text-2xl font-black text-stone-950">
              {text.homeCards.trackTitle}
            </h1>
            <p className="text-sm font-medium text-stone-700">
              {text.homeCards.trackSub}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => readCurrentScreen('track')}
          className="flex min-h-[48px] items-center gap-2 rounded-2xl bg-teal-700 px-4 py-2 font-bold text-white"
        >
          <Volume2 className="h-5 w-5" />
          <span>{text.listenScreen}</span>
        </button>
      </div>

      {/* Search Form */}
      <form
        onSubmit={(e) => {
          e.preventDefault()
          handleSearch()
        }}
        className="flex flex-col gap-3 rounded-3xl border-2 border-stone-200 bg-white p-5 sm:flex-row"
      >
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={text.trackPage.placeholder}
          className="min-h-[54px] flex-1 rounded-2xl border-2 border-stone-300 px-4 text-lg font-bold text-stone-950"
        />
        <button
          type="submit"
          className="flex min-h-[54px] items-center justify-center gap-2 rounded-2xl bg-orange-700 px-7 py-3 text-base font-extrabold text-white hover:bg-orange-800"
        >
          <Search className="h-5 w-5" />
          <span>{text.trackPage.checkBtn}</span>
        </button>
      </form>

      {/* Quick Tokens Saved on Device + Demo Tokens */}
      <div className="rounded-3xl border border-stone-200 bg-white p-4">
        <div className="text-xs font-extrabold uppercase text-stone-500">
          {savedTokens.length > 0 ? text.trackPage.recentTitle : text.trackPage.demoTitle}
        </div>
        <div className="mt-2 flex flex-wrap gap-2">
          {(savedTokens.length > 0 ? savedTokens : incidents.slice(0, 3)).map((item) => (
            <button
              key={item.trackingToken}
              type="button"
              onClick={() => handleSearch(item.trackingToken)}
              className="min-h-[44px] rounded-xl border-2 border-indigo-200 bg-indigo-50 px-3.5 py-1.5 text-sm font-extrabold text-indigo-950 hover:border-indigo-500"
            >
              {item.trackingToken} • {item.ghatName}
            </button>
          ))}
        </div>
      </div>

      {/* Result Card */}
      {searched && !liveIncident && (
        <div className="rounded-3xl border-2 border-amber-300 bg-amber-50 p-6 text-center font-bold text-amber-950">
          {text.trackPage.notFound}
        </div>
      )}

      {liveIncident && (
        <div className="space-y-5 rounded-3xl border-2 border-stone-300 bg-white p-6 shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="text-xs font-extrabold uppercase text-stone-500">
                {liveIncident.incidentCode} • {liveIncident.trackingToken}
              </div>
              <h2 className="mt-1 text-2xl font-black text-stone-950">
                {getCategoryCopy(liveIncident.category, language).title}
              </h2>
              <div className="text-base font-bold text-stone-700">
                {liveIncident.ghatName} • {liveIncident.facilityName}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={liveIncident.status} />
              <PriorityBadge priority={liveIncident.priority} />
              <button
                type="button"
                onClick={handleReadStatus}
                className="flex min-h-[44px] items-center gap-1.5 rounded-xl bg-teal-700 px-3.5 py-2 text-sm font-bold text-white"
              >
                <Volume2 className="h-4 w-4" />
                <span>{text.trackPage.hearStatus}</span>
              </button>
            </div>
          </div>

          {/* Visual 5-Stage Progress Bar */}
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
            {LIFECYCLE_STEPS.map((stage) => {
              const currentIdx = LIFECYCLE_STEPS.indexOf(liveIncident.status)
              const stageIdx = LIFECYCLE_STEPS.indexOf(stage)
              const reached =
                liveIncident.status === 'VERIFIED_AND_RESOLVED' ||
                (currentIdx >= 0 && stageIdx <= currentIdx)
              return (
                <div
                  key={stage}
                  className={`rounded-2xl border-2 p-3 text-center text-xs font-extrabold ${
                    reached
                      ? 'border-emerald-500 bg-emerald-50 text-emerald-950'
                      : 'border-stone-200 bg-stone-50 text-stone-500'
                  }`}
                >
                  {text.statusLabels?.[stage] || stage.replace('_', ' ')}
                </div>
              )
            })}
          </div>

          {/* Timeline */}
          <div className="space-y-2">
            <h3 className="text-sm font-extrabold uppercase text-stone-600">
              {text.trackPage.updatesHistory}
            </h3>
            {(liveIncident.history || []).map((entry, idx) => (
              <div
                key={`${entry.timestamp}-${idx}`}
                className="rounded-2xl border border-stone-200 bg-stone-50 p-3 text-sm"
              >
                <div className="flex justify-between font-extrabold text-stone-900">
                  <span>{text.statusLabels?.[entry.newStatus] || entry.newStatus}</span>
                  <span className="text-xs text-stone-500">
                    {new Date(entry.timestamp).toLocaleTimeString()}
                  </span>
                </div>
                <div className="text-stone-700">{entry.remarks}</div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
