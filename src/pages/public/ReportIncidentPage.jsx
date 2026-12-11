import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import {
  Camera,
  CheckCircle2,
  MapPin,
  Mic,
  MicOff,
  QrCode,
  Send,
  ShieldCheck,
  Sparkles,
  UserCheck,
  Volume2,
} from 'lucide-react'
import { AI_MODEL_ID, triageIncidentWithAi } from '../../services/aiAssistService'
import { useAppState } from '../../hooks/useAppState'
import { useVoiceInput } from '../../hooks/useVoiceInput'
import { CategoryPictureGrid } from '../../components/reporting/CategoryPictureGrid'
import { FacilitySelector } from '../../components/reporting/FacilitySelector'
import { TrackingReceipt } from '../../components/reporting/TrackingReceipt'
import { compressImageToDataUrl } from '../../utils/imageCompress'
import { getCategoryCopy } from '../../utils/i18n'
import { suggestRoutingForCategory } from '../../utils/routingRules'
import { classifyLifeSafetySignal } from '../../utils/workSegregation'
import {
  listDistricts,
  listFeaturedGhats,
  validateAndResolveQr,
} from '../../services/facilityService'

export function ReportIncidentPage({
  overrideValidation = null,
  overrideLocation = '',
  overrideGhatCode = '',
  embedded = false,
}) {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const {
    text,
    language,
    resolvedGhat,
    activeQr,
    setActiveQr,
    submitIncidentOnline,
    offlineQueue,
    screenReader,
    readCurrentScreen,
  } = useAppState()

  const locationParam = overrideLocation || searchParams.get('location') || ''
  const ghatParam = overrideGhatCode || searchParams.get('ghat') || ''
  const manualModeParam = searchParams.get('manual') === '1'
  const preCategory = searchParams.get('category') || ''
  const preFacilityId = searchParams.get('facilityId')

  useEffect(() => {
    if (ghatParam) {
      setActiveQr(ghatParam.toUpperCase())
    }
  }, [ghatParam, setActiveQr])

  const effectiveResolution =
    overrideValidation ||
    (ghatParam ? validateAndResolveQr(ghatParam) : null) ||
    resolvedGhat

  const [manualDistrict, setManualDistrict] = useState(
    () => effectiveResolution.ghat?.districtName || listDistricts()[0].name,
  )
  const [manualGhatCode, setManualGhatCode] = useState(
    () => effectiveResolution.ghat?.ghatCode || 'GH-001',
  )
  const [showManualPicker, setShowManualPicker] = useState(manualModeParam)

  const activeGhatResolution = showManualPicker
    ? validateAndResolveQr(manualGhatCode)
    : effectiveResolution

  const [selectedCategory, setSelectedCategory] = useState(preCategory)
  const [selectedFacilityId, setSelectedFacilityId] = useState(() => {
    if (preFacilityId) return preFacilityId
    return activeGhatResolution.matchedFacility?.id || null
  })
  const [locationConfirmed, setLocationConfirmed] = useState(true)
  const [showSpotPicker, setShowSpotPicker] = useState(false)

  // Role 2: Volunteer Assisted Reporting + Consent (Sections 7 & 14)
  const [submittedByRole, setSubmittedByRole] = useState('PILGRIM')
  const [volunteerName, setVolunteerName] = useState('')
  const [pilgrimConsentConfirmed, setPilgrimConsentConfirmed] = useState(false)

  const [description, setDescription] = useState('')
  const [photoDataUrl, setPhotoDataUrl] = useState(null)
  const [photoStatus, setPhotoStatus] = useState('')
  const [photoError, setPhotoError] = useState('')
  const [aiTriaging, setAiTriaging] = useState(false)
  const [aiSuggestion, setAiSuggestion] = useState(null)
  const [formError, setFormError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [submittedIncident, setSubmittedIncident] = useState(null)
  const [queuedNotice, setQueuedNotice] = useState(false)

  const voiceInput = useVoiceInput(language, (transcript) => {
    setDescription((prev) => (prev ? `${prev} ${transcript}` : transcript))
  })

  useEffect(() => {
    if (activeGhatResolution.matchedFacility) {
      setSelectedFacilityId(activeGhatResolution.matchedFacility.id)
    }
  }, [activeGhatResolution.matchedFacility])

  useEffect(() => {
    offlineQueue.saveDraft({
      selectedCategory,
      facilityId: selectedFacilityId || null,
      locationParam,
      description,
    })
  }, [selectedCategory, selectedFacilityId, locationParam, description, offlineQueue])

  const selectedFacility =
    activeGhatResolution.facilities.find((f) => f.id === selectedFacilityId) ||
    activeGhatResolution.matchedFacility ||
    null

  const handlePhotoChange = async (event) => {
    const file = event.target.files?.[0]
    if (!file) return
    setPhotoError('')
    setPhotoStatus(text.uploadingPhoto)
    try {
      const compressed = await compressImageToDataUrl(file)
      setPhotoDataUrl(compressed)
      setPhotoStatus(text.photoReady)
    } catch (err) {
      setPhotoStatus('')
      setPhotoError(err.message || 'Could not process image.')
    }
  }

  const routingPreview = suggestRoutingForCategory(selectedCategory || 'infrastructure-repair')
  const categoryCopy = selectedCategory
    ? getCategoryCopy(selectedCategory, language)
    : null

  const hierarchyDistrict = showManualPicker
    ? manualDistrict
    : activeGhatResolution.hierarchy?.district || activeGhatResolution.ghat?.districtName
  const hierarchyGhat = activeGhatResolution.ghat
  const hierarchyZone =
    activeGhatResolution.ghat?.zones.find((z) => z.zoneCode === selectedFacility?.zoneCode) ||
    activeGhatResolution.ghat?.zones[0]
  const hierarchyPoint =
    locationParam ||
    selectedFacility?.facilityName ||
    activeGhatResolution.hierarchy?.reportingPoint ||
    text.generalGhatArea

  const handleSmartSuggest = async () => {
    if (!description.trim() && !photoDataUrl) return
    setAiTriaging(true)
    const res = await triageIncidentWithAi({
      description,
      imageDataUrl: photoDataUrl || '',
      language,
      ghatContext: {
        ghatCode: activeGhatResolution.ghat?.ghatCode,
        ghatName: activeGhatResolution.ghat?.name,
      },
    })
    setAiTriaging(false)
    if (res?.triage?.categoryId) {
      setSelectedCategory(res.triage.categoryId)
      setFormError('')
      setAiSuggestion(res)
      if (screenReader.speakOnTap && res.triage.reason) {
        screenReader.speak(res.triage.reason)
      }
    }
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    if (!locationConfirmed) {
      setFormError(text.confirmLocationError)
      screenReader.speak(text.confirmLocationError, {
        audioKey: 'confirm_location_error',
      })
      return
    }
    if (submittedByRole === 'VOLUNTEER' && !pilgrimConsentConfirmed) {
      setFormError(text.volunteer.consentError)
      screenReader.speak(text.volunteer.consentError, {
        audioKey: 'volunteer_consent_error',
      })
      return
    }
    if (!selectedCategory && !description.trim()) {
      setFormError(text.spokenMessages.emptyFormError)
      screenReader.speak(text.spokenMessages.emptyFormError, {
        audioKey: 'empty_form_error',
      })
      return
    }
    setFormError('')
    setSubmitting(true)

    const baseCategory = selectedCategory || 'infrastructure-repair'
    const safety = classifyLifeSafetySignal({
      category: baseCategory,
      description: description.trim(),
    })
    let effectiveCategory = baseCategory
    if (!selectedCategory) {
      if (safety.isMissingChild) effectiveCategory = 'accessibility-help'
      else if (safety.isMedicalEmergency) effectiveCategory = 'medical-emergency'
    }
    const autoPriority =
      safety.isLifeSafety || aiSuggestion?.triage?.priority === 'CRITICAL'
        ? 'CRITICAL'
        : aiSuggestion?.triage?.priority || undefined

    const payload = {
      ghatCode: hierarchyGhat.ghatCode,
      ghatName: hierarchyGhat.name,
      districtName: hierarchyDistrict,
      zoneCode: hierarchyZone?.zoneCode || 'ZA',
      zoneName: hierarchyZone?.name || 'Zone A',
      facilityCode: selectedFacility?.facilityCode || null,
      facilityName: hierarchyPoint,
      qrIdentifier: activeGhatResolution.hierarchy?.qrIdentifier || activeQr,
      latitude: selectedFacility?.latitude || hierarchyGhat.latitude,
      longitude: selectedFacility?.longitude || hierarchyGhat.longitude,
      category: effectiveCategory,
      priority: autoPriority,
      description: description.trim(),
      photographUrl: photoDataUrl,
      sourceQr: locationParam
        ? `QR Location: ${locationParam}`
        : activeGhatResolution.hierarchy?.qrIdentifier || activeQr,
      submittedByRole,
      volunteerName,
      pilgrimConsentConfirmed,
    }

    if (!offlineQueue.isOnline) {
      offlineQueue.enqueueOfflineReport(payload)
      offlineQueue.clearDraft()
      setQueuedNotice(true)
      setSubmitting(false)
      return
    }

    try {
      const created = await submitIncidentOnline(payload)
      offlineQueue.clearDraft()
      setSubmittedIncident(created)
      screenReader.speak(text.spokenMessages.reportSubmitted, {
        audioKey: 'report_submitted',
        fallbackAudioKey: 'report_submitted',
      })
    } catch {
      offlineQueue.enqueueOfflineReport(payload)
      offlineQueue.clearDraft()
      setQueuedNotice(true)
    } finally {
      setSubmitting(false)
    }
  }

  const resetForm = () => {
    setSubmittedIncident(null)
    setQueuedNotice(false)
    setSelectedCategory('')
    setSelectedFacilityId(null)
    setDescription('')
    setPhotoDataUrl(null)
    setPhotoStatus('')
    setFormError('')
    setPilgrimConsentConfirmed(false)
    if (locationParam && !embedded) {
      navigate('/report', { replace: true })
    }
  }

  if (submittedIncident) {
    return <TrackingReceipt incident={submittedIncident} onReportAnother={resetForm} />
  }

  if (queuedNotice) {
    return (
      <div className="rounded-3xl border-4 border-amber-500 bg-amber-50 p-6 space-y-4">
        <h2 className="text-2xl font-black text-amber-950">
          {text.offlineSavedTitle}
        </h2>
        <p className="text-base font-medium text-amber-900">
          {routingPreview.isEmergency
            ? text.offlineEmergencyWarning
            : text.offlineWarning}
        </p>
        <button
          type="button"
          onClick={resetForm}
          className="min-h-[48px] rounded-2xl bg-amber-800 px-6 py-3 font-extrabold text-white"
        >
          {text.form.backBtn}
        </button>
      </div>
    )
  }

  const districts = listDistricts()
  const featuredGhats = listFeaturedGhats()

  return (
    <form onSubmit={handleSubmit} className="mx-auto max-w-4xl space-y-5">
      {/* 4-Level Geographical Hierarchy Card (Section 4) */}
      <div className="space-y-4 rounded-3xl border-2 border-teal-300 bg-white p-4 sm:p-6 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-orange-100 text-orange-800 shrink-0">
              <MapPin className="h-6 w-6" />
            </div>
            <div>
              <div className="inline-flex items-center gap-1.5 rounded-full bg-teal-100 px-2.5 py-0.5 text-[11px] font-black uppercase text-teal-900">
                <span>{text.hierarchy.demoLabel}</span>
                {activeGhatResolution.hierarchy?.qrIdentifier && (
                  <span>• {activeGhatResolution.hierarchy.qrIdentifier}</span>
                )}
              </div>
              <h1 className="mt-1 text-xl sm:text-2xl font-black text-stone-950">
                {hierarchyPoint}
              </h1>
              <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1 text-xs sm:text-sm font-bold text-stone-700">
                <span>
                  <strong className="text-teal-900">{text.hierarchy.district}:</strong> {hierarchyDistrict}
                </span>
                <span>→</span>
                <span>
                  <strong className="text-teal-900">{text.hierarchy.ghat}:</strong> {hierarchyGhat.ghatCode} ({hierarchyGhat.name})
                </span>
                <span>→</span>
                <span>
                  <strong className="text-teal-900">{text.hierarchy.zone}:</strong> {hierarchyZone?.name}
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() =>
                readCurrentScreen('report', locationParam ? `Location: ${locationParam}` : '')
              }
              className="flex min-h-[46px] items-center gap-1.5 rounded-2xl bg-[#0f5e59] px-4 py-2 text-sm font-bold text-white hover:bg-[#0b4743]"
            >
              <Volume2 className="h-4 w-4" />
              <span>{text.listenScreen}</span>
            </button>

            {!embedded && (
              <Link
                to="/scan"
                className="flex min-h-[46px] items-center gap-1.5 rounded-2xl border-2 border-stone-300 bg-stone-50 px-4 py-2 text-sm font-extrabold text-stone-800 hover:bg-stone-100"
              >
                <QrCode className="h-4 w-4 text-orange-700" />
                <span>{text.scanAnotherQr}</span>
              </Link>
            )}
          </div>
        </div>

        {/* Manual District -> Ghat Fallback Switch */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-teal-200 bg-teal-50/70 p-3">
          <label className="flex cursor-pointer items-center gap-2.5 text-sm sm:text-base font-extrabold text-teal-950">
            <input
              type="checkbox"
              checked={locationConfirmed}
              onChange={(e) => {
                setLocationConfirmed(e.target.checked)
                setFormError('')
              }}
              className="h-5 w-5 accent-teal-700"
            />
            <span>{text.confirmLocationLabel}</span>
          </label>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setShowManualPicker((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400 bg-amber-50 px-3 py-1.5 text-xs font-extrabold text-amber-950 hover:bg-amber-100"
            >
              <MapPin className="h-3.5 w-3.5" />
              <span>{showManualPicker ? text.form.backBtn : text.hierarchy.manualModeTitle}</span>
            </button>

            {!locationParam && (
              <button
                type="button"
                onClick={() => setShowSpotPicker((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-teal-400 bg-white px-3 py-1.5 text-xs font-extrabold text-teal-900 hover:bg-teal-100"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>{showSpotPicker ? text.form.backBtn : text.exactPlaceOptional}</span>
              </button>
            )}
          </div>
        </div>

        {/* Manual District -> Ghat Visual Selector (QR Fallback) */}
        {showManualPicker && (
          <div className="space-y-3 rounded-2xl border-2 border-amber-300 bg-amber-50/50 p-4">
            <div className="text-xs font-extrabold uppercase text-amber-900">
              {text.hierarchy.manualModeHint}
            </div>
            <div className="flex flex-wrap gap-2">
              {districts.slice(0, 3).map((d) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => setManualDistrict(d.name)}
                  className={`rounded-xl border-2 px-3 py-1.5 text-xs font-extrabold ${
                    manualDistrict === d.name
                      ? 'border-teal-700 bg-teal-700 text-white'
                      : 'border-stone-300 bg-white text-stone-800'
                  }`}
                >
                  {d.name}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap gap-2">
              {featuredGhats.slice(0, 6).map((g) => (
                <button
                  key={g.ghatCode}
                  type="button"
                  onClick={() => {
                    setManualGhatCode(g.ghatCode)
                    setActiveQr(g.ghatCode)
                    setSelectedFacilityId(null)
                  }}
                  className={`rounded-xl border-2 px-3 py-1.5 text-xs font-extrabold ${
                    manualGhatCode === g.ghatCode
                      ? 'border-[#b45309] bg-[#b45309] text-white'
                      : 'border-stone-300 bg-white text-stone-800'
                  }`}
                >
                  {g.ghatCode} • {g.name}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Visual Facility Cards */}
        {!locationParam && showSpotPicker && (
          <div className="border-t border-stone-200 pt-4">
            <FacilitySelector
              ghat={hierarchyGhat}
              facilities={activeGhatResolution.facilities}
              selectedFacilityId={selectedFacilityId}
              onSelectFacility={(facility) => {
                setSelectedFacilityId(facility ? facility.id : null)
                setShowSpotPicker(false)
              }}
            />
          </div>
        )}
      </div>

      {/* Role 1 vs Role 2: Pilgrim Self-Report or Volunteer Assisted Report with Consent */}
      <section className="space-y-3 rounded-3xl border-2 border-stone-200 bg-white p-4 sm:p-5">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => setSubmittedByRole('PILGRIM')}
            className={`flex items-center gap-3 rounded-2xl border-2 p-3.5 text-left transition ${
              submittedByRole === 'PILGRIM'
                ? 'border-[#0f5e59] bg-teal-50 ring-2 ring-teal-200'
                : 'border-stone-200 bg-stone-50 hover:bg-stone-100'
            }`}
          >
            <UserCheck className="h-6 w-6 text-[#0f5e59] shrink-0" />
            <div>
              <div className="text-sm sm:text-base font-black text-stone-950">
                {text.volunteer.selfLabel}
              </div>
              <div className="text-xs font-medium text-stone-700">
                {text.volunteer.selfHint}
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setSubmittedByRole('VOLUNTEER')}
            className={`flex items-center gap-3 rounded-2xl border-2 p-3.5 text-left transition ${
              submittedByRole === 'VOLUNTEER'
                ? 'border-[#b45309] bg-amber-50 ring-2 ring-amber-200'
                : 'border-stone-200 bg-stone-50 hover:bg-stone-100'
            }`}
          >
            <ShieldCheck className="h-6 w-6 text-[#b45309] shrink-0" />
            <div>
              <div className="text-sm sm:text-base font-black text-stone-950">
                {text.volunteer.helperLabel}
              </div>
              <div className="text-xs font-medium text-stone-700">
                {text.volunteer.helperHint}
              </div>
            </div>
          </button>
        </div>

        {submittedByRole === 'VOLUNTEER' && (
          <div className="space-y-3 rounded-2xl border-2 border-amber-300 bg-amber-50/70 p-4">
            <input
              type="text"
              value={volunteerName}
              onChange={(e) => setVolunteerName(e.target.value)}
              placeholder={text.volunteer.namePlaceholder}
              className="min-h-[46px] w-full rounded-xl border-2 border-stone-300 bg-white px-3.5 text-sm font-bold text-stone-950"
            />
            <label className="flex cursor-pointer items-start gap-2.5 text-sm font-extrabold text-amber-950">
              <input
                type="checkbox"
                checked={pilgrimConsentConfirmed}
                onChange={(e) => {
                  setPilgrimConsentConfirmed(e.target.checked)
                  setFormError('')
                }}
                className="mt-0.5 h-5 w-5 shrink-0 accent-[#b45309]"
              />
              <span>{text.volunteer.consentLabel}</span>
            </label>
          </div>
        )}
      </section>

      {/* 1. Problem Description & Voice + Photo */}
      <section className="space-y-4 rounded-3xl border-2 border-orange-300 bg-white p-5 sm:p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label htmlFor="report-desc" className="text-lg sm:text-xl font-black text-stone-950">
            1. {text.form.describeLabel}
          </label>

          {voiceInput.supported && (
            <button
              type="button"
              onClick={
                voiceInput.isListening ? voiceInput.stopListening : voiceInput.startListening
              }
              className={`flex min-h-[50px] items-center gap-2 rounded-2xl px-5 py-2.5 text-sm sm:text-base font-extrabold text-white transition ${
                voiceInput.isListening
                  ? 'bg-red-600 animate-pulse'
                  : 'bg-[#0f5e59] hover:bg-[#0b4743]'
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
          className="w-full rounded-2xl border-2 border-stone-300 p-4 text-lg font-medium text-stone-950 focus:border-orange-600"
        />

        <label className="flex min-h-[54px] cursor-pointer items-center justify-center gap-2.5 rounded-2xl border-2 border-dashed border-stone-400 bg-stone-50 px-4 py-3 text-sm sm:text-base font-bold text-stone-800 hover:border-orange-600 hover:bg-orange-50">
          <Camera className="h-5 w-5 text-orange-700 shrink-0" />
          <span>{photoDataUrl ? text.photoAddedChange : text.form.photoHint}</span>
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            capture="environment"
            onChange={handlePhotoChange}
            className="sr-only"
          />
        </label>

        {photoStatus && (
          <div className="text-xs font-extrabold text-teal-800">{photoStatus}</div>
        )}
        {photoError && <p className="text-sm font-bold text-red-700">{photoError}</p>}

        {/* Smart AI Category Triage (meta/muse-ember-1.1:free) */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-teal-200 bg-teal-50/70 p-3">
          <div className="text-xs font-bold text-teal-950">
            <span className="font-black">
              {language === 'te'
                ? 'స్మార్ట్ సమస్య గుర్తింపు'
                : language === 'hi'
                  ? 'स्मार्ट श्रेणी सुझाव'
                  : 'Smart Category Helper'}
            </span>{' '}
            <span className="rounded bg-white px-1.5 py-0.5 text-[10px] font-black text-teal-900 border border-teal-200">
              {AI_MODEL_ID}
            </span>
          </div>
          <button
            type="button"
            disabled={aiTriaging || (!description.trim() && !photoDataUrl)}
            onClick={handleSmartSuggest}
            className="flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#0f5e59] px-3.5 py-1.5 text-xs font-extrabold text-white hover:bg-[#0b4743] disabled:opacity-45"
          >
            <Sparkles className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
            <span>
              {aiTriaging
                ? '...'
                : language === 'te'
                  ? 'సమస్య ఎంచుకోండి'
                  : language === 'hi'
                    ? 'श्रेणी चुनें'
                    : 'Smart Pick Category'}
            </span>
          </button>
        </div>

        {aiSuggestion?.triage && (
          <div className="rounded-2xl border-2 border-emerald-300 bg-emerald-50 px-4 py-2.5 text-xs sm:text-sm font-bold text-emerald-950">
            <span className="mr-2 rounded bg-emerald-700 px-2 py-0.5 text-[10px] font-black uppercase text-white">
              {aiSuggestion.triage.priority}
            </span>
            {aiSuggestion.triage.reason}
          </div>
        )}
        {photoDataUrl && (
          <div className="flex items-center gap-3">
            <img
              src={photoDataUrl}
              alt="Preview"
              className="h-20 w-20 rounded-2xl border-2 border-stone-300 object-cover"
            />
            <button
              type="button"
              onClick={() => {
                setPhotoDataUrl(null)
                setPhotoStatus('')
              }}
              className="rounded-xl border border-stone-300 px-3 py-1.5 text-xs font-bold text-stone-700"
            >
              {text.removePhoto}
            </button>
          </div>
        )}
      </section>

      {/* 2. Picture Problem Category Grid */}
      <section className="space-y-3 rounded-3xl border-2 border-stone-200 bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg sm:text-xl font-black text-stone-950">
            2. {text.steps.step1}
          </h2>
          {categoryCopy && (
            <span className="rounded-full bg-orange-100 px-3 py-1 text-sm font-extrabold text-orange-950">
              {text.selectedPrefix}: {categoryCopy.title}
            </span>
          )}
        </div>

        <CategoryPictureGrid
          selectedCategory={selectedCategory}
          onSelect={(catId) => {
            setSelectedCategory(catId)
            setFormError('')
          }}
        />
      </section>

      {selectedCategory && routingPreview.isEmergency && (
        <div className="rounded-2xl border-2 border-red-400 bg-red-50 p-4 text-sm font-bold text-red-950">
          {text.emergencyBanner}{' '}
          <a href="tel:112" className="underline font-black">
            {text.call112}
          </a>
        </div>
      )}

      {formError && (
        <div className="rounded-2xl border-2 border-red-400 bg-red-50 p-3 text-center text-base font-extrabold text-red-900">
          {formError}
        </div>
      )}

      <button
        type="submit"
        disabled={submitting}
        className="flex min-h-[64px] w-full items-center justify-center gap-3 rounded-3xl bg-emerald-700 px-8 py-4 text-xl font-black text-white shadow-lg transition hover:bg-emerald-800 active:scale-[0.99]"
      >
        <Send className="h-6 w-6" />
        <span>{submitting ? text.form.sendingBtn : text.form.submitBtn}</span>
      </button>
    </form>
  )
}
