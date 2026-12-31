import type { RoadEdge, RoadNode } from '../../types/prithvi';

export interface RouteWeights {
  timeWeight: number; // alpha
  hazardWeight: number; // beta
  congestionWeight: number; // gamma
  accessPenaltyWeight: number; // delta
}

export interface RouteResult {
  algorithm: 'Dijkstra' | 'A*';
  found: boolean;
  pathNodes: string[];
  pathEdges: RoadEdge[];
  totalDistanceKm: number;
  totalEstimatedMin: number;
  totalCost: number;
  avoidedFloodedSegments: number;
  maxFloodDepthOnRouteCm: number;
  visitedNodesCount: number;
  explanation: string;
}

export const DEFAULT_ROUTE_WEIGHTS: RouteWeights = {
  timeWeight: 1.0,
  hazardWeight: 2.2,
  congestionWeight: 1.1,
  accessPenaltyWeight: 1.5,
};

function haversineKm(a: [number, number], b: [number, number]): number {
  const R = 6371;
  const dLat = ((b[0] - a[0]) * Math.PI) / 180;
  const dLon = ((b[1] - a[1]) * Math.PI) / 180;
  const lat1 = (a[0] * Math.PI) / 180;
  const lat2 = (b[0] * Math.PI) / 180;
  const h =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.sin(dLon / 2) * Math.sin(dLon / 2) * Math.cos(lat1) * Math.cos(lat2);
  return 2 * R * Math.asin(Math.sqrt(h));
}

export function computeEdgeCost(
  edge: RoadEdge,
  weights: RouteWeights = DEFAULT_ROUTE_WEIGHTS,
  hazardAware = true,
  maxSafeFloodCm = 45
): { cost: number; blocked: boolean; travelMin: number } {
  if (edge.closed) return { cost: Infinity, blocked: true, travelMin: Infinity };
  if (hazardAware && edge.floodDepthCm >= maxSafeFloodCm) {
    return { cost: Infinity, blocked: true, travelMin: Infinity };
  }

  const travelMin = edge.baseTravelMin * (hazardAware ? edge.congestionFactor : 1);
  if (!hazardAware) {
    return { cost: edge.distanceKm, blocked: false, travelMin };
  }

  const hazardPenalty = edge.floodDepthCm * 0.25 + edge.damageScore * 12;
  const congestionPenalty = (edge.congestionFactor - 1) * edge.baseTravelMin * 1.4;
  const accessPenalty = (edge.emergencyPriority - 1) * 1.5 + (edge.isBridge && edge.floodDepthCm > 15 ? 4 : 0);

  const cost =
    weights.timeWeight * travelMin +
    weights.hazardWeight * hazardPenalty +
    weights.congestionWeight * congestionPenalty +
    weights.accessPenaltyWeight * accessPenalty;

  return { cost: Number(Math.max(0.1, cost).toFixed(3)), blocked: false, travelMin };
}

function buildAdjacency(edges: RoadEdge[]) {
  const adj = new Map<string, { neighbor: string; edge: RoadEdge }[]>();
  for (const edge of edges) {
    if (!adj.has(edge.from)) adj.set(edge.from, []);
    if (!adj.has(edge.to)) adj.set(edge.to, []);
    adj.get(edge.from)!.push({ neighbor: edge.to, edge });
    adj.get(edge.to)!.push({ neighbor: edge.from, edge });
  }
  return adj;
}

