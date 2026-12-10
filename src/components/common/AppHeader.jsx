import { Link, useLocation } from 'react-router-dom'
import { MapPin, ShieldAlert, Radio, Wrench, QrCode, Home, FileSearch } from 'lucide-react'
import { useAppState } from '../../hooks/useAppState'

export function AppHeader() {
  const { text, resolvedGhat, incidents } = useAppState()
  const location = useLocation()

  const activeEmergencies = incidents.filter(
    (inc) => inc.priority === 'P0' && inc.status !== 'RESOLVED' && inc.status !== 'CLOSED',
  ).length

  const publicLinks = [
    { to: '/', label: text.nav.publicHome, icon: Home },
    { to: '/report', label: text.nav.report, icon: ShieldAlert },
    { to: '/directory', label: text.nav.directory, icon: MapPin },
    { to: '/track', label: text.nav.track, icon: FileSearch },
  ]

  const staffLinks = [
    { to: '/operations', label: text.nav.operations, icon: Radio, badge: activeEmergencies },
    { to: '/worker', label: text.nav.worker, icon: Wrench },
    { to: '/admin', label: text.nav.admin, icon: QrCode },
  ]

  return (
    <header className="border-b border-stone-200 bg-white">
      <div className="mx-auto max-w-6xl px-3 py-3 sm:px-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link to="/" className="flex items-center gap-3">
            <img
              src="/favicon.svg"
              alt=""
              className="h-12 w-12 rounded-2xl shadow-sm"
            />
            <div>
              <div className="text-xl sm:text-2xl font-extrabold tracking-tight text-orange-900">
                {text.appName}
              </div>
              <div className="text-xs sm:text-sm font-semibold text-stone-600">
                {text.subtitle}
              </div>
            </div>
          </Link>

          {/* Active QR Ghat Pill */}
          <Link
            to="/admin"
            className="flex items-center gap-2 rounded-2xl border-2 border-orange-200 bg-orange-50 px-3.5 py-2 text-sm font-bold text-orange-950 hover:border-orange-500"
          >
            <QrCode className="h-5 w-5 text-orange-700 shrink-0" />
            <div>
              <div className="text-[11px] uppercase tracking-wider text-orange-700">
                {text.currentGhat}
              </div>
              <div className="text-sm font-extrabold">
                {resolvedGhat.ghat.ghatCode} • {resolvedGhat.ghat.name}
              </div>
            </div>
          </Link>
        </div>

        {/* Navigation: Visitor Tabs & Operations/Worker Portals */}
        <nav
          aria-label="Primary Navigation"
          className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-stone-100 pt-3"
        >
          <div className="flex flex-wrap gap-1.5">
            {publicLinks.map((item) => {
              const Icon = item.icon
              const active = location.pathname === item.to
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className={`flex min-h-[44px] items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-bold transition ${
                    active
                      ? 'bg-orange-700 text-white shadow-sm'
                      : 'bg-stone-100 text-stone-800 hover:bg-orange-100'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </Link>
              )
            })}
          </div>

          <div className="flex flex-wrap gap-1.5">
            {staffLinks.map((item) => {
              const Icon = item.icon
              const active = location.pathname === item.to
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className={`flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3 py-2 text-xs sm:text-sm font-bold transition ${
                    active
                      ? 'border-teal-800 bg-teal-800 text-white'
                      : 'border-stone-300 bg-white text-stone-700 hover:bg-stone-100'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                  {item.badge > 0 && (
                    <span className="ml-1 rounded-full bg-red-600 px-2 py-0.5 text-xs font-extrabold text-white">
                      {item.badge}
                    </span>
                  )}
                </Link>
              )
            })}
          </div>
        </nav>
      </div>
    </header>
  )
}
