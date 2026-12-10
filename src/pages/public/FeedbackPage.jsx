import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  CheckCircle2,
  Lightbulb,
  MessageSquareHeart,
  MessageSquareWarning,
  Send,
  ShieldAlert,
  Star,
  Volume2,
} from 'lucide-react'
import { useAppState } from '../../hooks/useAppState'
import { FEEDBACK_TYPES, submitFeedback } from '../../services/feedbackService'

const FEEDBACK_COPY = {
  en: {
    heading: 'Share Your Feedback',
    subheading:
      'Tell us about your experience, suggestions, or service complaints for Pushkaralu Connect.',
    incidentNotice:
      'For urgent physical issues at a ghat (toilets, drinking water, medical), use Report a Problem instead.',
    goReportBtn: 'Report a Ghat Issue',
    typeLabel: '1. Select Feedback Type',
    types: {
      SUGGESTION: 'Suggestion',
      EXPERIENCE: 'Experience Feedback',
      COMPLAINT: 'Service Complaint',
    },
    ratingLabel: '2. Overall Experience Rating',
    locationLabel: 'Ghat or Location Mentioned (Optional)',
    locationPlaceholder: 'Example: Rajahmundry Pushkar Ghat / QR Scanner...',
    subjectLabel: 'Short Subject (Optional)',
    subjectPlaceholder: 'Example: Voice guide in Telugu was helpful...',
    messageLabel: '3. Your Feedback, Suggestion, or Complaint',
    messagePlaceholder: 'Write how we can serve pilgrims better...',
    nameLabel: 'Your Name (Optional)',
    namePlaceholder: 'Leave blank to stay anonymous',
    submitBtn: 'Submit Feedback',
    emptyError: 'Please write your feedback message before submitting.',
    successTitle: 'Thank You! Feedback Submitted',
    successSub: 'Your feedback has been recorded for review by the Pushkaralu Connect team.',
    refLabel: 'Reference Code',
    anotherBtn: 'Submit Another Feedback',
    spokenSuccess: 'Thank you. Your feedback has been submitted.',
  },
  te: {
    heading: 'మీ అభిప్రాయం తెలియజేయండి',
    subheading:
      'పుష్కరాలు కనెక్ట్ సేవలపై మీ సూచనలు, అనుభవం లేదా ఫిర్యాదులను మాతో పంచుకోండి.',
    incidentNotice:
      'ఘాట్ వద్ద తాగునీరు, శుభ్రత లేదా వైద్య సహాయం లాంటి అత్యవసర సమస్యల కోసం "సమస్య చెప్పండి" పేజీని ఉపయోగించండి.',
    goReportBtn: 'ఘాట్ సమస్య చెప్పండి',
    typeLabel: '1. అభిప్రాయం రకాన్ని ఎంచుకోండి',
    types: {
      SUGGESTION: 'సూచన',
      EXPERIENCE: 'సేవా అనుభవం',
      COMPLAINT: 'సేవా ఫిర్యాదు',
    },
    ratingLabel: '2. మీ అనుభవ రేటింగ్',
    locationLabel: 'ఘాట్ లేదా స్థలం పేరు (ఐచ్ఛికం)',
    locationPlaceholder: 'ఉదాహరణ: రాజమండ్రి పుష్కర్ ఘాట్...',
    subjectLabel: 'చిన్న శీర్షిక (ఐచ్ఛికం)',
    subjectPlaceholder: 'ఉదాహరణ: తెలుగు వాయిస్ గైడ్ బాగుంది...',
    messageLabel: '3. మీ అభిప్రాయం లేదా సూచన రాయండి',
    messagePlaceholder: 'యాత్రికులకు సేవలను ఇంకా మెరుగుపరచడానికి మీ మాటలు రాయండి...',
    nameLabel: 'మీ పేరు (ఐచ్ఛికం)',
    namePlaceholder: 'పేరు రాయకపోయినా పంపవచ్చు',
    submitBtn: 'అభిప్రాయం పంపండి',
    emptyError: 'దయచేసి పంపే ముందు మీ అభిప్రాయం లేదా సూచన రాయండి.',
    successTitle: 'ధన్యవాదాలు! మీ అభిప్రాయం మాకు అందింది',
    successSub: 'మీ సూచనను పుష్కరాలు కనెక్ట్ నిర్వహణ బృందం పరిశీలిస్తుంది.',
    refLabel: 'రిఫరెన్స్ నంబర్',
    anotherBtn: 'మరో అభిప్రాయం పంపండి',
    spokenSuccess: 'ధన్యవాదాలు. మీ అభిప్రాయం మాకు అందింది.',
  },
  hi: {
    heading: 'अपना फीडबैक और सुझाव दें',
    subheading:
      'पुष्करालु कनेक्ट के अपने अनुभव, सुझाव या सेवा से जुड़ी शिकायतें साझा करें।',
    incidentNotice:
      'घाट पर शौचालय, पानी या मेडिकल जैसी फील्ड समस्या के लिए "समस्या बताएं" पेज का उपयोग करें।',
    goReportBtn: 'घाट समस्या दर्ज करें',
    typeLabel: '1. फीडबैक का प्रकार चुनें',
    types: {
      SUGGESTION: 'सुझाव',
      EXPERIENCE: 'अनुभव फीडबैक',
      COMPLAINT: 'सेवा शिकायत',
    },
    ratingLabel: '2. समग्र अनुभव रेटिंग',
    locationLabel: 'घाट या स्थान का नाम (वैकल्पिक)',
    locationPlaceholder: 'उदाहरण: राजमुंदरी पुष्कर घाट...',
    subjectLabel: 'संक्षिप्त विषय (वैकल्पिक)',
    subjectPlaceholder: 'उदाहरण: वॉयस गाइड मददगार रही...',
    messageLabel: '3. अपना फीडबैक या सुझाव लिखें',
    messagePlaceholder: 'हम यात्रियों की सेवा कैसे बेहतर बना सकते हैं...',
    nameLabel: 'आपका नाम (वैकल्पिक)',
    namePlaceholder: 'गुमनाम रहने के लिए खाली छोड़ें',
    submitBtn: 'फीडबैक भेजें',
    emptyError: 'कृपया सबमिट करने से पहले अपना संदेश लिखें।',
    successTitle: 'धन्यवाद! आपका फीडबैक दर्ज हो गया है',
    successSub: 'टीम समीक्षा के लिए आपका फीडबैक सुरक्षित कर लिया गया है।',
    refLabel: 'संदर्भ कोड',
    anotherBtn: 'नया फीडबैक भेजें',
    spokenSuccess: 'धन्यवाद। आपका फीडबैक दर्ज कर लिया गया है।',
  },
}

