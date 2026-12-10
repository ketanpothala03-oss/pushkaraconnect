import { useCallback, useRef, useState } from 'react'
import { SUPPORTED_LANGUAGES } from '../utils/i18n'

/**
 * Optional microphone dictation hook so users who prefer speaking over typing
 * can describe their problem by voice.
 */
export function useVoiceInput(language, onTranscript) {
  const SpeechRecognition =
    typeof window !== 'undefined'
      ? window.SpeechRecognition || window.webkitSpeechRecognition
      : null

  const supported = Boolean(SpeechRecognition)
  const [isListening, setIsListening] = useState(false)
  const [error, setError] = useState('')
  const recognitionRef = useRef(null)

  const stopListening = useCallback(() => {
    recognitionRef.current?.stop()
    setIsListening(false)
  }, [])

  const startListening = useCallback(() => {
    if (!SpeechRecognition) {
      setError('Voice typing is not supported in this browser.')
      return
    }
    setError('')
    const recognition = new SpeechRecognition()
    const langEntry = SUPPORTED_LANGUAGES.find((l) => l.code === language)
    recognition.lang = langEntry ? langEntry.speechLang : 'en-IN'
    recognition.interimResults = false
    recognition.maxAlternatives = 1

    recognition.onstart = () => setIsListening(true)
    recognition.onend = () => setIsListening(false)
    recognition.onerror = () => {
      setIsListening(false)
      setError('Could not hear clearly. Please try again or type below.')
    }
    recognition.onresult = (event) => {
      const text = event.results?.[0]?.[0]?.transcript || ''
      if (text && onTranscript) {
        onTranscript(text)
      }
    }

    recognitionRef.current = recognition
    recognition.start()
  }, [SpeechRecognition, language, onTranscript])

  return {
    supported,
    isListening,
    error,
    startListening,
    stopListening,
  }
}
