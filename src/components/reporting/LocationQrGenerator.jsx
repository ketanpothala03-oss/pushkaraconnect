import { useEffect, useState } from 'react'
import QRCode from 'qrcode'
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  Download,
  QrCode,
  ShieldAlert,
  Sparkles,
} from 'lucide-react'
import {
  buildRegisteredPointQrUrl,
  computeLocationCode,
  getConfiguredQrBaseUrl,
  isLocalhostHostname,
  sanitizeTextInput,
  validateQrTargetUrl,
} from '../../utils/qrParser'
import {
  checkDuplicateGhatId,
  generateUniqueAreaId,
  listDistricts,
  normalizeManualGhatId,
  registerQrLocationRemote,
  syncQrRegistryFromServer,
} from '../../services/facilityService'

export function LocationQrGenerator({ onGenerated, onOpenProblemPortal }) {
  const districts = listDistricts()

  const [selectedDistrictId, setSelectedDistrictId] = useState(districts[0].id)
  const [quickAreaInput, setQuickAreaInput] = useState('')
  const [ghatIdInput, setGhatIdInput] = useState(() => generateUniqueAreaId('Pushkar Area'))
  const [ghatNameInput, setGhatNameInput] = useState('Pushkar Ghat Service Point')
  const [zoneCode, setZoneCode] = useState('Z01')
  const [zoneName, setZoneName] = useState('Main Access Zone')
  const [reportingPointText, setReportingPointText] = useState(
    'Sanitation & Drinking Water Point',
  )
  const [autoResolveCollision, setAutoResolveCollision] = useState(true)

  const [previewEntry, setPreviewEntry] = useState(null)
  const [qrDataUrl, setQrDataUrl] = useState('')
  const [encodedUrl, setEncodedUrl] = useState('')
  const [isGenerating, setIsGenerating] = useState(false)
  const [copied, setCopied] = useState(false)
  const [error, setError] = useState('')
  const [duplicateWarning, setDuplicateWarning] = useState('')
  const [existingGhatHint, setExistingGhatHint] = useState('')
  const [successMsg, setSuccessMsg] = useState('')

  const activeDistrict =
    districts.find((d) => d.id === selectedDistrictId) || districts[0]

  const activeBaseUrl = getConfiguredQrBaseUrl()
  let baseIsLocalhost = false
  try {
    baseIsLocalhost = isLocalhostHostname(new URL(activeBaseUrl).hostname)
  } catch {
    baseIsLocalhost = false
  }

  const handleDistrictChange = (district) => {
    setSelectedDistrictId(district.id)
    setSuccessMsg('')
  }

  const computeEntryAndUrl = (
    rawGhatId,
    rawGhatName,
    pointText,
    districtObj,
    zCode,
    zName,
  ) => {
    const trimmedGhatId = sanitizeTextInput(rawGhatId, 24)
    if (!trimmedGhatId) {
      return { valid: false, error: 'Ghat ID cannot be empty (Example: GH-001).' }
    }
    const safeGhatCode = normalizeManualGhatId(trimmedGhatId)
    if (!/^[A-Z0-9-]{2,24}$/.test(safeGhatCode)) {
      return {
        valid: false,
        error: 'Ghat ID must use 2–24 letters, numbers, or hyphens (Example: GH-001).',
      }
    }

    const cleanGhatName = sanitizeTextInput(rawGhatName, 120)
    if (!cleanGhatName) {
      return {
        valid: false,
        error: 'Ghat Name cannot be empty (Example: Rajahmundry Pushkar Ghat).',
      }
    }

    const cleanPoint = sanitizeTextInput(pointText, 160)
    if (!cleanPoint) {
      return {
        valid: false,
        error: 'Please enter a facility or reporting point description.',
      }
    }

    const cleanZone =
      sanitizeTextInput(zCode, 10).toUpperCase().replace(/[^A-Z0-9]/g, '') || 'Z01'
    const cleanZoneName = sanitizeTextInput(zName, 100) || 'Zone A'
    const canonicalMatch = safeGhatCode.match(/^GH-(\d{1,3})$/)
    const ghatShort = canonicalMatch
      ? safeGhatCode.replace('GH-', 'GHAT')
      : safeGhatCode.replace(/[^A-Z0-9]/g, '')
    const locCode = computeLocationCode(
      `${cleanZone}|${cleanZoneName}|${cleanPoint}`,
      safeGhatCode,
    )
    const qrIdentifier = `QR-${ghatShort}-${cleanZone}-${locCode}`
    const targetUrl = buildRegisteredPointQrUrl(qrIdentifier, '', {
      ghatCode: safeGhatCode,
      ghatName: cleanGhatName,
      location: cleanPoint,
    })
    const urlCheck = validateQrTargetUrl(targetUrl)

    if (!urlCheck.valid) {
      return {
        valid: false,
        error:
          urlCheck.reason === 'LOCALHOST_NOT_ALLOWED_IN_PRODUCTION'
            ? 'Production QR generation blocked a localhost URL. Configure VITE_PUBLIC_APP_URL.'
            : 'Generated QR target URL failed validation.',
      }
    }

    return {
      valid: true,
      entry: {
        qrIdentifier,
        districtId: districtObj.id,
        districtName: districtObj.name,
        ghatCode: safeGhatCode,
        ghatName: cleanGhatName,
        zoneCode: cleanZone,
        zoneName: cleanZoneName,
        reportingPointName: cleanPoint,
        active: true,
      },
      targetUrl: urlCheck.url,
    }
  }

  // Live visual preview + duplicate Ghat ID collision warning
  useEffect(() => {
    let cancelled = false

    const renderPreview = async () => {
      const dup = checkDuplicateGhatId(ghatIdInput, ghatNameInput)
      if (!cancelled) {
        if (dup.conflict && dup.existingGhatName) {
          setDuplicateWarning(
            `Ghat ID "${normalizeManualGhatId(ghatIdInput)}" is already registered for "${dup.existingGhatName}". Use a new Ghat ID or match the existing Ghat Name to avoid accidental conflicts.`,
          )
          setExistingGhatHint(dup.existingGhatName)
        } else {
          setDuplicateWarning('')
          setExistingGhatHint(dup.exists ? dup.existingGhatName : '')
        }
      }

      const built = computeEntryAndUrl(
        ghatIdInput,
        ghatNameInput,
        reportingPointText,
        activeDistrict,
        zoneCode,
        zoneName,
      )
      if (!built.valid) {
        if (!cancelled) {
          setError(built.error)
          setQrDataUrl('')
          setEncodedUrl('')
          setPreviewEntry(null)
        }
        return
      }

      try {
        const dataUrl = await QRCode.toDataURL(built.targetUrl, {
          width: 320,
          margin: 2,
          color: { dark: '#0b3f3c', light: '#ffffff' },
        })
        if (!cancelled) {
          setError('')
          setPreviewEntry(built.entry)
          setQrDataUrl(dataUrl)
          setEncodedUrl(built.targetUrl)
        }
      } catch {
        if (!cancelled) {
          setError('Could not render QR preview.')
        }
      }
    }

    renderPreview()
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ghatIdInput, ghatNameInput, reportingPointText, selectedDistrictId, zoneCode, zoneName])

  useEffect(() => {
    void syncQrRegistryFromServer()
  }, [])

  const saveAndRenderQr = async ({
    rawGhatId,
    rawGhatName,
    rawZoneCode,
    rawZoneName,
    rawPointText,
    allowAutoUniqueId = false,
  }) => {
    let normalizedGhat = normalizeManualGhatId(rawGhatId)
    const trimmedName = sanitizeTextInput(rawGhatName, 120)
    const trimmedZone = sanitizeTextInput(rawZoneCode, 10)
    const trimmedZoneName = sanitizeTextInput(rawZoneName, 100)
    const trimmedPoint = sanitizeTextInput(rawPointText, 160)

    const dup = checkDuplicateGhatId(normalizedGhat, trimmedName)
    let collisionNote = ''
    if (dup.conflict) {
      if (allowAutoUniqueId) {
        const previousId = normalizedGhat
        normalizedGhat = generateUniqueAreaId(trimmedName || trimmedPoint)
        collisionNote = ` Assigned fresh Area ID "${normalizedGhat}" because "${previousId}" belonged to "${dup.existingGhatName}".`
      } else {
        setDuplicateWarning(
          `Ghat ID "${normalizedGhat}" already belongs to "${dup.existingGhatName}". Click "Use Fresh Area ID" or enable auto-unique ID.`,
        )
        setError(`Duplicate Ghat ID "${normalizedGhat}" conflicts with "${dup.existingGhatName}".`)
        return
      }
    }

    if (normalizedGhat) setGhatIdInput(normalizedGhat)
    setGhatNameInput(trimmedName)
    if (trimmedZone) setZoneCode(trimmedZone.toUpperCase())
    if (trimmedZoneName) setZoneName(trimmedZoneName)
    setReportingPointText(trimmedPoint)

    setIsGenerating(true)

    try {
      const built = computeEntryAndUrl(
        normalizedGhat,
        trimmedName,
        trimmedPoint,
        activeDistrict,
        trimmedZone || zoneCode,
        trimmedZoneName || zoneName,
      )
      if (!built.valid) {
        setError(built.error)
        return
      }

      const { entry: saved } = await registerQrLocationRemote({
        districtId: built.entry.districtId,
        districtName: built.entry.districtName,
        ghatCode: built.entry.ghatCode,
        ghatName: built.entry.ghatName,
        zoneCode: built.entry.zoneCode,
        zoneName: built.entry.zoneName,
        reportingPointName: built.entry.reportingPointName,
      })

      const targetUrl = buildRegisteredPointQrUrl(saved.qrIdentifier, '', {
        ghatCode: saved.ghatCode,
        ghatName: saved.ghatName,
        location: saved.reportingPointName,
      })
      const urlCheck = validateQrTargetUrl(targetUrl)
      if (!urlCheck.valid) {
        setError('Target URL validation failed. Please verify base URL configuration.')
        return
      }

      const dataUrl = await QRCode.toDataURL(urlCheck.url, {
        width: 340,
        margin: 2,
        color: { dark: '#0b3f3c', light: '#ffffff' },
      })

      setError('')
      setDuplicateWarning('')
      setPreviewEntry(saved)
      setQrDataUrl(dataUrl)
      setEncodedUrl(urlCheck.url)
      setSuccessMsg(
        `Saved QR "${saved.qrIdentifier}" for ${saved.ghatCode} (${saved.ghatName}).${collisionNote}`,
      )
      setCopied(false)

      onGenerated?.({
        ...saved,
        targetUrl: urlCheck.url,
        qrDataUrl: dataUrl,
      })
    } catch (err) {
      setError(err?.message || 'Could not generate and save QR code.')
    } finally {
      setIsGenerating(false)
    }
  }

  const handleQuickAreaGenerate = async () => {
    const cleanArea = sanitizeTextInput(quickAreaInput, 120)
    if (!cleanArea) {
      setError('Enter any Requested Area / Location Name above (e.g. "Pushkar Ghat Gate 2").')
      return
    }
    setSuccessMsg('')
    const freshId = generateUniqueAreaId(cleanArea)
    await saveAndRenderQr({
      rawGhatId: freshId,
      rawGhatName: cleanArea,
      rawZoneCode: 'Z01',
      rawZoneName: 'Main Zone',
      rawPointText: cleanArea,
      allowAutoUniqueId: true,
    })
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    setSuccessMsg('')
    await saveAndRenderQr({
      rawGhatId: ghatIdInput,
      rawGhatName: ghatNameInput,
      rawZoneCode: zoneCode,
      rawZoneName: zoneName,
      rawPointText: reportingPointText,
      allowAutoUniqueId: autoResolveCollision,
    })
  }

  const handleCopyUrl = async () => {
    if (!encodedUrl || !navigator.clipboard) return
    try {
      await navigator.clipboard.writeText(encodedUrl)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      setError('Clipboard permission unavailable in this browser.')
    }
  }

  return (
    <div className="rounded-3xl border-2 border-teal-300 bg-white p-5 sm:p-6 shadow-sm space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-stone-200 pb-4">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-teal-100 text-teal-800">
            <QrCode className="h-6 w-6" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-xl sm:text-2xl font-black text-stone-950">
              Generate & Save Location QR Code
            </h2>
            <p className="text-sm font-medium text-stone-700">
              Select District and enter any Ghat ID, Ghat Name, Zone, and Facility details to register a validated reporting QR code (never embeds personal data).
            </p>
          </div>
        </div>

        <span
          className={`rounded-xl border px-3 py-1.5 text-xs font-extrabold ${
            baseIsLocalhost
              ? 'border-amber-400 bg-amber-50 text-amber-950'
              : 'border-emerald-300 bg-emerald-50 text-emerald-950'
          }`}
        >
          Base URL: {activeBaseUrl}
          {baseIsLocalhost ? ' (Dev Preview)' : ''}
        </span>
      </div>

      {baseIsLocalhost && (
        <div className="flex items-start gap-2 rounded-2xl border border-amber-300 bg-amber-50/70 p-3 text-xs font-bold text-amber-950">
          <ShieldAlert className="h-4 w-4 shrink-0 text-amber-700 mt-0.5" aria-hidden="true" />
          <span>
            Running in local dev preview. Set <code className="rounded bg-white px-1">VITE_PUBLIC_APP_URL</code> for staging/production QR prints; production builds automatically block localhost QR URLs.
          </span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 md:grid-cols-12 items-start">
        <form onSubmit={handleSubmit} className="space-y-4 md:col-span-7">
          {/* Quick 1-Step Requested Area QR Generator */}
          <div className="space-y-2.5 rounded-2xl border-2 border-teal-400 bg-teal-50/75 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor="quick-requested-area-input"
                className="text-xs font-black uppercase tracking-wide text-[#0b3f3c]"
              >
                Easy Quick QR — Any Requested Area / Location
              </label>
              <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-black text-teal-900 border border-teal-200">
                No ID Conflicts
              </span>
            </div>
            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                id="quick-requested-area-input"
                type="text"
                value={quickAreaInput}
                onChange={(e) => setQuickAreaInput(e.target.value)}
                placeholder="Type area name (e.g. Pushkar Ghat Gate 2 / Nuzvid Washroom)"
                className="min-h-[46px] flex-1 rounded-xl border-2 border-teal-300 bg-white px-3.5 text-sm font-bold text-stone-950 focus:border-[#0f5e59]"
              />
              <button
                type="button"
                disabled={isGenerating || !quickAreaInput.trim()}
                onClick={handleQuickAreaGenerate}
                className="flex min-h-[46px] items-center justify-center gap-1.5 rounded-xl bg-[#b45309] px-4 py-2 text-xs sm:text-sm font-black text-white shadow-sm hover:bg-[#92400e] disabled:opacity-50"
              >
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                <span>Create Area QR</span>
              </button>
            </div>
            <p className="text-[11px] font-semibold text-teal-900">
              Automatically assigns a fresh unique Area ID so previously generated QRs never block new areas.
            </p>
          </div>

          {/* 1. District Selection */}
          <div className="space-y-1.5">
            <div className="text-xs font-extrabold uppercase text-stone-600">
              1. District Selection
            </div>
            <div className="flex flex-wrap gap-2">
              {districts.map((d) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => handleDistrictChange(d)}
                  className={`rounded-xl border-2 px-3 py-1.5 text-xs font-extrabold transition ${
                    selectedDistrictId === d.id
                      ? 'border-[#0f5e59] bg-[#0f5e59] text-white'
                      : 'border-stone-300 bg-stone-50 text-stone-800 hover:bg-teal-50'
                  }`}
                >
                  {d.name}
                </button>
              ))}
            </div>
          </div>

          {/* 2. Manual Ghat Entry (Ghat ID + Ghat Name) */}
          <div className="space-y-2 rounded-2xl border border-stone-200 bg-[#fdfaf4] p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-extrabold uppercase text-stone-600">
                2. Ghat / Area Details (Manual Input)
              </div>
              <button
                type="button"
                onClick={() => {
                  setGhatIdInput(generateUniqueAreaId(ghatNameInput))
                  setError('')
                  setSuccessMsg('')
                }}
                className="rounded-lg border border-teal-400 bg-white px-2.5 py-1 text-[11px] font-black text-teal-900 hover:bg-teal-50"
              >
                + Auto New Unique ID
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <label htmlFor="ghat-id-input" className="block">
                <span className="text-xs font-extrabold uppercase text-stone-700">
                  Ghat ID
                </span>
                <input
                  id="ghat-id-input"
                  type="text"
                  value={ghatIdInput}
                  onChange={(e) => {
                    setGhatIdInput(e.target.value.toUpperCase())
                    setSuccessMsg('')
                  }}
                  onBlur={() => {
                    const norm = normalizeManualGhatId(ghatIdInput)
                    if (norm) setGhatIdInput(norm)
                  }}
                  placeholder="Example: GH-001"
                  className="mt-1 min-h-[46px] w-full rounded-xl border-2 border-stone-300 bg-white px-3 text-sm font-extrabold text-stone-950 focus:border-[#0f5e59]"
                />
              </label>

              <label htmlFor="ghat-name-input" className="block sm:col-span-2">
                <span className="text-xs font-extrabold uppercase text-stone-700">
                  Ghat Name
                </span>
                <input
                  id="ghat-name-input"
                  type="text"
                  value={ghatNameInput}
                  onChange={(e) => {
                    setGhatNameInput(e.target.value)
                    setSuccessMsg('')
                  }}
                  onBlur={() => setGhatNameInput(sanitizeTextInput(ghatNameInput, 120))}
                  placeholder="Example: Rajahmundry Pushkar Ghat"
                  className="mt-1 min-h-[46px] w-full rounded-xl border-2 border-stone-300 bg-white px-3 text-sm font-bold text-stone-950 focus:border-[#0f5e59]"
                />
              </label>
            </div>

            {duplicateWarning && (
              <div
                role="alert"
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border-2 border-amber-400 bg-amber-50 p-2.5 text-xs font-bold text-amber-950"
              >
                <span className="flex items-start gap-1.5">
                  <AlertTriangle className="h-4 w-4 shrink-0 text-amber-700 mt-0.5" aria-hidden="true" />
                  <span>{duplicateWarning}</span>
                </span>
                {existingGhatHint && (
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setGhatIdInput(generateUniqueAreaId(ghatNameInput))
                        setError('')
                      }}
                      className="rounded-lg bg-[#0f5e59] px-2.5 py-1 text-[11px] font-black text-white hover:bg-[#0b4743]"
                    >
                      Use Fresh Area ID
                    </button>
                    <button
                      type="button"
                      onClick={() => setGhatNameInput(existingGhatHint)}
                      className="rounded-lg bg-amber-700 px-2.5 py-1 text-[11px] font-black text-white hover:bg-amber-800"
                    >
                      Use Registered Name
                    </button>
                  </div>
                )}
              </div>
            )}

            <label className="flex cursor-pointer items-center gap-2 pt-1 text-xs font-bold text-stone-700">
              <input
                type="checkbox"
                checked={autoResolveCollision}
                onChange={(e) => setAutoResolveCollision(e.target.checked)}
                className="h-4 w-4 accent-[#0f5e59]"
              />
              <span>Auto-assign a unique Area ID if this Ghat ID was generated earlier for a different place</span>
            </label>
          </div>

          {/* 3. Zone Code & Name */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <label className="block">
              <span className="text-xs font-extrabold uppercase text-stone-600">
                Zone Code
              </span>
              <input
                type="text"
                value={zoneCode}
                onChange={(e) => {
                  setZoneCode(e.target.value.toUpperCase())
                  setSuccessMsg('')
                }}
                className="mt-1 min-h-[46px] w-full rounded-xl border-2 border-stone-300 px-3 text-sm font-extrabold"
              />
            </label>
            <label className="block sm:col-span-2">
              <span className="text-xs font-extrabold uppercase text-stone-600">
                Zone Name
              </span>
              <input
                type="text"
                value={zoneName}
                onChange={(e) => {
                  setZoneName(e.target.value)
                  setSuccessMsg('')
                }}
                onBlur={() => setZoneName(sanitizeTextInput(zoneName, 100))}
                className="mt-1 min-h-[46px] w-full rounded-xl border-2 border-stone-300 px-3 text-sm font-bold"
              />
            </label>
          </div>

          {/* 4. Specific Facility / Reporting Point */}
          <div>
            <label
              htmlFor="operator-location-textarea"
              className="block text-sm font-extrabold text-stone-900"
            >
              3. Specific Facility / Reporting-Point Description
            </label>
            <textarea
              id="operator-location-textarea"
              rows={3}
              value={reportingPointText}
              onChange={(e) => {
                setReportingPointText(e.target.value)
                setSuccessMsg('')
              }}
              onBlur={() =>
                setReportingPointText(sanitizeTextInput(reportingPointText, 160))
              }
              placeholder="Example: Washroom Block 03 near North Entry Gate..."
              className="mt-1.5 w-full rounded-2xl border-2 border-stone-300 p-3.5 text-base font-semibold text-stone-950 focus:border-[#0f5e59]"
            />
          </div>

          <button
            type="submit"
            disabled={isGenerating}
            className="flex min-h-[50px] w-full sm:w-auto items-center justify-center gap-2 rounded-2xl bg-[#0f5e59] px-6 py-2.5 text-base font-extrabold text-white shadow-sm hover:bg-[#0b4743] disabled:opacity-60"
          >
            <Sparkles className="h-5 w-5" aria-hidden="true" />
            <span>{isGenerating ? 'Saving QR...' : 'Generate & Save QR'}</span>
          </button>

          {error && (
            <div
              role="alert"
              className="rounded-xl border border-red-300 bg-red-50 p-3 text-sm font-bold text-red-900"
            >
              {error}
            </div>
          )}

          {successMsg && (
            <div
              role="status"
              className="flex items-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 p-3 text-sm font-bold text-emerald-950"
            >
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
              <span>{successMsg}</span>
            </div>
          )}
        </form>

        {/* Live QR Preview + Actions */}
        <div className="flex flex-col items-center rounded-3xl border-2 border-stone-200 bg-[#fdfaf4] p-5 text-center md:col-span-5">
          {qrDataUrl && previewEntry ? (
            <>
              <img
                src={qrDataUrl}
                alt={`QR Preview for ${previewEntry.qrIdentifier}`}
                className="h-52 w-52 rounded-2xl border-2 border-stone-300 bg-white p-2 shadow-sm"
              />
              <div className="mt-3 rounded-full bg-teal-100 px-3 py-0.5 text-xs font-black text-teal-950">
                {previewEntry.qrIdentifier}
              </div>
              <div className="mt-2 w-full rounded-xl bg-white p-3 text-left text-xs font-semibold text-stone-700 space-y-1 border border-stone-200">
                <div><strong>District:</strong> {previewEntry.districtName}</div>
                <div><strong>Ghat:</strong> {previewEntry.ghatCode} — {previewEntry.ghatName}</div>
                <div><strong>Zone:</strong> {previewEntry.zoneCode} — {previewEntry.zoneName}</div>
                <div><strong>Facility / Point:</strong> {previewEntry.reportingPointName}</div>
              </div>
              <div className="mt-2 w-full truncate text-[11px] font-medium text-stone-500">
                {encodedUrl}
              </div>

              <div className="mt-4 flex w-full flex-col gap-2">
                <a
                  href={qrDataUrl}
                  download={`${previewEntry.qrIdentifier}.png`}
                  className="flex min-h-[46px] items-center justify-center gap-2 rounded-2xl border-2 border-stone-300 bg-white px-4 py-2 text-sm font-extrabold text-stone-900 hover:bg-stone-100"
                >
                  <Download className="h-4 w-4" aria-hidden="true" />
                  <span>Download QR Image (.png)</span>
                </a>

                <button
                  type="button"
                  onClick={handleCopyUrl}
                  className="flex min-h-[46px] items-center justify-center gap-2 rounded-2xl border-2 border-teal-300 bg-teal-50 px-4 py-2 text-sm font-extrabold text-teal-950 hover:bg-teal-100"
                >
                  {copied ? (
                    <>
                      <Check className="h-4 w-4 text-emerald-700" aria-hidden="true" />
                      <span>Target URL Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-4 w-4" aria-hidden="true" />
                      <span>Copy Target URL</span>
                    </>
                  )}
                </button>

                {onOpenProblemPortal && (
                  <button
                    type="button"
                    onClick={() =>
                      onOpenProblemPortal({
                        ...previewEntry,
                        targetUrl: encodedUrl,
                      })
                    }
                    className="flex min-h-[48px] items-center justify-center gap-2 rounded-2xl bg-[#b45309] px-4 py-2 text-sm font-extrabold text-white hover:bg-[#92400e]"
                  >
                    <span>Open Reporting Page</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                )}
              </div>
            </>
          ) : (
            <div className="py-12 text-sm font-semibold text-stone-500">
              Enter valid Ghat ID, Ghat Name, and Facility details to preview the QR code.
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
