import { useEffect, useId, useRef, useState } from 'react'
import { Bot, Camera, Mic, MicOff, Send, Sparkles, Trash2, Volume2, X } from 'lucide-react'
import { useAppState } from '../../hooks/useAppState'
import { useVoiceInput } from '../../hooks/useVoiceInput'
import { AI_MODEL_ID, askPilgrimAssistant } from '../../services/aiAssistService'
import { compressImageToDataUrl } from '../../utils/imageCompress'

const HELPER_COPY = {
  en: {
    triggerBtn: 'Ask Ghat AI',
    title: 'Pushkaralu AI Help Assistant',
    subtitle: 'Ask or attach a photo in English, Telugu, or Hindi for facilities, QR help, tracking, or 112 safety.',
    quickLabel: 'Quick questions:',
    quickQuestions: [
      'Where are drinking water and toilets?',
      'How do I track my report status?',
      'Someone needs urgent medical help',
    ],
    inputLabel: 'Ask a question',
    placeholder: 'Type or speak your question...',
    photoBtn: 'Attach Photo',
    clearBtn: 'Clear',
    askBtn: 'Ask AI',
    askingBtn: 'Thinking...',
    listenReply: 'Listen Aloud',
    liveBadge: 'OpenRouter Live',
    demoBadge: 'Demo Smart Mode',
    closeBtn: 'Close assistant',
  },
  te: {
    triggerBtn: 'AI సహాయం',
    title: 'పుష్కరాలు AI సహాయకుడు',
    subtitle: 'ఫోటో తీసి లేదా అడిగి తాగునీరు, మరుగుదొడ్లు, క్యూఆర్ నివేదిక లేదా 112 సహాయం పొందండి.',
    quickLabel: 'వెంటనే అడగండి:',
    quickQuestions: [
      'దగ్గరలో తాగునీరు మరియు మరుగుదొడ్లు ఎక్కడ ఉన్నాయి?',
      'నా ఫిర్యాదు స్థితి ఎలా చూడాలి?',
      'వెంటనే వైద్య సహాయం కావాలి',
    ],
    inputLabel: 'మీ ప్రశ్న రాయండి',
    placeholder: 'మీ ప్రశ్న ఇక్కడ రాయండి లేదా మాట్లాడండి...',
    photoBtn: 'ఫోటో జతచేయి',
    clearBtn: 'క్లియర్',
    askBtn: 'అడగండి',
    askingBtn: 'చూస్తున్నాము...',
    listenReply: 'గట్టిగా వినండి',
    liveBadge: 'OpenRouter లైవ్',
    demoBadge: 'డెమో స్మార్ట్ గైడ్',
    closeBtn: 'సహాయకుడు మూసివేయండి',
  },
  hi: {
    triggerBtn: 'AI मदद',
    title: 'पुष्करालु AI सहायक',
    subtitle: 'पानी, शौचालय, QR रिपोर्ट, ट्रैकिंग या 112 मदद के लिए पूछें या फ़ोटो जोड़ें।',
    quickLabel: 'त्वरित सवाल:',
    quickQuestions: [
      'पीने का पानी और शौचालय कहां हैं?',
      'अपनी रिपोर्ट की स्थिति कैसे देखें?',
      'तुरंत मेडिकल मदद चाहिए',
    ],
    inputLabel: 'अपना सवाल पूछें',
    placeholder: 'अपना सवाल लिखें या बोलकर पूछें...',
    photoBtn: 'फ़ोटो जोड़ें',
    clearBtn: 'साफ़ करें',
    askBtn: 'पूछें',
    askingBtn: 'सोच रहे हैं...',
    listenReply: 'ज़ोर से सुनें',
    liveBadge: 'OpenRouter लाइव',
    demoBadge: 'डेमो स्मार्ट गाइड',
    closeBtn: 'सहायक बंद करें',
  },
}

