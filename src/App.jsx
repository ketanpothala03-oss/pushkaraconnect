import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom'
import { AppStateProvider } from './hooks/useAppState'
import { AccessibilityAudioBar } from './components/common/AccessibilityAudioBar'
import { AppHeader } from './components/common/AppHeader'
import { OfflineBanner } from './components/common/OfflineBanner'
import { PublicHomePage } from './pages/public/PublicHomePage'
import { ReportIncidentPage } from './pages/public/ReportIncidentPage'
import { GhatDirectoryPage } from './pages/public/GhatDirectoryPage'
import { TrackComplaintPage } from './pages/public/TrackComplaintPage'
import { EmergencyHelpPage } from './pages/public/EmergencyHelpPage'
import { QrLandingPage } from './pages/public/QrLandingPage'
import { OperationsDashboardPage } from './pages/operations/OperationsDashboardPage'
import { WorkerPortalPage } from './pages/worker/WorkerPortalPage'
import { AdminDirectoryPage } from './pages/admin/AdminDirectoryPage'

function getScreenKey(pathname) {
  if (pathname.startsWith('/report')) return 'report'
  if (pathname.startsWith('/directory')) return 'directory'
  if (pathname.startsWith('/track')) return 'track'
  if (pathname.startsWith('/emergency')) return 'emergency'
  return 'home'
}

function AppLayout() {
  const location = useLocation()
  const screenKey = getScreenKey(location.pathname)

  return (
    <div className="min-h-screen flex flex-col bg-[#fffbf5] text-stone-950">
      <AccessibilityAudioBar currentScreenKey={screenKey} />
      <AppHeader />
      <OfflineBanner />

      <main className="mx-auto w-full max-w-6xl flex-1 px-3 py-5 sm:px-4">
        <Routes>
          <Route path="/" element={<PublicHomePage />} />
          <Route path="/ghat/:qrId" element={<QrLandingPage />} />
          <Route path="/report" element={<ReportIncidentPage />} />
          <Route path="/directory" element={<GhatDirectoryPage />} />
          <Route path="/track" element={<TrackComplaintPage />} />
          <Route path="/emergency" element={<EmergencyHelpPage />} />
          <Route path="/operations" element={<OperationsDashboardPage />} />
          <Route path="/worker" element={<WorkerPortalPage />} />
          <Route path="/admin" element={<AdminDirectoryPage />} />
          <Route path="*" element={<PublicHomePage />} />
        </Routes>
      </main>

      <footer className="border-t border-stone-200 bg-white py-4 text-center text-xs font-semibold text-stone-600">
        Pushkaralu Connect • Godavari Pushkaralu 2027 • Accessible QR Public Help & Operations
      </footer>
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
