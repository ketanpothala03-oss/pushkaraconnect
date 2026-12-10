import { Link, Navigate, useLocation } from 'react-router-dom';
import { Loader2, ShieldAlert } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { getDefaultRouteForRole } from '../../services/authService';

export default function ProtectedRoute({
  allowedRoles = [],
  requireWorkerLink = false,
  children,
}) {
  const { isSupabaseConfigured, loading, session, staffProfile, logout } = useAuth();
  const location = useLocation();

  // Preserve Demo Store functionality when Supabase env vars are not configured
  if (!isSupabaseConfigured) {
    return children;
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20 text-sm text-stone-600 gap-2">
        <Loader2 className="h-5 w-5 animate-spin text-amber-700" />
        Verifying staff session...
      </div>
    );
  }

  if (!session || !staffProfile) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  const roleAllowed = allowedRoles.includes(staffProfile.role);
  const workerLinkValid = !requireWorkerLink || Boolean(staffProfile.worker);

  if (!roleAllowed || !workerLinkValid) {
    const defaultRoute = getDefaultRouteForRole(staffProfile.role);
    return (
      <div className="max-w-md mx-auto rounded-2xl border border-red-200 bg-white p-6 shadow-sm text-center space-y-3">
        <ShieldAlert className="h-8 w-8 text-red-600 mx-auto" />
        <h2 className="text-lg font-bold text-stone-900">Access Denied</h2>
        <p className="text-xs text-stone-600">
          Your account (<strong>{staffProfile.fullName}</strong>, role:{' '}
          <code>{staffProfile.role}</code>) is not authorized to access{' '}
          <code>{location.pathname}</code>.
        </p>
        <div className="flex flex-wrap justify-center gap-2 pt-2">
          <Link
            to={defaultRoute}
            className="rounded-lg bg-amber-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-amber-800"
          >
            Go to Authorized Portal
          </Link>
          <button
            type="button"
            onClick={() => logout()}
            className="rounded-lg border border-stone-300 bg-white px-3.5 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-50"
          >
            Sign Out
          </button>
        </div>
      </div>
    );
  }

  return children;
}
