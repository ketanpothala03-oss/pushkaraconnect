import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { ArrowLeft, ArrowRight, Camera, Mic, MicOff, Send, AlertTriangle, Volume2 } from 'lucide-react'
import { useAppState } from '../../hooks/useAppState'
import { useVoiceInput } from '../../hooks/useVoiceInput'
import { CategoryPictureGrid } from '../../components/reporting/CategoryPictureGrid'
import { FacilitySelector } from '../../components/reporting/FacilitySelector'
import { TrackingReceipt } from '../../components/reporting/TrackingReceipt'
import { compressImageToDataUrl } from '../../utils/imageCompress'
import { getCategoryCopy } from '../../utils/i18n'
import { suggestRoutingForCategory } from '../../utils/routingRules'

export function ReportIncidentPage() {
  const [searchParams] = useSearchParams()
  const {
    text,
    language,
    resolvedGhat,
    activeQr,
    submitIncidentOnline,
    offlineQueue,
    screenReader,
    readCurrentScreen,
  } = useAppState()

  const preCategory = searchParams.get('category') || ''
  const preFacilityId = searchParams.get('facilityId')

  const [step, setStep] = useState(preCategory ? 2 : 1)
  const [selectedCategory, setSelectedCategory] = useState(preCategory)
  const [selectedFacility, setSelectedFacility] = useState(() => {
    if (preFacilityId) {
      return resolvedGhat.facilities.find((f) => f.id === preFacilityId) || null
    }
    return resolvedGhat.matchedFacility || null
  })
  const [description, setDescription] = useState('')
  const [photoDataUrl, setPhotoDataUrl] = useState(null)
  const [photoError, setPhotoError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [submittedIncident, setSubmittedIncident] = useState(null)
  const [queuedNotice, setQueuedNotice] = useState(false)

  const voiceInput = useVoiceInput(language, (transcript) => {
    setDescription((prev) => (prev ? `${prev} ${transcript}` : transcript))
  })

  useEffect(() => {
    if (screenReader.autoReadScreen) {
      readCurrentScreen('report')
    }
  }, [screenReader.autoReadScreen, readCurrentScreen])

  // Save local draft automatically (Section 16)
  useEffect(() => {
    offlineQueue.saveDraft({
      selectedCategory,
      facilityId: selectedFacility?.id || null,
      description,
    })
  }, [selectedCategory, selectedFacility, description, offlineQueue])

  const handlePhotoChange = async (event) => {
    const file = event.target.files?.[0]
    if (!file) return
    setPhotoError('')
    try {
      const compressed = await compressImageToDataUrl(file)
      setPhotoDataUrl(compressed)
    } catch (err) {
      setPhotoError(err.message || 'Could not process image.')
    }
  }

  const routingPreview = suggestRoutingForCategory(selectedCategory)
  const categoryCopy = getCategoryCopy(selectedCategory, language)

  const handleSubmit = (event) => {
    event.preventDefault()
    if (!selectedCategory) return
    setSubmitting(true)

    const zone =
      resolvedGhat.ghat.zones.find((z) => z.zoneCode === selectedFacility?.zoneCode) ||
      resolvedGhat.ghat.zones[0]

    const payload = {
      ghatCode: resolvedGhat.ghat.ghatCode,
      ghatName: resolvedGhat.ghat.name,
      districtName: resolvedGhat.ghat.districtName,
      zoneCode: zone?.zoneCode || 'ZA',
      zoneName: zone?.name || 'Zone A',
      facilityCode: selectedFacility?.facilityCode || null,
      facilityName: selectedFacility?.facilityName || 'General Ghat Area',
      latitude: selectedFacility?.latitude || resolvedGhat.ghat.latitude,
      longitude: selectedFacility?.longitude || resolvedGhat.ghat.longitude,
      category: selectedCategory,
      description: description.trim(),
      photographUrl: photoDataUrl,
      sourceQr: activeQr,
    }

    if (!offlineQueue.isOnline) {
      offlineQueue.enqueueOfflineReport(payload)
      offlineQueue.clearDraft()
      setQueuedNotice(true)
      setSubmitting(false)
      return
    }

    const created = submitIncidentOnline(payload)
    offlineQueue.clearDraft()
    setSubmittedIncident(created)
    setSubmitting(false)
    screenReader.speak(
      `Report sent successfully. Your tracking code is ${created.trackingToken}.`,
    )
  }

  const resetForm = () => {
    setSubmittedIncident(null)
    setQueuedNotice(false)
    setSelectedCategory('')
    setDescription('')
    setPhotoDataUrl(null)
    setStep(1)
  }

  if (submittedIncident) {
    return <TrackingReceipt incident={submittedIncident} onReportAnother={resetForm} />
  }

  if (queuedNotice) {
    return (
      <div className="rounded-3xl border-4 border-amber-500 bg-amber-50 p-6 space-y-4">
        <div className="flex items-start gap-3">
          <AlertTriangle className="h-8 w-8 shrink-0 text-amber-700" />
          <div>
            <h2 className="text-2xl font-black text-amber-950">
              Saved on Your Phone (Offline)
            </h2>
            <p className="mt-1 text-base font-medium text-amber-900">
              {routingPreview.isEmergency
                ? text.offlineEmergencyWarning
                : text.offlineWarning}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={resetForm}
          className="min-h-[48px] rounded-2xl bg-amber-800 px-6 py-3 font-extrabold text-white"
        >
          Back to Help Form
        </button>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Stepper Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border-2 border-stone-200 bg-white p-4">
        <div className="flex items-center gap-2 sm:gap-3">
          {[1, 2, 3].map((num) => (
            <button
              key={num}
              type="button"
              disabled={num > 1 && !selectedCategory}
              onClick={() => setStep(num)}
              className={`flex h-11 min-w-[44px] items-center justify-center rounded-2xl px-3 font-black transition ${
                step === num
                  ? 'bg-orange-700 text-white shadow-sm'
                  : step > num
                    ? 'bg-emerald-100 text-emerald-900'
                    : 'bg-stone-100 text-stone-500'
              }`}
            >
              {num}
            </button>
          ))}
          <span className="ml-1 text-base sm:text-lg font-extrabold text-stone-950">
            {step === 1 ? text.steps.step1 : step === 2 ? text.steps.step2 : text.steps.step3}
          </span>
        </div>

        <button
          type="button"
          onClick={() => readCurrentScreen('report')}
          className="flex min-h-[44px] items-center gap-1.5 rounded-xl bg-teal-700 px-3.5 py-2 text-sm font-bold text-white hover:bg-teal-800"
        >
          <Volume2 className="h-4 w-4" />
          <span>{text.listenScreen}</span>
        </button>
      </div>

      {/* Step 1: Select Problem Picture */}
      {step === 1 && (
        <div className="space-y-4">
          <CategoryPictureGrid
            selectedCategory={selectedCategory}
            onSelect={(catId) => {
              setSelectedCategory(catId)
              setStep(2)
            }}
          />
        </div>
      )}

      {/* Step 2: Select Ghat Location / Facility */}
      {step === 2 && (
        <div className="space-y-4">
          <FacilitySelector
            ghat={resolvedGhat.ghat}
            facilities={resolvedGhat.facilities}
            selectedFacilityId={selectedFacility ? selectedFacility.id : null}
            onSelectFacility={(facility) => setSelectedFacility(facility)}
          />

          <div className="flex flex-wrap justify-between gap-3 pt-2">
            <button
              type="button"
              onClick={() => setStep(1)}
              className="flex min-h-[54px] items-center gap-2 rounded-2xl border-2 border-stone-300 bg-white px-6 py-3 text-base font-extrabold text-stone-900 hover:bg-stone-100"
            >
              <ArrowLeft className="h-5 w-5" />
              {text.form.backBtn}
            </button>
            <button
              type="button"
              onClick={() => setStep(3)}
              className="flex min-h-[54px] items-center gap-2 rounded-2xl bg-orange-700 px-8 py-3 text-base font-extrabold text-white shadow-sm hover:bg-orange-800"
            >
              {text.form.nextBtn}
              <ArrowRight className="h-5 w-5" />
            </button>
          </div>
        </div>
      )}

      {/* Step 3: Speak / Type Details + Photo + Send */}
      {step === 3 && (
        <form onSubmit={handleSubmit} className="space-y-5 rounded-3xl border-2 border-stone-200 bg-white p-5 sm:p-6">
          {/* Selected Summary */}
          <div className="rounded-2xl border border-orange-200 bg-orange-50 p-4">
            <div className="text-xs font-extrabold uppercase text-orange-800">
              Selected Problem & Place
            </div>
            <div className="mt-1 text-lg font-black text-stone-950">{categoryCopy.title}</div>
            <div className="text-sm font-bold text-stone-700">
              {resolvedGhat.ghat.name} ({resolvedGhat.ghat.ghatCode}) •{' '}
              {selectedFacility ? selectedFacility.facilityName : 'General Ghat Area'}
            </div>
          </div>

          {routingPreview.isEmergency && (
            <div className="rounded-2xl border-2 border-red-400 bg-red-50 p-4 text-sm font-bold text-red-950">
              {text.emergencyBanner}{' '}
              <a href="tel:112" className="underline font-black">
                {text.call112}
              </a>
            </div>
          )}

          {/* Voice Dictation + Description */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label htmlFor="report-desc" className="text-base font-extrabold text-stone-900">
                {text.form.describeLabel}
              </label>

              {voiceInput.supported && (
                <button
                  type="button"
                  onClick={
                    voiceInput.isListening ? voiceInput.stopListening : voiceInput.startListening
                  }
                  className={`flex min-h-[48px] items-center gap-2 rounded-2xl px-4 py-2 text-sm font-extrabold text-white transition ${
                    voiceInput.isListening
                      ? 'bg-red-600 animate-pulse'
                      : 'bg-teal-700 hover:bg-teal-800'
                  }`}
                >
                  {voiceInput.isListening ? (
                    <>
                      <MicOff className="h-5 w-5" />
                      <span>{text.form.listeningNow}</span>
                    </>
                  ) : (
                    <>
                      <Mic className="h-5 w-5" />
                      <span>{text.form.speakProblem}</span>
                    </>
                  )}
                </button>
              )}
            </div>

            {voiceInput.error && (
              <div className="text-sm font-bold text-red-700">{voiceInput.error}</div>
            )}

            <textarea
              id="report-desc"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={text.form.describePlaceholder}
              className="w-full rounded-2xl border-2 border-stone-300 p-4 text-base font-medium text-stone-950 focus:border-orange-600"
            />
          </div>

          {/* Photo Attachment */}
          <div className="space-y-2">
            <div className="text-base font-extrabold text-stone-900">{text.form.photoLabel}</div>
            <label className="flex min-h-[64px] cursor-pointer items-center justify-center gap-3 rounded-2xl border-2 border-dashed border-stone-400 bg-stone-50 p-4 text-base font-bold text-stone-800 hover:border-orange-600 hover:bg-orange-50">
              <Camera className="h-6 w-6 text-orange-700" />
              <span>{text.form.photoHint}</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                capture="environment"
                onChange={handlePhotoChange}
                className="sr-only"
              />
            </label>
            {photoError && <p className="text-sm font-bold text-red-700">{photoError}</p>}
            {photoDataUrl && (
              <div className="flex items-center gap-3">
                <img
                  src={photoDataUrl}
                  alt="Preview"
                  className="h-24 w-24 rounded-2xl border-2 border-stone-300 object-cover"
                />
                <button
                  type="button"
                  onClick={() => setPhotoDataUrl(null)}
                  className="rounded-xl border border-stone-300 px-3 py-2 text-xs font-bold text-stone-700"
                >
                  Remove Photo
                </button>
              </div>
            )}
          </div>

          {/* Submit Buttons */}
          <div className="flex flex-wrap justify-between gap-3 pt-2">
            <button
              type="button"
              onClick={() => setStep(2)}
              className="flex min-h-[54px] items-center gap-2 rounded-2xl border-2 border-stone-300 bg-white px-6 py-3 text-base font-extrabold text-stone-900"
            >
              <ArrowLeft className="h-5 w-5" />
              {text.form.backBtn}
            </button>

            <button
              type="submit"
              disabled={submitting}
              className="flex min-h-[56px] flex-1 sm:flex-initial items-center justify-center gap-2 rounded-2xl bg-emerald-700 px-8 py-3 text-lg font-black text-white shadow-md hover:bg-emerald-800"
            >
              <Send className="h-5 w-5" />
              <span>{submitting ? text.form.sendingBtn : text.form.submitBtn}</span>
            </button>
          </div>
        </form>
      )}
    </div>
  )
}