export function findEmergencyRoute(
  nodes: RoadNode[],
  edges: RoadEdge[],
  startId: string,
  endId: string,
  options: {
    algorithm: 'Dijkstra' | 'A*';
    hazardAware?: boolean;
    weights?: RouteWeights;
    excludeEdgeIds?: string[];
    maxSafeFloodCm?: number;
  }
): RouteResult {
  const hazardAware = options.hazardAware ?? true;
  const weights = options.weights ?? DEFAULT_ROUTE_WEIGHTS;
  const excluded = new Set(options.excludeEdgeIds ?? []);
  const maxSafeFloodCm = options.maxSafeFloodCm ?? 45;
  const nodeMap = new Map(nodes.map((n) => [n.id, n]));
  const adj = buildAdjacency(edges);

  const dist = new Map<string, number>();
  const fScore = new Map<string, number>();
  const prev = new Map<string, { node: string; edge: RoadEdge } | null>();
  const openSet = new Set<string>([startId]);
  const visited = new Set<string>();

  for (const n of nodes) {
    dist.set(n.id, Infinity);
    fScore.set(n.id, Infinity);
    prev.set(n.id, null);
  }
  dist.set(startId, 0);

  const endNode = nodeMap.get(endId);
  const heuristic = (nodeId: string) => {
    if (options.algorithm === 'Dijkstra' || !endNode) return 0;
    const cur = nodeMap.get(nodeId);
    if (!cur) return 0;
    const dKm = haversineKm(cur.coordinates, endNode.coordinates);
    // Admissible heuristic: lower bound travel time (~60km/h) or straight-line distance
    return hazardAware ? dKm * 0.9 * weights.timeWeight : dKm;
  };
  fScore.set(startId, heuristic(startId));

  while (openSet.size > 0) {
    let current = '';
    let bestF = Infinity;
    for (const id of openSet) {
      const f = fScore.get(id) ?? Infinity;
      if (f < bestF) {
        bestF = f;
        current = id;
      }
    }

    if (!current || bestF === Infinity) break;
    if (current === endId) {
      const pathNodes: string[] = [];
      const pathEdges: RoadEdge[] = [];
      let cur: string | null = endId;
      while (cur) {
        pathNodes.unshift(cur);
        const p = prev.get(cur);
        if (p) {
          pathEdges.unshift(p.edge);
          cur = p.node;
        } else {
          cur = null;
        }
      }

      const totalDistanceKm = Number(pathEdges.reduce((a, e) => a + e.distanceKm, 0).toFixed(2));
      const totalEstimatedMin = Number(
        pathEdges.reduce((a, e) => a + e.baseTravelMin * e.congestionFactor + e.floodDepthCm * 0.08, 0).toFixed(1)
      );
      const maxFloodDepthOnRouteCm = pathEdges.reduce((m, e) => Math.max(m, e.floodDepthCm), 0);
      const floodedTotal = edges.filter((e) => e.floodDepthCm >= 20 || e.closed).length;
      const floodedOnPath = pathEdges.filter((e) => e.floodDepthCm >= 20 || e.closed).length;

      return {
        algorithm: options.algorithm,
        found: true,
        pathNodes,
        pathEdges,
        totalDistanceKm,
        totalEstimatedMin,
        totalCost: Number((dist.get(endId) ?? 0).toFixed(2)),
        avoidedFloodedSegments: Math.max(0, floodedTotal - floodedOnPath),
        maxFloodDepthOnRouteCm,
        visitedNodesCount: visited.size + 1,
        explanation: hazardAware
          ? `${options.algorithm} minimized weighted cost c(e)=α·time + β·hazard + γ·congestion + δ·access across ${pathEdges.length} segments, excluding closed or deeply flooded (≥${maxSafeFloodCm} cm) links.`
          : `Unweighted ${options.algorithm} minimized raw road distance (${totalDistanceKm} km) without flood or congestion penalties.`,
      };
    }

    openSet.delete(current);
    visited.add(current);

    for (const { neighbor, edge } of adj.get(current) ?? []) {
      if (visited.has(neighbor) || excluded.has(edge.id)) continue;
      const { cost, blocked } = computeEdgeCost(edge, weights, hazardAware, maxSafeFloodCm);
      if (blocked) continue;
      const tentative = (dist.get(current) ?? Infinity) + cost;
      if (tentative < (dist.get(neighbor) ?? Infinity)) {
        prev.set(neighbor, { node: current, edge });
        dist.set(neighbor, tentative);
        fScore.set(neighbor, tentative + heuristic(neighbor));
        openSet.add(neighbor);
      }
    }
  }

  return {
    algorithm: options.algorithm,
    found: false,
    pathNodes: [],
    pathEdges: [],
    totalDistanceKm: 0,
    totalEstimatedMin: 0,
    totalCost: Infinity,
    avoidedFloodedSegments: edges.filter((e) => e.floodDepthCm >= 20 || e.closed).length,
    maxFloodDepthOnRouteCm: 0,
    visitedNodesCount: visited.size,
    explanation: `No passable route found under current closure and flood depth threshold (${maxSafeFloodCm} cm). Human dispatcher review required.`,
  };
}

export interface NetworkCentralityNode {
  nodeId: string;
  label: string;
  degree: number;
  activeDegree: number;
  criticalityScore: number;
  isolated: boolean;
}

export function analyzeNetworkCentrality(nodes: RoadNode[], edges: RoadEdge[]): NetworkCentralityNode[] {
  return nodes
    .map((node) => {
      const incident = edges.filter((e) => e.from === node.id || e.to === node.id);
      const active = incident.filter((e) => !e.closed && e.floodDepthCm < 45);
      const bridgeFactor = incident.some((e) => e.isBridge) ? 20 : 0;
      const facilityBonus = node.kind === 'hospital' || node.kind === 'shelter' ? 18 : 0;
      const score = Math.min(100, incident.length * 14 + bridgeFactor + facilityBonus);
      return {
        nodeId: node.id,
        label: node.label,
        degree: incident.length,
        activeDegree: active.length,
        criticalityScore: score,
        isolated: active.length === 0,
      };
    })
    .sort((a, b) => b.criticalityScore - a.criticalityScore);
}
