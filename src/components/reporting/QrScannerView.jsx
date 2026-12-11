import { useCallback, useEffect, useRef, useState } from 'react'
import jsQR from 'jsqr'
import { AlertTriangle, Camera, ImagePlus, MapPin, QrCode, X } from 'lucide-react'
import { useAppState } from '../../hooks/useAppState'
import {
  listAllRegisteredQrLocations,
  listFeaturedGhats,
  resolveQrWithBackend,
  syncQrRegistryFromServer,
} from '../../services/facilityService'

export function QrScannerView({ onQrDetected, onManualFallback }) {
  const { text, screenReader } = useAppState()
  const [cameraActive, setCameraActive] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')
  const [invalidQrBanner, setInvalidQrBanner] = useState('')
  const [manualInput, setManualInput] = useState('')
  const [registeredQrs, setRegisteredQrs] = useState(() => listAllRegisteredQrLocations())

  useEffect(() => {
    let active = true
    syncQrRegistryFromServer().then((list) => {
      if (active && Array.isArray(list)) setRegisteredQrs(list)
    })
    return () => {
      active = false
    }
  }, [])

  const videoRef = useRef(null)
  const canvasRef = useRef(null)
  const streamRef = useRef(null)
  const rafRef = useRef(null)

  const stopCamera = useCallback(() => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current)
      rafRef.current = null
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop())
      streamRef.current = null
    }
    setCameraActive(false)
  }, [])

  useEffect(() => () => stopCamera(), [stopCamera])

  const handleDecodedValue = useCallback(
    async (rawValue) => {
      stopCamera()
      const validation = await resolveQrWithBackend(rawValue)
      if (!validation.valid) {
        setInvalidQrBanner(String(rawValue).slice(0, 80))
        setErrorMessage(text.hierarchy.invalidQrDesc)
        screenReader.speak(text.hierarchy.invalidQrTitle, { audioKey: 'invalid_qr_error' })
        return
      }
      setInvalidQrBanner('')
      setErrorMessage('')
      if (screenReader.speakOnTap) {
        screenReader.speak(text.spokenMessages.qrScanned, { audioKey: 'qr_scanned' })
      }
      onQrDetected(validation.parsed)
    },
    [onQrDetected, screenReader, stopCamera, text],
  )

  const scanVideoFrame = useCallback(() => {
    const video = videoRef.current
    const canvas = canvasRef.current
    if (!video || !canvas || video.readyState < 2) {
      rafRef.current = requestAnimationFrame(scanVideoFrame)
      return
    }

    const width = video.videoWidth || 480
    const height = video.videoHeight || 480
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    if (ctx) {
      ctx.drawImage(video, 0, 0, width, height)
      const imageData = ctx.getImageData(0, 0, width, height)
      const result = jsQR(imageData.data, width, height, {
        inversionAttempts: 'dontInvert',
      })
      if (result?.data) {
        handleDecodedValue(result.data)
        return
      }
    }

    rafRef.current = requestAnimationFrame(scanVideoFrame)
  }, [handleDecodedValue])

  const startCamera = async () => {
    setErrorMessage('')
    setInvalidQrBanner('')
    if (!navigator.mediaDevices?.getUserMedia) {
      setErrorMessage(text.qrScanner.cameraError)
      return
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
        audio: false,
      })
      streamRef.current = stream
      setCameraActive(true)
      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream
          videoRef.current.play().catch(() => {})
        }
        rafRef.current = requestAnimationFrame(scanVideoFrame)
      })
    } catch {
      setErrorMessage(text.qrScanner.cameraError)
      stopCamera()
    }
  }

  const handleImageUpload = (event) => {
    const file = event.target.files?.[0]
    if (!file) return
    setErrorMessage('')
    setInvalidQrBanner('')

    const reader = new FileReader()
    reader.onload = () => {
      const img = new Image()
      img.onload = () => {
        const canvas = canvasRef.current || document.createElement('canvas')
        canvas.width = img.width
        canvas.height = img.height
        const ctx = canvas.getContext('2d')
        if (!ctx) return
        ctx.drawImage(img, 0, 0)
        const imageData = ctx.getImageData(0, 0, img.width, img.height)
        const decoded = jsQR(imageData.data, img.width, img.height)
        if (decoded?.data) {
          handleDecodedValue(decoded.data)
        } else {
          setErrorMessage(text.qrScanner.invalidQr)
          screenReader.speak(text.qrScanner.invalidQr, { audioKey: 'invalid_qr_error' })
        }
      }
      img.src = String(reader.result)
    }
    reader.readAsDataURL(file)
  }

  const handleManualSubmit = (event) => {
    event.preventDefault()
    if (!manualInput.trim()) return
    handleDecodedValue(manualInput)
  }

  const quickGhats = listFeaturedGhats().slice(0, 4)

  return (
    <div className="space-y-6">
      <canvas ref={canvasRef} className="hidden" />

      {/* Main QR Reader Card */}
      <div className="rounded-3xl border-2 border-orange-300 bg-white p-5 sm:p-7 shadow-sm text-center space-y-5">
        <div className="mx-auto flex h-24 w-24 items-center justify-center rounded-3xl border-2 border-purple-200 bg-purple-50 p-2">
          <img src="/images/buttons/qr-scan.svg" alt="" className="h-full w-full" />
        </div>

        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-stone-950">
            {text.qrScanner.title}
          </h1>
          <p className="mt-1.5 text-base sm:text-lg font-semibold text-stone-700">
            {text.qrScanner.subtitle}
          </p>
        </div>

        {cameraActive ? (
          <div className="space-y-3">
            <div className="relative mx-auto aspect-square w-full max-w-xs overflow-hidden rounded-3xl border-4 border-emerald-600 bg-black">
              <video
                ref={videoRef}
                playsInline
                muted
                className="h-full w-full object-cover"
              />
              <div className="pointer-events-none absolute inset-6 rounded-2xl border-4 border-amber-300/90" />
            </div>
            <p className="text-sm font-extrabold text-emerald-900">
              {text.qrScanner.scanningHint}
            </p>
            <button
              type="button"
              onClick={stopCamera}
              className="inline-flex min-h-[52px] items-center gap-2 rounded-2xl border-2 border-stone-400 bg-white px-6 py-3 text-base font-extrabold text-stone-900 hover:bg-stone-100"
            >
              <X className="h-5 w-5" />
              <span>{text.qrScanner.stopCamera}</span>
            </button>
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center gap-3 sm:flex-row">
            <button
              type="button"
              onClick={startCamera}
              className="flex min-h-[64px] w-full sm:w-auto items-center justify-center gap-3 rounded-3xl bg-[#0f5e59] px-8 py-4 text-lg sm:text-xl font-black text-white shadow-md transition hover:bg-[#0b4743] active:scale-[0.98]"
            >
              <Camera className="h-7 w-7 shrink-0" />
              <span>{text.qrScanner.openCamera}</span>
            </button>

            <label className="flex min-h-[64px] w-full sm:w-auto cursor-pointer items-center justify-center gap-2.5 rounded-3xl border-2 border-stone-300 bg-stone-50 px-6 py-4 text-base font-extrabold text-stone-900 hover:border-orange-500 hover:bg-orange-50">
              <ImagePlus className="h-6 w-6 text-orange-700 shrink-0" />
              <span>{text.qrScanner.uploadQr}</span>
              <input
                type="file"
                accept="image/*"
                onChange={handleImageUpload}
                className="sr-only"
              />
            </label>
          </div>
        )}

        {/* Invalid QR Alert + Manual Fallback CTA */}
        {(errorMessage || invalidQrBanner) && (
          <div className="space-y-3 rounded-2xl border-2 border-red-400 bg-red-50 p-4 text-left text-red-950">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="h-6 w-6 shrink-0 text-red-700" />
              <div>
                <div className="font-black">
                  {invalidQrBanner ? text.hierarchy.invalidQrTitle : text.qrScanner.invalidQr}
                </div>
                <p className="mt-1 text-sm font-semibold">{errorMessage}</p>
                {invalidQrBanner && (
                  <p className="mt-1 text-xs font-bold text-red-800">
                    Scanned value: "{invalidQrBanner}"
                  </p>
                )}
              </div>
            </div>
            {onManualFallback && (
              <button
                type="button"
                onClick={onManualFallback}
                className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-[#b45309] px-5 py-2.5 text-sm font-extrabold text-white hover:bg-[#92400e]"
              >
                <MapPin className="h-4 w-4" />
                <span>{text.hierarchy.continueManualBtn}</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Registered Demonstration QR Reporting Points */}
      <div className="rounded-3xl border-2 border-teal-200 bg-teal-50/60 p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs font-extrabold uppercase tracking-wider text-teal-900">
            Registered Demonstration QR Points ({text.hierarchy.demoLabel})
          </div>
          {onManualFallback && (
            <button
              type="button"
              onClick={onManualFallback}
              className="text-xs font-extrabold text-[#b45309] underline"
            >
              {text.hierarchy.continueManualBtn}
            </button>
          )}
        </div>
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {registeredQrs.slice(0, 4).map((item) => (
            <button
              key={item.qrIdentifier}
              type="button"
              onClick={() => handleDecodedValue(item.qrIdentifier)}
              className="flex items-start gap-2.5 rounded-2xl border border-teal-300 bg-white p-3 text-left transition hover:border-teal-700"
            >
              <QrCode className="mt-0.5 h-5 w-5 text-teal-700 shrink-0" />
              <div className="min-w-0">
                <div className="text-xs font-black text-teal-800">{item.qrIdentifier}</div>
                <div className="text-sm font-extrabold text-stone-950 truncate">
                  {item.reportingPointName}
                </div>
                <div className="text-xs font-medium text-stone-600 truncate">
                  {item.districtName} → {item.ghatCode} → {item.zoneName}
                </div>
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Simple Ghat Quick-Pick + Manual Code Validation Input */}
      <div className="rounded-3xl border-2 border-stone-200 bg-white p-5 space-y-4">
        <div className="text-base sm:text-lg font-black text-stone-900">
          {text.qrScanner.quickPickTitle}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {quickGhats.map((ghat) => (
            <button
              key={ghat.ghatCode}
              type="button"
              onClick={() => handleDecodedValue(ghat.ghatCode)}
              className="flex min-h-[68px] items-center gap-3.5 rounded-2xl border-2 border-orange-200 bg-orange-50/70 p-3.5 text-left transition hover:border-orange-600 hover:bg-orange-100/70 active:scale-[0.99]"
            >
              <img
                src="/images/buttons/map.svg"
                alt=""
                className="h-12 w-12 rounded-xl bg-white p-1 shrink-0"
              />
              <div className="min-w-0">
                <div className="text-xs font-black uppercase text-orange-800">
                  {ghat.ghatCode}
                </div>
                <div className="truncate text-base sm:text-lg font-extrabold text-stone-950">
                  {ghat.name}
                </div>
              </div>
              <QrCode className="ml-auto h-5 w-5 text-orange-700 shrink-0" />
            </button>
          ))}
        </div>

        <form onSubmit={handleManualSubmit} className="flex gap-2 pt-1">
          <input
            type="text"
            value={manualInput}
            onChange={(e) => setManualInput(e.target.value)}
            placeholder="QR-GHAT01-Z02-003 or GH-001"
            className="min-h-[50px] flex-1 rounded-2xl border-2 border-stone-300 px-4 text-base font-bold text-stone-950"
          />
          <button
            type="submit"
            className="min-h-[50px] rounded-2xl bg-[#b45309] px-6 font-extrabold text-white hover:bg-[#92400e]"
          >
            {text.qrScanner.goBtn}
          </button>
        </form>
      </div>
    </div>
  )
}
