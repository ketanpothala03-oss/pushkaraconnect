import { createContext, createElement, useCallback, useContext, useEffect, useState } from 'react'
import {
  getAllIncidents,
  createIncident,
  createIncidentWithBackend,
  hydrateIncidentsFromServer,
} from '../services/incidentService'
import {
  getAllSupervisors,
  getAllWorkers,
  getDestinationSupervisorAssignments,
  hydrateDestinationAssignmentsFromServer,
  hydrateWorkersAndSupervisorsFromServer,
} from '../services/assignmentService'
import { getAllFeedback, hydrateFeedbackFromServer } from '../services/feedbackService'
import { resolveQrTarget, syncQrRegistryFromServer } from '../services/facilityService'
import {
  getNotifications,
  hydrateNotificationsFromServer,
  subscribeRealtime,
} from '../services/notificationService'
import { remoteFetchFeedback, remoteFetchIncidentsPayload } from '../services/backendSync'
import { getCurrentUser, hasRoleAccess, ROLES } from '../services/authService'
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
    async (payload) => {
      try {
        const created = await createIncidentWithBackend(payload)
        refreshAll()
        return created
      } catch (err) {
        if (typeof navigator !== 'undefined' && navigator.onLine === false) {
          throw err
        }
        // If backend unreachable in static-only fallback, still allow explicit error unless offline
        if (err?.message?.includes('Failed to fetch')) {
          throw err
        }
        const created = createIncident(payload)
        refreshAll()
        return created
      }
    },
    [refreshAll],
  )

  const syncAllFromServer = useCallback(async () => {
    try {
      const user = getCurrentUser()
      const canOps =
        Boolean(user?.token) &&
        hasRoleAccess(user, [ROLES.COORDINATOR, ROLES.SUPERVISOR, ROLES.WORKER])
      const canFeedback =
        Boolean(user?.token) && hasRoleAccess(user, [ROLES.COORDINATOR, ROLES.SUPERVISOR])

      const [incPayload, fbPayload] = await Promise.all([
        canOps ? remoteFetchIncidentsPayload().catch(() => null) : Promise.resolve(null),
        canFeedback ? remoteFetchFeedback().catch(() => null) : Promise.resolve(null),
        syncQrRegistryFromServer().catch(() => null),
      ])
      if (incPayload?.ok) {
        hydrateIncidentsFromServer(incPayload.incidents)
        hydrateDestinationAssignmentsFromServer(incPayload.destinationSupervisors)
        hydrateWorkersAndSupervisorsFromServer({
          workers: incPayload.workers,
          supervisors: incPayload.supervisors,
        })
        hydrateNotificationsFromServer(incPayload.notifications)
      }
      if (fbPayload?.ok) {
        hydrateFeedbackFromServer(fbPayload.items)
      }
      refreshAll()
    } catch {
      // Offline / dev fallback stays active seamlessly
    }
  }, [refreshAll])

  useEffect(() => {
    void syncAllFromServer()
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void syncAllFromServer()
      }
    }, 25000)
    return () => window.clearInterval(timer)
  }, [syncAllFromServer, currentUser?.token])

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