const TYPE_ICONS = {
  SUGGESTION: Lightbulb,
  EXPERIENCE: MessageSquareHeart,
  COMPLAINT: MessageSquareWarning,
}

export function FeedbackPage() {
  const { language, text, readCurrentScreen, screenReader, refreshAll } = useAppState()
  const copy = FEEDBACK_COPY[language] || FEEDBACK_COPY.en

  const [type, setType] = useState('EXPERIENCE')
  const [rating, setRating] = useState(5)
  const [locationHint, setLocationHint] = useState('')
  const [subject, setSubject] = useState('')
  const [message, setMessage] = useState('')
  const [submittedByName, setSubmittedByName] = useState('')
  const [formError, setFormError] = useState('')
  const [submittedEntry, setSubmittedEntry] = useState(null)

  const handleSubmit = (event) => {
    event.preventDefault()
    if (!message.trim()) {
      setFormError(copy.emptyError)
      screenReader.speak(copy.emptyError, { audioKey: 'feedback_error' })
      return
    }
    try {
      const created = submitFeedback({
        type,
        rating,
        locationHint,
        subject,
        message,
        submittedByName,
      })
      setFormError('')
      setSubmittedEntry(created)
      refreshAll()
      screenReader.speak(copy.spokenSuccess, { audioKey: 'feedback_submitted' })
    } catch (err) {
      setFormError(err?.message || copy.emptyError)
    }
  }

  const handleReset = () => {
    setSubmittedEntry(null)
    setMessage('')
    setSubject('')
    setLocationHint('')
    setRating(5)
    setFormError('')
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      {/* Page Header */}
      <div className="flex flex-wrap items-start justify-between gap-3 rounded-3xl border-2 border-amber-300 bg-white p-5 sm:p-6 shadow-sm">
        <div className="flex items-start gap-3">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#0f5e59] text-white">
            <MessageSquareHeart className="h-6 w-6" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-2xl sm:text-3xl font-black text-[#0b3f3c]">
              {copy.heading}
            </h1>
            <p className="mt-1 text-sm sm:text-base font-medium text-stone-700">
              {copy.subheading}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => readCurrentScreen('feedback')}
          className="flex min-h-[46px] items-center gap-2 rounded-2xl bg-[#0f5e59] px-4 py-2 text-sm font-extrabold text-white hover:bg-[#0b4743]"
        >
          <Volume2 className="h-4 w-4" aria-hidden="true" />
          <span>{text.listenScreen}</span>
        </button>
      </div>

      {/* Clear separation banner from Incident Reporting */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-teal-200 bg-teal-50/70 px-4 py-3 text-xs sm:text-sm font-bold text-teal-950">
        <span className="flex items-center gap-2">
          <ShieldAlert className="h-4 w-4 shrink-0 text-[#b45309]" aria-hidden="true" />
          <span>{copy.incidentNotice}</span>
        </span>
        <Link
          to="/report"
          className="rounded-xl bg-[#b45309] px-3.5 py-1.5 text-xs font-extrabold text-white hover:bg-[#92400e]"
        >
          {copy.goReportBtn}
        </Link>
      </div>

      {submittedEntry ? (
        <div
          role="status"
          className="rounded-3xl border-2 border-emerald-400 bg-white p-6 sm:p-8 text-center space-y-4 shadow-sm"
        >
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
            <CheckCircle2 className="h-8 w-8" aria-hidden="true" />
          </div>
          <h2 className="text-2xl font-black text-emerald-950">{copy.successTitle}</h2>
          <p className="text-sm sm:text-base font-medium text-stone-700">
            {copy.successSub}
          </p>
          <div className="inline-block rounded-2xl border border-emerald-300 bg-emerald-50 px-5 py-2.5 text-sm font-black text-emerald-950">
            {copy.refLabel}: {submittedEntry.feedbackCode}
          </div>
          <div className="pt-2">
            <button
              type="button"
              onClick={handleReset}
              className="min-h-[48px] rounded-2xl bg-[#0f5e59] px-6 py-2.5 text-sm font-extrabold text-white hover:bg-[#0b4743]"
            >
              {copy.anotherBtn}
            </button>
          </div>
        </div>
      ) : (
        <form
          onSubmit={handleSubmit}
          className="space-y-5 rounded-3xl border-2 border-stone-200 bg-white p-5 sm:p-6 shadow-sm"
        >
          {/* Feedback Type Cards */}
          <div className="space-y-2">
            <div className="text-sm font-black text-stone-900">{copy.typeLabel}</div>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              {FEEDBACK_TYPES.map((item) => {
                const Icon = TYPE_ICONS[item.code] || MessageSquareHeart
                const active = type === item.code
                return (
                  <button
                    key={item.code}
                    type="button"
                    onClick={() => setType(item.code)}
                    aria-pressed={active}
                    className={`flex min-h-[54px] items-center justify-center gap-2 rounded-2xl border-2 px-4 py-2.5 text-sm font-extrabold transition ${
                      active
                        ? 'border-[#0f5e59] bg-[#0f5e59] text-white shadow-sm'
                        : 'border-stone-300 bg-[#fdfaf4] text-stone-900 hover:border-teal-600'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{copy.types[item.code] || item.label}</span>
                  </button>
                )
              })}
            </div>
          </div>

          {/* 1-5 Star Experience Rating */}
          <div className="space-y-2">
            <div className="text-sm font-black text-stone-900">{copy.ratingLabel}</div>
            <div className="flex flex-wrap gap-2" role="group" aria-label="Experience rating">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setRating(star)}
                  aria-pressed={rating === star}
                  aria-label={`${star} star${star > 1 ? 's' : ''}`}
                  className={`flex min-h-[46px] items-center gap-1.5 rounded-xl border-2 px-3.5 py-1.5 text-sm font-black transition ${
                    rating >= star
                      ? 'border-amber-500 bg-amber-50 text-amber-900'
                      : 'border-stone-200 bg-stone-50 text-stone-500'
                  }`}
                >
                  <Star
                    className={`h-4 w-4 ${rating >= star ? 'fill-amber-500 text-amber-500' : 'text-stone-400'}`}
                    aria-hidden="true"
                  />
                  <span>{star}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label htmlFor="feedback-location-input" className="block">
              <span className="text-xs font-extrabold uppercase text-stone-700">
                {copy.locationLabel}
              </span>
              <input
                id="feedback-location-input"
                type="text"
                value={locationHint}
                onChange={(e) => setLocationHint(e.target.value)}
                placeholder={copy.locationPlaceholder}
                className="mt-1 min-h-[46px] w-full rounded-xl border-2 border-stone-300 px-3.5 text-sm font-semibold text-stone-950 focus:border-[#0f5e59]"
              />
            </label>

            <label htmlFor="feedback-subject-input" className="block">
              <span className="text-xs font-extrabold uppercase text-stone-700">
                {copy.subjectLabel}
              </span>
              <input
                id="feedback-subject-input"
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder={copy.subjectPlaceholder}
                className="mt-1 min-h-[46px] w-full rounded-xl border-2 border-stone-300 px-3.5 text-sm font-semibold text-stone-950 focus:border-[#0f5e59]"
              />
            </label>
          </div>

          <div>
            <label htmlFor="feedback-message-textarea" className="block text-sm font-black text-stone-900">
              {copy.messageLabel}
            </label>
            <textarea
              id="feedback-message-textarea"
              rows={4}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder={copy.messagePlaceholder}
              className="mt-1.5 w-full rounded-2xl border-2 border-stone-300 p-4 text-base font-medium text-stone-950 focus:border-[#0f5e59]"
            />
          </div>

          <label htmlFor="feedback-name-input" className="block">
            <span className="text-xs font-extrabold uppercase text-stone-700">
              {copy.nameLabel}
            </span>
            <input
              id="feedback-name-input"
              type="text"
              value={submittedByName}
              onChange={(e) => setSubmittedByName(e.target.value)}
              placeholder={copy.namePlaceholder}
              className="mt-1 min-h-[46px] w-full rounded-xl border-2 border-stone-300 px-3.5 text-sm font-semibold text-stone-950 focus:border-[#0f5e59]"
            />
          </label>

          {formError && (
            <div
              role="alert"
              className="rounded-2xl border border-red-300 bg-red-50 p-3 text-sm font-bold text-red-900"
            >
              {formError}
            </div>
          )}

          <button
            type="submit"
            className="flex min-h-[54px] w-full sm:w-auto items-center justify-center gap-2 rounded-2xl bg-[#b45309] px-7 py-3 text-base font-black text-white shadow-md hover:bg-[#92400e]"
          >
            <Send className="h-5 w-5" aria-hidden="true" />
            <span>{copy.submitBtn}</span>
          </button>
        </form>
      )}
    </div>
  )
}
