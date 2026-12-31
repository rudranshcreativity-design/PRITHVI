import { distanceKm } from './cityDirectory';
import { ROAD_NODES } from '../data/cuttackData';
import type { RoadEdge } from '../../types/prithvi';

export interface SavedHomeLocation {
  label: string;
  lat: number;
  lng: number;
}

export interface GroundRouteResult {
  source: 'osrm_ground' | 'digital_twin_graph' | 'direct_bearing';
  sourceLabel: string;
  distanceKm: number;
  durationMin: number;
  polyline: [number, number][];
  steps: string[];
}

export const HOME_LOCATION_STORAGE_KEY = 'prithvi_home_location_v1';

export function findNearestRoadNode(lat: number, lng: number) {
  let best = ROAD_NODES[0];
  let bestDist = Infinity;
  for (const n of ROAD_NODES) {
    const d = distanceKm(lat, lng, n.coordinates[0], n.coordinates[1]);
    if (d < bestDist) {
      bestDist = d;
      best = n;
    }
  }
  return { node: best, distanceKm: bestDist };
}

/**
 * Shortest flood-aware ground route across the Cuttack Digital Twin road graph (Dijkstra).
 */
export function computeDigitalTwinShortestRoute(
  startLat: number,
  startLng: number,
  homeLat: number,
  homeLng: number,
  roadEdges: RoadEdge[]
): GroundRouteResult {
  const startMatch = findNearestRoadNode(startLat, startLng);
  const homeMatch = findNearestRoadNode(homeLat, homeLng);

  const adj = new Map<string, { to: string; weight: number; edge: RoadEdge }[]>();
  for (const edge of roadEdges) {
    if (edge.closed) continue;
    const floodPenalty = edge.floodDepthCm >= 40 ? 2.6 : edge.floodDepthCm >= 20 ? 1.55 : 1;
    const w = edge.baseTravelMin * edge.congestionFactor * floodPenalty;
    adj.set(edge.from, [...(adj.get(edge.from) || []), { to: edge.to, weight: w, edge }]);
    adj.set(edge.to, [...(adj.get(edge.to) || []), { to: edge.from, weight: w, edge }]);
  }

  const dist = new Map<string, number>();
  const prev = new Map<string, { nodeId: string; edge: RoadEdge }>();
  const visited = new Set<string>();
  const queue = new Set<string>(ROAD_NODES.map((n) => n.id));
  dist.set(startMatch.node.id, 0);

  while (queue.size > 0) {
    let u: string | null = null;
    let best = Infinity;
    for (const id of queue) {
      const d = dist.get(id) ?? Infinity;
      if (d < best) {
        best = d;
        u = id;
      }
    }
    if (!u || best === Infinity) break;
    queue.delete(u);
    visited.add(u);
    if (u === homeMatch.node.id) break;

    for (const nb of adj.get(u) || []) {
      if (visited.has(nb.to)) continue;
      const alt = best + nb.weight;
      if (alt < (dist.get(nb.to) ?? Infinity)) {
        dist.set(nb.to, alt);
        prev.set(nb.to, { nodeId: u, edge: nb.edge });
      }
    }
  }

  if (startMatch.node.id !== homeMatch.node.id && prev.has(homeMatch.node.id)) {
    const nodeMap = new Map(ROAD_NODES.map((n) => [n.id, n]));
    const chain: [number, number][] = [[homeLat, homeLng]];
    const steps: string[] = [];
    let totalKm = 0;
    let totalMin = 0;
    let cur = homeMatch.node.id;

    while (cur !== startMatch.node.id) {
      const p = prev.get(cur);
      if (!p) break;
      const n = nodeMap.get(cur);
      if (n) chain.push(n.coordinates);
      totalKm += p.edge.distanceKm;
      totalMin += p.edge.baseTravelMin * p.edge.congestionFactor;
      steps.push(
        `Follow ${p.edge.name} (${p.edge.distanceKm.toFixed(1)} km${p.edge.floodDepthCm > 0 ? `, ~${p.edge.floodDepthCm} cm water` : ''})`
      );
      cur = p.nodeId;
    }
    const sNode = nodeMap.get(startMatch.node.id);
    if (sNode) chain.push(sNode.coordinates);
    chain.push([startLat, startLng]);
    chain.reverse();
    steps.reverse();
    steps.unshift(`Head to ${startMatch.node.label} (${startMatch.distanceKm.toFixed(1)} km away)`);
    steps.push('Arrive safely at your saved home location.');

    return {
      source: 'digital_twin_graph',
      sourceLabel: 'Digital Twin Flood-Safe Route',
      distanceKm: Number((totalKm + startMatch.distanceKm + homeMatch.distanceKm).toFixed(1)),
      durationMin: Math.max(2, Math.round(totalMin)),
      polyline: chain,
      steps,
    };
  }

  const straightKm = distanceKm(startLat, startLng, homeLat, homeLng);
  return {
    source: 'direct_bearing',
    sourceLabel: 'Direct Bearing Guidance (Offline)',
    distanceKm: Number(straightKm.toFixed(1)),
    durationMin: Math.max(2, Math.round((straightKm / 22) * 60)),
    polyline: [
      [startLat, startLng],
      [homeLat, homeLng],
    ],
    steps: [
      `Move toward your saved home pin (${straightKm.toFixed(1)} km direct distance).`,
      'Stay on main lit roads and follow Police (100/112) instructions.',
    ],
  };
}

