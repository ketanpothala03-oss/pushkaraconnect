import { Volume2, VolumeX, Type, Eye, Sparkles } from 'lucide-react'
import { useAppState } from '../../hooks/useAppState'
import { SUPPORTED_LANGUAGES } from '../../utils/i18n'

export function AccessibilityAudioBar({ currentScreenKey = 'home' }) {
  const {
    language,
    setLanguage,
    text,
    largeText,
    setLargeText,
    highContrast,
    setHighContrast,
    screenReader,
    readCurrentScreen,
  } = useAppState()

  const handleToggleReadScreen = () => {
    if (screenReader.isSpeaking) {
      screenReader.stop()
    } else {
      readCurrentScreen(currentScreenKey)
    }
  }

  return (
    <div
      className="sticky top-0 z-40 border-b-2 border-amber-300 bg-amber-50/95 backdrop-blur shadow-sm"
      role="region"
      aria-label="Audio and Accessibility Controls"
    >
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-3 py-2 sm:px-4">
        {/* Primary Read-Aloud Screen Button with Picture */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleToggleReadScreen}
            className={`flex min-h-[52px] items-center gap-2.5 rounded-2xl border-2 px-3.5 py-2 text-left font-bold shadow-sm transition active:scale-[0.98] ${
              screenReader.isSpeaking
                ? 'border-red-600 bg-red-600 text-white animate-pulse'
                : 'border-teal-700 bg-teal-700 text-white hover:bg-teal-800'
            }`}
          >
            <img
              src="/images/buttons/audio-listen.svg"
              alt=""
              className="h-9 w-9 rounded-xl bg-white p-0.5 object-contain shrink-0"
            />
            <span className="flex items-center gap-1.5 text-base leading-tight">
              {screenReader.isSpeaking ? (
                <>
                  <VolumeX className="h-5 w-5 shrink-0" />
                  <span>{text.stopListening}</span>
                </>
              ) : (
                <>
                  <Volume2 className="h-5 w-5 shrink-0" />
                  <span>{text.listenScreen}</span>
                </>
              )}
            </span>
          </button>

          {/* Voice Speed Control */}
          {screenReader.supported && (
            <button
              type="button"
              onClick={() =>
                screenReader.setSpeechRate((prev) => (prev < 0.9 ? 1.0 : 0.78))
              }
              className="min-h-[48px] rounded-xl border-2 border-teal-300 bg-white px-3 py-1.5 text-sm font-bold text-teal-900 hover:bg-teal-50"
              title="Toggle voice reading speed"
            >
              {screenReader.speechRate < 0.9 ? `🐢 ${text.slowVoice}` : `🐇 ${text.normalVoice}`}
            </button>
          )}

          {/* Speak on Tap Toggle */}
          {screenReader.supported && (
            <button
              type="button"
              onClick={() => {
                const next = !screenReader.speakOnTap
                screenReader.setSpeakOnTap(next)
                if (next) {
                  screenReader.speak(text.speakOnTap)
                }
              }}
              aria-pressed={screenReader.speakOnTap}
              className={`min-h-[48px] rounded-xl border-2 px-3 py-1.5 text-sm font-bold transition ${
                screenReader.speakOnTap
                  ? 'border-teal-700 bg-teal-100 text-teal-950'
                  : 'border-stone-300 bg-white text-stone-800 hover:bg-stone-100'
              }`}
            >
              <span className="flex items-center gap-1.5">
                <Sparkles className="h-4 w-4" />
                {text.speakOnTap}: {screenReader.speakOnTap ? 'ON' : 'OFF'}
              </span>
            </button>
          )}
        </div>

        {/* Text Size, Contrast & Language Switcher */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setLargeText((v) => !v)}
            aria-pressed={largeText}
            className={`min-h-[48px] rounded-xl border-2 px-3 py-1.5 text-sm font-bold transition ${
              largeText
                ? 'border-amber-700 bg-amber-200 text-stone-950'
                : 'border-stone-300 bg-white text-stone-800 hover:bg-stone-100'
            }`}
          >
            <span className="flex items-center gap-1.5">
              <Type className="h-4 w-4" />
              {text.bigLetters}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setHighContrast((v) => !v)}
            aria-pressed={highContrast}
            className={`min-h-[48px] rounded-xl border-2 px-3 py-1.5 text-sm font-bold transition ${
              highContrast
                ? 'border-stone-950 bg-stone-950 text-white'
                : 'border-stone-300 bg-white text-stone-800 hover:bg-stone-100'
            }`}
            title="High Contrast Mode"
          >
            <span className="flex items-center gap-1">
              <Eye className="h-4 w-4" />
              <span className="hidden sm:inline">Contrast</span>
            </span>
          </button>

          <div className="flex items-center rounded-xl border-2 border-stone-300 bg-white p-0.5">
            {SUPPORTED_LANGUAGES.map((lang) => (
              <button
                key={lang.code}
                type="button"
                onClick={() => setLanguage(lang.code)}
                className={`min-h-[42px] rounded-lg px-2.5 py-1 text-sm font-extrabold transition ${
                  language === lang.code
                    ? 'bg-orange-700 text-white shadow-sm'
                    : 'text-stone-700 hover:bg-stone-100'
                }`}
              >
                {lang.nativeLabel}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Live spoken-caption strip so hearing-impaired or elderly users can read what is spoken */}
      {screenReader.isSpeaking && screenReader.currentText && (
        <div className="border-t border-teal-200 bg-teal-900 px-4 py-2 text-sm font-medium text-teal-50">
          <div className="mx-auto flex max-w-6xl items-center gap-2">
            <Volume2 className="h-4 w-4 shrink-0 text-amber-300" />
            <span className="line-clamp-2">{screenReader.currentText}</span>
          </div>
        </div>
      )}
    </div>
  )
}
