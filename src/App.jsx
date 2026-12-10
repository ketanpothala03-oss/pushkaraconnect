import { useEffect, useState } from 'react'
import './App.css'
import godavariSunriseImg from './assets/godavari-sunrise.jpg'
import IncidentReportPage from './components/IncidentReportPage'
import { parseGhatFromLocation } from './utils/i18n'

const HOW_IT_WORKS_STEPS = [
  {
    number: 'Step 1',
    title: 'Scan Ghat QR Code',
    description:
      'Scan the Pushkaralu Connect QR sign at any Godavari river ghat or help post—your ghat location is detected automatically.',
    icon: (
      <svg
        width="24"
        height="24"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <rect x="3" y="3" width="7" height="7" rx="1" />
        <rect x="14" y="3" width="7" height="7" rx="1" />
        <rect x="3" y="14" width="7" height="7" rx="1" />
        <path d="M14 14h3v3h-3z" />
        <path d="M17 17h4v4h-4z" />
        <path d="M14 21h1" />
        <path d="M21 14v1" />
      </svg>
    ),
  },
  {
    number: 'Step 2',
    title: 'Tap a Picture Card',
    description:
      'Choose Telugu, English, or Hindi, listen to audio instructions if needed, and tap an image card with zero typing required.',
    icon: (
      <svg
        width="24"
        height="24"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <rect x="3" y="3" width="18" height="18" rx="3" />
        <circle cx="9" cy="9" r="2" />
        <path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21" />
      </svg>
    ),
  },
  {
    number: 'Step 3',
    title: 'Authorities Receive the Alert',
    description:
      'Festival coordination desks see the issue type, exact Godavari ghat zone, and optional photo or voice note.',
    icon: (
      <svg
        width="24"
        height="24"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z" />
        <path d="m9 12 2 2 4-4" />
      </svg>
    ),
  },
  {
    number: 'Step 4',
    title: 'Response Teams Assist',
    description:
      'Nearest medical, sanitation, water, or crowd-safety teams respond swiftly so pilgrims experience a peaceful holy dip.',
    icon: (
      <svg
        width="24"
        height="24"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
        <path d="m9 11 3 3L22 4" />
      </svg>
    ),
  },
]

const FOCUS_AREAS = [
  {
    title: 'Built for Every Pilgrim',
    detail:
      'Image-first reporting in Telugu, English, and Hindi with optional voice messages and audio guidance.',
  },
  {
    title: 'Instant Ghat Identification',
    detail:
      'QR signs along the Godavari ghats automatically fill in your exact location—no typing needed.',
  },
  {
    title: 'Clean & Safe River Ghats',
    detail:
      'Helps volunteers and festival teams keep drinking water, sanitation, and crowd flow smooth.',
  },
]

function LotusEmblem({ size = 22 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M12 4c2.4 2.7 3.2 5.4 2.2 8.2-.6 1.6-1.4 2.5-2.2 3.3-.8-.8-1.6-1.7-2.2-3.3C8.8 9.4 9.6 6.7 12 4Z" />
      <path d="M12 15.5c-2.5-.6-4.7-2-6.2-4.6 1.4-2.1 3.2-3 5.1-2.5" />
      <path d="M12 15.5c2.5-.6 4.7-2 6.2-4.6-1.4-2.1-3.2-3-5.1-2.5" />
      <path d="M3 18.5c2.5-1.4 4.5-1.4 7 0s4.5 1.4 7 0c1.4-.8 2.7-1.1 4-.8" />
    </svg>
  )
}

function getInitialPage() {
  return window.location.hash.startsWith('#report') ? 'report' : 'home'
}