export function PilgrimAiHelper() {
  const { language, resolvedGhat, screenReader } = useAppState()
  const copy = HELPER_COPY[language] || HELPER_COPY.en
  const dialogId = useId()
  const dialogRef = useRef(null)
  const panelRef = useRef(null)

  const [question, setQuestion] = useState('')
  const [photoDataUrl, setPhotoDataUrl] = useState('')
  const [messages, setMessages] = useState([])
  const [loading, setLoading] = useState(false)

  const voiceInput = useVoiceInput(language, (transcript) => {
    setQuestion((prev) => (prev ? `${prev} ${transcript}` : transcript))
  })

  const openModal = () => {
    const dialog = dialogRef.current
    if (dialog && !dialog.open) {
      dialog.showModal()
    }
  }

  const closeModal = () => {
    const dialog = dialogRef.current
    if (dialog?.open) {
      dialog.close()
    }
  }

  useEffect(() => {
    const handleOpenEvent = () => openModal()
    window.addEventListener('pushkaralu:open-ai-helper', handleOpenEvent)
    return () => window.removeEventListener('pushkaralu:open-ai-helper', handleOpenEvent)
  }, [])

  const handlePhotoPick = async (event) => {
    const file = event.target.files?.[0]
    if (!file) return
    try {
      const compressed = await compressImageToDataUrl(file)
      setPhotoDataUrl(compressed)
    } catch {
      // ignore invalid image cleanly
    }
  }

  const submitQuestion = async (rawText) => {
    const clean = String(rawText ?? question).trim()
    if (!clean && !photoDataUrl) return
    const nextUserMsg = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: clean || '[Photo attached]',
      hasPhoto: Boolean(photoDataUrl),
    }
    const priorHistory = messages.map((m) => ({ role: m.role, text: m.text }))
    setMessages((prev) => [...prev, nextUserMsg])
    setQuestion('')
    const attachedImg = photoDataUrl
    setPhotoDataUrl('')
    setLoading(true)

    const res = await askPilgrimAssistant({
      question: clean,
      imageDataUrl: attachedImg,
      history: priorHistory,
      language,
      ghatContext: {
        ghatCode: resolvedGhat.ghat.ghatCode,
        ghatName: resolvedGhat.ghat.name,
      },
    })

    const replyText = res?.reply || ''
    setMessages((prev) => [
      ...prev,
      {
        id: `a-${Date.now()}`,
        role: 'assistant',
        text: replyText,
        fallback: Boolean(res?.fallback),
        model: res?.model || AI_MODEL_ID,
      },
    ])
    setLoading(false)
    if (screenReader.speakOnTap && replyText) {
      screenReader.speak(replyText)
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={openModal}
        aria-haspopup="dialog"
        aria-controls={dialogId}
        className="fixed bottom-4 right-4 z-[950] flex min-h-[48px] items-center gap-2 rounded-full border-2 border-amber-300 bg-[#0b3f3c] px-4 py-2.5 text-sm font-black text-white shadow-lg transition hover:bg-[#0f5e59] active:scale-95"
      >
        <Sparkles className="h-4 w-4 text-amber-300 shrink-0" aria-hidden="true" />
        <span>{copy.triggerBtn}</span>
      </button>

      <dialog
        ref={dialogRef}
        id={dialogId}
        aria-labelledby={`${dialogId}-title`}
        className="ai-helper-dialog"
        onClick={(event) => {
          if (panelRef.current && !panelRef.current.contains(event.target)) {
            closeModal()
          }
        }}
      >
        <div
          ref={panelRef}
          className="flex flex-col max-h-[88dvh] w-[min(36rem,94dvw)] overflow-hidden rounded-3xl border-2 border-amber-300 bg-[#fdfaf4] text-stone-950 shadow-2xl"
        >
          {/* Header */}
          <div className="flex items-start justify-between gap-3 border-b-2 border-amber-200 bg-white px-5 py-4">
            <div className="flex items-start gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#0f5e59] text-white">
                <Bot className="h-6 w-6" aria-hidden="true" />
              </div>
              <div>
                <h2 id={`${dialogId}-title`} className="text-lg font-black text-[#0b3f3c]">
                  {copy.title}
                </h2>
                <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] font-bold">
                  <span className="rounded-md bg-teal-100 px-2 py-0.5 text-teal-950">
                    {AI_MODEL_ID}
                  </span>
                  <span className="rounded-md bg-amber-100 px-2 py-0.5 text-amber-950">
                    {resolvedGhat.ghat.ghatCode}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              {messages.length > 0 && (
                <button
                  type="button"
                  onClick={() => setMessages([])}
                  aria-label={copy.clearBtn}
                  className="flex min-h-[40px] items-center gap-1 rounded-xl border border-stone-300 bg-white px-2.5 text-xs font-extrabold text-stone-700 hover:bg-stone-100"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{copy.clearBtn}</span>
                </button>
              )}
              <button
                type="button"
                autoFocus
                onClick={closeModal}
                aria-label={copy.closeBtn}
                className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border-2 border-stone-300 bg-white text-stone-800 hover:bg-stone-100"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Body */}
          <div className="flex-1 space-y-4 overflow-y-auto p-5">
            <p className="text-sm font-medium text-stone-700">{copy.subtitle}</p>

            {/* Quick 1-Tap Prompts */}
            <div className="space-y-2">
              <div className="text-xs font-black uppercase tracking-wide text-stone-600">
                {copy.quickLabel}
              </div>
              <div className="flex flex-wrap gap-2">
                {copy.quickQuestions.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => submitQuestion(q)}
                    className="rounded-xl border-2 border-teal-200 bg-white px-3 py-2 text-left text-xs font-bold text-teal-950 hover:border-teal-600 hover:bg-teal-50"
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>

            {/* Multi-turn Conversation Feed */}
            {messages.length > 0 && (
              <div className="space-y-2.5">
                {messages.map((msg) =>
                  msg.role === 'user' ? (
                    <div
                      key={msg.id}
                      className="ml-6 rounded-2xl bg-[#0f5e59] px-4 py-2.5 text-sm font-bold text-white"
                    >
                      {msg.text}
                    </div>
                  ) : (
                    <div
                      key={msg.id}
                      className="mr-4 space-y-2 rounded-2xl border-2 border-teal-300 bg-white p-4 shadow-2xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-black ${
                            msg.fallback
                              ? 'bg-amber-100 text-amber-950'
                              : 'bg-emerald-100 text-emerald-950'
                          }`}
                        >
                          {msg.fallback ? copy.demoBadge : copy.liveBadge} • {msg.model}
                        </span>

                        <button
                          type="button"
                          onClick={() => screenReader.speak(msg.text)}
                          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-teal-400 bg-teal-50 px-3 py-1 text-xs font-extrabold text-teal-950 hover:bg-teal-100"
                        >
                          <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{copy.listenReply}</span>
                        </button>
                      </div>
                      <p className="text-sm sm:text-base font-medium leading-relaxed text-stone-900">
                        {msg.text}
                      </p>
                    </div>
                  ),
                )}
              </div>
            )}

            {/* Question Form + Photo Attach */}
            <form
              onSubmit={(e) => {
                e.preventDefault()
                submitQuestion(question)
              }}
              className="space-y-2.5"
            >
              <label htmlFor={`${dialogId}-input`} className="block text-sm font-black text-stone-900">
                {copy.inputLabel}
              </label>
              <div className="flex gap-2">
                <input
                  id={`${dialogId}-input`}
                  type="text"
                  value={question}
                  onChange={(e) => setQuestion(e.target.value)}
                  placeholder={copy.placeholder}
                  className="min-h-[48px] flex-1 rounded-2xl border-2 border-stone-300 bg-white px-4 text-sm font-semibold text-stone-950 focus:border-[#0f5e59]"
                />
                <label
                  title={copy.photoBtn}
                  className="flex min-h-[48px] min-w-[48px] cursor-pointer items-center justify-center rounded-2xl border-2 border-stone-300 bg-white text-stone-800 hover:bg-stone-100"
                >
                  <Camera className="h-5 w-5" aria-hidden="true" />
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    capture="environment"
                    onChange={handlePhotoPick}
                    className="sr-only"
                  />
                </label>
                {voiceInput.supported && (
                  <button
                    type="button"
                    onClick={
                      voiceInput.isListening ? voiceInput.stopListening : voiceInput.startListening
                    }
                    aria-label="Voice input"
                    className={`flex min-h-[48px] min-w-[48px] items-center justify-center rounded-2xl text-white ${
                      voiceInput.isListening ? 'bg-red-600 animate-pulse' : 'bg-stone-700 hover:bg-stone-900'
                    }`}
                  >
                    {voiceInput.isListening ? (
                      <MicOff className="h-5 w-5" aria-hidden="true" />
                    ) : (
                      <Mic className="h-5 w-5" aria-hidden="true" />
                    )}
                  </button>
                )}
              </div>

              {photoDataUrl && (
                <div className="flex items-center gap-2 rounded-xl border border-teal-300 bg-teal-50 p-2">
                  <img
                    src={photoDataUrl}
                    alt="Attached query"
                    className="h-12 w-12 rounded-lg object-cover border border-white"
                  />
                  <span className="text-xs font-bold text-teal-950 flex-1">
                    Photo ready for {AI_MODEL_ID}
                  </span>
                  <button
                    type="button"
                    onClick={() => setPhotoDataUrl('')}
                    className="rounded-lg border border-stone-300 bg-white px-2 py-1 text-xs font-bold text-stone-700"
                  >
                    Remove
                  </button>
                </div>
              )}

              <button
                type="submit"
                disabled={loading || (!question.trim() && !photoDataUrl)}
                className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-[#b45309] px-5 py-2.5 text-sm sm:text-base font-black text-white shadow-sm hover:bg-[#92400e] disabled:opacity-50"
              >
                <Send className="h-4 w-4" aria-hidden="true" />
                <span>{loading ? copy.askingBtn : copy.askBtn}</span>
              </button>
            </form>
          </div>
        </div>
      </dialog>
    </>
  )
}
