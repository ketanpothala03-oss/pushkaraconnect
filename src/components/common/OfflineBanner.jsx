import { WifiOff, RefreshCw } from 'lucide-react'
import { useAppState } from '../../hooks/useAppState'

export function OfflineBanner() {
  const { offlineQueue, text } = useAppState()
  const { isOnline, queuedReports, flushQueue } = offlineQueue

  if (isOnline && queuedReports.length === 0) return null

  return (
    <div className="mx-auto mt-3 max-w-6xl px-3 sm:px-4">
      <div
        className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 p-4 ${
          !isOnline
            ? 'border-amber-500 bg-amber-50 text-amber-950'
            : 'border-teal-500 bg-teal-50 text-teal-950'
        }`}
      >
        <div className="flex items-start gap-3">
          <WifiOff className="mt-0.5 h-6 w-6 shrink-0" />
          <div>
            <div className="font-extrabold">
              {!isOnline ? text.offlineWarning : `${queuedReports.length} saved report(s) ready to send`}
            </div>
            {queuedReports.length > 0 && (
              <div className="text-sm font-medium">
                Pending sync on this phone: {queuedReports.length}
              </div>
            )}
          </div>
        </div>

        {isOnline && queuedReports.length > 0 && (
          <button
            type="button"
            onClick={flushQueue}
            className="flex min-h-[48px] items-center gap-2 rounded-xl bg-teal-700 px-4 py-2 font-bold text-white hover:bg-teal-800"
          >
            <RefreshCw className="h-4 w-4" />
            <span>Send Saved Reports Now</span>
          </button>
        )}
      </div>
    </div>
  )
}
