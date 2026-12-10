import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { Lock, Loader2, AlertCircle, Info } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { getDefaultRouteForRole } from '../../services/authService';

export default function StaffLoginPage() {
  const { isSupabaseConfigured, loading, session, staffProfile, authError, login } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (!isSupabaseConfigured) {
    return (
      <div className="max-w-md mx-auto rounded-2xl border border-amber-200 bg-white p-6 shadow-sm space-y-4">
        <div className="flex items-start gap-2.5 text-amber-900">
          <Info className="h-5 w-5 text-amber-700 shrink-0 mt-0.5" />
          <div>
            <h1 className="text-lg font-bold">Demo Store Mode Active</h1>
            <p className="text-xs text-stone-600 mt-1">
              <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_ANON_KEY</code> are not
              configured, so the app is running in local Demo Store mode without login gates.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            to="/operations"
            className="rounded-lg bg-amber-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-amber-800"
          >
            Open Control Room
          </Link>
          <Link
            to="/worker"
            className="rounded-lg border border-stone-300 px-3.5 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-50"
          >
            Open Worker Console
          </Link>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20 text-sm text-stone-600 gap-2">
        <Loader2 className="h-5 w-5 animate-spin text-amber-700" />
        Checking active session...
      </div>
    );
  }

  if (session && staffProfile) {
    const requestedPath = location.state?.from?.pathname;
    const fallback = getDefaultRouteForRole(staffProfile.role);
    return <Navigate to={requestedPath || fallback} replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const { staffProfile: verified } = await login(email, password);
      const requestedPath = location.state?.from?.pathname;
      const target = requestedPath || getDefaultRouteForRole(verified.role);
      navigate(target, { replace: true });
    } catch (err) {
      setError(err.message || 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const displayError = error || authError;

  return (
    <div className="max-w-md mx-auto rounded-2xl border border-stone-200 bg-white p-6 shadow-sm space-y-4">
      <div className="space-y-1">
        <div className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-900">
          <Lock className="h-3.5 w-3.5" />
          Supabase Staff Authentication
        </div>
        <h1 className="text-xl font-extrabold text-stone-900">Staff Portal Sign In</h1>
        <p className="text-xs text-stone-600">
          Authorized Control Room operators, field workers, and administrators only. Staff
          accounts are provisioned by an administrator.
        </p>
      </div>

      {displayError && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-800 flex items-start gap-2">
          <AlertCircle className="h-4 w-4 text-red-600 shrink-0 mt-0.5" />
          <span>{displayError}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-3">
        <div>
          <label className="block text-xs font-semibold text-stone-700 mb-1">Email</label>
          <input
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="operator@pushkaralu.gov.in"
            className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm focus:border-amber-600 focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-stone-700 mb-1">Password</label>
          <input
            type="password"
            required
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
            className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm focus:border-amber-600 focus:outline-none"
          />
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-amber-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-amber-800 disabled:opacity-60"
        >
          {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
          Sign In
        </button>
      </form>

      <div className="border-t border-stone-100 pt-3 text-center text-xs text-stone-500">
        Public visitor?{' '}
        <Link to="/" className="font-semibold text-amber-800 hover:underline">
          Report or track an incident without signing in
        </Link>
      </div>
    </div>
  );
}
