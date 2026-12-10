import { MapPin, CheckCircle2 } from 'lucide-react'
import { PictureButton } from '../common/PictureButton'

const FACILITY_IMAGE = {
  WASHROOM: '/images/buttons/toilet.svg',
  ACCESSIBLE_WASHROOM: '/images/buttons/toilet.svg',
  DRINKING_WATER: '/images/buttons/water.svg',
  GATE: '/images/buttons/crowd.svg',
  ACCESSIBILITY: '/images/buttons/accessibility.svg',
  MEDICAL: '/images/buttons/medical.svg',
  WASTE: '/images/buttons/garbage.svg',
  FOOD: '/images/buttons/facilities.svg',
}

export function FacilitySelector({
  ghat,
  facilities,
  selectedFacilityId,
  onSelectFacility,
}) {
  return (
    <div className="space-y-4">
      {/* Option for General Ghat Area if visitor is unsure */}
      <button
        type="button"
        onClick={() => onSelectFacility(null)}
        className={`flex w-full items-center justify-between rounded-2xl border-2 p-4 text-left transition ${
          selectedFacilityId === null
            ? 'border-orange-700 bg-orange-100 ring-4 ring-orange-200'
            : 'border-stone-300 bg-white hover:border-orange-500'
        }`}
      >
        <div className="flex items-center gap-3">
          <MapPin className="h-7 w-7 text-orange-700 shrink-0" />
          <div>
            <div className="text-lg font-extrabold text-stone-950">
              Anywhere at {ghat.name} ({ghat.ghatCode})
            </div>
            <div className="text-sm font-medium text-stone-700">
              Tap here if you are not near a specific booth
            </div>
          </div>
        </div>
        {selectedFacilityId === null && (
          <CheckCircle2 className="h-7 w-7 text-orange-700 shrink-0" />
        )}
      </button>

      {/* Specific Facility Picture Buttons */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {facilities.map((facility) => (
          <PictureButton
            key={facility.id}
            image={FACILITY_IMAGE[facility.facilityType] || '/images/buttons/map.svg'}
            title={facility.facilityName}
            subtitle={`${facility.zoneCode} • ${facility.referencePoint}`}
            badge={facility.zoneCode}
            selected={selectedFacilityId === facility.id}
            speechText={`${facility.facilityName}, near ${facility.referencePoint}`}
            onClick={() => onSelectFacility(facility)}
          />
        ))}
      </div>
    </div>
  )
}
