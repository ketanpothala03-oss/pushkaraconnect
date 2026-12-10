import { Link } from 'react-router-dom'
import { CheckCircle2, Volume2, Clock, ShieldCheck } from 'lucide-react'
import { useAppState } from '../../hooks/useAppState'
import { getCategoryCopy } from '../../utils/i18n'
import { StatusBadge, PriorityBadge } from '../common/StatusBadge'

export function TrackingReceipt({ incident, onReportAnother }) {
  const { language, screenReader } = useAppState()
  const copy = getCategoryCopy(incident.category, language)

  const handleReadTicket = () => {
    const spoken = `Your report has been received. Incident ID is ${incident.incidentCode}. Tracking code is ${incident.trackingToken}. Location is ${incident.ghatName}, ${incident.facilityName}. Routed to ${incident.departmentName}. Current status is ${incident.status}.`
    screenReader.speak(spoken)
  }

  return (
    <div className="rounded-3xl border-4 border-emerald-500 bg-white p-6 shadow-lg">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">
            <CheckCircle2 className="h-9 w-9" />
          </div>
          <div>
            <h2 className="text-2xl font-extrabold text-stone-950">
              Report Sent Successfully!
            </h2>
            <p className="text-base font-medium text-stone-700">
              No account needed. Save or listen to your tracking code below.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleReadTicket}
          className="flex min-h-[48px] items-center gap-2 rounded-2xl bg-teal-700 px-4 py-2 font-bold text-white hover:bg-teal-800"
        >
          <Volume2 className="h-5 w-5" />
          <span>Read Receipt Aloud</span>
        </button>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-4 rounded-2xl border-2 border-stone-200 bg-stone-50 p-4 sm:grid-cols-2">
        <div>
          <div className="text-xs font-bold uppercase text-stone-500">Incident ID</div>
          <div className="text-xl font-black text-stone-950">{incident.incidentCode}</div>
        </div>
        <div>
          <div className="text-xs font-bold uppercase text-stone-500">
            Secure Tracking Token
          </div>
          <div className="text-xl font-black text-orange-800">{incident.trackingToken}</div>
        </div>
        <div>
          <div className="text-xs font-bold uppercase text-stone-500">Ghat & Facility</div>
          <div className="text-base font-bold text-stone-900">
            {incident.ghatName} ({incident.ghatCode})
          </div>
          <div className="text-sm font-medium text-stone-700">{incident.facilityName}</div>
        </div>
        <div>
          <div className="text-xs font-bold uppercase text-stone-500">Category & Routing</div>
          <div className="text-base font-bold text-stone-900">{copy.title}</div>
          <div className="text-sm font-semibold text-teal-800">{incident.departmentName}</div>
        </div>
        <div className="flex flex-wrap items-center gap-2 sm:col-span-2">
          <StatusBadge status={incident.status} />
          <PriorityBadge priority={incident.priority} />
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-stone-600">
            <Clock className="h-3.5 w-3.5" />
            {new Date(incident.submittedAt).toLocaleTimeString()}
          </span>
        </div>
      </div>

      {incident.priority === 'P0' && (
        <div className="mt-4 flex items-center gap-3 rounded-2xl border-2 border-red-400 bg-red-50 p-4 text-red-950">
          <ShieldCheck className="h-6 w-6 shrink-0 text-red-700" />
          <div className="text-sm font-bold">
            Escalated immediately to the Medical Response Operator. For life-threatening emergencies, please also dial{' '}
            <a href="tel:112" className="underline font-black">112</a>.
          </div>
        </div>
      )}

      <div className="mt-6 flex flex-wrap gap-3">
        <Link
          to={`/track?token=${encodeURIComponent(incident.trackingToken)}`}
          className="flex min-h-[52px] items-center justify-center rounded-2xl bg-orange-700 px-6 py-3 text-base font-extrabold text-white hover:bg-orange-800"
        >
          Track Live Progress
        </Link>
        {onReportAnother && (
          <button
            type="button"
            onClick={onReportAnother}
            className="flex min-h-[52px] items-center justify-center rounded-2xl border-2 border-stone-300 bg-white px-6 py-3 text-base font-extrabold text-stone-900 hover:bg-stone-100"
          >
            Report Another Problem
          </button>
        )}
      </div>
    </div>
  )
}
