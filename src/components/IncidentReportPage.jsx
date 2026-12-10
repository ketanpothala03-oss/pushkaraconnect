import { useEffect, useRef, useState } from 'react'
import godavariSunriseImg from '../assets/godavari-sunrise.jpg'
import {
  CATEGORY_DEFINITIONS,
  GHAT_DIRECTORY,
  SUPPORTED_LANGUAGES,
  TRANSLATIONS,
  parseGhatFromLocation,
  resolveGhatInfo,
} from '../utils/i18n'
import { validateReportForm } from '../utils/reportValidation'
import CategoryIllustration from './CategoryIllustrations'
import './IncidentReportPage.css'

function formatDuration(seconds) {
  const mins = Math.floor(seconds / 60)
  const secs = seconds % 60
  return `${mins}:${secs.toString().padStart(2, '0')}`
}

function IncidentReportPage({ qrGhatId = '', onReturnHome }) {
  const [screen, setScreen] = useState(1)
  const [language, setLanguage] = useState('en')
  const [selectedCategoryId, setSelectedCategoryId] = useState('')
  const [detectedQrId] = useState(
    () =>
      qrGhatId ||
      parseGhatFromLocation(window.location.search, window.location.hash),
  )
  const [selectedGhatId, setSelectedGhatId] = useState(
    () =>
      qrGhatId ||
      parseGhatFromLocation(window.location.search, window.location.hash),
  )
  const [note, setNote] = useState('')
  const [contactNumber, setContactNumber] = useState('')
  const [photoFile, setPhotoFile] = useState(null)
  const [photoPreviewUrl, setPhotoPreviewUrl] = useState('')

  const [isSpeaking, setIsSpeaking] = useState(false)
  const [speechNotice, setSpeechNotice] = useState('')

  const [isRecording, setIsRecording] = useState(false)
  const [recordingSeconds, setRecordingSeconds] = useState(0)
  const [voiceUrl, setVoiceUrl] = useState('')
  const [voiceDurationSec, setVoiceDurationSec] = useState(0)
  const [voiceNotice, setVoiceNotice] = useState('')

  const [errors, setErrors] = useState({})
  const [submittedReport, setSubmittedReport] = useState(null)

  const fileInputRef = useRef(null)
  const mediaRecorderRef = useRef(null)
  const mediaStreamRef = useRef(null)
  const audioChunksRef = useRef([])
  const recordingTimerRef = useRef(null)
  const recordingSecondsRef = useRef(0)

  const t = TRANSLATIONS[language] || TRANSLATIONS.en
  const activeGhatInfo = resolveGhatInfo(selectedGhatId, language)
  const hasQrLocation = Boolean(detectedQrId)
  const selectedCategory = CATEGORY_DEFINITIONS.find(
    (item) => item.id === selectedCategoryId,
  )

  useEffect(() => {
    return () => {
      if (photoPreviewUrl) {
        URL.revokeObjectURL(photoPreviewUrl)
      }
    }
  }, [photoPreviewUrl])

  useEffect(() => {
    return () => {
      if (voiceUrl) {
        URL.revokeObjectURL(voiceUrl)
      }
    }
  }, [voiceUrl])

  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel()
      }
      if (recordingTimerRef.current) {
        clearInterval(recordingTimerRef.current)
      }
      if (mediaStreamRef.current) {
        mediaStreamRef.current.getTracks().forEach((track) => track.stop())
      }
    }
  }, [])

  function stopSpeech() {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel()
    }
    setIsSpeaking(false)
  }

  function handleLanguageSwitch(nextLang) {
    stopSpeech()
    setSpeechNotice('')
    setVoiceNotice('')
    setLanguage(nextLang)
    if (Object.keys(errors).length > 0) {
      setErrors({})
    }
  }

  function handleToggleSpeak(guideText) {
    if (
      typeof window === 'undefined' ||
      !('speechSynthesis' in window) ||
      typeof window.SpeechSynthesisUtterance === 'undefined'
    ) {
      setSpeechNotice(t.speechUnsupported)
      return
    }

    if (isSpeaking) {
      stopSpeech()
      return
    }

    setSpeechNotice('')
    window.speechSynthesis.cancel()
    const utterance = new window.SpeechSynthesisUtterance(guideText)
    const langMeta = SUPPORTED_LANGUAGES.find((item) => item.code === language)
    utterance.lang = langMeta ? langMeta.speechLang : 'en-IN'
    utterance.rate = 0.94

    const voices = window.speechSynthesis.getVoices?.() || []
    const matchingVoice = voices.find((voice) =>
      voice.lang.toLowerCase().startsWith(language),
    )
    if (matchingVoice) {
      utterance.voice = matchingVoice
    }

    utterance.onend = () => setIsSpeaking(false)
    utterance.onerror = () => setIsSpeaking(false)

    setIsSpeaking(true)
    window.speechSynthesis.speak(utterance)
  }

  function clearError(fieldName) {
    if (!errors[fieldName]) {
      return
    }
    setErrors((prev) => {
      const next = { ...prev }
      delete next[fieldName]
      return next
    })
  }

  function handleSelectCategory(categoryId) {
    stopSpeech()
    setSelectedCategoryId(categoryId)
    clearError('category')
    setScreen(2)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function handleSelectGhat(ghatId) {
    setSelectedGhatId(ghatId)
    clearError('ghatId')
  }

  function handlePhotoChange(event) {
    const file = event.target.files?.[0] || null
    if (photoPreviewUrl) {
      URL.revokeObjectURL(photoPreviewUrl)
    }

    if (!file) {
      setPhotoFile(null)
      setPhotoPreviewUrl('')
      clearError('photo')
      return
    }

    setPhotoFile(file)
    if (file.type.startsWith('image/')) {
      setPhotoPreviewUrl(URL.createObjectURL(file))
    } else {
      setPhotoPreviewUrl('')
    }
    clearError('photo')
  }

  function handleRemovePhoto() {
    if (photoPreviewUrl) {
      URL.revokeObjectURL(photoPreviewUrl)
    }
    setPhotoFile(null)
    setPhotoPreviewUrl('')
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
    clearError('photo')
  }

  async function handleToggleRecording() {
    setVoiceNotice('')

    if (isRecording) {
      if (mediaRecorderRef.current?.state === 'recording') {
        mediaRecorderRef.current.stop()
      }
      if (recordingTimerRef.current) {
        clearInterval(recordingTimerRef.current)
        recordingTimerRef.current = null
      }
      setIsRecording(false)
      return
    }

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof window.MediaRecorder === 'undefined'
    ) {
      setVoiceNotice(t.voiceUnsupported)
      return
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      mediaStreamRef.current = stream
      audioChunksRef.current = []

      const recorder = new window.MediaRecorder(stream)
      mediaRecorderRef.current = recorder

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          audioChunksRef.current.push(event.data)
        }
      }

      recorder.onstop = () => {
        const audioBlob = new Blob(audioChunksRef.current, {
          type: recorder.mimeType || 'audio/webm',
        })
        if (voiceUrl) {
          URL.revokeObjectURL(voiceUrl)
        }
        setVoiceUrl(URL.createObjectURL(audioBlob))
        setVoiceDurationSec(Math.max(1, recordingSecondsRef.current))
        stream.getTracks().forEach((track) => track.stop())
        mediaStreamRef.current = null
      }

      recordingSecondsRef.current = 0
      setRecordingSeconds(0)
      setIsRecording(true)
      recorder.start()

      recordingTimerRef.current = setInterval(() => {
        recordingSecondsRef.current += 1
        setRecordingSeconds(recordingSecondsRef.current)
      }, 1000)
    } catch {
      setVoiceNotice(t.voicePermissionDenied)
      setIsRecording(false)
    }
  }

  function handleRemoveVoice() {
    if (voiceUrl) {
      URL.revokeObjectURL(voiceUrl)
    }
    setVoiceUrl('')
    setVoiceDurationSec(0)
    setRecordingSeconds(0)
    setVoiceNotice('')
  }

  function handleSubmit(event) {
    event.preventDefault()

    const validation = validateReportForm({
      categoryId: selectedCategoryId,
      ghatId: selectedGhatId,
      note,
      contactNumber,
      photoFile,
      lang: language,
    })

    if (!validation.isValid) {
      setErrors(validation.errors)
      if (validation.errors.category) {
        setScreen(1)
      }
      return
    }

    stopSpeech()
    const referenceId = `PC-DEMO-${Math.floor(1000 + Math.random() * 9000)}`
    setSubmittedReport({
      referenceId,
      categoryId: selectedCategoryId,
      ghatId: selectedGhatId,
      photoName: photoFile ? photoFile.name : '',
      hasVoice: Boolean(voiceUrl),
      voiceDurationSec,
      contactNumber: contactNumber.trim(),
      note: note.trim(),
    })
    setErrors({})
    setScreen(3)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function handleResetDemo() {
    stopSpeech()
    handleRemovePhoto()
    handleRemoveVoice()
    setSelectedCategoryId('')
    setSelectedGhatId(detectedQrId)
    setNote('')
    setContactNumber('')
    setErrors({})
    setSubmittedReport(null)
    setScreen(1)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function renderCategoryCardSubLabel(category) {
    if (language === 'te') {
      return category.labels.en
    }
    if (language === 'hi') {
      return `${category.labels.te} • ${category.labels.en}`
    }
    return category.labels.te
  }

  const submittedCategory = submittedReport
    ? CATEGORY_DEFINITIONS.find((c) => c.id === submittedReport.categoryId)
    : null
  const submittedGhat = submittedReport
    ? resolveGhatInfo(submittedReport.ghatId, language)
    : null

  return (
    <section
      className="report-page"
      aria-labelledby="report-heading"
      style={{ backgroundImage: `url(${godavariSunriseImg})` }}
    >
      <div className="container report-shell">
        <div className="report-topbar">
          <button
            type="button"
            className="back-home-btn"
            onClick={() => {
              stopSpeech()
              onReturnHome()
            }}
          >
            <span aria-hidden="true">&larr;</span>
            <span>{t.backHome}</span>
          </button>

          <div
            className="language-switcher"
            role="group"
            aria-label="Language selector"
          >
            {SUPPORTED_LANGUAGES.map((langOption) => (
              <button
                key={langOption.code}
                type="button"
                className={`lang-pill${language === langOption.code ? ' is-active' : ''}`}
                aria-pressed={language === langOption.code}
                onClick={() => handleLanguageSwitch(langOption.code)}
              >
                {langOption.nativeLabel}
              </button>
            ))}
          </div>
        </div>

        {/* 3-Screen Progress Bar */}
        <div className="flow-progress" aria-label="Reporting progress">
          {t.flowSteps.map((stepLabel, index) => {
            const stepNum = index + 1
            const isCurrent = screen === stepNum
            const isCompleted = screen > stepNum
            return (
              <div
                key={stepLabel}
                className={`flow-step-pill${isCurrent ? ' is-current' : ''}${isCompleted ? ' is-completed' : ''}`}
                aria-current={isCurrent ? 'step' : undefined}
              >
                {stepLabel}
              </div>
            )
          })}
        </div>

        {/* SCREEN 1: Language selection + visual incident categories */}
        {screen === 1 && (
          <div>
            <header className="report-intro-glass">
              <h1 id="report-heading" className="report-main-title">
                {t.screen1Title}
              </h1>
              <p className="report-main-subtitle">{t.screen1Subtitle}</p>

              <div className="intro-controls">
                <button
                  type="button"
                  className={`speaker-btn${isSpeaking ? ' is-speaking' : ''}`}
                  onClick={() => handleToggleSpeak(t.spokenGuideScreen1)}
                >
                  <svg
                    width="22"
                    height="22"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                    <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
                    <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
                  </svg>
                  <span>{isSpeaking ? t.stopSpeaking : t.speakInstructions}</span>
                </button>

                {hasQrLocation && activeGhatInfo && (
                  <div className="qr-pill-inline">
                    <svg
                      width="18"
                      height="18"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" />
                      <circle cx="12" cy="10" r="3" />
                    </svg>
                    <span>
                      {activeGhatInfo.displayName} ({activeGhatInfo.id})
                    </span>
                  </div>
                )}
              </div>

              {speechNotice && (
                <p className="inline-feedback" role="status">
                  {speechNotice}
                </p>
              )}
            </header>

            <div className="category-grid">
              {CATEGORY_DEFINITIONS.map((category) => {
                const isSelected = selectedCategoryId === category.id
                return (
                  <button
                    key={category.id}
                    type="button"
                    className={`visual-card${isSelected ? ' is-selected' : ''}`}
                    aria-pressed={isSelected}
                    onClick={() => handleSelectCategory(category.id)}
                  >
                    {isSelected && (
                      <span className="card-check-badge" aria-hidden="true">
                        <svg
                          width="16"
                          height="16"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="3"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <path d="m20 6-11 11-5-5" />
                        </svg>
                      </span>
                    )}
                    <CategoryIllustration categoryId={category.id} />
                    <span className="card-primary-label">
                      {category.labels[language]}
                    </span>
                    <span className="card-secondary-label">
                      {renderCategoryCardSubLabel(category)}
                    </span>
                  </button>
                )
              })}
            </div>
          </div>
        )}

        {/* SCREEN 2: Selected issue, optional photo/voice and submit */}
        {screen === 2 && (
          <form className="screen2-stack" onSubmit={handleSubmit} noValidate>
            <header className="report-intro-glass">
              <h1 id="report-heading" className="report-main-title">
                {t.screen2Title}
              </h1>
              <p className="report-main-subtitle">{t.screen2Subtitle}</p>
              <div className="intro-controls">
                <button
                  type="button"
                  className={`speaker-btn${isSpeaking ? ' is-speaking' : ''}`}
                  onClick={() => handleToggleSpeak(t.spokenGuideScreen2)}
                >
                  <svg
                    width="22"
                    height="22"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                    <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
                    <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
                  </svg>
                  <span>{isSpeaking ? t.stopSpeaking : t.speakInstructions}</span>
                </button>
              </div>
              {speechNotice && (
                <p className="inline-feedback" role="status">
                  {speechNotice}
                </p>
              )}
            </header>

            {/* Selected Issue Summary Card */}
            {selectedCategory && (
              <div className="glass-section-card">
                <div className="selected-issue-card">
                  <div className="selected-issue-left">
                    <CategoryIllustration categoryId={selectedCategory.id} />
                    <div>
                      <span className="selected-kicker">
                        {t.selectedIssueLabel}
                      </span>
                      <strong className="selected-title">
                        {selectedCategory.labels[language]}
                      </strong>
                      <span className="selected-sub">
                        {renderCategoryCardSubLabel(selectedCategory)}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="change-issue-btn"
                    onClick={() => {
                      stopSpeech()
                      setScreen(1)
                    }}
                  >
                    {t.changeIssue}
                  </button>
                </div>
              </div>
            )}

            {/* Godavari Ghat QR Location or Tap-to-Select Fallback */}
            <div className="glass-section-card">
              <h2 className="flow-heading">{t.ghatLabel}</h2>
              {hasQrLocation && activeGhatInfo ? (
                <div className="qr-location-banner">
                  <span className="qr-pin-icon" aria-hidden="true">
                    <svg
                      width="24"
                      height="24"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" />
                      <circle cx="12" cy="10" r="3" />
                    </svg>
                  </span>
                  <div className="qr-location-meta">
                    <span className="qr-location-kicker">
                      {t.qrLocationLabel}
                    </span>
                    <strong className="qr-location-name">
                      {activeGhatInfo.displayName} ({activeGhatInfo.id})
                    </strong>
                    <span className="qr-location-hint">{t.qrLocationHint}</span>
                  </div>
                </div>
              ) : (
                <>
                  <p className="ghat-selector-hint">{t.chooseGhatHint}</p>
                  <div
                    className="ghat-chip-grid"
                    role="group"
                    aria-label={t.chooseGhatLabel}
                  >
                    {GHAT_DIRECTORY.map((ghat) => {
                      const isSelected = selectedGhatId === ghat.id
                      return (
                        <button
                          key={ghat.id}
                          type="button"
                          className={`ghat-chip${isSelected ? ' is-selected' : ''}`}
                          aria-pressed={isSelected}
                          onClick={() => handleSelectGhat(ghat.id)}
                        >
                          <span className="ghat-chip-title">
                            {ghat.names[language]}
                          </span>
                          <span className="ghat-chip-sub">
                            {language === 'te' ? ghat.names.en : ghat.names.te}
                          </span>
                        </button>
                      )
                    })}
                  </div>
                </>
              )}

              {errors.ghatId && (
                <p className="field-alert" role="alert">
                  {errors.ghatId}
                </p>
              )}
            </div>

            {/* Optional Photo & Optional Voice Message */}
            <div className="glass-section-card">
              <h2 className="flow-heading">{t.mediaSectionTitle}</h2>
              <div className="media-grid">
                <div className="media-panel">
                  <input
                    ref={fileInputRef}
                    id="incident-photo-upload"
                    type="file"
                    accept="image/*"
                    capture="environment"
                    className="hidden-file-input"
                    onChange={handlePhotoChange}
                  />
                  <button
                    type="button"
                    className="media-action-btn"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <svg
                      width="22"
                      height="22"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3Z" />
                      <circle cx="12" cy="13" r="3" />
                    </svg>
                    <span>{t.photoButton}</span>
                  </button>
                  <p className="media-hint">{t.photoHint}</p>

                  {photoFile && (
                    <div className="preview-card">
                      {photoPreviewUrl && (
                        <img
                          src={photoPreviewUrl}
                          alt="Uploaded incident preview"
                          className="preview-thumb"
                        />
                      )}
                      <div>
                        <div className="media-hint">{photoFile.name}</div>
                        <button
                          type="button"
                          className="soft-remove-btn"
                          onClick={handleRemovePhoto}
                        >
                          {t.removePhoto}
                        </button>
                      </div>
                    </div>
                  )}

                  {errors.photo && (
                    <p className="field-alert" role="alert">
                      {errors.photo}
                    </p>
                  )}
                </div>

                <div className="media-panel">
                  <button
                    type="button"
                    className={`media-action-btn${isRecording ? ' is-recording' : ''}`}
                    onClick={handleToggleRecording}
                  >
                    <svg
                      width="22"
                      height="22"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" />
                      <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
                      <line x1="12" x2="12" y1="19" y2="22" />
                    </svg>
                    <span>
                      {isRecording
                        ? `${t.voiceStop} (${formatDuration(recordingSeconds)})`
                        : t.voiceStart}
                    </span>
                  </button>

                  {voiceNotice && (
                    <p className="media-hint" role="status">
                      {voiceNotice}
                    </p>
                  )}

                  {voiceUrl && (
                    <>
                      <p className="media-hint">
                        {t.voiceRecorded} ({formatDuration(voiceDurationSec)})
                      </p>
                      <audio controls src={voiceUrl} className="voice-player" />
                      <div>
                        <button
                          type="button"
                          className="soft-remove-btn"
                          onClick={handleRemoveVoice}
                        >
                          {t.voiceRemove}
                        </button>
                      </div>
                    </>
                  )}
                </div>
              </div>
            </div>

            {/* Optional Extra Details */}
            <div className="glass-section-card">
              <h2 className="flow-heading">{t.optionalDetailsTitle}</h2>
              <div className="optional-fields">
                <div className="soft-field">
                  <label htmlFor="optional-contact" className="soft-label">
                    {t.contactLabel}
                  </label>
                  <input
                    id="optional-contact"
                    type="tel"
                    inputMode="tel"
                    className="soft-input"
                    placeholder={t.contactPlaceholder}
                    value={contactNumber}
                    onChange={(event) => {
                      setContactNumber(event.target.value)
                      clearError('contactNumber')
                    }}
                  />
                  {errors.contactNumber && (
                    <p className="field-alert" role="alert">
                      {errors.contactNumber}
                    </p>
                  )}
                </div>

                <div className="soft-field">
                  <label htmlFor="optional-note" className="soft-label">
                    {t.noteLabel}
                  </label>
                  <textarea
                    id="optional-note"
                    rows={1}
                    className="soft-input"
                    placeholder={t.notePlaceholder}
                    value={note}
                    onChange={(event) => {
                      setNote(event.target.value)
                      clearError('note')
                    }}
                  />
                  {errors.note && (
                    <p className="field-alert" role="alert">
                      {errors.note}
                    </p>
                  )}
                </div>
              </div>
            </div>

            {/* Submit Controls */}
            <div className="screen2-actions">
              <button
                type="button"
                className="btn-secondary"
                onClick={() => {
                  stopSpeech()
                  setScreen(1)
                }}
              >
                &larr; {t.backToCategories}
              </button>
              <button type="submit" className="submit-hero-btn">
                {t.submitButton}
              </button>
            </div>
            <p className="demo-calm-note">{t.demoFooterNote}</p>
          </form>
        )}

        {/* SCREEN 3: Confirmation with report reference number */}
        {screen === 3 && submittedReport && (
          <div className="success-panel" role="status">
            <div className="success-icon-ring" aria-hidden="true">
              <svg
                width="38"
                height="38"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                <path d="m9 11 3 3L22 4" />
              </svg>
            </div>

            <h1 id="report-heading" className="report-main-title">
              {t.successTitle}
            </h1>
            <p className="report-main-subtitle">{t.successSubtitle}</p>

            <div className="success-ref-pill">
              {t.refLabel}: {submittedReport.referenceId}
            </div>

            <p className="success-demo-banner">{t.successDemoNotice}</p>

            <dl className="success-summary">
              <div className="success-row">
                <dt>{t.categoryLabel}</dt>
                <dd>
                  {submittedCategory
                    ? `${submittedCategory.labels[language]} (${submittedCategory.labels.en})`
                    : submittedReport.categoryId}
                </dd>
              </div>
              <div className="success-row">
                <dt>{t.ghatLabel}</dt>
                <dd>
                  {submittedGhat
                    ? `${submittedGhat.displayName} (${submittedGhat.id})`
                    : submittedReport.ghatId}
                </dd>
              </div>
              <div className="success-row">
                <dt>{t.photoAttachedLabel}</dt>
                <dd>{submittedReport.photoName || t.noneLabel}</dd>
              </div>
              <div className="success-row">
                <dt>{t.voiceAttachedLabel}</dt>
                <dd>
                  {submittedReport.hasVoice
                    ? `${t.voiceIncludedLabel} (${formatDuration(submittedReport.voiceDurationSec)})`
                    : t.noneLabel}
                </dd>
              </div>
              <div className="success-row">
                <dt>{t.contactSummaryLabel}</dt>
                <dd>{submittedReport.contactNumber || t.noneLabel}</dd>
              </div>
            </dl>

            <div className="success-actions">
              <button
                type="button"
                className="btn-primary"
                onClick={handleResetDemo}
              >
                {t.reportAnother}
              </button>
              <button
                type="button"
                className="btn-secondary"
                onClick={onReturnHome}
              >
                {t.backHome}
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  )
}

export default IncidentReportPage
