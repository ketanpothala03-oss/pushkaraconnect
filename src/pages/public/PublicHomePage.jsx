import { useEffect } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import {
  ArrowRight,
  CheckCircle2,
  FileSearch,
  HelpCircle,
  MapPin,
  QrCode,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Volume2,
} from 'lucide-react'
import { useAppState } from '../../hooks/useAppState'
import { PictureButton } from '../../components/common/PictureButton'
import { RiverMotif } from '../../components/common/RiverMotif'

const PURPOSE_HIGHLIGHTS = {
  en: [
    {
      label: 'District → Ghat → Zone → QR Point',
      body: 'Registered QR identifiers avoid riverbank GPS drift and guide field teams straight to the right facility.',
      tone: 'text-[#0f5e59]',
    },
    {
      label: 'Supervisor & Coordinator Verification',
      body: 'No incident closes without before-and-after inspection photographs and verified team sign-off.',
      tone: 'text-[#9a3412]',
    },
  ],
  te: [
    {
      label: 'జిల్లా → ఘాట్ → జోన్ → క్యూఆర్ కేంద్రం',
      body: 'నదీ తీరంలో జీపీఎస్ తప్పులు లేకుండా, నమోదు చేసిన క్యూఆర్ బోర్డుల ద్వారా ఖచ్చితమైన ప్రదేశాన్ని గుర్తిస్తాము.',
      tone: 'text-[#0f5e59]',
    },
    {
      label: 'సూపర్‌వైజర్ & కోఆర్డినేటర్ తనిఖీ',
      body: 'పని ముందు మరియు తర్వాత ఫోటోలతో రెండు దశల నిర్ధారణ తర్వాతే సమస్య పరిష్కారమైనట్లు నమోదు చేస్తాము.',
      tone: 'text-[#9a3412]',
    },
  ],
  hi: [
    {
      label: 'ज़िला → घाट → ज़ोन → QR बिंदु',
      body: 'नदी किनारे GPS की गड़बड़ी से बचते हुए पंजीकृत QR बोर्ड द्वारा सटीक स्थान की पहचान होती है।',
      tone: 'text-[#0f5e59]',
    },
    {
      label: 'सुपरवाइज़र और कोऑर्डिनेटर सत्यापन',
      body: 'कार्य से पहले और बाद की फोटो जांच तथा दो-स्तरीय पुष्टि के बिना कोई भी रिपोर्ट बंद नहीं मानी जाती।',
      tone: 'text-[#9a3412]',
    },
  ],
}

