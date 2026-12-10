import { useEffect, useRef, useState } from 'react'
import L from 'leaflet'
import { Layers, Map as MapIcon, Satellite } from 'lucide-react'
import { getMarkerColorForIncident } from '../../utils/routingRules'
import { getHeatColorForRisk } from '../../utils/predictiveHotspots'

const TILE_SOURCES = {
  satellite: {
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Tiles &copy; Esri &mdash; Source: Esri, Maxar, Earthstar Geographics',
    maxZoom: 19,
  },
  labels: {
    url: 'https://services.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',
    attribution: '',
    maxZoom: 19,
  },
  street: {
    url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '&copy; OpenStreetMap contributors',
    maxZoom: 19,
  },
}

/**
 * Interactive Leaflet map defaulting to high-resolution Satellite aerial imagery
 * with optional Hybrid labels and OpenStreetMap Street toggle.
 * Supports facility markers, color-coded incident markers, and geographic risk heatmaps.
 */
export function GhatLeafletMap({
  center = [17.0005, 81.7712],
  zoom = 16,
  facilities = [],
  incidents = [],
  heatPoints = [],
  showHeatmap = false,
  defaultView = 'hybrid',
  onSelectIncident,
  onSelectFacility,
  onSelectHeatPoint,
  heightClass = 'h-80 sm:h-96',
}) {
  const [mapView, setMapView] = useState(defaultView) // 'hybrid' | 'satellite' | 'street'
  const containerRef = useRef(null)
  const mapRef = useRef(null)
  const baseLayerGroupRef = useRef(null)
  const markerLayerGroupRef = useRef(null)

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return undefined

    const map = L.map(containerRef.current, {
      center,
      zoom,
      zoomControl: true,
    })

    baseLayerGroupRef.current = L.layerGroup().addTo(map)
    markerLayerGroupRef.current = L.layerGroup().addTo(map)
    mapRef.current = map

    return () => {
      map.remove()
      mapRef.current = null
      baseLayerGroupRef.current = null
      markerLayerGroupRef.current = null
    }
  }, [])

  // Swap tile layers (Satellite / Satellite + Labels / Street) cleanly
  useEffect(() => {
    const baseGroup = baseLayerGroupRef.current
    if (!baseGroup) return

    baseGroup.clearLayers()

    if (mapView === 'street') {
      L.tileLayer(TILE_SOURCES.street.url, {
        attribution: TILE_SOURCES.street.attribution,
        maxZoom: TILE_SOURCES.street.maxZoom,
      }).addTo(baseGroup)
      return
    }

    L.tileLayer(TILE_SOURCES.satellite.url, {
      attribution: TILE_SOURCES.satellite.attribution,
      maxZoom: TILE_SOURCES.satellite.maxZoom,
    }).addTo(baseGroup)

    if (mapView === 'hybrid') {
      L.tileLayer(TILE_SOURCES.labels.url, {
        maxZoom: TILE_SOURCES.labels.maxZoom,
        opacity: 0.9,
      }).addTo(baseGroup)
    }
  }, [mapView])

  useEffect(() => {
    const map = mapRef.current
    const layerGroup = markerLayerGroupRef.current
    if (!map || !layerGroup) return

    map.setView(center, zoom)
    layerGroup.clearLayers()

    const isSatellite = mapView !== 'street'

    // Geographic Risk Heatmap Layer (rendered underneath point markers)
    if (showHeatmap && heatPoints.length > 0) {
      heatPoints.forEach((pt) => {
        if (!pt.lat || !pt.lng) return
        const color = getHeatColorForRisk(pt.riskScore)
        const intensity = Math.max(0.2, Math.min(1, pt.intensity || pt.riskScore / 100))

        L.circle([pt.lat, pt.lng], {
          radius: 900 + Math.round(intensity * 900),
          stroke: false,
          fillColor: color,
          fillOpacity: isSatellite ? 0.22 + intensity * 0.14 : 0.14 + intensity * 0.12,
        }).addTo(layerGroup)

        L.circle([pt.lat, pt.lng], {
          radius: 460 + Math.round(intensity * 420),
          stroke: false,
          fillColor: color,
          fillOpacity: 0.28 + intensity * 0.16,
        }).addTo(layerGroup)

        const core = L.circle([pt.lat, pt.lng], {
          radius: 200 + Math.round(intensity * 180),
          color: isSatellite ? '#ffffff' : color,
          weight: 2,
          opacity: 0.95,
          fillColor: color,
          fillOpacity: 0.52 + intensity * 0.24,
        })

        core.bindPopup(
          `<div style="font-family:sans-serif;min-width:200px">
            <div style="font-weight:900;font-size:13px">${pt.ghatCode} • ${pt.ghatName}</div>
            <div style="font-size:12px;font-weight:800;color:${color};margin-top:3px">
              Risk Score: ${pt.riskScore}/100 (${pt.riskLevel})
            </div>
            <div style="font-size:12px;margin-top:4px">Peak Demand: <b>${pt.dominantDomain}</b></div>
            <div style="font-size:12px">Frequency Trend: <b>${pt.growthPercent >= 0 ? `+${pt.growthPercent}%` : `${pt.growthPercent}%`}</b></div>
            <div style="font-size:11px;color:#334155;margin-top:4px">${pt.recommendationText}</div>
          </div>`,
        )

        if (onSelectHeatPoint) {
          core.on('click', () => onSelectHeatPoint(pt))
        }

        core.addTo(layerGroup)
      })
    }

    // Facility markers (teal/blue/red depending on facilityType)
    facilities.forEach((facility) => {
      const color =
        facility.facilityType === 'MEDICAL'
          ? '#dc2626'
          : facility.facilityType === 'DRINKING_WATER'
            ? '#0284c7'
            : facility.facilityType === 'ACCESSIBILITY'
              ? '#2563eb'
              : '#0f766e'

      const marker = L.circleMarker([facility.latitude, facility.longitude], {
        radius: 10,
        fillColor: color,
        color: '#ffffff',
        weight: 3,
        opacity: 1,
        fillOpacity: 0.95,
      })

      marker.bindPopup(
        `<div style="font-family:sans-serif;min-width:170px">
          <div style="font-weight:800;font-size:14px">${facility.facilityName}</div>
          <div style="font-size:12px;color:#444;margin-top:4px">${facility.referencePoint || ''}</div>
          <div style="font-size:11px;color:#0f766e;margin-top:4px">QR: ${facility.publicQrIdentifier}</div>
        </div>`,
      )

      if (onSelectFacility) {
        marker.on('click', () => onSelectFacility(facility))
      }

      marker.addTo(layerGroup)
    })

    // Incident markers (Red / Orange / Yellow / Blue / Green per Section 6B)
    incidents.forEach((inc) => {
      if (!inc.latitude || !inc.longitude) return
      const markerColor = getMarkerColorForIncident(inc)
      const marker = L.circleMarker([inc.latitude, inc.longitude], {
        radius: inc.priority === 'P0' || inc.priority === 'CRITICAL' ? 12 : 10,
        fillColor: markerColor,
        color: isSatellite ? '#ffffff' : '#0f172a',
        weight: 2.5,
        opacity: 1,
        fillOpacity: 0.95,
      })

      marker.bindPopup(
        `<div style="font-family:sans-serif;min-width:180px">
          <div style="font-weight:800;font-size:13px">${inc.incidentCode} (${inc.priority})</div>
          <div style="font-size:12px;margin-top:2px">${inc.ghatName} • ${inc.facilityName}</div>
          <div style="font-size:12px;color:#555;margin-top:4px">${inc.status}</div>
        </div>`,
      )

      if (onSelectIncident) {
        marker.on('click', () => onSelectIncident(inc))
      }

      marker.addTo(layerGroup)
    })
  }, [
    center,
    zoom,
    mapView,
    facilities,
    incidents,
    heatPoints,
    showHeatmap,
    onSelectFacility,
    onSelectIncident,
    onSelectHeatPoint,
  ])

  return (
    <div className="overflow-hidden rounded-3xl border-2 border-stone-300 bg-stone-100 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-200 bg-white px-3.5 py-2">
        <span className="text-xs font-extrabold uppercase tracking-wide text-stone-600">
          Ghat Map View
        </span>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Map layer switcher">
          <button
            type="button"
            onClick={() => setMapView('hybrid')}
            aria-pressed={mapView === 'hybrid'}
            className={`flex items-center gap-1 rounded-xl border px-2.5 py-1 text-xs font-extrabold transition ${
              mapView === 'hybrid'
                ? 'border-[#0f5e59] bg-[#0f5e59] text-white'
                : 'border-stone-300 bg-stone-50 text-stone-800 hover:bg-teal-50'
            }`}
          >
            <Layers className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Satellite + Labels</span>
          </button>

          <button
            type="button"
            onClick={() => setMapView('satellite')}
            aria-pressed={mapView === 'satellite'}
            className={`flex items-center gap-1 rounded-xl border px-2.5 py-1 text-xs font-extrabold transition ${
              mapView === 'satellite'
                ? 'border-[#0f5e59] bg-[#0f5e59] text-white'
                : 'border-stone-300 bg-stone-50 text-stone-800 hover:bg-teal-50'
            }`}
          >
            <Satellite className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Satellite Pure</span>
          </button>

          <button
            type="button"
            onClick={() => setMapView('street')}
            aria-pressed={mapView === 'street'}
            className={`flex items-center gap-1 rounded-xl border px-2.5 py-1 text-xs font-extrabold transition ${
              mapView === 'street'
                ? 'border-[#b45309] bg-[#b45309] text-white'
                : 'border-stone-300 bg-stone-50 text-stone-800 hover:bg-amber-50'
            }`}
          >
            <MapIcon className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Street Map</span>
          </button>
        </div>
      </div>

      <div ref={containerRef} className={`relative w-full ${heightClass} z-10`} />
    </div>
  )
}
