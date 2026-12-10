function CategoryIllustration({ categoryId }) {
  switch (categoryId) {
    case 'crowd-congestion':
      return (
        <svg viewBox="0 0 96 96" className="category-svg" aria-hidden="true">
          <circle cx="48" cy="48" r="44" fill="#FFF3E6" />
          <circle cx="30" cy="37" r="7.5" fill="#D96B1B" />
          <path
            d="M19 60c0-6.5 4.8-11 11-11s11 4.5 11 11v4H19v-4Z"
            fill="#E58B47"
          />
          <circle cx="66" cy="37" r="7.5" fill="#D96B1B" />
          <path
            d="M55 60c0-6.5 4.8-11 11-11s11 4.5 11 11v4H55v-4Z"
            fill="#E58B47"
          />
          <circle cx="48" cy="33" r="9" fill="#0F4C5C" />
          <path
            d="M34 65c0-8 6.2-13.5 14-13.5S62 57 62 65v5H34v-5Z"
            fill="#1B7A8F"
          />
          <path
            d="M25 75h46"
            stroke="#C25E16"
            strokeWidth="3.5"
            strokeLinecap="round"
          />
        </svg>
      )

    case 'drinking-water':
      return (
        <svg viewBox="0 0 96 96" className="category-svg" aria-hidden="true">
          <circle cx="48" cy="48" r="44" fill="#E8F6FA" />
          <path
            d="M48 18c-10 13-19 24-19 35a19 19 0 0 0 38 0c0-11-9-22-19-35Z"
            fill="#0EA5E9"
          />
          <path
            d="M41 53c0 5.5 3.5 9.5 8 10.5"
            stroke="#E0F2FE"
            strokeWidth="3.5"
            strokeLinecap="round"
            fill="none"
          />
          <circle cx="67" cy="64" r="12" fill="#D96B1B" />
          <path
            d="M67 58v7m0 4.5h.01"
            stroke="#FFFFFF"
            strokeWidth="3"
            strokeLinecap="round"
          />
        </svg>
      )

    case 'medical-emergency':
      return (
        <svg viewBox="0 0 96 96" className="category-svg" aria-hidden="true">
          <circle cx="48" cy="48" r="44" fill="#FEECEC" />
          <rect
            x="22"
            y="26"
            width="52"
            height="46"
            rx="12"
            fill="#FFFFFF"
            stroke="#DC2626"
            strokeWidth="3"
          />
          <path
            d="M38 26v-5a4 4 0 0 1 4-4h12a4 4 0 0 1 4 4v5"
            fill="none"
            stroke="#DC2626"
            strokeWidth="3"
          />
          <rect x="43" y="36" width="10" height="26" rx="3" fill="#DC2626" />
          <rect x="35" y="44" width="26" height="10" rx="3" fill="#DC2626" />
        </svg>
      )

    case 'sanitation-garbage':
      return (
        <svg viewBox="0 0 96 96" className="category-svg" aria-hidden="true">
          <circle cx="48" cy="48" r="44" fill="#ECFDF3" />
          <rect x="28" y="29" width="40" height="7" rx="3.5" fill="#0F4C5C" />
          <path
            d="M40 29v-4a3 3 0 0 1 3-3h10a3 3 0 0 1 3 3v4"
            fill="none"
            stroke="#0F4C5C"
            strokeWidth="3"
          />
          <path
            d="M32 36h32l-4 34a5 5 0 0 1-5 4H41a5 5 0 0 1-5-4l-4-34Z"
            fill="#15803D"
          />
          <path
            d="M42 45v19M48 45v19M54 45v19"
            stroke="#DCFCE7"
            strokeWidth="3"
            strokeLinecap="round"
          />
        </svg>
      )

    case 'missing-person':
      return (
        <svg viewBox="0 0 96 96" className="category-svg" aria-hidden="true">
          <circle cx="48" cy="48" r="44" fill="#EEF2FF" />
          <circle cx="42" cy="36" r="10" fill="#0F4C5C" />
          <path
            d="M25 68c0-9.5 7.5-16 17-16 5 0 9.5 1.8 12.5 5"
            fill="#1B7A8F"
          />
          <circle
            cx="61"
            cy="55"
            r="12"
            fill="#FFFFFF"
            stroke="#D96B1B"
            strokeWidth="4"
          />
          <path
            d="M70 64l8 8"
            stroke="#D96B1B"
            strokeWidth="4.5"
            strokeLinecap="round"
          />
          <path
            d="M58.5 51.5c0-2 1.4-3.2 3-3.2s2.8 1 2.8 2.5c0 1.4-.9 2-2 2.8-.8.6-1 1.2-1 2.2m0 3.2h.01"
            stroke="#0F4C5C"
            strokeWidth="2.4"
            strokeLinecap="round"
            fill="none"
          />
        </svg>
      )

    case 'other-problem':
    default:
      return (
        <svg viewBox="0 0 96 96" className="category-svg" aria-hidden="true">
          <circle cx="48" cy="48" r="44" fill="#FEF9E7" />
          <path
            d="M24 30h48a8 8 0 0 1 8 8v22a8 8 0 0 1-8 8H45l-12 10v-10h-9a8 8 0 0 1-8-8V38a8 8 0 0 1 8-8Z"
            fill="#0F4C5C"
          />
          <circle cx="35" cy="49" r="4" fill="#FDE68A" />
          <circle cx="48" cy="49" r="4" fill="#FDE68A" />
          <circle cx="61" cy="49" r="4" fill="#FDE68A" />
        </svg>
      )
  }
}

export default CategoryIllustration