/**
 * Fetches actual street-level shortest ground route via OSRM, falling back cleanly
 * to the Cuttack Digital Twin flood-safe road graph when offline or blocked.
 */
export async function findShortestGroundRouteHome(
  startLat: number,
  startLng: number,
  homeLat: number,
  homeLng: number,
  roadEdges: RoadEdge[],
  signal?: AbortSignal
): Promise<GroundRouteResult> {
  const timeoutCtrl = new AbortController();
  const timer = setTimeout(() => timeoutCtrl.abort(), 4500);
  const onExternalAbort = () => timeoutCtrl.abort();
  signal?.addEventListener('abort', onExternalAbort, { once: true });
  try {
    const url = `https://router.project-osrm.org/route/v1/driving/${startLng.toFixed(5)},${startLat.toFixed(5)};${homeLng.toFixed(5)},${homeLat.toFixed(5)}?overview=full&geometries=geojson&steps=true`;
    const res = await fetch(url, { signal: timeoutCtrl.signal });
    if (res.ok) {
      const json = (await res.json()) as {
        code?: string;
        routes?: {
          distance: number;
          duration: number;
          geometry?: { coordinates: [number, number][] };
          legs?: {
            steps?: {
              name?: string;
              distance?: number;
              maneuver?: { type?: string; modifier?: string };
            }[];
          }[];
        }[];
      };
      const route = json.routes?.[0];
      const coords = route?.geometry?.coordinates;
      if (json.code === 'Ok' && route && Array.isArray(coords) && coords.length >= 2) {
        const polyline: [number, number][] = coords.map(([lng, lat]) => [lat, lng]);
        const rawSteps = route.legs?.[0]?.steps || [];
        const steps = rawSteps
          .filter((s) => (s.distance ?? 0) >= 20 || s.maneuver?.type === 'arrive')
          .slice(0, 8)
          .map((s) => {
            if (s.maneuver?.type === 'arrive') return 'Arrive at your saved home location.';
            const dir = s.maneuver?.modifier ? `${s.maneuver.modifier} ` : '';
            const road = s.name?.trim() ? `onto ${s.name.trim()}` : 'ahead';
            const distLabel = (s.distance ?? 0) >= 1000
              ? `${((s.distance ?? 0) / 1000).toFixed(1)} km`
              : `${Math.round(s.distance ?? 0)} m`;
            return `${s.maneuver?.type === 'depart' ? 'Start' : 'Turn'} ${dir}${road} (${distLabel})`;
          });

        return {
          source: 'osrm_ground',
          sourceLabel: 'Live Shortest Ground Road Route',
          distanceKm: Number((route.distance / 1000).toFixed(1)),
          durationMin: Math.max(1, Math.round(route.duration / 60)),
          polyline,
          steps: steps.length > 0 ? steps : ['Follow the highlighted road route directly to your home pin.'],
        };
      }
    }
  } catch {
    // Graceful fallback to Digital Twin flood-safe road graph
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', onExternalAbort);
  }

  return computeDigitalTwinShortestRoute(startLat, startLng, homeLat, homeLng, roadEdges);
}
