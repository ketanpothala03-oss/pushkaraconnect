import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { Volume2, ShieldCheck, MapPin } from 'lucide-react'
import { useAppState } from '../../hooks/useAppState'
import { PictureButton } from '../../components/common/PictureButton'
import { getCategoryCopy } from '../../utils/i18n'

const QUICK_SHORTCUTS = [
  { id: 'drinking-water-shortage', image: '/images/buttons/water.svg', tone: 'sky' },
  { id: 'toilet-cleaning', image: '/images/buttons/toilet.svg', tone: 'teal' },
  { id: 'wheelchair-assistance', image: '/images/buttons/accessibility.svg', tone: 'blue' },
  { id: 'barricade-damage', image: '/images/buttons/crowd.svg', tone: 'amber' },
]

export function PublicHomePage() {
  const { text, language, resolvedGhat, screenReader, readCurrentScreen } = useAppState()
  const navigate = useNavigate()

  useEffect(() => {
    if (screenReader.autoReadScreen) {
      readCurrentScreen('home')
    }
  }, [screenReader.autoReadScreen, readCurrentScreen])

  return (
    <div className="space-y-6">
      {/* Warm Visual Welcome Card for All Ages */}
      <section className="overflow-hidden rounded-3xl border-2 border-orange-200 bg-white shadow-sm">
        <div className="grid grid-cols-1 md:grid-cols-12">
          <div className="relative md:col-span-5 h-48 md:h-auto">
            <img
              src="/images/godavari-sunrise.jpg"
              alt="Godavari Pushkaralu riverside ghat"
              className="h-full w-full object-cover"
            />
            <div className="absolute bottom-3 left-3 rounded-2xl bg-stone-950/80 px-3 py-1.5 text-xs font-extrabold text-amber-200 backdrop-blur">
              <MapPin className="mr-1 inline h-3.5 w-3.5" />
              {resolvedGhat.ghat.ghatCode} • {resolvedGhat.ghat.districtName}
            </div>
          </div>

          <div className="flex flex-col justify-between p-5 sm:p-6 md:col-span-7">
            <div>
              <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1 text-xs font-extrabold text-emerald-900">
                <ShieldCheck className="h-4 w-4" />
                {text.noLoginNeeded}
              </div>
              <h1 className="mt-2.5 text-2xl sm:text-3xl font-black tracking-tight text-stone-950">
                {resolvedGhat.ghat.name}
              </h1>
              <p className="mt-1 text-base font-medium text-stone-700">
                {resolvedGhat.ghat.address}
              </p>
              {resolvedGhat.matchedFacility && (
                <div className="mt-2 rounded-xl border border-teal-300 bg-teal-50 px-3 py-2 text-sm font-extrabold text-teal-950">
                  QR Spot: {resolvedGhat.matchedFacility.facilityName} (
                  {resolvedGhat.matchedFacility.zoneCode})
                </div>
              )}
            </div>

            {/* Prominent Audio Help Callout */}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-teal-200 bg-teal-50 p-3.5">
              <p className="text-sm font-bold text-teal-950">{text.tapSpeakerHint}</p>
              <button
                type="button"
                onClick={() => readCurrentScreen('home')}
                className="flex min-h-[48px] items-center gap-2 rounded-xl bg-teal-700 px-4 py-2 text-sm font-extrabold text-white shadow-sm hover:bg-teal-800"
              >
                <Volume2 className="h-5 w-5" />
                <span>{text.listenScreen}</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Primary 4 Picture Action Buttons */}
      <section aria-label="Main Actions">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <PictureButton
            size="lg"
            image="/images/buttons/report-help.svg"
            title={text.homeCards.reportTitle}
            subtitle={text.homeCards.reportSub}
            tone="orange"
            speechText={`${text.homeCards.reportTitle}. ${text.homeCards.reportSub}`}
            onClick={() => navigate('/report')}
          />

          <PictureButton
            size="lg"
            image="/images/buttons/emergency-112.svg"
            title={text.homeCards.emergencyTitle}
            subtitle={text.homeCards.emergencySub}
            badge="URGENT 112"
            tone="red"
            speechText={`${text.homeCards.emergencyTitle}. ${text.homeCards.emergencySub}`}
            onClick={() => navigate('/emergency')}
          />

          <PictureButton
            size="lg"
            image="/images/buttons/map.svg"
            title={text.homeCards.mapTitle}
            subtitle={text.homeCards.mapSub}
            tone="sky"
            speechText={`${text.homeCards.mapTitle}. ${text.homeCards.mapSub}`}
            onClick={() => navigate('/directory')}
          />

          <PictureButton
            size="lg"
            image="/images/buttons/track.jpg"
            title={text.homeCards.trackTitle}
            subtitle={text.homeCards.trackSub}
            tone="indigo"
            speechText={`${text.homeCards.trackTitle}. ${text.homeCards.trackSub}`}
            onClick={() => navigate('/track')}
          />
        </div>
      </section>

      {/* One-Tap Most Needed Help Shortcuts */}
      <section className="space-y-3 rounded-3xl border-2 border-stone-200 bg-white p-5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-lg sm:text-xl font-black text-stone-950">
            Quick 1-Tap Help
          </h2>
          <span className="text-xs font-bold text-stone-500">Tap any picture</span>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {QUICK_SHORTCUTS.map((item) => {
            const copy = getCategoryCopy(item.id, language)
            return (
              <PictureButton
                key={item.id}
                image={item.image}
                title={copy.title}
                subtitle={copy.hint}
                tone={item.tone}
                speechText={`${copy.title}. ${copy.hint}`}
                onClick={() => navigate(`/report?category=${encodeURIComponent(item.id)}`)}
              />
            )
          })}
        </div>
      </section>
    </div>
  )
}
