/**
 * Subtle Godavari river-wave & traditional ghat-crest SVG divider.
 */
export function RiverMotif({ className = '' }) {
  return (
    <div className={`flex w-full items-center gap-3 overflow-hidden py-1 ${className}`} aria-hidden="true">
      <svg
        viewBox="0 0 600 24"
        fill="none"
        preserveAspectRatio="none"
        className="h-3.5 flex-1 text-teal-700/30"
      >
        <path
          d="M0 12C60 3 120 21 180 12C240 3 300 21 360 12C420 3 480 21 540 12C570 7 585 9 600 12"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
        <path
          d="M0 18C75 10 150 24 225 17C300 10 375 24 450 17C525 10 562 20 600 18"
          stroke="#d97706"
          strokeOpacity="0.35"
          strokeWidth="1.75"
          strokeLinecap="round"
        />
      </svg>
      <span className="shrink-0 text-sm text-amber-700/80 select-none">🪷</span>
      <svg
        viewBox="0 0 600 24"
        fill="none"
        preserveAspectRatio="none"
        className="h-3.5 flex-1 text-teal-700/30"
      >
        <path
          d="M0 12C60 3 120 21 180 12C240 3 300 21 360 12C420 3 480 21 540 12C570 7 585 9 600 12"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
        <path
          d="M0 18C75 10 150 24 225 17C300 10 375 24 450 17C525 10 562 20 600 18"
          stroke="#d97706"
          strokeOpacity="0.35"
          strokeWidth="1.75"
          strokeLinecap="round"
        />
      </svg>
    </div>
  )
}
