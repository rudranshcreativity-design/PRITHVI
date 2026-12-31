import { memo, useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import {
  CUTTACK_CENTER,
  FLOODPLAIN_ZONES,
  KATHAJODI_RIVER_PATH,
  MAHANADI_RIVER_PATH,
  ROAD_NODES,
} from '../../lib/data/cuttackData';
import type {
  CitizenReport,
  GeoRegion,
  HazardEvent,
  Hospital,
  RoadEdge,
  SensorNode,
  Shelter,
} from '../../types/prithvi';

export interface GisLayerFlags {
  rivers: boolean;
  floodplains: boolean;
  regions: boolean;
  roads: boolean;
  hospitals: boolean;
  shelters: boolean;
  sensors: boolean;
  reports: boolean;
  heatmap: boolean;
}

export const DEFAULT_GIS_LAYERS: GisLayerFlags = {
  rivers: true,
  floodplains: true,
  regions: true,
  roads: true,
  hospitals: true,
  shelters: true,
  sensors: true,
  reports: true,
  heatmap: true,
};

interface CuttackGisMapProps {
  heightClass?: string;
  regions: GeoRegion[];
  hazards: HazardEvent[];
  hospitals: Hospital[];
  shelters: Shelter[];
  sensors: SensorNode[];
  roadEdges: RoadEdge[];
  reports: CitizenReport[];
  layers?: GisLayerFlags;
  selectedRegionId?: string;
  centerOverride?: [number, number];
  twinTimeHour?: number; // 0-24 temporal flood expansion simulation
  highlightRouteEdgeIds?: string[];
  secondaryRouteEdgeIds?: string[];
  customRoutePolyline?: [number, number][];
  userMarkerCoords?: [number, number];
  homeMarkerCoords?: [number, number];
  onRegionSelect?: (regionId: string) => void;
  onMapClick?: (lat: number, lng: number) => void;
  showLayerControls?: boolean;
}

function CuttackGisMapInner({
  heightClass = 'h-[420px]',
  regions,
  hazards,
  hospitals,
  shelters,
  sensors,
  roadEdges,
  reports,
  layers: externalLayers,
  selectedRegionId = 'all',
  centerOverride,
  twinTimeHour = 10,
  highlightRouteEdgeIds = [],
  secondaryRouteEdgeIds = [],
  customRoutePolyline,
  userMarkerCoords,
  homeMarkerCoords,
  onRegionSelect,
  onMapClick,
  showLayerControls = true,
}: CuttackGisMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const overlayGroupRef = useRef<L.LayerGroup | null>(null);
  const coordsSpanRef = useRef<HTMLSpanElement>(null);
  const onRegionSelectRef = useRef(onRegionSelect);
  onRegionSelectRef.current = onRegionSelect;

  const [internalLayers, setInternalLayers] = useState<GisLayerFlags>(
    externalLayers ?? DEFAULT_GIS_LAYERS
  );

  const activeLayers = externalLayers ?? internalLayers;

  const toggleLayer = (key: keyof GisLayerFlags) => {
    setInternalLayers((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  // Initialize Leaflet map once with ResizeObserver to prevent clipped/blank tiles
  useEffect(() => {
    const el = containerRef.current;
    if (!el || mapRef.current) return;

    const map = L.map(el, {
      center: CUTTACK_CENTER,
      zoom: 12,
      zoomControl: true,
      scrollWheelZoom: true,
    });

    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors · Illustrative PRITHVI overlays',
      maxZoom: 19,
      keepBuffer: 2,
      updateWhenIdle: true,
    }).addTo(map);

    overlayGroupRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    // Direct DOM update on mousemove -> zero React re-renders while panning/hovering
    map.on('mousemove', (e: L.LeafletMouseEvent) => {
      if (coordsSpanRef.current && e.latlng) {
        coordsSpanRef.current.textContent = `${e.latlng.lat.toFixed(4)}°N, ${e.latlng.lng.toFixed(4)}°E`;
      }
    });

    let resizeRaf = 0;
    const ro = typeof ResizeObserver !== 'undefined'
      ? new ResizeObserver(() => {
          cancelAnimationFrame(resizeRaf);
          resizeRaf = requestAnimationFrame(() => {
            try {
              map.invalidateSize({ pan: false });
            } catch {
              // Ignore if map was removed mid-frame
            }
          });
        })
      : null;
    ro?.observe(el);

    return () => {
      cancelAnimationFrame(resizeRaf);
      ro?.disconnect();
      try {
        map.remove();
      } catch {
        // Ignore teardown error
      }
      mapRef.current = null;
      overlayGroupRef.current = null;
    };
  }, []);

  // Wire click callback safely
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !onMapClick) return;
    const handler = (e: L.LeafletMouseEvent) => {
      if (e.latlng) onMapClick(e.latlng.lat, e.latlng.lng);
    };
    map.on('click', handler);
    return () => {
      map.off('click', handler);
    };
  }, [onMapClick]);

  // Smooth pan when selectedRegionId or searched city centerOverride changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    try {
      if (centerOverride && Number.isFinite(centerOverride[0]) && Number.isFinite(centerOverride[1])) {
        map.setView(centerOverride, 12, { animate: true });
      } else if (selectedRegionId === 'all') {
        map.setView(CUTTACK_CENTER, 12, { animate: true });
      } else {
        const reg = regions.find((r) => r.id === selectedRegionId);
        if (reg && Array.isArray(reg.center)) {
          map.setView(reg.center, 13, { animate: true });
        }
      }
    } catch {
      // Ignore view error during unmount
    }
  }, [selectedRegionId, centerOverride, regions]);

  // Redraw synchronized geospatial & 4D layers
  useEffect(() => {
    const group = overlayGroupRef.current;
    if (!group) return;
    group.clearLayers();

    // Temporal expansion multiplier for 4D Digital Twin (peaks around hour 12-14)
    const stormPulse = Math.max(0.25, Math.sin((Math.min(24, Math.max(0, twinTimeHour)) / 24) * Math.PI));
    const nodeMap = new Map(ROAD_NODES.map((n) => [n.id, n]));

    if (activeLayers.rivers) {
      L.polyline(MAHANADI_RIVER_PATH, {
        color: '#0ea5e9',
        weight: 5,
        opacity: 0.72,
      })
        .bindPopup('<strong>Mahanadi River (North Branch)</strong><br/><span style="color:#94a3b8;font-size:11px">Simplified public-reference centerline</span>')
        .addTo(group);

      L.polyline(KATHAJODI_RIVER_PATH, {
        color: '#0284c7',
        weight: 4,
        opacity: 0.68,
      })
        .bindPopup('<strong>Kathajodi River (South Branch)</strong><br/><span style="color:#94a3b8;font-size:11px">Simplified public-reference centerline</span>')
        .addTo(group);
    }

    if (activeLayers.floodplains) {
      for (const fp of FLOODPLAIN_ZONES) {
        const opacity = fp.severity === 'High' ? 0.14 + stormPulse * 0.24 : 0.08 + stormPulse * 0.14;
        L.polygon(fp.polygon, {
          color: fp.severity === 'High' ? '#38bdf8' : '#14b8a6',
          weight: 1,
          dashArray: '4 4',
          fillColor: fp.severity === 'High' ? '#0ea5e9' : '#14b8a6',
          fillOpacity: opacity,
        })
          .bindPopup(
            `<strong>${fp.name}</strong><br/><span style="font-size:11px;color:#fbbf24">SIMULATED · T+${twinTimeHour}h expansion factor ${(stormPulse * 100).toFixed(0)}%</span>`
          )
          .addTo(group);
      }
    }

    if (activeLayers.regions) {
      for (const reg of regions) {
        const isSelected = selectedRegionId === reg.id;
        const riskColor =
          reg.vulnerabilityIndex >= 0.72 ? '#ef4444' : reg.vulnerabilityIndex >= 0.58 ? '#f59e0b' : '#10b981';
        const poly = L.polygon(reg.boundsPolygon, {
          color: isSelected ? '#f8fafc' : riskColor,
          weight: isSelected ? 2 : 1,
          fillColor: riskColor,
          fillOpacity: isSelected ? 0.18 : 0.06,
        });
        poly.bindPopup(
          `<div style="font-size:12px">
            <strong>${reg.name}</strong><br/>
            <span style="color:#94a3b8">${reg.type.toUpperCase()} · Pop est. ${reg.populationEst.toLocaleString()}</span><br/>
            <span>Vulnerability: <strong>${Math.round(reg.vulnerabilityIndex * 100)}%</strong> · Drainage: ${Math.round(reg.drainageIndex * 100)}%</span><br/>
            <span style="color:#fbbf24;font-size:10px">SIMULATED ILLUSTRATIVE PROFILE</span>
          </div>`
        );
        poly.on('click', () => onRegionSelectRef.current?.(reg.id));
        poly.addTo(group);
      }
    }

    if (activeLayers.heatmap) {
      for (const h of hazards) {
        const rColor =
          h.severity === 'Critical'
            ? '#ef4444'
            : h.severity === 'Warning'
              ? '#f59e0b'
              : h.severity === 'Watch'
                ? '#eab308'
                : '#0ea5e9';
        const radius = (650 + h.riskScore * 950) * (0.7 + stormPulse * 0.45);
        L.circle(h.coordinates, {
          radius,
          color: rColor,
          weight: 1,
          fillColor: rColor,
          fillOpacity: h.severity === 'Critical' ? 0.2 : 0.11,
        })
          .bindPopup(
            `<div style="font-size:12px">
              <strong>${h.title}</strong><br/>
              <span style="color:${rColor}">${h.severity}</span> · Risk index ${(h.riskScore * 100).toFixed(0)}<br/>
              <span style="color:#94a3b8;font-size:11px">${h.recommendedIntervention}</span><br/>
              <span style="color:#fbbf24;font-size:10px">${h.provenance} · Not a live official warning</span>
            </div>`
          )
          .addTo(group);
      }
    }

    if (activeLayers.roads) {
      const primarySet = new Set(highlightRouteEdgeIds);
      const secondarySet = new Set(secondaryRouteEdgeIds);

      for (const edge of roadEdges) {
        const a = nodeMap.get(edge.from);
        const b = nodeMap.get(edge.to);
        if (!a || !b) continue;

        const isPrimary = primarySet.has(edge.id);
        const isSecondary = secondarySet.has(edge.id);
        const color = isPrimary
          ? '#10b981'
          : isSecondary
            ? '#f59e0b'
            : edge.closed
              ? '#ef4444'
              : edge.floodDepthCm >= 35
                ? '#f97316'
                : edge.floodDepthCm >= 15
                  ? '#eab308'
                  : '#475569';

        L.polyline([a.coordinates, b.coordinates], {
          color,
          weight: isPrimary ? 5 : isSecondary ? 3.5 : edge.closed ? 3 : 2,
          dashArray: edge.closed ? '5 5' : isSecondary ? '6 4' : undefined,
          opacity: isPrimary ? 0.98 : isSecondary ? 0.85 : 0.78,
        })
          .bindPopup(
            `<div style="font-size:12px">
              <strong>${edge.name}</strong><br/>
              <span>${edge.distanceKm} km · Base ${edge.baseTravelMin} min</span><br/>
              <span>Flood depth: <strong>${edge.floodDepthCm} cm</strong> · Congestion ×${edge.congestionFactor.toFixed(2)}</span><br/>
              <span style="color:${edge.closed ? '#f87171' : '#34d399'}">${edge.closed ? 'CLOSED (Simulated)' : 'Passable'}</span>
            </div>`
          )
          .addTo(group);
      }
    }

    if (activeLayers.hospitals) {
      for (const hosp of hospitals) {
        L.circleMarker(hosp.coordinates, {
          radius: 7,
          color: '#f8fafc',
          weight: 2,
          fillColor: '#10b981',
          fillOpacity: 0.95,
        })
          .bindPopup(
            `<div style="font-size:12px">
              <strong>H · ${hosp.name}</strong><br/>
              <span>Beds: ${hosp.availableBeds}/${hosp.totalBeds} · ICU: ${hosp.icuAvailable}/${hosp.icuTotal}</span><br/>
              <span>Ambulances: ${hosp.ambulancesAvailable} · ${hosp.status}</span><br/>
              <span style="color:#fbbf24;font-size:10px">SIMULATED DEMO CAPACITY</span>
            </div>`
          )
          .addTo(group);
      }
    }

    if (activeLayers.shelters) {
      for (const sh of shelters) {
        L.circleMarker(sh.coordinates, {
          radius: 6,
          color: '#0b1120',
          weight: 1.5,
          fillColor: '#38bdf8',
          fillOpacity: 0.92,
        })
          .bindPopup(
            `<div style="font-size:12px">
              <strong>S · ${sh.name}</strong><br/>
              <span>Occupancy: ${sh.occupied}/${sh.capacity} · Elev. ${sh.elevationM} m</span><br/>
              <span>${sh.status} · ${sh.amenities.join(', ')}</span>
            </div>`
          )
          .addTo(group);
      }
    }

    if (activeLayers.sensors) {
      for (const sn of sensors) {
        const sColor =
          sn.status === 'online' ? '#14b8a6' : sn.status === 'fault' ? '#ef4444' : '#f59e0b';
        L.circleMarker(sn.coordinates, {
          radius: 5,
          color: '#060a13',
          weight: 1.5,
          fillColor: sColor,
          fillOpacity: 0.95,
        })
          .bindPopup(
            `<div style="font-size:12px">
              <strong>${sn.deviceId}</strong><br/>
              <span>${sn.name}</span><br/>
              <span>Reading: <strong>${sn.lastReading} ${sn.unit}</strong> · Status: ${sn.status}</span><br/>
              <span style="color:#fbbf24;font-size:10px">SIMULATED SENSOR NODE</span>
            </div>`
          )
          .addTo(group);
      }
    }

    if (activeLayers.reports) {
      for (const rep of reports) {
        L.circleMarker(rep.coordinates, {
          radius: 5,
          color: '#fef3c7',
          weight: 1.5,
          fillColor: rep.severity === 'Urgent' ? '#ef4444' : '#f59e0b',
          fillOpacity: 0.92,
        })
          .bindPopup(
            `<div style="font-size:12px">
              <strong>Citizen Report · ${rep.category}</strong><br/>
              <span>${rep.locality} (${rep.status})</span><br/>
              <span>Confidence: ${Math.round(rep.evidenceConfidence * 100)}% · Priority: ${Math.round(rep.responsePriority * 100)}%</span><br/>
              <span style="color:#94a3b8;font-size:11px">${rep.description.slice(0, 120)}</span>
            </div>`
          )
          .addTo(group);
      }
    }
    if (customRoutePolyline && customRoutePolyline.length >= 2) {
      L.polyline(customRoutePolyline, {
        color: '#052e16',
        weight: 9,
        opacity: 0.72,
      }).addTo(group);
      L.polyline(customRoutePolyline, {
        color: '#10b981',
        weight: 5,
        opacity: 0.98,
      })
        .bindPopup('<strong>Shortest Ground Route Home</strong><br/><span style="font-size:11px;color:#34d399">Follow highlighted road corridor to safety</span>')
        .addTo(group);
    }

    if (userMarkerCoords) {
      L.circleMarker(userMarkerCoords, {
        radius: 9,
        color: '#ffffff',
        weight: 2.5,
        fillColor: '#f43f5e',
        fillOpacity: 0.96,
      })
        .bindPopup('<strong>You Are Here</strong><br/><span style="font-size:11px">Shared with Police, Gov Command &amp; nearest family</span>')
        .addTo(group);
    }

    if (homeMarkerCoords) {
      L.circleMarker(homeMarkerCoords, {
        radius: 9,
        color: '#ffffff',
        weight: 2.5,
        fillColor: '#10b981',
        fillOpacity: 0.96,
      })
        .bindPopup('<strong>Saved Home Location</strong><br/><span style="font-size:11px">Destination for shortest ground route</span>')
        .addTo(group);
    }

    const map = mapRef.current;
    if (map && customRoutePolyline && customRoutePolyline.length >= 2) {
      try {
        map.fitBounds(L.latLngBounds(customRoutePolyline), { padding: [36, 36], maxZoom: 15, animate: false });
      } catch {
        // Ignore fitBounds error during unmount
      }
    }
  }, [
    activeLayers,
    regions,
    hazards,
    hospitals,
    shelters,
    sensors,
    roadEdges,
    reports,
    selectedRegionId,
    twinTimeHour,
    highlightRouteEdgeIds,
    secondaryRouteEdgeIds,
    customRoutePolyline,
    userMarkerCoords,
    homeMarkerCoords,
  ]);

  return (
    <div className="relative prithvi-panel rounded-xl overflow-hidden">
      <div
        ref={containerRef}
        data-testid="cuttack-gis-map"
        className={`w-full ${heightClass}`}
      />

      {/* Compact legend & live cursor coordinates */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 border-t border-white/10 bg-[#060B16]/70 text-[11px] text-slate-300">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="text-emerald-300">● Hospital</span>
          <span className="text-sky-300">● Shelter</span>
          <span className="text-teal-300">● Sensor</span>
          <span className="text-amber-300">● Report</span>
          <span className="text-rose-400">— Closed Road</span>
        </div>
        <div className="font-mono tabular-nums text-slate-300/80">
          <span ref={coordsSpanRef}>20.4640°N, 85.8800°E</span> · T+{String(twinTimeHour).padStart(2, '0')}h · OSM / Illustrative
        </div>
      </div>

      {showLayerControls && !externalLayers && (
        <div className="flex flex-wrap items-center gap-1.5 px-3.5 py-2 border-t border-white/10 bg-black/30">
          {(
            [
              ['rivers', 'Rivers'],
              ['floodplains', 'Floodplains'],
              ['regions', 'Wards/Villages'],
              ['roads', 'Road Graph'],
              ['hospitals', 'Hospitals'],
              ['shelters', 'Shelters'],
              ['sensors', 'Sensors'],
              ['reports', 'Reports'],
              ['heatmap', 'Risk Zones'],
            ] as [keyof GisLayerFlags, string][]
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => toggleLayer(key)}
              className={`px-2.5 py-1 text-[11px] font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
                activeLayers[key]
                  ? 'bg-sky-500/20 border-sky-400/50 text-sky-100'
                  : 'bg-black/25 border-white/10 text-slate-300 hover:text-white hover:border-white/25'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export const CuttackGisMap = memo(CuttackGisMapInner);
