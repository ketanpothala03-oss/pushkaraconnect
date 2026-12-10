import { Volume2 } from 'lucide-react'
import { useAppState } from '../../hooks/useAppState'

/**
 * Large, high-contrast button featuring a prominent picture illustration and
 * an integrated speaker icon to read that button out loud.
 */
export function PictureButton({
  image,
  title,
  subtitle,
  badge,
  tone = 'stone',
  selected = false,
  onClick,
  speechText,
  audioKey,
  className = '',
  size = 'md',
}) {
  const { screenReader } = useAppState()

  const toneStyles = {
    orange: 'border-orange-300 bg-orange-50/80 hover:border-orange-600 hover:bg-orange-50',
    red: 'border-red-400 bg-red-50 hover:border-red-700 hover:bg-red-100/80',
    teal: 'border-teal-300 bg-teal-50/70 hover:border-teal-700 hover:bg-teal-50',
    sky: 'border-sky-300 bg-sky-50/70 hover:border-sky-700 hover:bg-sky-50',
    blue: 'border-blue-300 bg-blue-50/70 hover:border-blue-700 hover:bg-blue-50',
    emerald: 'border-emerald-300 bg-emerald-50/70 hover:border-emerald-700 hover:bg-emerald-50',
    amber: 'border-amber-300 bg-amber-50/70 hover:border-amber-700 hover:bg-amber-50',
    indigo: 'border-indigo-300 bg-indigo-50/70 hover:border-indigo-700 hover:bg-indigo-50',
    stone: 'border-stone-300 bg-white hover:border-orange-600 hover:bg-orange-50/40',
  }

  const handleMainClick = () => {
    if (screenReader.speakOnTap && (speechText || title)) {
      screenReader.speak(speechText || `${title}. ${subtitle || ''}`, { audioKey })
    }
    onClick?.()
  }

  const handleSpeakClick = (event) => {
    event.stopPropagation()
    screenReader.speak(speechText || `${title}. ${subtitle || ''}`, { audioKey })
  }

  const imgSize = size === 'lg' ? 'h-20 w-20 sm:h-24 sm:w-24' : 'h-16 w-16 sm:h-20 sm:w-20'

  return (
    <article
      className={`card-interactive relative flex items-stretch rounded-3xl border-2 shadow-sm ${
        selected
          ? 'border-orange-700 bg-orange-100 ring-4 ring-orange-300'
          : toneStyles[tone] || toneStyles.stone
      } ${className}`}
    >
      <button
        type="button"
        onClick={handleMainClick}
        className="flex flex-1 items-center gap-4 p-4 pr-14 text-left rounded-3xl active:scale-[0.99]"
      >
        <div className="shrink-0 overflow-hidden rounded-2xl border-2 border-white bg-white shadow-sm">
          <img
            src={image}
            alt=""
            className={`${imgSize} object-cover`}
            loading="lazy"
            decoding="async"
          />
        </div>
        <div className="min-w-0 flex-1">
          {badge && (
            <span className="mb-1 inline-block rounded-full bg-stone-900 px-2.5 py-0.5 text-xs font-extrabold uppercase tracking-wide text-white">
              {badge}
            </span>
          )}
          <div className="text-lg sm:text-xl font-extrabold leading-snug text-stone-950">
            {title}
          </div>
          {subtitle && (
            <div className="mt-1 text-sm sm:text-base font-medium leading-snug text-stone-700">
              {subtitle}
            </div>
          )}
        </div>
      </button>

      {/* Dedicated Audio Icon on Every Picture Button */}
      {screenReader.supported && (
        <button
          type="button"
          onClick={handleSpeakClick}
          aria-label={`Read aloud: ${title}`}
          title={`Hear "${title}"`}
          className="absolute right-3 top-1/2 -translate-y-1/2 flex h-11 w-11 items-center justify-center rounded-full border-2 border-teal-700 bg-white text-teal-800 shadow-sm transition hover:bg-teal-700 hover:text-white active:scale-95"
        >
          <Volume2 className="h-5 w-5" aria-hidden="true" />
        </button>
      )}
    </article>
  )
}
