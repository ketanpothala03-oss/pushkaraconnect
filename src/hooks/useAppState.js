import { createContext, createElement, useCallback, useContext, useEffect, useState } from 'react'
import { getAllIncidents, createIncident } from '../services/incidentService'
import { getAllWorkers } from '../services/assignmentService'
import { resolveQrTarget } from '../services/facilityService'
import { subscribeRealtime } from '../services/notificationService'
import { useScreenReader } from './useScreenReader'
import { useOfflineQueue } from './useOfflineQueue'
import { getUiText } from '../utils/i18n'

const AppContext = createContext(null)

export function AppStateProvider({ children }) {
  const [language, setLanguage] = useState(() => localStorage.getItem('pk_lang') || 'en')
  const [largeText, setLargeText] = useState(() => localStorage.getItem('pk_large_text') === 'true')
  const [highContrast, setHighContrast] = useState(
    () => localStorage.getItem('pk_high_contrast') === 'true',
  )
  const [activeQr, setActiveQr] = useState(() => localStorage.getItem('pk_active_qr') || 'GH-001')
  const [incidents, setIncidents] = useState(() => getAllIncidents())
  const [workers, setWorkers] = useState(() => getAllWorkers())

  const screenReader = useScreenReader(language)

  const refreshAll = useCallback(() => {
    setIncidents(getAllIncidents())
    setWorkers(getAllWorkers())
  }, [])

  const submitIncidentOnline = useCallback(
    (payload) => {
      const created = createIncident(payload)
      refreshAll()
      return created
    },
    [refreshAll],
  )

  const offlineQueue = useOfflineQueue(submitIncidentOnline)

  useEffect(() => {
    localStorage.setItem('pk_lang', language)
  }, [language])

  useEffect(() => {
    localStorage.setItem('pk_large_text', String(largeText))
    document.documentElement.classList.toggle('a11y-large-text', largeText)
  }, [largeText])

  useEffect(() => {
    localStorage.setItem('pk_high_contrast', String(highContrast))
    document.documentElement.classList.toggle('a11y-high-contrast', highContrast)
  }, [highContrast])

  useEffect(() => {
    localStorage.setItem('pk_active_qr', activeQr)
  }, [activeQr])

  useEffect(() => {
    const unsub = subscribeRealtime(() => {
      refreshAll()
    })
    return unsub
  }, [refreshAll])

  const resolvedGhat = resolveQrTarget(activeQr)
  const text = getUiText(language)

  const readCurrentScreen = useCallback(
    (screenKey, extraText = '') => {
      const scriptTemplate = text.screenScripts?.[screenKey] || ''
      const ghatLabel = `${resolvedGhat.ghat.name} (${resolvedGhat.ghat.ghatCode})`
      const message = `${scriptTemplate.replace('{ghat}', ghatLabel)} ${extraText}`.trim()
      screenReader.speak(message)
    },
    [text, resolvedGhat.ghat.name, resolvedGhat.ghat.ghatCode, screenReader],
  )

  const value = {
    language,
    setLanguage,
    text,
    largeText,
    setLargeText,
    highContrast,
    setHighContrast,
    activeQr,
    setActiveQr,
    resolvedGhat,
    incidents,
    workers,
    refreshAll,
    submitIncidentOnline,
    screenReader,
    readCurrentScreen,
    offlineQueue,
  }

  return createElement(AppContext.Provider, { value }, children)
}

export function useAppState() {
  const ctx = useContext(AppContext)
  if (!ctx) {
    throw new Error('useAppState must be used inside AppStateProvider')
  }
  return ctx
}
