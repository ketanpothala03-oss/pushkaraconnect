import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { MapPin, Volume2 } from 'lucide-react'
import { useAppState } from '../../hooks/useAppState'
import { GhatLeafletMap } from '../../components/map/GhatLeafletMap'
import { PictureButton } from '../../components/common/PictureButton'

const TYPE_FILTERS = [
  { id: 'ALL', label: 'All Facilities' },
  { id: 'WASHROOM', label: 'Toilets' },
  { id: 'DRINKING_WATER', label: 'Drinking Water' },
  { id: 'MEDICAL', label: 'Medical' },
  { id: 'ACCESSIBILITY', label: 'Wheelchair / Elders' },
  { id: 'FOOD', label: 'Food / Annadanam' },
]

const IMAGE_BY_TYPE = {
  WASHROOM: '/images/buttons/toilet.svg',
  ACCESSIBLE_WASHROOM: '/images/buttons/toilet.svg',
  DRINKING_WATER: '/images/buttons/water.svg',
  MEDICAL: '/images/buttons/medical.svg',
  ACCESSIBILITY: '/images/buttons/accessibility.svg',
  GATE: '/images/buttons/crowd.svg',
  WASTE: '/images/buttons/garbage.svg',
  FOOD: '/images/buttons/facilities.svg',
}

export function GhatDirectoryPage() {
  const { resolvedGhat, text, screenReader, readCurrentScreen } = useAppState()
  const [filterType, setFilterType] = useState('ALL')
  const navigate = useNavigate()

  useEffect(() => {
    if (screenReader.autoReadScreen) {
      readCurrentScreen('directory')
    }
  }, [screenReader.autoReadScreen, readCurrentScreen])

  const filteredFacilities = resolvedGhat.facilities.filter((f) => {
    if (filterType === 'ALL') return true
    if (filterType === 'WASHROOM') {
      return f.facilityType === 'WASHROOM' || f.facilityType === 'ACCESSIBLE_WASHROOM'
    }
    return f.facilityType === filterType
  })

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border-2 border-stone-200 bg-white p-5">
        <div>
          <h1 className="text-2xl font-black text-stone-950">
            {resolvedGhat.ghat.name} ({resolvedGhat.ghat.ghatCode}) — Facilities & Map
          </h1>
          <p className="text-sm font-medium text-stone-700">
            Tap any facility below to hear directions or report an issue there.
          </p>
        </div>

        <button
          type="button"
          onClick={() => readCurrentScreen('directory')}
          className="flex min-h-[48px] items-center gap-2 rounded-2xl bg-teal-700 px-4 py-2 font-bold text-white"
        >
          <Volume2 className="h-5 w-5" />
          <span>{text.listenScreen}</span>
        </button>
      </div>

      {/* Filter Pills */}
      <div className="flex flex-wrap gap-2">
        {TYPE_FILTERS.map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => setFilterType(f.id)}
            className={`min-h-[46px] rounded-2xl border-2 px-4 py-2 text-sm font-extrabold transition ${
              filterType === f.id
                ? 'border-teal-700 bg-teal-700 text-white'
                : 'border-stone-300 bg-white text-stone-800 hover:bg-teal-50'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* Interactive Leaflet Map */}
      <GhatLeafletMap
        center={[resolvedGhat.ghat.latitude, resolvedGhat.ghat.longitude]}
        zoom={17}
        facilities={filteredFacilities}
      />

      {/* Friendly Picture Facility List */}
      <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
        {filteredFacilities.map((facility) => (
          <div key={facility.id} className="space-y-2">
            <PictureButton
              image={IMAGE_BY_TYPE[facility.facilityType] || '/images/buttons/map.svg'}
              title={facility.facilityName}
              subtitle={`${facility.zoneCode} • ${facility.referencePoint}`}
              badge={facility.operationalStatus}
              speechText={`${facility.facilityName}. Located at ${facility.zoneCode}, ${facility.referencePoint}`}
              onClick={() =>
                navigate(`/report?facilityId=${encodeURIComponent(facility.id)}`)
              }
            />
            <div className="flex items-center justify-between px-3 text-xs font-bold text-stone-600">
              <span>
                <MapPin className="mr-1 inline h-3.5 w-3.5" />
                {facility.latitude}, {facility.longitude}
              </span>
              <a
                href={`https://maps.google.com/?q=${facility.latitude},${facility.longitude}`}
                target="_blank"
                rel="noreferrer"
                className="text-teal-800 underline"
              >
                Open Directions
              </a>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
