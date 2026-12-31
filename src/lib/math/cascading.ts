export interface CascadeNode {
  id: string;
  label: string;
  layer: 'Primary' | 'Secondary' | 'Infrastructure' | 'Service' | 'Human Impact';
  x: number;
  y: number;
  baseProb: number; // 0-1
  mitigatedBy?: string;
}

export interface CascadeEdge {
  from: string;
  to: string;
  weight: number; // conditional propagation probability 0-1
  lagHours: number;
  mechanism: string;
}

export interface CascadeChainPreset {
  id: string;
  name: string;
  description: string;
  nodes: CascadeNode[];
  edges: CascadeEdge[];
  breakpoints: { nodeId: string; label: string; reductionFactor: number }[];
}

export interface CascadePropagationResult {
  nodeStates: Record<
    string,
    {
      probability: number;
      arrivalHour: number;
      severity: 'Low' | 'Moderate' | 'High' | 'Critical';
      mitigated: boolean;
    }
  >;
  overallImpactIndex: number; // 0-100
  criticalCount: number;
}

export function propagateCascade(
  preset: CascadeChainPreset,
  triggerIntensity: number, // 0-1
  activeBreakpoints: string[]
): CascadePropagationResult {
  const states: CascadePropagationResult['nodeStates'] = {};
  const bpMap = new Map(preset.breakpoints.map((b) => [b.nodeId, b.reductionFactor]));
  const activeSet = new Set(activeBreakpoints);

  for (const node of preset.nodes) {
    if (node.layer === 'Primary') {
      const p = Math.min(0.99, Math.max(0.05, node.baseProb * triggerIntensity));
      states[node.id] = {
        probability: Number(p.toFixed(3)),
        arrivalHour: 0,
        severity: p >= 0.72 ? 'Critical' : p >= 0.5 ? 'High' : p >= 0.3 ? 'Moderate' : 'Low',
        mitigated: activeSet.has(node.id),
      };
    } else {
      states[node.id] = {
        probability: 0,
        arrivalHour: 99,
        severity: 'Low',
        mitigated: activeSet.has(node.id),
      };
    }
  }

  // Relax propagation over DAG iterations (longest chain ≤ 6 hops)
  for (let iter = 0; iter < 6; iter++) {
    for (const edge of preset.edges) {
      const src = states[edge.from];
      if (!src || src.probability <= 0) continue;
      const mitigation = activeSet.has(edge.to) ? bpMap.get(edge.to) ?? 0.4 : 1.0;
      const propagated = src.probability * edge.weight * mitigation;
      const target = states[edge.to];
      if (target) {
        // Combine independent triggers via noisy-OR
        const combined = 1 - (1 - target.probability) * (1 - Math.min(0.98, propagated));
        target.probability = Number(combined.toFixed(3));
        target.arrivalHour = Math.min(target.arrivalHour, Number((src.arrivalHour + edge.lagHours).toFixed(1)));
        target.severity =
          target.probability >= 0.7
            ? 'Critical'
            : target.probability >= 0.48
              ? 'High'
              : target.probability >= 0.25
                ? 'Moderate'
                : 'Low';
      }
    }
  }

  const values = Object.values(states);
  const avg = values.reduce((a, v) => a + v.probability, 0) / Math.max(1, values.length);
  const criticalCount = values.filter((v) => v.severity === 'Critical').length;

  return {
    nodeStates: states,
    overallImpactIndex: Math.round(avg * 100),
    criticalCount,
  };
}