export function PublicHomePage() {
  const { language, text, readCurrentScreen, resolvedGhat } = useAppState()
  const purposeCards = PURPOSE_HIGHLIGHTS[language] || PURPOSE_HIGHLIGHTS.en
  const navigate = useNavigate()
  const location = useLocation()

  useEffect(() => {
    if (!location.hash) return
    const targetId = location.hash.slice(1)
    const target = document.getElementById(targetId)
    if (target) {
      requestAnimationFrame(() => {
        const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
        target.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' })
      })
    }
  }, [location.hash])

  return (
    <div className="space-y-8">
      {/* A. Cultural Godavari Pushkaralu Hero Section */}
      <section className="overflow-hidden rounded-3xl border-2 border-amber-300 bg-white shadow-md">
        <div className="grid grid-cols-1 lg:grid-cols-12">
          <div className="flex flex-col justify-between p-6 sm:p-8 lg:col-span-7 godavari-wave-bg">
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex items-center gap-2 rounded-full border border-amber-400 bg-amber-50 px-3.5 py-1 text-xs sm:text-sm font-extrabold text-[#9a3412]">
                  <span aria-hidden="true">🪷</span>
                  <span>{text.home.badge}</span>
                </div>
                <span className="inline-flex items-center gap-1 rounded-full border border-teal-300 bg-teal-50 px-3 py-1 text-xs font-extrabold text-teal-950">
                  <MapPin className="h-3.5 w-3.5 text-teal-700" aria-hidden="true" />
                  <span>
                    {resolvedGhat.ghat.ghatCode} • {resolvedGhat.ghat.name}
                  </span>
                </span>
              </div>

              <h1 className="hero-display font-black tracking-tight text-[#0b3f3c]">
                {text.home.heroHeading}
              </h1>

              <p className="readable-prose text-base sm:text-lg font-medium text-stone-700">
                {text.home.heroSubheading}
              </p>

              <div className="flex flex-wrap gap-2 text-xs font-extrabold text-stone-700">
                <span className="inline-flex items-center gap-1 rounded-lg bg-white/90 border border-stone-200 px-2.5 py-1">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                  <span>{text.noLoginNeeded}</span>
                </span>
                <span className="inline-flex items-center gap-1 rounded-lg bg-white/90 border border-stone-200 px-2.5 py-1">
                  <Volume2 className="h-3.5 w-3.5 text-teal-800" aria-hidden="true" />
                  <span>English • తెలుగు • हिन्दी Voice</span>
                </span>
              </div>
            </div>

            {/* Primary Pilgrim Actions */}
            <div className="mt-6 space-y-3">
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <Link
                  to="/report"
                  className="card-interactive flex min-h-[58px] items-center justify-center gap-2.5 rounded-2xl bg-[#b45309] px-5 py-3 text-base sm:text-lg font-black text-white shadow-md hover:bg-[#92400e]"
                >
                  <ShieldAlert className="h-5 w-5 shrink-0" aria-hidden="true" />
                  <span>{text.home.ctaReport}</span>
                </Link>

                <Link
                  to="/scan"
                  className="card-interactive flex min-h-[58px] items-center justify-center gap-2.5 rounded-2xl bg-[#0f5e59] px-5 py-3 text-base sm:text-lg font-black text-white shadow-md hover:bg-[#0b4743]"
                >
                  <QrCode className="h-5 w-5 shrink-0" aria-hidden="true" />
                  <span>{text.home.ctaScanQr}</span>
                </Link>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <Link
                  to="/track"
                  className="flex min-h-[48px] items-center justify-center gap-2 rounded-2xl border-2 border-teal-700 bg-white px-4 py-2 text-sm sm:text-base font-extrabold text-teal-950 hover:bg-teal-50"
                >
                  <FileSearch className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{text.home.ctaTrack}</span>
                </Link>

                <a
                  href="#how-it-works"
                  className="flex min-h-[48px] items-center justify-center gap-1.5 rounded-2xl border-2 border-stone-300 bg-white px-4 py-2 text-sm sm:text-base font-extrabold text-stone-800 hover:bg-stone-100"
                >
                  <HelpCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{text.home.ctaHowItWorks}</span>
                </a>

                <button
                  type="button"
                  onClick={() => readCurrentScreen('home')}
                  className="inline-flex min-h-[48px] items-center gap-2 rounded-2xl border-2 border-teal-300 bg-teal-50 px-4 py-2 text-sm font-extrabold text-teal-950 hover:bg-teal-100"
                >
                  <Volume2 className="h-4 w-4 shrink-0 text-teal-800" aria-hidden="true" />
                  <span>{text.listenScreen}</span>
                </button>

                <button
                  type="button"
                  onClick={() => window.dispatchEvent(new CustomEvent('pushkaralu:open-ai-helper'))}
                  className="inline-flex min-h-[48px] items-center gap-2 rounded-2xl border-2 border-amber-400 bg-amber-50 px-4 py-2 text-sm font-extrabold text-amber-950 hover:bg-amber-100"
                >
                  <Sparkles className="h-4 w-4 shrink-0 text-[#b45309]" aria-hidden="true" />
                  <span>
                    {language === 'te'
                      ? 'AI సహాయకుడిని అడగండి'
                      : language === 'hi'
                        ? 'AI सहायक से पूछें'
                        : 'Ask AI Guide'}
                  </span>
                </button>
              </div>
            </div>
          </div>

          {/* Authentic Godavari Ghat Photograph (LCP Candidate) */}
          <div className="relative min-h-[260px] lg:min-h-[380px] lg:col-span-5">
            <img
              src="/images/godavari-sunrise.jpg"
              alt="Pilgrims along the Godavari riverfront ghat at sunrise"
              width="1200"
              height="800"
              fetchPriority="high"
              decoding="sync"
              className="h-full w-full object-cover"
            />
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-stone-950/85 via-stone-950/40 to-transparent p-5">
              <div className="text-xs sm:text-sm font-extrabold text-amber-100">
                {text.home.heroPhotoCaption}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* B. Instant 3-Tile Pilgrim Access Strip (Emergency 112, Ghat Map/Toilets, Track Status) */}
      <section aria-label="Quick Pilgrim Help">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <PictureButton
            image="/images/buttons/emergency-112.svg"
            title={text.homeCards.emergencyTitle}
            subtitle={text.homeCards.emergencySub}
            badge={text.urgentBadge}
            tone="red"
            audioKey="home_emergency_card"
            speechText={`${text.homeCards.emergencyTitle}. ${text.homeCards.emergencySub}`}
            onClick={() => navigate('/emergency')}
          />

          <PictureButton
            image="/images/buttons/map.svg"
            title={text.homeCards.mapTitle}
            subtitle={text.homeCards.mapSub}
            tone="teal"
            audioKey="directory_intro"
            speechText={`${text.homeCards.mapTitle}. ${text.homeCards.mapSub}`}
            onClick={() => navigate('/directory')}
          />

          <PictureButton
            image="/images/buttons/track.jpg"
            title={text.homeCards.trackTitle}
            subtitle={text.homeCards.trackSub}
            tone="indigo"
            audioKey="home_track_card"
            speechText={`${text.homeCards.trackTitle}. ${text.homeCards.trackSub}`}
            onClick={() => navigate('/track')}
          />
        </div>
      </section>

      <RiverMotif />

      {/* C. Main 8 Service Categories Visual Cards */}
      <section aria-labelledby="categories-heading" className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2
              id="categories-heading"
              className="section-heading font-black text-[#0b3f3c]"
            >
              {text.home.categoriesTitle}
            </h2>
            <p className="mt-1 readable-prose text-base font-medium text-stone-700">
              {text.home.categoriesSubtitle}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {text.home.serviceCards.map((card) => (
            <PictureButton
              key={card.title}
              image={card.image}
              title={card.title}
              subtitle={card.hint}
              tone={card.tone}
              audioKey={`cat_${card.categoryId}`}
              speechText={`${card.title}. ${card.hint}`}
              onClick={() =>
                navigate(`/report?category=${encodeURIComponent(card.categoryId)}`)
              }
            />
          ))}
        </div>
      </section>

      <RiverMotif />

      {/* D. How It Works 7-Step Coordinated Workflow */}
      <section
        id="how-it-works"
        aria-labelledby="how-heading"
        className="scroll-mt-28 rounded-3xl border-2 border-teal-200 bg-white p-6 sm:p-8 shadow-sm space-y-5"
      >
        <div>
          <h2 id="how-heading" className="section-heading font-black text-[#0b3f3c]">
            {text.home.howTitle}
          </h2>
          <p className="mt-1 readable-prose text-base font-medium text-stone-700">
            {text.home.howSubtitle}
          </p>
        </div>

        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
          {text.home.howSteps.map((item, idx) => {
            const isFinal = idx === text.home.howSteps.length - 1
            return (
              <article
                key={item.step}
                className={`card-interactive relative flex flex-col justify-between rounded-2xl border-2 p-4 ${
                  isFinal
                    ? 'border-emerald-400 bg-emerald-50/70'
                    : 'border-amber-200 bg-[#fdfaf4]'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span
                      className={`flex h-9 w-9 items-center justify-center rounded-full text-sm font-black text-white shadow-2xs ${
                        isFinal ? 'bg-emerald-700' : 'bg-[#0f5e59]'
                      }`}
                    >
                      {item.step}
                    </span>
                    {isFinal ? (
                      <ShieldCheck className="h-5 w-5 text-emerald-700" aria-hidden="true" />
                    ) : (
                      <ArrowRight className="h-4 w-4 text-amber-700" aria-hidden="true" />
                    )}
                  </div>
                  <h3 className="mt-3 text-base font-black text-stone-950">
                    {item.title}
                  </h3>
                  <p className="mt-1 text-sm font-medium leading-relaxed text-stone-700">
                    {item.desc}
                  </p>
                </div>
              </article>
            )
          })}
        </div>
      </section>

      {/* E. Purpose & Festival Identity Section */}
      <section
        id="purpose"
        aria-labelledby="purpose-heading"
        className="scroll-mt-28 rounded-3xl border-2 border-amber-300 bg-[#fdf6e7] p-6 sm:p-8 shadow-sm space-y-5"
      >
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-7">
            <h2 id="purpose-heading" className="section-heading font-black text-[#9a3412]">
              {text.home.purposeTitle}
            </h2>
            <p className="readable-prose text-base sm:text-lg font-medium text-stone-800">
              {text.home.purposeBody}
            </p>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-1 lg:col-span-5">
            {purposeCards.map((card) => (
              <div key={card.label} className="rounded-2xl border border-amber-300 bg-white/95 p-4">
                <div className={`text-xs font-black uppercase tracking-wide ${card.tone}`}>
                  {card.label}
                </div>
                <div className="mt-1 text-sm font-semibold leading-relaxed text-stone-700">
                  {card.body}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-amber-400 bg-white/95 p-4 text-xs sm:text-sm font-bold text-stone-700">
          {text.home.prototypeNote}
        </div>
      </section>
    </div>
  )
}
