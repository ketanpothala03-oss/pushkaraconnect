import { useEffect, useRef } from 'react'
import { BrowserRouter, Link, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { AppStateProvider, useAppState } from './hooks/useAppState'
import { getPageAnnouncement, resolveVoiceContext } from './utils/voiceAnnouncements'
import { AccessibilityAudioBar } from './components/common/AccessibilityAudioBar'
import { AppHeader } from './components/common/AppHeader'
import { OfflineBanner } from './components/common/OfflineBanner'
import { PilgrimAiHelper } from './components/common/PilgrimAiHelper'
import { RoleGuard } from './components/common/RoleGuard'
import { hasRoleAccess, ROLES } from './services/authService'
import { PublicHomePage } from './pages/public/PublicHomePage'
import { QrScannerPage } from './pages/public/QrScannerPage'
import { ReportIncidentPage } from './pages/public/ReportIncidentPage'
import { GhatDirectoryPage } from './pages/public/GhatDirectoryPage'
import { TrackComplaintPage } from './pages/public/TrackComplaintPage'
import { FeedbackPage } from './pages/public/FeedbackPage'
import { EmergencyHelpPage } from './pages/public/EmergencyHelpPage'
import { QrLandingPage } from './pages/public/QrLandingPage'
import { StaffLoginPage } from './pages/auth/StaffLoginPage'
import { OperationsDashboardPage } from './pages/operations/OperationsDashboardPage'
import { SupervisorDashboardPage } from './pages/supervisor/SupervisorDashboardPage'
import { WorkerPortalPage } from './pages/worker/WorkerPortalPage'
import { AdminDirectoryPage } from './pages/admin/AdminDirectoryPage'

function AppLayout() {
  const location = useLocation()
  const {
    text,
    currentUser,
    language,
    activeSubContext,
    screenReader,
    syncRouteAnnouncement,
  } = useAppState()

  const resolvedScreenKey = resolveVoiceContext({
    pathname: location.pathname,
    hash: location.hash,
    subContext: activeSubContext,
  })
  const isProtectedRoute =
    location.pathname.startsWith('/operations') ||
    location.pathname.startsWith('/supervisor') ||
    location.pathname.startsWith('/worker') ||
    location.pathname.startsWith('/admin') ||
    location.pathname.startsWith('/qr-generator')
  const screenKey = isProtectedRoute && !currentUser ? 'login' : resolvedScreenKey

  const lastAnnouncementSigRef = useRef('')
  const syncAnnouncementRef = useRef(syncRouteAnnouncement)
  const autoVoiceRef = useRef(Boolean(screenReader.autoReadScreen || screenReader.speakOnTap))

  useEffect(() => {
    syncAnnouncementRef.current = syncRouteAnnouncement
  }, [syncRouteAnnouncement])

  useEffect(() => {
    autoVoiceRef.current = Boolean(screenReader.autoReadScreen || screenReader.speakOnTap)
  }, [screenReader.autoReadScreen, screenReader.speakOnTap])

  useEffect(() => {
    const signature = `${screenKey}::${language}::${location.pathname}::${location.hash}`
    if (lastAnnouncementSigRef.current === signature) {
      return
    }
    const isInitialMount = lastAnnouncementSigRef.current === ''
    const previousLang = lastAnnouncementSigRef.current.split('::')[1] || language
    const languageChangedOnly = !isInitialMount && previousLang !== language
    lastAnnouncementSigRef.current = signature

    if (languageChangedOnly) {
      syncAnnouncementRef.current(screenKey, {
        shouldSpeak: Boolean(screenReader.autoReadScreen),
        overrideLang: language,
      })
      return
    }

    syncAnnouncementRef.current(screenKey, { shouldSpeak: autoVoiceRef.current })
  }, [screenKey, language, location.pathname, location.hash])

  useEffect(() => {
    const meta = getPageAnnouncement(screenKey, language)
    document.title = `${meta.title} | ${text.appName}`
  }, [screenKey, language, text.appName])

  return (
    <div className="min-h-screen flex flex-col godavari-page-surface text-stone-950">
      <a href="#main-content" className="visually-hidden skip-link">
        Skip to main content
      </a>
      <AccessibilityAudioBar currentScreenKey={screenKey} />
      <AppHeader />
      <OfflineBanner />

      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto w-full max-w-6xl flex-1 px-3 py-6 sm:px-6 sm:py-8 outline-none"
      >
        <Routes>
          <Route path="/" element={<PublicHomePage />} />
          <Route path="/scan" element={<QrScannerPage />} />
          <Route path="/ghat/:qrId" element={<QrLandingPage />} />
          <Route path="/report" element={<ReportIncidentPage />} />
          <Route path="/directory" element={<GhatDirectoryPage />} />
          <Route
            path="/qr-generator"
            element={
              <RoleGuard allowedRoles={[ROLES.COORDINATOR, ROLES.SUPERVISOR]}>
                <Navigate to="/admin" replace />
              </RoleGuard>
            }
          />
          <Route path="/track" element={<TrackComplaintPage />} />
          <Route path="/feedback" element={<FeedbackPage />} />
          <Route path="/emergency" element={<EmergencyHelpPage />} />
          <Route path="/login" element={<StaffLoginPage />} />
          <Route
            path="/operations"
            element={
              <RoleGuard allowedRoles={[ROLES.COORDINATOR]}>
                <OperationsDashboardPage />
              </RoleGuard>
            }
          />
          <Route
            path="/supervisor"
            element={
              <RoleGuard allowedRoles={[ROLES.SUPERVISOR, ROLES.COORDINATOR]}>
                <SupervisorDashboardPage />
              </RoleGuard>
            }
          />
          <Route
            path="/worker"
            element={
              <RoleGuard allowedRoles={[ROLES.WORKER, ROLES.SUPERVISOR, ROLES.COORDINATOR]}>
                <WorkerPortalPage />
              </RoleGuard>
            }
          />
          <Route
            path="/admin"
            element={
              <RoleGuard allowedRoles={[ROLES.COORDINATOR, ROLES.SUPERVISOR]}>
                <AdminDirectoryPage />
              </RoleGuard>
            }
          />
          <Route path="*" element={<PublicHomePage />} />
        </Routes>
      </main>

      <footer className="border-t-4 border-[#d97706] bg-[#0b3f3c] px-4 py-8 text-teal-50">
        <div className="mx-auto max-w-6xl space-y-6">
          <div className="grid grid-cols-1 gap-6 md:grid-cols-12">
            {/* Brand & Urgent Helpline */}
            <div className="space-y-2.5 md:col-span-5">
              <div className="flex items-center gap-2.5">
                <img
                  src="/favicon.svg"
                  alt=""
                  width="36"
                  height="36"
                  loading="lazy"
                  className="h-9 w-9 rounded-xl border border-amber-300 bg-white"
                />
                <div>
                  <div className="text-base font-black text-white">{text.appName}</div>
                  <div className="text-xs font-bold text-amber-300">{text.home.badge}</div>
                </div>
              </div>
              <p className="readable-prose text-xs font-medium text-teal-100/90">
                {text.home.prototypeNote}
              </p>
              <div className="flex flex-wrap gap-2 pt-1">
                <a
                  href="tel:112"
                  className="inline-flex min-h-[40px] items-center rounded-xl bg-red-700 px-3.5 py-1.5 text-xs font-black text-white hover:bg-red-800"
                >
                  {text.call112}
                </a>
                <a
                  href="tel:108"
                  className="inline-flex min-h-[40px] items-center rounded-xl border border-amber-400 bg-teal-900/80 px-3.5 py-1.5 text-xs font-black text-amber-200 hover:bg-teal-900"
                >
                  {text.call108}
                </a>
              </div>
            </div>

            {/* Pilgrim Quick Links */}
            <nav aria-label="Pilgrim footer links" className="space-y-2 md:col-span-4">
              <div className="text-xs font-black uppercase tracking-wider text-amber-300">
                {text.nav.pilgrimSection}
              </div>
              <ul className="grid grid-cols-2 gap-x-3 gap-y-2 text-xs font-bold">
                <li>
                  <Link to="/scan" className="text-teal-50 hover:text-amber-300 hover:underline">
                    {text.nav.scanQr}
                  </Link>
                </li>
                <li>
                  <Link to="/report" className="text-teal-50 hover:text-amber-300 hover:underline">
                    {text.nav.report}
                  </Link>
                </li>
                <li>
                  <Link to="/track" className="text-teal-50 hover:text-amber-300 hover:underline">
                    {text.nav.track}
                  </Link>
                </li>
                <li>
                  <Link to="/directory" className="text-teal-50 hover:text-amber-300 hover:underline">
                    {text.nav.directory}
                  </Link>
                </li>
                <li>
                  <Link to="/feedback" className="text-teal-50 hover:text-amber-300 hover:underline">
                    {text.nav.feedback}
                  </Link>
                </li>
                <li>
                  <Link to="/emergency" className="text-red-200 hover:text-amber-300 hover:underline">
                    {text.nav.emergency}
                  </Link>
                </li>
              </ul>
            </nav>

            {/* Operations & Authority Links — gated so ordinary pilgrims see only Authority Sign-In */}
            <nav aria-label="Staff footer links" className="space-y-2 md:col-span-3">
              <div className="text-xs font-black uppercase tracking-wider text-amber-300">
                {text.nav.staffSection}
              </div>
              <ul className="space-y-2 text-xs font-bold">
                {hasRoleAccess(currentUser, [ROLES.COORDINATOR]) && (
                  <li>
                    <Link to="/operations" className="text-teal-50 hover:text-amber-300 hover:underline">
                      {text.nav.operations}
                    </Link>
                  </li>
                )}
                {hasRoleAccess(currentUser, [ROLES.SUPERVISOR, ROLES.COORDINATOR]) && (
                  <li>
                    <Link to="/supervisor" className="text-teal-50 hover:text-amber-300 hover:underline">
                      {text.nav.supervisor}
                    </Link>
                  </li>
                )}
                {hasRoleAccess(currentUser, [ROLES.WORKER, ROLES.SUPERVISOR, ROLES.COORDINATOR]) && (
                  <li>
                    <Link to="/worker" className="text-teal-50 hover:text-amber-300 hover:underline">
                      {text.nav.worker}
                    </Link>
                  </li>
                )}
                {hasRoleAccess(currentUser, [ROLES.COORDINATOR, ROLES.SUPERVISOR]) && (
                  <li>
                    <Link to="/admin" className="text-teal-50 hover:text-amber-300 hover:underline">
                      {text.nav.qrManager}
                    </Link>
                  </li>
                )}
                <li>
                  <Link to="/login" className="text-amber-200 hover:text-white hover:underline">
                    {currentUser
                      ? `${currentUser.name} (${currentUser.role})`
                      : 'Authority Staff Login'}
                  </Link>
                </li>
              </ul>
            </nav>
          </div>
        </div>
      </footer>

      <PilgrimAiHelper />
    </div>
  )
}

export default function App() {
  return (
    <AppStateProvider>
      <BrowserRouter>
        <AppLayout />
      </BrowserRouter>
    </AppStateProvider>
  )
}
