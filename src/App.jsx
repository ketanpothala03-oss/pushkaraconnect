import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import ProtectedRoute from './components/auth/ProtectedRoute';
import AppShell from './components/common/AppShell';
import HomePage from './pages/public/HomePage';
import GhatPublicPage from './pages/public/GhatPublicPage';
import TrackIncidentPage from './pages/public/TrackIncidentPage';
import StaffLoginPage from './pages/auth/StaffLoginPage';
import OperationsDashboardPage from './pages/operations/OperationsDashboardPage';
import WorkerConsolePage from './pages/worker/WorkerConsolePage';
import AdminConsolePage from './pages/admin/AdminConsolePage';

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <AppShell>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/g/:ghatCode" element={<GhatPublicPage />} />
            <Route path="/qr/:qrIdentifier" element={<GhatPublicPage />} />
            <Route path="/report" element={<Navigate to="/g/GH-024" replace />} />
            <Route path="/track" element={<TrackIncidentPage />} />
            <Route path="/login" element={<StaffLoginPage />} />

            <Route
              path="/operations"
              element={
                <ProtectedRoute allowedRoles={['admin', 'operator']}>
                  <OperationsDashboardPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/worker"
              element={
                <ProtectedRoute allowedRoles={['worker', 'volunteer']} requireWorkerLink>
                  <WorkerConsolePage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin"
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <AdminConsolePage />
                </ProtectedRoute>
              }
            />

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </AppShell>
      </BrowserRouter>
    </AuthProvider>
  );
}
