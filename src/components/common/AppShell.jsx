import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  QrCode,
  ShieldAlert,
  Wrench,
  Search,
  Settings,
  Wifi,
  WifiOff,
  Home,
  LogIn,
  LogOut,
} from 'lucide-react';
import { useOnlineStatus } from '../../hooks/useOnlineStatus';
import { useEffect, useState } from 'react';
import { getOfflineQueue, flushOfflineQueue } from '../../utils/offlineQueue';
import { submitIncident } from '../../services/incidentService';
import { useAuth } from '../../context/AuthContext';

const PUBLIC_NAV = [
  { to: '/', label: 'QR Hub', icon: Home, end: true },
  { to: '/g/GH-024', label: 'Public Report', icon: QrCode },
  { to: '/track', label: 'Track', icon: Search },
];

const STAFF_NAV = [
  { to: '/operations', label: 'Control Room', icon: ShieldAlert, roles: ['admin', 'operator'] },
  { to: '/worker', label: 'Field Worker', icon: Wrench, roles: ['worker', 'volunteer'] },
  { to: '/admin', label: 'Admin & 500 Ghats', icon: Settings, roles: ['admin'] },
];

export default function AppShell({ children }) {
  const isOnline = useOnlineStatus();
  const { isSupabaseConfigured, staffProfile, logout } = useAuth();
  const navigate = useNavigate();
  const [queuedCount, setQueuedCount] = useState(() => getOfflineQueue().length);

  useEffect(() => {
    const syncCount = () => setQueuedCount(getOfflineQueue().length);
    window.addEventListener('pushkaralu:offline-queue-changed', syncCount);
    return () => window.removeEventListener('pushkaralu:offline-queue-changed', syncCount);
  }, []);

  useEffect(() => {
    if (isOnline && queuedCount > 0) {
      flushOfflineQueue(submitIncident).catch(() => {});
    }
  }, [isOnline, queuedCount]);

  const visibleStaffNav = isSupabaseConfigured
    ? STAFF_NAV.filter((item) => staffProfile && item.roles.includes(staffProfile.role))
    : STAFF_NAV;

  const navItems = [...PUBLIC_NAV, ...visibleStaffNav];

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen flex flex-col bg-stone-50 text-stone-900">
      <header className="sticky top-0 z-30 border-b border-amber-200/80 bg-white/95 backdrop-blur">
        <div className="mx-auto max-w-7xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
          <Link to="/" className="flex items-center gap-2.5 group">
            <img
              src="/images/logo-mark.svg"
              alt="Pushkaralu Connect"
              className="h-9 w-9 rounded-lg shadow-sm"
            />
            <div>
              <div className="flex items-center gap-2">
                <span className="font-bold tracking-tight text-stone-900 group-hover:text-amber-800">
                  Pushkaralu Connect
                </span>
                <span className="hidden sm:inline-flex items-center rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-900">
                  Godavari 2027
                </span>
              </div>
              <p className="text-[11px] text-stone-500">
                500-Ghat QR Reporting &amp; Field Operations
              </p>
            </div>
          </Link>

          <nav className="flex flex-wrap items-center gap-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    `inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
                      isActive
                        ? 'bg-amber-700 text-white shadow-sm'
                        : 'text-stone-700 hover:bg-amber-50 hover:text-amber-900'
                    }`
                  }
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
          </nav>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            {queuedCount > 0 && (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-1 font-medium text-amber-900 border border-amber-300">
                {queuedCount} queued offline
              </span>
            )}
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-medium border ${
                isOnline
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                  : 'bg-red-50 text-red-800 border-red-200'
              }`}
            >
              {isOnline ? <Wifi className="h-3 w-3" /> : <WifiOff className="h-3 w-3" />}
              {isOnline ? 'Online' : 'Offline'}
            </span>
            <span
              title={
                isSupabaseConfigured
                  ? 'Connected to Supabase backend'
                  : 'Running with local 500-ghat demo data'
              }
              className={`hidden md:inline-flex items-center rounded-full px-2.5 py-1 font-medium border ${
                isSupabaseConfigured
                  ? 'bg-sky-50 text-sky-900 border-sky-200'
                  : 'bg-stone-100 text-stone-700 border-stone-200'
              }`}
            >
              {isSupabaseConfigured ? 'Supabase Live' : 'Demo Store'}
            </span>

            {isSupabaseConfigured && (
              staffProfile ? (
                <div className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 border border-amber-200 pl-2.5 pr-1 py-0.5">
                  <span className="font-semibold text-amber-950">
                    {staffProfile.fullName}{' '}
                    <span className="text-[10px] uppercase text-amber-700">
                      ({staffProfile.role})
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="inline-flex items-center gap-1 rounded-full bg-white px-2 py-0.5 text-[11px] font-semibold text-stone-700 border border-stone-200 hover:bg-stone-100"
                  >
                    <LogOut className="h-3 w-3" />
                    Sign Out
                  </button>
                </div>
              ) : (
                <Link
                  to="/login"
                  className="inline-flex items-center gap-1 rounded-lg bg-stone-900 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-stone-800"
                >
                  <LogIn className="h-3.5 w-3.5" />
                  Staff Sign In
                </Link>
              )
            )}
          </div>
        </div>
      </header>

      <main className="flex-1 mx-auto w-full max-w-7xl px-4 py-5">{children}</main>

      <footer className="border-t border-stone-200 bg-white py-3 text-center text-xs text-stone-500">
        Pushkaralu Connect — Godavari Pushkaralu 2027 Operations Platform • Emergency Helpline:{' '}
        <strong className="text-red-700">112</strong>
      </footer>
    </div>
  );
}
