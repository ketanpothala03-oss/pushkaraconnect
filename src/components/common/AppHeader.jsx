import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import {
  AlertOctagon,
  BookOpen,
  ClipboardCheck,
  FileSearch,
  HardHat,
  HelpCircle,
  Home,
  KeyRound,
  Lock,
  LogOut,
  Map,
  MapPin,
  Menu,
  MessageSquareHeart,
  QrCode,
  Radio,
  ShieldAlert,
  X,
} from 'lucide-react'
import { useAppState } from '../../hooks/useAppState'
import { hasRoleAccess, logoutUser, ROLES } from '../../services/authService'

export function AppHeader() {
  const { text, resolvedGhat, currentUser, refreshAll, screenReader } = useAppState()
  const location = useLocation()
  const navigate = useNavigate()
  const drawerId = useId()
  const dialogRef = useRef(null)
  const sheetRef = useRef(null)
  const sentinelRef = useRef(null)
  const headerBarRef = useRef(null)
  const [isDrawerOpen, setIsDrawerOpen] = useState(false)
  const [isStuck, setIsStuck] = useState(false)

  const isReportOrGhat =
    location.pathname.startsWith('/ghat/') || location.pathname.startsWith('/report')

  const closeDrawer = useCallback(() => {
    const dialog = dialogRef.current
    if (dialog?.open) {
      dialog.close()
    }
    setIsDrawerOpen(false)
  }, [])

  const openDrawer = useCallback(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    if (!dialog.open) {
      dialog.showModal()
    }
    setIsDrawerOpen(true)
  }, [])

  // Keep React state synced with native dialog close (Escape key, form/dialog close)
  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return undefined
    const handleNativeClose = () => {
      setIsDrawerOpen(false)
    }
    dialog.addEventListener('close', handleNativeClose)
    return () => {
      dialog.removeEventListener('close', handleNativeClose)
    }
  }, [])

  // Close drawer whenever route or hash changes
  useEffect(() => {
    closeDrawer()
  }, [location.pathname, location.hash, closeDrawer])

  // Track sticky state (fallback for browsers without @container scroll-state) and sync scroll offset height
  useEffect(() => {
    const sentinel = sentinelRef.current
    const headerBar = headerBarRef.current

    let observer
    if (sentinel && typeof IntersectionObserver !== 'undefined') {
      observer = new IntersectionObserver(
        ([entry]) => {
          setIsStuck(!entry.isIntersecting && entry.boundingClientRect.top < 0)
        },
        { threshold: [0] },
      )
      observer.observe(sentinel)
    }

    const updateHeaderOffset = () => {
      if (!headerBar) return
      const heightPx = Math.ceil(headerBar.getBoundingClientRect().height)
      if (heightPx > 0) {
        document.documentElement.style.setProperty('--sticky-header-height', `${heightPx}px`)
      }
    }

    updateHeaderOffset()
    let resizeObserver
    if (headerBar && typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(updateHeaderOffset)
      resizeObserver.observe(headerBar)
    } else {
      window.addEventListener('resize', updateHeaderOffset)
    }

    return () => {
      observer?.disconnect()
      resizeObserver?.disconnect()
      window.removeEventListener('resize', updateHeaderOffset)
    }
  }, [])

  const speakIfTapEnabled = useCallback(
    (label) => {
      if (screenReader?.speakOnTap && typeof screenReader.speak === 'function') {
        screenReader.speak(label)
      }
    },
    [screenReader],
  )

  const scrollBehavior = () => {
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    return reduced ? 'auto' : 'smooth'
  }

  const handleHomeClick = (event) => {
    if (location.pathname === '/' && !location.hash) {
      event.preventDefault()
      window.scrollTo({ top: 0, behavior: scrollBehavior() })
    }
    closeDrawer()
  }

  const handleSectionLinkClick = (sectionId) => (event) => {
    event.preventDefault()
    closeDrawer()
    if (location.pathname !== '/' || location.hash !== `#${sectionId}`) {
      navigate(`/#${sectionId}`)
    }
    const target = document.getElementById(sectionId)
    if (target) {
      target.scrollIntoView({ behavior: scrollBehavior(), block: 'start' })
    }
  }

  const pilgrimLinks = [
    { to: '/', label: text.nav.publicHome, icon: Home, onSelect: handleHomeClick },
    {
      to: '/#how-it-works',
      sectionId: 'how-it-works',
      label: text.nav.howItWorks,
      icon: HelpCircle,
      onSelect: handleSectionLinkClick('how-it-works', text.nav.howItWorks),
    },
    {
      to: '/#purpose',
      sectionId: 'purpose',
      label: text.nav.purpose,
      icon: BookOpen,
      onSelect: handleSectionLinkClick('purpose', text.nav.purpose),
    },
    { to: '/report', label: text.nav.report, icon: ShieldAlert },
    { to: '/scan', label: text.nav.scanQr, icon: QrCode },
    { to: '/track', label: text.nav.track, icon: FileSearch },
    { to: '/directory', label: text.nav.directory, icon: Map },
    { to: '/feedback', label: text.nav.feedback, icon: MessageSquareHeart },
    { to: '/emergency', label: text.nav.emergency, icon: AlertOctagon, urgent: true },
  ]

  const allControllerLinks = [
    {
      to: '/operations',
      label: text.nav.operations,
      roleBadge: 'COORDINATOR',
      roles: [ROLES.COORDINATOR],
      icon: Radio,
    },
    {
      to: '/supervisor',
      label: text.nav.supervisor,
      roleBadge: 'SUPERVISOR',
      roles: [ROLES.SUPERVISOR, ROLES.COORDINATOR],
      icon: ClipboardCheck,
    },
    {
      to: '/worker',
      label: text.nav.worker,
      roleBadge: 'WORKER',
      roles: [ROLES.WORKER, ROLES.SUPERVISOR, ROLES.COORDINATOR],
      icon: HardHat,
    },
    {
      to: '/admin',
      label: text.nav.qrManager,
      roleBadge: 'COORDINATOR',
      roles: [ROLES.COORDINATOR, ROLES.SUPERVISOR],
      icon: QrCode,
    },
  ]

  const permittedControllerLinks = currentUser
    ? allControllerLinks.filter((item) => hasRoleAccess(currentUser, item.roles))
    : []

  const staffLinks = [
    ...permittedControllerLinks,
    {
      to: '/login',
      label: currentUser ? `${currentUser.name}` : 'Authority Login',
      roleBadge: currentUser ? currentUser.role : 'RESTRICTED',
      icon: currentUser ? KeyRound : Lock,
    },
  ]

  const isActivePath = (to) => {
    if (to === '/') return location.pathname === '/' && !location.hash
    if (to.startsWith('/#')) return location.pathname === '/' && location.hash === to.slice(1)
    return location.pathname.startsWith(to)
  }

  return (
    <>
      <div ref={sentinelRef} aria-hidden="true" className="h-px w-full pointer-events-none" />
      <div className={`sticky top-0 z-[1100] sticky-nav-container ${isStuck ? 'is-stuck' : ''}`}>
        <header
          ref={headerBarRef}
          className={`sticky-nav-bar border-b-2 transition-all duration-200 ${
            isStuck
              ? 'border-amber-400 bg-white/95 backdrop-blur-md shadow-md'
              : 'border-amber-200/80 bg-white'
          }`}
        >
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2.5 px-3 py-2.5 sm:px-4 sm:py-3">
            <div className="flex items-center gap-2.5 sm:gap-3">
              {/* 3-Bar Navigation Menu Trigger (All Pages including Coordinator & Supervisor) */}
              <button
                type="button"
                onClick={() => {
                  openDrawer()
                  speakIfTapEnabled(text.nav.allPages)
                }}
                aria-label={text.nav.menu}
                aria-expanded={isDrawerOpen}
                aria-controls={drawerId}
                className="flex min-h-[42px] sm:min-h-[46px] items-center gap-1.5 sm:gap-2 rounded-2xl border-2 border-[#0f5e59] bg-teal-50 px-2.5 sm:px-3 py-1.5 sm:py-2 text-xs sm:text-sm font-black text-[#0b3f3c] shadow-sm transition hover:bg-[#0f5e59] hover:text-white active:scale-[0.98]"
              >
                <Menu className="h-5 w-5 shrink-0" aria-hidden="true" />
                <span>{text.nav.menu}</span>
              </button>

              <Link to="/" onClick={handleHomeClick} className="flex items-center gap-2 sm:gap-2.5">
                <img
                  src="/favicon.svg"
                  alt=""
                  className="h-9 w-9 sm:h-11 sm:w-11 rounded-2xl border border-amber-300 shadow-sm shrink-0"
                />
                <div>
                  <div className="text-base sm:text-xl font-black tracking-tight text-[#0b3f3c] leading-tight">
                    {text.appName}
                  </div>
                  <div className="text-[11px] sm:text-xs font-bold text-[#b45309]">
                    {text.home.badge}
                  </div>
                </div>
              </Link>
            </div>

            {/* Primary Sticky Navigation Bar */}
            <nav
              aria-label="Main Navigation"
              className="flex flex-wrap items-center gap-1.5 sm:gap-2"
            >
              {isReportOrGhat && (
                <div className="flex items-center gap-1.5 rounded-xl border border-teal-300 bg-teal-50 px-2.5 py-1 text-xs font-extrabold text-teal-950">
                  <MapPin className="h-3.5 w-3.5 text-teal-700" aria-hidden="true" />
                  <span>
                    {resolvedGhat.ghat.ghatCode} • {resolvedGhat.ghat.name}
                  </span>
                </div>
              )}

              <Link
                to="/"
                onClick={handleHomeClick}
                aria-current={location.pathname === '/' && !location.hash ? 'page' : undefined}
                className={`flex min-h-[38px] sm:min-h-[42px] items-center rounded-xl px-2.5 sm:px-3.5 py-1 sm:py-1.5 text-xs sm:text-sm font-extrabold transition ${
                  location.pathname === '/' && !location.hash
                    ? 'bg-[#0f5e59] text-white nav-pill-active'
                    : 'text-stone-800 hover:bg-amber-50'
                }`}
              >
                {text.nav.publicHome}
              </Link>

              <Link
                to="/#how-it-works"
                aria-current={location.pathname === '/' && location.hash === '#how-it-works' ? 'location' : undefined}
                onClick={handleSectionLinkClick('how-it-works', text.nav.howItWorks)}
                className={`flex min-h-[38px] sm:min-h-[42px] items-center rounded-xl px-2.5 sm:px-3.5 py-1 sm:py-1.5 text-xs sm:text-sm font-extrabold transition ${
                  location.pathname === '/' && location.hash === '#how-it-works'
                    ? 'bg-[#0f5e59] text-white nav-pill-active'
                    : 'text-stone-800 hover:bg-amber-50'
                }`}
              >
                {text.nav.howItWorks}
              </Link>

              <Link
                to="/#purpose"
                aria-current={location.pathname === '/' && location.hash === '#purpose' ? 'location' : undefined}
                onClick={handleSectionLinkClick('purpose', text.nav.purpose)}
                className={`flex min-h-[38px] sm:min-h-[42px] items-center rounded-xl px-2.5 sm:px-3.5 py-1 sm:py-1.5 text-xs sm:text-sm font-extrabold transition ${
                  location.pathname === '/' && location.hash === '#purpose'
                    ? 'bg-[#0f5e59] text-white nav-pill-active'
                    : 'text-stone-800 hover:bg-amber-50'
                }`}
              >
                {text.nav.purpose}
              </Link>

              <Link
                to="/scan"
                aria-current={location.pathname === '/scan' ? 'page' : undefined}
                className={`flex min-h-[38px] sm:min-h-[42px] items-center gap-1.5 rounded-xl border-2 px-2.5 sm:px-3 py-1 sm:py-1.5 text-xs sm:text-sm font-extrabold transition ${
                  location.pathname === '/scan'
                    ? 'border-[#b45309] bg-[#b45309] text-white nav-pill-active'
                    : 'border-amber-300 bg-amber-50 text-amber-950 hover:bg-amber-100'
                }`}
              >
                <QrCode className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
                <span>{text.nav.scanQr}</span>
              </Link>

              <Link
                to="/track"
                aria-current={location.pathname === '/track' ? 'page' : undefined}
                className={`flex min-h-[38px] sm:min-h-[42px] items-center gap-1.5 rounded-xl border-2 px-2.5 sm:px-3 py-1 sm:py-1.5 text-xs sm:text-sm font-extrabold transition ${
                  location.pathname === '/track'
                    ? 'border-teal-800 bg-teal-800 text-white nav-pill-active'
                    : 'border-stone-300 bg-white text-stone-800 hover:bg-stone-100'
                }`}
              >
                <FileSearch className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
                <span>{text.nav.track}</span>
              </Link>

              <Link
                to="/feedback"
                aria-current={location.pathname === '/feedback' ? 'page' : undefined}
                className={`flex min-h-[38px] sm:min-h-[42px] items-center gap-1.5 rounded-xl border-2 px-2.5 sm:px-3 py-1 sm:py-1.5 text-xs sm:text-sm font-extrabold transition ${
                  location.pathname === '/feedback'
                    ? 'border-[#0f5e59] bg-[#0f5e59] text-white nav-pill-active'
                    : 'border-teal-300 bg-teal-50 text-teal-950 hover:bg-teal-100'
                }`}
              >
                <MessageSquareHeart className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
                <span>{text.nav.feedback}</span>
              </Link>
            </nav>
          </div>
        </header>
      </div>

      {/* Modal Slide-In Drawer for All Pages (Pilgrim & Staff/Operations) */}
      <dialog
        ref={dialogRef}
        id={drawerId}
        className="nav-drawer"
        aria-label={text.nav.allPages}
        onClick={(e) => {
          if (sheetRef.current && !sheetRef.current.contains(e.target)) {
            closeDrawer()
          }
        }}
      >
        <nav
          ref={sheetRef}
          aria-label={text.nav.allPages}
          className="nav-drawer-sheet border-r-2 border-amber-300 bg-[#fdfaf4] text-stone-950 shadow-2xl"
        >
          {/* Drawer Header */}
          <div className="flex items-center justify-between gap-2 border-b-2 border-amber-200 bg-white px-4 py-3.5">
            <div className="flex items-center gap-2.5">
              <img
                src="/favicon.svg"
                alt=""
                className="h-9 w-9 rounded-xl border border-amber-300"
              />
              <div>
                <div className="text-base font-black text-[#0b3f3c]">
                  {text.appName}
                </div>
                <div className="text-[11px] font-bold uppercase tracking-wide text-[#b45309]">
                  {text.nav.allPages}
                </div>
              </div>
            </div>

            <button
              type="button"
              autoFocus
              onClick={closeDrawer}
              aria-label={text.nav.closeMenu}
              className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border-2 border-stone-300 bg-white text-stone-800 hover:bg-stone-100"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>

          {/* Scrollable Links List */}
          <div className="space-y-6 p-4">
            {/* Pilgrim / Public Pages */}
            <div className="space-y-2">
              <div className="px-2 text-xs font-black uppercase tracking-wider text-teal-900">
                {text.nav.pilgrimSection}
              </div>
              <ul className="space-y-1.5">
                {pilgrimLinks.map((item) => {
                  const Icon = item.icon
                  const active = isActivePath(item.to)
                  return (
                    <li key={item.to}>
                      <Link
                        to={item.to}
                        aria-current={active ? 'page' : undefined}
                        onClick={(event) => {
                          if (item.onSelect) {
                            item.onSelect(event)
                          } else {
                            speakIfTapEnabled(item.label)
                            closeDrawer()
                          }
                        }}
                        className={`flex min-h-[48px] items-center justify-between gap-2 rounded-2xl border-2 px-3.5 py-2 text-sm font-extrabold transition ${
                          active
                            ? 'border-[#0f5e59] bg-[#0f5e59] text-white shadow-sm'
                            : item.urgent
                              ? 'border-red-300 bg-red-50 text-red-950 hover:bg-red-100'
                              : 'border-stone-200 bg-white text-stone-900 hover:border-amber-400 hover:bg-amber-50'
                        }`}
                      >
                        <span className="flex items-center gap-2.5">
                          <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
                          <span>{item.label}</span>
                        </span>
                        {active && (
                          <span className="rounded-full bg-white/20 px-2 py-0.5 text-[10px] font-black uppercase">
                            ●
                          </span>
                        )}
                      </Link>
                    </li>
                  )
                })}
              </ul>
            </div>

            {/* Authority Controller Portal (Restricted to signed-in staff; anonymous users see only Authority Login) */}
            <div className="space-y-2 border-t-2 border-amber-200/80 pt-4">
              <div className="flex items-center justify-between px-2">
                <div className="text-xs font-black uppercase tracking-wider text-[#9a3412]">
                  {text.nav.staffSection}
                </div>
                {currentUser && (
                  <button
                    type="button"
                    onClick={() => {
                      logoutUser()
                      refreshAll()
                      closeDrawer()
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-stone-300 bg-white px-2 py-0.5 text-[10px] font-black text-stone-700 hover:bg-red-50 hover:text-red-900"
                  >
                    <LogOut className="h-3 w-3" aria-hidden="true" />
                    <span>Sign Out</span>
                  </button>
                )}
              </div>
              {!currentUser && (
                <p className="px-2 text-[11px] font-semibold text-stone-600">
                  Operations, Supervisor, Worker, and QR Manager desks require Authority authentication.
                </p>
              )}
              <ul className="space-y-1.5">
                {staffLinks.map((item) => {
                  const Icon = item.icon
                  const active = isActivePath(item.to)
                  return (
                    <li key={item.to}>
                      <Link
                        to={item.to}
                        aria-current={active ? 'page' : undefined}
                        onClick={() => {
                          speakIfTapEnabled(item.label)
                          closeDrawer()
                        }}
                        className={`flex min-h-[48px] items-center justify-between gap-2 rounded-2xl border-2 px-3.5 py-2 text-sm font-extrabold transition ${
                          active
                            ? 'border-[#0f5e59] bg-[#0f5e59] text-white shadow-sm'
                            : 'border-stone-200 bg-white text-stone-900 hover:border-teal-500 hover:bg-teal-50/70'
                        }`}
                      >
                        <span className="flex items-center gap-2.5 min-w-0">
                          <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
                          <span className="truncate">{item.label}</span>
                        </span>
                        <span
                          className={`shrink-0 rounded-lg px-2 py-0.5 text-[10px] font-black uppercase ${
                            active
                              ? 'bg-white text-[#0b3f3c]'
                              : 'bg-stone-100 text-stone-700'
                          }`}
                        >
                          {item.roleBadge}
                        </span>
                      </Link>
                    </li>
                  )
                })}
              </ul>
            </div>
          </div>
        </nav>
      </dialog>
    </>
  )
}
