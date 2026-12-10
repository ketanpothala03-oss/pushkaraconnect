import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { SUPPORTED_LANGUAGES } from '../utils/i18n'
import { normalizeTeluguSpeech } from '../utils/teluguSpeechNormalize'
import {
  getPreRecordedClipUrl,
  getPreRecordedVoiceLabel,
  hasCloudTts,
  pickBestNativeVoice,
  prepareSpeechText,
  synthesizeGoogleCloudTts,
} from '../services/ttsService'

/**
 * Context-aware accessible Screen Reader hook with Play, Pause, Resume, Stop, and Replay:
 * 1) Pre-recorded native neural audio clips (Shruti te-IN & Neerja en-IN)
 * 2) Optional Google Cloud TTS (te-IN / en-IN / hi-IN) for dynamic text
 * 3) Ranked browser Web Speech API voices preferring Indian accents
 * Includes monotonic sequence cancellation so rapid tab/route navigation never overlaps speech.
 */
export function useScreenReader(language) {
  const speechApiSupported = typeof window !== 'undefined' && 'speechSynthesis' in window
  const audioSupported = typeof window !== 'undefined' && typeof Audio !== 'undefined'
  const supported = speechApiSupported || audioSupported

  const [isSpeaking, setIsSpeaking] = useState(false)
  const [isPaused, setIsPaused] = useState(false)
  const [currentText, setCurrentText] = useState('')
  const [speechRate, setSpeechRate] = useState(0.85)
  const [speakOnTap, setSpeakOnTap] = useState(false)
  const [autoReadScreen, setAutoReadScreen] = useState(
    () => typeof localStorage !== 'undefined' && localStorage.getItem('pk_auto_voice') === 'true',
  )
  const [voices, setVoices] = useState([])
  const [activeVoiceLabel, setActiveVoiceLabel] = useState('')
  const [lastSpoken, setLastSpoken] = useState(null)

  const utteranceRef = useRef(null)
  const audioRef = useRef(null)
  const requestSeqRef = useRef(0)

  useEffect(() => {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem('pk_auto_voice', String(autoReadScreen))
    }
  }, [autoReadScreen])

  useEffect(() => {
    if (!speechApiSupported) return undefined
    const loadVoices = () => {
      const list = window.speechSynthesis.getVoices() || []
      setVoices(list)
    }
    loadVoices()
    window.speechSynthesis.addEventListener?.('voiceschanged', loadVoices)
    return () => {
      window.speechSynthesis.removeEventListener?.('voiceschanged', loadVoices)
      window.speechSynthesis.cancel()
    }
  }, [speechApiSupported])

  const getSpeechLang = useCallback(
    (langOverride) => {
      const targetCode = langOverride || language
      const match = SUPPORTED_LANGUAGES.find((l) => l.code === targetCode)
      return match ? match.speechLang : 'en-IN'
    },
    [language],
  )

  const nativeVoice = pickBestNativeVoice(voices, getSpeechLang())
  const hasNativeTeluguVoice =
    language !== 'te' || Boolean(pickBestNativeVoice(voices, 'te-IN')) || hasCloudTts()

  const cancelOngoingPlayback = useCallback(() => {
    if (speechApiSupported) {
      window.speechSynthesis.cancel()
    }
    if (audioRef.current) {
      audioRef.current.pause()
      audioRef.current.currentTime = 0
      audioRef.current = null
    }
    utteranceRef.current = null
  }, [speechApiSupported])

  const stop = useCallback(() => {
    requestSeqRef.current += 1
    cancelOngoingPlayback()
    setIsSpeaking(false)
    setIsPaused(false)
    setCurrentText('')
  }, [cancelOngoingPlayback])

  useEffect(() => () => cancelOngoingPlayback(), [cancelOngoingPlayback])

  const pause = useCallback(() => {
    if (!isSpeaking || isPaused) return
    if (audioRef.current) {
      audioRef.current.pause()
      setIsPaused(true)
      return
    }
    if (speechApiSupported && window.speechSynthesis.speaking) {
      window.speechSynthesis.pause()
      setIsPaused(true)
    }
  }, [isSpeaking, isPaused, speechApiSupported])

  const resume = useCallback(() => {
    if (!isSpeaking || !isPaused) return
    if (audioRef.current) {
      audioRef.current.play().catch(() => {})
      setIsPaused(false)
      return
    }
    if (speechApiSupported && window.speechSynthesis.paused) {
      window.speechSynthesis.resume()
      setIsPaused(false)
    }
  }, [isSpeaking, isPaused, speechApiSupported])

  const playAudioUrl = useCallback(
    (url, captionText, rate, voiceLabel, seq) => {
      if (!audioSupported || seq !== requestSeqRef.current) return false
      cancelOngoingPlayback()
      const audio = new Audio(url)
      audio.playbackRate = rate < 0.9 ? 0.78 : 1.0
      audioRef.current = audio

      audio.onplay = () => {
        if (seq !== requestSeqRef.current) return
        setIsSpeaking(true)
        setIsPaused(false)
        setCurrentText(captionText)
        setActiveVoiceLabel(voiceLabel)
      }
      audio.onended = () => {
        if (seq !== requestSeqRef.current) return
        setIsSpeaking(false)
        setIsPaused(false)
      }
      audio.onerror = () => {
        if (seq !== requestSeqRef.current) return
        setIsSpeaking(false)
        setIsPaused(false)
      }

      audio.play().catch(() => {
        if (seq !== requestSeqRef.current) return
        setIsSpeaking(false)
        setIsPaused(false)
      })
      return true
    },
    [audioSupported, cancelOngoingPlayback],
  )

  const primeAnnouncement = useCallback(
    ({ text, audioKey = null, fallbackAudioKey = null, pageKey = '' }) => {
      if (!text) return
      setLastSpoken({ text, audioKey, fallbackAudioKey, pageKey })
      setCurrentText(text)
    },
    [],
  )

  const speak = useCallback(
    async (text, options = {}) => {
      if (!supported || !text) return

      const seq = requestSeqRef.current + 1
      requestSeqRef.current = seq

      const optObj = typeof options === 'object' ? options : { overrideRate: options }
      const rate = optObj.overrideRate ?? speechRate
      const targetLanguage = optObj.overrideLang || language
      const audioKey = optObj.audioKey || null
      const fallbackAudioKey = optObj.fallbackAudioKey || null
      const pageKey = optObj.pageKey || ''

      cancelOngoingPlayback()
      setLastSpoken({ text, audioKey, fallbackAudioKey, pageKey })
      setCurrentText(text)
      setIsPaused(false)

      const speechLang = getSpeechLang(targetLanguage)
      const chosenVoice = pickBestNativeVoice(voices, speechLang)

      const clipUrl = getPreRecordedClipUrl(targetLanguage, audioKey)
      if (clipUrl) {
        playAudioUrl(clipUrl, text, rate, getPreRecordedVoiceLabel(targetLanguage), seq)
        return
      }

      const preparedText =
        targetLanguage === 'te'
          ? normalizeTeluguSpeech(text)
          : prepareSpeechText(text, targetLanguage)

      if (hasCloudTts()) {
        try {
          const dataUrl = await synthesizeGoogleCloudTts(preparedText, speechLang, rate)
          if (seq !== requestSeqRef.current) return
          if (dataUrl) {
            playAudioUrl(dataUrl, text, 1.0, `Google Neural (${speechLang})`, seq)
            return
          }
        } catch {
          if (seq !== requestSeqRef.current) return
        }
      }

      const isNonIndianEnglishFallback =
        targetLanguage === 'en' &&
        chosenVoice &&
        !(chosenVoice.lang || '').toLowerCase().endsWith('-in')

      if (
        ((targetLanguage === 'te' || targetLanguage === 'hi') && !chosenVoice) ||
        (isNonIndianEnglishFallback && fallbackAudioKey)
      ) {
        const fallbackClip = fallbackAudioKey
          ? getPreRecordedClipUrl(targetLanguage, fallbackAudioKey)
          : null
        if (fallbackClip) {
          playAudioUrl(fallbackClip, text, rate, getPreRecordedVoiceLabel(targetLanguage), seq)
          return
        }
        if ((targetLanguage === 'te' || targetLanguage === 'hi') && !chosenVoice) {
          setIsSpeaking(false)
          setIsPaused(false)
          setCurrentText(text)
          setActiveVoiceLabel(
            targetLanguage === 'hi'
              ? 'Hindi Script Caption (hi-IN browser voice unavailable)'
              : 'Telugu Script Caption (te-IN browser voice unavailable)',
          )
          return
        }
      }

      if (!speechApiSupported || seq !== requestSeqRef.current) return

      const utterance = new SpeechSynthesisUtterance(preparedText)
      utterance.lang = speechLang
      utterance.rate = rate
      utterance.pitch = 1.0
      if (chosenVoice) {
        utterance.voice = chosenVoice
      }

      utterance.onstart = () => {
        if (seq !== requestSeqRef.current) return
        setIsSpeaking(true)
        setIsPaused(false)
        setCurrentText(text)
        setActiveVoiceLabel(chosenVoice ? chosenVoice.name : speechLang)
      }
      utterance.onend = () => {
        if (seq !== requestSeqRef.current) return
        setIsSpeaking(false)
        setIsPaused(false)
      }
      utterance.onerror = () => {
        if (seq !== requestSeqRef.current) return
        setIsSpeaking(false)
        setIsPaused(false)
      }

      utteranceRef.current = utterance
      window.speechSynthesis.speak(utterance)
    },
    [
      supported,
      speechRate,
      language,
      getSpeechLang,
      voices,
      speechApiSupported,
      cancelOngoingPlayback,
      playAudioUrl,
    ],
  )

  const replay = useCallback(() => {
    if (!lastSpoken?.text) return
    speak(lastSpoken.text, {
      audioKey: lastSpoken.audioKey,
      fallbackAudioKey: lastSpoken.fallbackAudioKey,
      pageKey: lastSpoken.pageKey,
    })
  }, [lastSpoken, speak])

  return useMemo(
    () => ({
      supported,
      isSpeaking,
      isPaused,
      currentText,
      speechRate,
      setSpeechRate,
      speakOnTap,
      setSpeakOnTap,
      autoReadScreen,
      setAutoReadScreen,
      activeVoiceLabel,
      nativeVoiceName: nativeVoice?.name || '',
      hasNativeTeluguVoice,
      canReplay: Boolean(lastSpoken?.text),
      lastSpoken,
      primeAnnouncement,
      speak,
      pause,
      resume,
      replay,
      stop,
    }),
    [
      supported,
      isSpeaking,
      isPaused,
      currentText,
      speechRate,
      speakOnTap,
      autoReadScreen,
      activeVoiceLabel,
      nativeVoice,
      hasNativeTeluguVoice,
      lastSpoken,
      primeAnnouncement,
      speak,
      pause,
      resume,
      replay,
      stop,
    ],
  )
}
