import { useState } from 'react'
import { useAppState } from '../../hooks/useAppState'
import { getCategoryCopy } from '../../utils/i18n'
import { INCIDENT_CATEGORIES } from '../../utils/routingRules'
import { PictureButton } from '../common/PictureButton'

const GROUP_FILTERS = [
  { id: 'all', emoji: '✨' },
  { id: 'emergency', emoji: '🚑' },
  { id: 'utilities', emoji: '💧' },
  { id: 'sanitation', emoji: '🧼' },
  { id: 'accessibility', emoji: '♿' },
  { id: 'crowd', emoji: '🚧' },
]

export function CategoryPictureGrid({ selectedCategory, onSelect }) {
  const { language, text } = useAppState()
  const [groupFilter, setGroupFilter] = useState('all')

  const visibleCategories =
    groupFilter === 'all'
      ? INCIDENT_CATEGORIES
      : INCIDENT_CATEGORIES.filter((cat) => cat.group === groupFilter)

  return (
    <div className="space-y-4">
      {/* Localized Filter Pills */}
      <div className="flex flex-wrap gap-2">
        {GROUP_FILTERS.map((filter) => (
          <button
            key={filter.id}
            type="button"
            onClick={() => setGroupFilter(filter.id)}
            className={`min-h-[46px] rounded-2xl border-2 px-4 py-2 text-sm sm:text-base font-extrabold transition ${
              groupFilter === filter.id
                ? 'border-orange-700 bg-orange-700 text-white shadow-sm'
                : 'border-stone-300 bg-white text-stone-800 hover:bg-orange-50'
            }`}
          >
            <span className="mr-1.5">{filter.emoji}</span>
            {text.groupFilters?.[filter.id] || filter.id}
          </button>
        ))}
      </div>

      {/* Large Picture Buttons Grid */}
      <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
        {visibleCategories.map((category) => {
          const copy = getCategoryCopy(category.id, language)
          return (
            <PictureButton
              key={category.id}
              image={category.image}
              title={copy.title}
              subtitle={copy.hint}
              badge={category.isEmergency ? text.urgentBadge : null}
              tone={category.tone}
              selected={selectedCategory === category.id}
              speechText={`${copy.title}. ${copy.hint}`}
              audioKey={`cat_${category.id}`}
              onClick={() => onSelect(category.id)}
            />
          )
        })}
      </div>
    </div>
  )
}
