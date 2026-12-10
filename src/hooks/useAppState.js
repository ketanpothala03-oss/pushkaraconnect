import { createContext, createElement, useCallback, useContext, useEffect, useState } from 'react'
import { getAllIncidents, createIncident } from '../services/incidentService'
import {
  getAllSupervisors,
  getAllWorkers,
  getDestinationSupervisorAssignments,
} from '../services/assignmentService'
import { getAllFeedback } from '../services/feedbackService'
import { resolveQrTarget } from '../services/facilityService'
import { getNotifications, subscribeRealtime } from '../services/notificationService'
import { getCurrentUser } from '../services/authService'
import { useScreenReader } from './useScreenReader'
import { useOfflineQueue } from './useOfflineQueue'
import { getUiText } from '../utils/i18n'
import { getPageAnnouncement } from '../utils/voiceAnnouncements'

const AppContext = createContext(null)

export function AppStateProvider({ children }) {
  const [language, setLanguage] = useState(() => localStorage.getItem('pk_lang') || 'en')
  const [largeText, setLargeText] = useState(() => localStorage.getItem('pk_large_text') === 'true')
  const [highContrast, setHighContrast] = useState(
    () => localStorage.getItem('pk_high_contrast') === 'true',
  )
  const [activeQr, setActiveQr] = useState(() => localStorage.getItem('pk_active_qr') || 'GH-001')
  const [activeSubContext, setActiveSubContext] = useState('')
  const [currentUser, setCurrentUser] = useState(() => getCurrentUser())
  const [incidents, setIncidents] = useState(() => getAllIncidents())
  const [supervisors, setSupervisors] = useState(() => getAllSupervisors())
  const [destinationSupervisors, setDestinationSupervisors] = useState(() =>
    getDestinationSupervisorAssignments(),
  )
  const [workers, setWorkers] = useState(() => getAllWorkers())
  const [feedbackEntries, setFeedbackEntries] = useState(() => getAllFeedback())
  const [notifications, setNotifications] = useState(() => getNotifications())

  const screenReader = useScreenReader(language)

  const refreshAll = useCallback(() => {
    setCurrentUser(getCurrentUser())
    setIncidents(getAllIncidents())
    setSupervisors(getAllSupervisors())
    setDestinationSupervisors(getDestinationSupervisorAssignments())
    setWorkers(getAllWorkers())
    setFeedbackEntries(getAllFeedback())
    setNotifications(getNotifications())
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
    document.documentElement.lang = language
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
  const ghatLabel = `${resolvedGhat.ghat.name} (${resolvedGhat.ghat.ghatCode})`

  const buildPageAnnouncement = useCallback(
    (screenKey, extraText = '', overrideLang = null) => {
      return getPageAnnouncement(screenKey, overrideLang || language, {
        ghatLabel,
        extraText,
      })
    },
    [language, ghatLabel],
  )

  const readCurrentScreen = useCallback(
    (screenKey, extraText = '') => {
      const info = buildPageAnnouncement(screenKey, extraText)
      screenReader.speak(info.message, {
        audioKey: info.audioKey,
        fallbackAudioKey: info.audioKey,
        pageKey: info.key,
      })
    },
    [buildPageAnnouncement, screenReader],
  )

  const syncRouteAnnouncement = useCallback(
    (screenKey, { shouldSpeak = false, extraText = '', overrideLang = null } = {}) => {
      const info = buildPageAnnouncement(screenKey, extraText, overrideLang)
      if (shouldSpeak) {
        screenReader.speak(info.message, {
          audioKey: info.audioKey,
          fallbackAudioKey: info.audioKey,
          pageKey: info.key,
          overrideLang,
        })
      } else {
        screenReader.primeAnnouncement({
          text: info.message,
          audioKey: info.audioKey,
          fallbackAudioKey: info.audioKey,
          pageKey: info.key,
        })
      }
      return info
    },
    [buildPageAnnouncement, screenReader],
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
    activeSubContext,
    setActiveSubContext,
    resolvedGhat,
    currentUser,
    incidents,
    supervisors,
    destinationSupervisors,
    workers,
    feedbackEntries,
    notifications,
    refreshAll,
    submitIncidentOnline,
    screenReader,
    readCurrentScreen,
    syncRouteAnnouncement,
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
