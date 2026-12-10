import { useCallback, useEffect, useRef, useState } from 'react'
import { SUPPORTED_LANGUAGES } from '../utils/i18n'

/**
 * Accessible Web Speech API hook for reading the screen and buttons out loud.
 * Built for elderly visitors, children, and first-time mobile users.
 */
export function useScreenReader(language) {
  const supported = typeof window !== 'undefined' && 'speechSynthesis' in window
  const [isSpeaking, setIsSpeaking] = useState(false)
  const [currentText, setCurrentText] = useState('')
  const [speechRate, setSpeechRate] = useState(0.85) // Slightly slower default for clarity
  const [speakOnTap, setSpeakOnTap] = useState(false)
  const [autoReadScreen, setAutoReadScreen] = useState(false)
  const [voices, setVoices] = useState([])
  const utteranceRef = useRef(null)

  useEffect(() => {
    if (!supported) return undefined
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
  }, [supported])

  const getSpeechLang = useCallback(() => {
    const match = SUPPORTED_LANGUAGES.find((l) => l.code === language)
    return match ? match.speechLang : 'en-IN'
  }, [language])

  const pickBestVoice = useCallback(
    (targetLang) => {
      if (!voices.length) return null
      const exact = voices.find((v) => v.lang.toLowerCase() === targetLang.toLowerCase())
      if (exact) return exact
      const prefix = targetLang.split('-')[0].toLowerCase()
      return voices.find((v) => v.lang.toLowerCase().startsWith(prefix)) || null
    },
    [voices],
  )

  const stop = useCallback(() => {
    if (!supported) return
    window.speechSynthesis.cancel()
    utteranceRef.current = null
    setIsSpeaking(false)
    setCurrentText('')
  }, [supported])

  const speak = useCallback(
    (text, overrideRate) => {
      if (!supported || !text) return
      window.speechSynthesis.cancel()

      const speechLang = getSpeechLang()
      const utterance = new SpeechSynthesisUtterance(text)
      utterance.lang = speechLang
      utterance.rate = overrideRate ?? speechRate
      utterance.pitch = 1.0

      const voice = pickBestVoice(speechLang)
      if (voice) {
        utterance.voice = voice
      }

      utterance.onstart = () => {
        setIsSpeaking(true)
        setCurrentText(text)
      }
      utterance.onend = () => {
        setIsSpeaking(false)
        setCurrentText('')
      }
      utterance.onerror = () => {
        setIsSpeaking(false)
        setCurrentText('')
      }

      utteranceRef.current = utterance
      window.speechSynthesis.speak(utterance)
    },
    [supported, getSpeechLang, pickBestVoice, speechRate],
  )

  return {
    supported,
    isSpeaking,
    currentText,
    speechRate,
    setSpeechRate,
    speakOnTap,
    setSpeakOnTap,
    autoReadScreen,
    setAutoReadScreen,
    speak,
    stop,
  }
}
