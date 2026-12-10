import { useEffect, useRef } from 'react'
import L from 'leaflet'
import { getMarkerColorForIncident } from '../../utils/routingRules'

/**
 * Interactive Leaflet + OpenStreetMap component (architecture.md Sections 4, 6B & 12).
 * Supports both facility markers (public directory) and color-coded incident markers (operations).
 */
export function GhatLeafletMap({
  center = [17.0005, 81.7712],
  zoom = 16,
  facilities = [],
  incidents = [],
  onSelectIncident,
  onSelectFacility,
  heightClass = 'h-80 sm:h-96',
}) {
  const containerRef = useRef(null)
  const mapRef = useRef(null)
  const layerGroupRef = useRef(null)

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return undefined

    const map = L.map(containerRef.current, {
      center,
      zoom,
      zoomControl: true,
    })

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map)

    layerGroupRef.current = L.layerGroup().addTo(map)
    mapRef.current = map

    return () => {
      map.remove()
      mapRef.current = null
      layerGroupRef.current = null
    }
  }, [])

  useEffect(() => {
    const map = mapRef.current
    const layerGroup = layerGroupRef.current
    if (!map || !layerGroup) return

    map.setView(center, zoom)
    layerGroup.clearLayers()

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
        fillOpacity: 0.92,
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
        radius: inc.priority === 'P0' ? 12 : 10,
        fillColor: markerColor,
        color: '#0f172a',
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
  }, [center, zoom, facilities, incidents, onSelectFacility, onSelectIncident])

  return (
    <div className="overflow-hidden rounded-3xl border-2 border-stone-300 bg-stone-100 shadow-sm">
      <div ref={containerRef} className={`w-full ${heightClass} z-10`} />
    </div>
  )
}
