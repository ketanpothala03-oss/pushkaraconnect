import { useState } from 'react'
import { useAppState } from '../../hooks/useAppState'
import { getCategoryCopy } from '../../utils/i18n'
import { INCIDENT_CATEGORIES } from '../../utils/routingRules'
import { PictureButton } from '../common/PictureButton'

const GROUP_FILTERS = [
  { id: 'all', label: 'All Problems', emoji: '✨' },
  { id: 'emergency', label: 'Emergency', emoji: '🚑' },
  { id: 'utilities', label: 'Water & Lights', emoji: '💧' },
  { id: 'sanitation', label: 'Toilets & Waste', emoji: '🧼' },
  { id: 'accessibility', label: 'Elderly Help', emoji: '♿' },
  { id: 'crowd', label: 'Crowd & Gates', emoji: '🚧' },
]

export function CategoryPictureGrid({ selectedCategory, onSelect }) {
  const { language } = useAppState()
  const [groupFilter, setGroupFilter] = useState('all')

  const visibleCategories =
    groupFilter === 'all'
      ? INCIDENT_CATEGORIES
      : INCIDENT_CATEGORIES.filter((cat) => cat.group === groupFilter)

  return (
    <div className="space-y-4">
      {/* Simple Filter Pills */}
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
            {filter.label}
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
              badge={category.isEmergency ? 'URGENT P0' : null}
              tone={category.tone}
              selected={selectedCategory === category.id}
              speechText={`${copy.title}. ${copy.hint}`}
              onClick={() => onSelect(category.id)}
            />
          )
        })}
      </div>
    </div>
  )
}