function App() {
  const [currentPage, setCurrentPage] = useState(getInitialPage)
  const [qrGhatId, setQrGhatId] = useState(() =>
    parseGhatFromLocation(window.location.search, window.location.hash),
  )

  useEffect(() => {
    function handleHashChange() {
      setCurrentPage(getInitialPage())
      const parsed = parseGhatFromLocation(
        window.location.search,
        window.location.hash,
      )
      if (parsed) {
        setQrGhatId(parsed)
      }
    }

    window.addEventListener('hashchange', handleHashChange)
    return () => window.removeEventListener('hashchange', handleHashChange)
  }, [])

  function openReportPage() {
    setCurrentPage('report')
    if (!window.location.hash.startsWith('#report')) {
      window.location.hash = 'report'
    }
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function returnToHomepage(sectionId) {
    setCurrentPage('home')
    if (sectionId) {
      window.location.hash = sectionId
      requestAnimationFrame(() => {
        document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' })
      })
    } else {
      window.location.hash = ''
      window.scrollTo({ top: 0, behavior: 'smooth' })
    }
  }

  return (
    <div className="page">
      {/* Frosted-glass Header */}
      <header className="header">
        <div className="container header-inner">
          <a
            href="#top"
            className="brand"
            onClick={(event) => {
              event.preventDefault()
              returnToHomepage()
            }}
          >
            <span className="brand-mark">
              <LotusEmblem size={22} />
            </span>
            <span>
              Pushkaralu Connect
              <span className="brand-sub">Godavari Pushkaralu</span>
            </span>
          </a>

          <nav className="nav" aria-label="Primary navigation">
            <a
              href="#how-it-works"
              className="nav-link"
              onClick={(event) => {
                if (currentPage === 'report') {
                  event.preventDefault()
                  returnToHomepage('how-it-works')
                }
              }}
            >
              How It Works
            </a>
            <a
              href="#purpose"
              className="nav-link"
              onClick={(event) => {
                if (currentPage === 'report') {
                  event.preventDefault()
                  returnToHomepage('purpose')
                }
              }}
            >
              Purpose
            </a>
            {currentPage === 'home' && (
              <button
                type="button"
                className="nav-report-pill"
                onClick={openReportPage}
              >
                Report an Incident
              </button>
            )}
          </nav>
        </div>
      </header>

      <main id="top">
        {currentPage === 'report' ? (
          <IncidentReportPage
            qrGhatId={qrGhatId}
            onReturnHome={() => returnToHomepage()}
          />
        ) : (
          <>
            {/* Godavari River Sunrise Hero */}
            <section
              className="hero"
              aria-labelledby="hero-heading"
              style={{ backgroundImage: `url(${godavariSunriseImg})` }}
            >
              <div className="container hero-inner">
                <div className="hero-grid">
                  <div className="glass-panel hero-glass-main">
                    <span className="hero-badge">
                      <LotusEmblem size={16} />
                      <span>Godavari River Pilgrim Safety Initiative</span>
                    </span>
                    <h1 id="hero-heading" className="hero-title">
                      Welcome to Godavari Pushkaralu
                    </h1>
                    <p className="hero-tagline">
                      Together for a Safer, Cleaner and Smarter Pushkaralu.
                    </p>
                    <p id="purpose" className="hero-description">
                      Pushkaralu Connect empowers pilgrims, volunteers, and civic
                      teams across the Godavari river ghats to report crowd
                      congestion, drinking water needs, sanitation issues, or
                      emergencies in seconds simply by scanning a ghat QR code.
                    </p>

                    <div className="hero-actions">
                      <button
                        type="button"
                        className="btn-primary"
                        onClick={openReportPage}
                      >
                        <svg
                          width="20"
                          height="20"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2.2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          aria-hidden="true"
                        >
                          <path d="M12 9v4" />
                          <path d="M12 17h.01" />
                          <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z" />
                        </svg>
                        Report an Incident
                      </button>

                      <a href="#how-it-works" className="btn-secondary">
                        How QR Reporting Works
                      </a>
                    </div>
                  </div>

                  <aside
                    className="glass-panel hero-card"
                    aria-label="Platform highlights"
                  >
                    <div className="hero-card-header">
                      <LotusEmblem size={22} />
                      <h2 className="hero-card-title">
                        Sacred Tradition, Modern Care
                      </h2>
                    </div>
                    <ul className="highlight-list">
                      {FOCUS_AREAS.map((item) => (
                        <li key={item.title} className="highlight-item">
                          <span className="highlight-dot" aria-hidden="true" />
                          <div>
                            <strong>{item.title}</strong>
                            <span>{item.detail}</span>
                          </div>
                        </li>
                      ))}
                    </ul>
                  </aside>
                </div>
              </div>

              <div className="wave-divider" aria-hidden="true">
                <svg viewBox="0 0 1440 56" preserveAspectRatio="none">
                  <path
                    fill="#eef6f7"
                    d="M0,28 C240,56 480,0 720,28 C960,56 1200,12 1440,32 L1440,56 L0,56 Z"
                  />
                </svg>
              </div>
            </section>

            {/* Simple QR-Based Reporting Concept */}
            <section
              id="how-it-works"
              className="section"
              aria-labelledby="how-it-works-heading"
            >
              <div className="container">
                <div className="section-header">
                  <span className="section-eyebrow">
                    Simple QR-Based Reporting
                  </span>
                  <h2 id="how-it-works-heading" className="section-title">
                    How Pushkaralu Connect Works
                  </h2>
                  <p className="section-subtitle">
                    Designed for every visitor at the Godavari ghats—from
                    scanning a QR code to coordinated on-ground support.
                  </p>
                </div>

                <div className="steps-grid">
                  {HOW_IT_WORKS_STEPS.map((step) => (
                    <article key={step.number} className="step-card">
                      <div className="step-top">
                        <span className="step-icon">{step.icon}</span>
                        <span className="step-number">{step.number}</span>
                      </div>
                      <h3 className="step-title">{step.title}</h3>
                      <p className="step-description">{step.description}</p>
                    </article>
                  ))}
                </div>
              </div>
            </section>
          </>
        )}
      </main>

      {/* Footer */}
      <footer className="footer">
        <div className="container footer-inner">
          <span className="footer-brand">
            <LotusEmblem size={18} />
            <span>Pushkaralu Connect</span>
          </span>
          <span className="footer-note">
            Godavari Pushkaralu — Together for a Safer, Cleaner and Smarter
            Pushkaralu.
          </span>
        </div>
      </footer>
    </div>
  )
}

export default App
