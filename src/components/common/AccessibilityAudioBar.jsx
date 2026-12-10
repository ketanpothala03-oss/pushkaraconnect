import { Volume2, VolumeX, Type, Eye, Sparkles, RotateCcw, Pause, Play } from 'lucide-react'
import { useAppState } from '../../hooks/useAppState'
import { getUiText, SUPPORTED_LANGUAGES } from '../../utils/i18n'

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
      screenReader.setAutoReadScreen(false)
      screenReader.stop()
    } else {
      screenReader.setAutoReadScreen(true)
      readCurrentScreen(currentScreenKey)
    }
  }

  const handleLanguageChange = (nextLang) => {
    screenReader.stop()
    setLanguage(nextLang)
    const nextText = getUiText(nextLang)
    if (screenReader.speakOnTap || screenReader.autoReadScreen) {
      screenReader.speak(nextText.spokenMessages.languageGreeting, {
        audioKey: 'language_greeting',
        overrideLang: nextLang,
      })
    }
  }

  return (
    <div className="border-b-2 border-amber-300/90 bg-[#fdf6e7] shadow-xs">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-3 py-2 sm:px-6">
        {/* Primary Play / Pause / Replay / Stop Controls */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleToggleReadScreen}
            className={`flex min-h-[48px] items-center gap-2 rounded-2xl border-2 px-3.5 py-1.5 text-left font-bold shadow-sm transition active:scale-[0.98] ${
              screenReader.isSpeaking
                ? 'border-red-700 bg-red-700 text-white'
                : 'border-[#0f5e59] bg-[#0f5e59] text-white hover:bg-[#0b4743]'
            }`}
          >
            <img
              src="/images/buttons/audio-listen.svg"
              alt=""
              className="h-8 w-8 rounded-xl bg-white p-0.5 object-contain shrink-0"
            />
            <span className="flex items-center gap-1.5 text-sm sm:text-base leading-tight">
              {screenReader.isSpeaking ? (
                <>
                  <VolumeX className="h-4 w-4 shrink-0" />
                  <span>{text.stopListening}</span>
                </>
              ) : (
                <>
                  <Volume2 className="h-4 w-4 shrink-0" />
                  <span>{text.listenScreen}</span>
                </>
              )}
            </span>
          </button>

          {screenReader.isSpeaking && (
            <button
              type="button"
              onClick={screenReader.isPaused ? screenReader.resume : screenReader.pause}
              className="flex min-h-[48px] items-center gap-1.5 rounded-xl border-2 border-amber-500 bg-white px-3 py-1.5 text-sm font-extrabold text-stone-900 hover:bg-amber-50"
            >
              {screenReader.isPaused ? (
                <>
                  <Play className="h-4 w-4 text-teal-800" />
                  <span>{text.resumeVoice}</span>
                </>
              ) : (
                <>
                  <Pause className="h-4 w-4 text-amber-800" />
                  <span>{text.pauseVoice}</span>
                </>
              )}
            </button>
          )}

          {screenReader.canReplay && !screenReader.isSpeaking && (
            <button
              type="button"
              onClick={screenReader.replay}
              className="flex min-h-[48px] items-center gap-1.5 rounded-xl border-2 border-teal-400 bg-white px-3 py-1.5 text-sm font-extrabold text-teal-950 hover:bg-teal-50"
            >
              <RotateCcw className="h-4 w-4" />
              <span>{text.replayVoice}</span>
            </button>
          )}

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

          {screenReader.supported && (
            <button
              type="button"
              onClick={() => {
                const next = !screenReader.speakOnTap
                screenReader.setSpeakOnTap(next)
                if (next) {
                  screenReader.speak(text.spokenMessages.speakButtonsOn, {
                    audioKey: 'speak_buttons_on',
                  })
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
            aria-label={text.contrastBtn}
            className={`min-h-[48px] rounded-xl border-2 px-3 py-1.5 text-sm font-bold transition ${
              highContrast
                ? 'border-stone-950 bg-stone-950 text-white'
                : 'border-stone-300 bg-white text-stone-800 hover:bg-stone-100'
            }`}
            title={text.contrastBtn}
          >
            <span className="flex items-center gap-1">
              <Eye className="h-4 w-4" />
              <span className="hidden sm:inline">{text.contrastBtn}</span>
            </span>
          </button>

          <div
            role="group"
            aria-label="Language selection"
            className="flex items-center rounded-xl border-2 border-stone-300 bg-white p-0.5 shadow-2xs"
          >
            {SUPPORTED_LANGUAGES.map((lang) => (
              <button
                key={lang.code}
                type="button"
                aria-pressed={language === lang.code}
                onClick={() => handleLanguageChange(lang.code)}
                className={`min-h-[42px] rounded-lg px-3 py-1 text-sm font-extrabold transition ${
                  language === lang.code
                    ? 'bg-[#b45309] text-white shadow-sm'
                    : 'text-stone-700 hover:bg-stone-100'
                }`}
              >
                {lang.nativeLabel}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Live spoken-caption & screen-reader live region */}
      {(screenReader.isSpeaking || screenReader.currentText) && (
        <div
          role="status"
          aria-live="polite"
          className="border-t border-teal-200 bg-[#0b3f3c] px-4 py-2 text-sm font-medium text-teal-50"
        >
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-3">
            <div className="flex items-center gap-2 min-w-0">
              <Volume2 className="h-4 w-4 shrink-0 text-amber-300" />
              <span className="line-clamp-2">{screenReader.currentText}</span>
            </div>
            {screenReader.activeVoiceLabel && (
              <span className="shrink-0 rounded-full bg-teal-900 px-2.5 py-0.5 text-[11px] font-bold text-amber-200">
                {screenReader.activeVoiceLabel}
              </span>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
