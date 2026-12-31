import { useMemo, useState } from 'react';
import { CASCADE_PRESETS } from '../../lib/data/cuttackData';
import { propagateCascade } from '../../lib/math/cascading';
import { MetricBlock, ProvenanceText, SectionHeader } from '../layout/DataBadge';

const LAYER_STROKE: Record<string, string> = {
  Primary: '#ef4444',
  Secondary: '#f59e0b',
  Infrastructure: '#0ea5e9',
  Service: '#14b8a6',
  'Human Impact': '#a855f7',
};

export function CascadingHazardView() {
  const [presetId, setPresetId] = useState(CASCADE_PRESETS[0].id);
  const [intensity, setIntensity] = useState(0.85);
  const [activeBreakpoints, setActiveBreakpoints] = useState<string[]>([]);

  const preset = useMemo(
    () => CASCADE_PRESETS.find((p) => p.id === presetId) ?? CASCADE_PRESETS[0],
    [presetId]
  );

  const baselineResult = useMemo(() => propagateCascade(preset, intensity, []), [preset, intensity]);
  const mitigatedResult = useMemo(
    () => propagateCascade(preset, intensity, activeBreakpoints),
    [preset, intensity, activeBreakpoints]
  );

  const toggleBreakpoint = (nodeId: string) => {
    setActiveBreakpoints((prev) =>
      prev.includes(nodeId) ? prev.filter((id) => id !== nodeId) : [...prev, nodeId]
    );
  };

  const impactDelta = baselineResult.overallImpactIndex - mitigatedResult.overallImpactIndex;

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Cascading & Compound Hazard Analysis"
        subtitle="Noisy-OR dependency graphs mapping how primary hazards cascade across power, roads, and healthcare."
        provenance="SIMULATED"
      />

      {/* Chain preset selector */}
      <div className="flex flex-wrap gap-2">
        {CASCADE_PRESETS.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => {
              setPresetId(p.id);
              setActiveBreakpoints([]);
            }}
            className={`px-3.5 py-2 rounded-xl border text-xs font-medium transition-colors text-left ${
              presetId === p.id
                ? 'bg-amber-500/20 border-amber-400/55 text-amber-100'
                : 'prithvi-panel text-slate-300 hover:text-white'
            }`}
          >
            {p.name}
          </button>
        ))}
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <MetricBlock
          label="Baseline Cascade Impact"
          value={baselineResult.overallImpactIndex}
          unit="/ 100"
          tone="critical"
          delta="No interventions active"
        />
        <MetricBlock
          label="Mitigated Impact Index"
          value={mitigatedResult.overallImpactIndex}
          unit="/ 100"
          tone={impactDelta > 8 ? 'safe' : 'warn'}
          delta={impactDelta > 0 ? `-${impactDelta} pts reduction` : 'Select break-points below'}
        />
        <MetricBlock
          label="Critical Nodes (≥70%)"
          value={mitigatedResult.criticalCount}
          unit={`/ ${preset.nodes.length}`}
          tone={mitigatedResult.criticalCount >= 3 ? 'critical' : 'warn'}
          delta="After applied break-points"
        />
        <MetricBlock
          label="Trigger Intensity"
          value={Math.round(intensity * 100)}
          unit="%"
          tone="accent"
          delta="Adjustable hypothetical input"
        />
      </div>

      {/* Interactive SVG propagation graph */}
      <div className="prithvi-panel rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
          <div>
            <h2 className="text-sm font-semibold text-white">{preset.name}</h2>
            <p className="text-xs text-slate-300/80 mt-0.5">{preset.description}</p>
          </div>
          <ProvenanceText label="INFERRED" />
        </div>

        <div className="overflow-x-auto">
          <svg
            viewBox="0 0 880 250"
            className="w-full min-w-[700px] h-[250px] bg-black/30 border border-white/10 rounded-xl"
            role="img"
            aria-label={`Cascading hazard propagation graph for ${preset.name}`}
          >
            <defs>
              <marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                <path d="M 0 0 L 10 5 L 0 10 z" fill="#475569" />
              </marker>
            </defs>

            {/* Edges */}
            {preset.edges.map((edge) => {
              const a = preset.nodes.find((n) => n.id === edge.from);
              const b = preset.nodes.find((n) => n.id === edge.to);
              if (!a || !b) return null;
              const srcP = mitigatedResult.nodeStates[a.id]?.probability ?? 0;
              const mitigated = activeBreakpoints.includes(b.id);
              const stroke = mitigated ? '#10b981' : srcP >= 0.65 ? '#ef4444' : srcP >= 0.4 ? '#f59e0b' : '#475569';
              return (
                <g key={`${edge.from}-${edge.to}`}>
                  <line
                    x1={a.x + 62}
                    y1={a.y}
                    x2={b.x - 66}
                    y2={b.y}
                    stroke={stroke}
                    strokeWidth={1.6 + edge.weight * 1.4}
                    strokeDasharray={mitigated ? '4 4' : undefined}
                    strokeOpacity={0.85}
                    markerEnd="url(#arrow)"
                  />
                  <text
                    x={(a.x + b.x) / 2}
                    y={(a.y + b.y) / 2 - 6}
                    fill="#94a3b8"
                    fontSize="9"
                    textAnchor="middle"
                    fontFamily="IBM Plex Mono, monospace"
                  >
                    p={edge.weight.toFixed(2)} · +{edge.lagHours}h
                  </text>
                </g>
              );
            })}

            {/* Nodes */}
            {preset.nodes.map((node) => {
              const st = mitigatedResult.nodeStates[node.id];
              const isBP = activeBreakpoints.includes(node.id);
              const border = isBP ? '#10b981' : st?.severity === 'Critical' ? '#ef4444' : LAYER_STROKE[node.layer];
              return (
                <g key={node.id} transform={`translate(${node.x - 64}, ${node.y - 30})`}>
                  <rect
                    width="128"
                    height="60"
                    rx="8"
                    fill="#0B1120"
                    stroke={border}
                    strokeWidth={isBP ? 2.2 : 1.5}
                  />
                  <text x="64" y="17" fill="#94a3b8" fontSize="8.5" textAnchor="middle" fontFamily="IBM Plex Mono, monospace">
                    {node.layer.toUpperCase()}
                  </text>
                  <text x="64" y="33" fill="#f8fafc" fontSize="10.5" fontWeight="600" textAnchor="middle">
                    {node.label.length > 20 ? `${node.label.slice(0, 19)}…` : node.label}
                  </text>
                  <text
                    x="64"
                    y="49"
                    fill={isBP ? '#34d399' : st?.severity === 'Critical' ? '#f87171' : '#38bdf8'}
                    fontSize="10"
                    textAnchor="middle"
                    fontFamily="IBM Plex Mono, monospace"
                  >
                    {Math.round((st?.probability ?? 0) * 100)}% · T+{st?.arrivalHour ?? 0}h
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        {/* Controls: Intensity + Intervention Breakpoints */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 pt-2">
          <div className="space-y-2">
            <div className="flex justify-between text-xs">
              <label htmlFor="cascade-intensity" className="font-medium text-slate-200">
                Primary Hazard Trigger Intensity
              </label>
              <span className="font-mono tabular-nums text-sky-300">{Math.round(intensity * 100)}%</span>
            </div>
            <input
              id="cascade-intensity"
              type="range"
              min={0.2}
              max={1}
              step={0.05}
              value={intensity}
              onChange={(e) => setIntensity(Number(e.target.value))}
              className="w-full"
            />
            <p className="text-[11px] text-slate-400">
              Adjust intensity to simulate mild vs extreme primary triggers and inspect downstream arrival lag times.
            </p>
          </div>

          <div className="space-y-2">
            <div className="text-xs font-medium text-slate-200">Where to Break the Chain (Interventions)</div>
            <div className="flex flex-wrap gap-2">
              {preset.breakpoints.map((bp) => {
                const active = activeBreakpoints.includes(bp.nodeId);
                return (
                  <button
                    key={bp.nodeId}
                    type="button"
                    onClick={() => toggleBreakpoint(bp.nodeId)}
                    className={`px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors ${
                      active
                        ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-100'
                        : 'bg-black/30 border-white/12 text-slate-200 hover:border-sky-400/50'
                    }`}
                  >
                    {active ? '✓ ' : '+ '}
                    {bp.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Node comparison table */}
      <div className="prithvi-panel rounded-xl overflow-x-auto">
        <table className="w-full text-xs text-left">
          <thead className="prithvi-panel-head">
            <tr>
              <th className="py-2.5 px-4 font-medium">Cascade Node</th>
              <th className="py-2.5 px-4 font-medium">Layer</th>
              <th className="py-2.5 px-4 font-medium text-right">Baseline Prob.</th>
              <th className="py-2.5 px-4 font-medium text-right">Mitigated Prob.</th>
              <th className="py-2.5 px-4 font-medium text-right">Arrival Lag</th>
              <th className="py-2.5 px-4 font-medium">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/10">
            {preset.nodes.map((n) => {
              const b = baselineResult.nodeStates[n.id];
              const m = mitigatedResult.nodeStates[n.id];
              return (
                <tr key={n.id}>
                  <td className="py-2.5 px-4 font-medium text-slate-100">{n.label}</td>
                  <td className="py-2.5 px-4 text-slate-400">{n.layer}</td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums text-rose-300">
                    {Math.round((b?.probability ?? 0) * 100)}%
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums text-emerald-300">
                    {Math.round((m?.probability ?? 0) * 100)}%
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-400">
                    T+{m?.arrivalHour ?? 0}h
                  </td>
                  <td className="py-2.5 px-4">
                    <span className={m?.mitigated ? 'text-emerald-400' : m?.severity === 'Critical' ? 'text-rose-400' : 'text-amber-300'}>
                      {m?.mitigated ? 'Break-Point Applied' : m?.severity}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
