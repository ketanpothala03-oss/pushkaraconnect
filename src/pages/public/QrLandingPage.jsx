import { useEffect, useMemo } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { AlertTriangle, MapPin, QrCode } from 'lucide-react'
import { useAppState } from '../../hooks/useAppState'
import { validateAndResolveQr } from '../../services/facilityService'
import { ReportIncidentPage } from './ReportIncidentPage'

/**
 * Resolves and validates /ghat/:qrId against registered qr_locations (or embedded QR URL metadata for cross-device area links).
 * Shows clear manual reporting fallback if the QR identifier is invalid or unregistered.
 */
export function QrLandingPage() {
  const { qrId } = useParams()
  const [searchParams] = useSearchParams()
  const { setActiveQr, text } = useAppState()
  const decodedId = qrId ? decodeURIComponent(qrId) : ''
  const ghatParam = searchParams.get('ghat') || ''
  const ghatNameParam = searchParams.get('ghatName') || ''
  const locationParam = searchParams.get('location') || ''
  const urlMeta = useMemo(
    () =>
      ghatParam || ghatNameParam || locationParam
        ? { ghatCode: ghatParam, ghatName: ghatNameParam, location: locationParam }
        : null,
    [ghatParam, ghatNameParam, locationParam],
  )
  const validation = validateAndResolveQr(decodedId, urlMeta)

  useEffect(() => {
    if (validation.valid && decodedId) {
      const qs = searchParams.toString()
      const nextTarget =
        urlMeta && qs
          ? `/ghat/${encodeURIComponent(validation.parsed.qrIdentifier || decodedId.toUpperCase())}?${qs}`
          : validation.parsed.qrIdentifier || decodedId.toUpperCase()
      setActiveQr(nextTarget)
    }
  }, [validation.valid, validation.parsed.qrIdentifier, decodedId, searchParams, urlMeta, setActiveQr])

  if (!validation.valid) {
    return (
      <div className="mx-auto max-w-2xl space-y-5 rounded-3xl border-2 border-red-400 bg-white p-6 shadow-sm">
        <div className="flex items-start gap-3 text-red-900">
          <AlertTriangle className="h-8 w-8 shrink-0 text-red-700" />
          <div>
            <h1 className="text-2xl font-black">{text.hierarchy.invalidQrTitle}</h1>
            <p className="mt-1 text-base font-medium text-stone-700">
              {text.hierarchy.invalidQrDesc}
            </p>
            <div className="mt-2 rounded-xl bg-red-50 px-3 py-1.5 text-xs font-bold text-red-800">
              QR Code: "{decodedId}"
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-3">
          <Link
            to="/report?manual=1"
            className="flex min-h-[52px] items-center gap-2 rounded-2xl bg-[#b45309] px-6 py-3 text-base font-extrabold text-white hover:bg-[#92400e]"
          >
            <MapPin className="h-5 w-5" />
            <span>{text.hierarchy.continueManualBtn}</span>
          </Link>

          <Link
            to="/scan"
            className="flex min-h-[52px] items-center gap-2 rounded-2xl border-2 border-stone-300 bg-white px-6 py-3 text-base font-extrabold text-stone-900 hover:bg-stone-100"
          >
            <QrCode className="h-5 w-5" />
            <span>{text.scanAnotherQr}</span>
          </Link>
        </div>
      </div>
    )
  }

  return <ReportIncidentPage overrideValidation={validation} />
}
