import { useEffect, useRef } from 'react';
import L from 'leaflet';
import { CATEGORY_BY_CODE, getMarkerColorForIncident } from '../../utils/constants';

export default function IncidentMap({
  incidents = [],
  facilities = [],
  center = [17.005, 81.79],
  zoom = 12,
  selectedIncidentId = null,
  onSelectIncident = null,
  heightClass = 'h-80',
}) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const layerGroupRef = useRef(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center,
      zoom,
      scrollWheelZoom: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    layerGroupRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const layerGroup = layerGroupRef.current;
    if (!map || !layerGroup) return;

    layerGroup.clearLayers();
    const bounds = [];

    for (const fac of facilities) {
      if (!fac.latitude || !fac.longitude) continue;
      bounds.push([fac.latitude, fac.longitude]);
      L.circleMarker([fac.latitude, fac.longitude], {
        radius: 5,
        color: '#44403c',
        weight: 1.5,
        fillColor: '#f5f5f4',
        fillOpacity: 0.9,
      })
        .bindPopup(
          `<div style="font-size:12px"><strong>${fac.facility_name}</strong><br/>${fac.facility_type} • ${fac.public_qr_identifier}</div>`
        )
        .addTo(layerGroup);
    }

    for (const inc of incidents) {
      if (!inc.latitude || !inc.longitude) continue;
      bounds.push([inc.latitude, inc.longitude]);
      const color = getMarkerColorForIncident(inc);
      const isSelected = inc.id === selectedIncidentId;
      const catLabel = CATEGORY_BY_CODE[inc.category]?.label || inc.category;

      const marker = L.circleMarker([inc.latitude, inc.longitude], {
        radius: isSelected ? 11 : inc.priority === 'P0' ? 9 : 7,
        color: isSelected ? '#1c1917' : '#ffffff',
        weight: isSelected ? 3 : 2,
        fillColor: color,
        fillOpacity: 0.92,
      });

      marker.bindPopup(
        `<div style="font-size:12px;min-width:170px">
          <div style="font-weight:700">${inc.incident_code} (${inc.priority})</div>
          <div>${catLabel}</div>
          <div style="color:#57534e">${inc.ghat?.name || ''}</div>
          <div style="margin-top:4px;font-weight:600">Status: ${inc.status}</div>
        </div>`
      );

      if (onSelectIncident) {
        marker.on('click', () => onSelectIncident(inc));
      }

      marker.addTo(layerGroup);
    }

    if (bounds.length > 0 && !selectedIncidentId) {
      if (bounds.length === 1) {
        map.setView(bounds[0], 16);
      } else {
        map.fitBounds(bounds, { padding: [28, 28], maxZoom: 16 });
      }
    } else if (center) {
      map.setView(center, zoom);
    }
  }, [incidents, facilities, selectedIncidentId, center?.[0], center?.[1], zoom]);

  return (
    <div className={`w-full overflow-hidden rounded-xl border border-stone-200 bg-stone-100 ${heightClass}`}>
      <div ref={containerRef} className="h-full w-full" />
    </div>
  );
}
