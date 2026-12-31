import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { usePrithvi } from '../../context/PrithviContext';
import { computeUnifiedRisk } from '../../lib/math/pmie';
import { HAZARD_TREND_SERIES } from '../../lib/data/cuttackData';
import type { HazardCategory } from '../../types/prithvi';
import { MetricBlock, ProvenanceText, SectionHeader, SeverityText } from '../layout/DataBadge';

type HazardMode =
  | 'multi-hazard'
  | 'weather-climate'
  | 'flood-intel'
  | 'cyclone-intel'
  | 'earthquake-intel'
  | 'landslide-intel'
  | 'fire-heatwave'
  | 'pollution-intel';

const MODE_CATEGORY_MAP: Record<HazardMode, HazardCategory | 'All'> = {
  'multi-hazard': 'All',
  'weather-climate': 'Heavy Rainfall',
  'flood-intel': 'Flood',
  'cyclone-intel': 'Cyclone',
  'earthquake-intel': 'Earthquake',
  'landslide-intel': 'Landslide',
  'fire-heatwave': 'Heatwave',
  'pollution-intel': 'Air Pollution',
};

const MODE_TITLES: Record<HazardMode, string> = {
  'multi-hazard': 'Multi-Hazard Intelligence Engine',
  'weather-climate': 'Weather & Climate Intelligence',
  'flood-intel': 'Flood & Waterlogging Intelligence',
  'cyclone-intel': 'Cyclone & Severe Wind Intelligence',
  'earthquake-intel': 'Earthquake Seismic Screening',
  'landslide-intel': 'Landslide & Slope Susceptibility',
  'fire-heatwave': 'Fire & Heatwave Intelligence',
  'pollution-intel': 'Pollution & Atmospheric Hazard Intel',
};

export function HazardIntelligenceView({ mode }: { mode: HazardMode }) {
  const { hazards, setActiveRoute } = usePrithvi();
  const [selectedCat, setSelectedCat] = useState<HazardCategory | 'All'>(MODE_CATEGORY_MAP[mode]);

  // Unified risk model interactive tuner
  const [hProb, setHProb] = useState(0.8);
  const [expo, setExpo] = useState(0.7);
  const [vuln, setVuln] = useState(0.6);
  const [cons, setCons] = useState(0.85);

  const riskRes = useMemo(
    () => computeUnifiedRisk({ hazardProbability: hProb, exposure: expo, vulnerability: vuln, consequence: cons }),
    [hProb, expo, vuln, cons]
  );

  const visibleHazards = useMemo(() => {
    const activeCat = mode === 'multi-hazard' ? selectedCat : MODE_CATEGORY_MAP[mode];
    if (activeCat === 'All') return hazards;
    const exact = hazards.filter((h) => h.category === activeCat);
    return exact.length > 0 ? exact : hazards;
  }, [hazards, mode, selectedCat]);

  const compareData = hazards.map((h) => ({
    name: h.category,
    risk: Math.round(h.riskScore * 100),
    prob: Math.round(h.probability * 100),
    exposure: Math.round(h.exposure * 100),
  }));

  return (
    <div className="space-y-6">
      <SectionHeader
        title={MODE_TITLES[mode]}
        subtitle="Normalized Risk = H × E × V × C screening indices across tracked Cuttack hazard layers."
        provenance="SIMULATED"
        right={
          <button
            type="button"
            onClick={() => setActiveRoute('cascading-hazards')}
            className="prithvi-panel rounded-lg px-3.5 py-1.5 hover:border-amber-400/50 text-xs font-medium text-amber-200 transition-colors"
          >
            Analyze Cascading Effects
          </button>
        }
      />

      {mode === 'multi-hazard' && (
        <div className="flex flex-wrap items-center gap-1.5">
          {(['All', 'Flood', 'Flash Flood', 'Heavy Rainfall', 'Cyclone', 'Earthquake', 'Landslide', 'Heatwave', 'Air Pollution'] as const).map(
            (cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCat(cat)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                  selectedCat === cat
                    ? 'bg-amber-500/20 border-amber-400/55 text-amber-100'
                    : 'prithvi-panel text-slate-300 hover:text-white'
                }`}
              >
                {cat}
              </button>
            )
          )}
        </div>
      )}

      {/* KPI summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <MetricBlock
          label="Tracked Events"
          value={visibleHazards.length}
          delta={`Showing ${mode === 'multi-hazard' ? selectedCat : MODE_CATEGORY_MAP[mode]}`}
        />
        <MetricBlock
          label="Max Screening Risk Score"
          value={Math.round(Math.max(...visibleHazards.map((h) => h.riskScore), 0) * 100)}
          unit="/ 100"
          tone="critical"
          delta="Highest-priority hazard event"
        />
        <MetricBlock
          label="Tuned Multiplicative Index"
          value={riskRes.multiplicativeScore.toFixed(3)}
          tone={riskRes.level === 'Critical' ? 'critical' : riskRes.level === 'High' ? 'warn' : 'safe'}
          delta={`H × E × V × C (${riskRes.level})`}
        />
        <MetricBlock
          label="Tuned Weighted Score"
          value={Math.round(riskRes.weightedScore * 100)}
          unit="/ 100"
          tone="accent"
          delta="Weights: 30/25/25/20%"
        />
      </div>

      {/* Unified risk calculator + comparison chart */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5 prithvi-panel rounded-xl p-5 space-y-4">
          <div className="border-b border-white/10 pb-3">
            <h2 className="text-sm font-semibold text-white">Unified Risk Formula Tuner</h2>
            <p className="text-xs text-slate-300/80 mt-1 font-mono">R = H × E × V × C (normalized 0–1)</p>
          </div>
          {[
            { label: 'Hazard Probability (H)', value: hProb, set: setHProb },
            { label: 'Asset / Pop. Exposure (E)', value: expo, set: setExpo },
            { label: 'Vulnerability Index (V)', value: vuln, set: setVuln },
            { label: 'Potential Consequence (C)', value: cons, set: setCons },
          ].map((ctrl) => (
            <div key={ctrl.label} className="space-y-1.5">
              <div className="flex justify-between text-xs">
                <label className="text-slate-300">{ctrl.label}</label>
                <span className="font-mono tabular-nums text-sky-300">{ctrl.value.toFixed(2)}</span>
              </div>
              <input
                type="range"
                min={0.05}
                max={1}
                step={0.01}
                value={ctrl.value}
                onChange={(e) => ctrl.set(Number(e.target.value))}
                className="w-full"
              />
            </div>
          ))}
          <div className="pt-3 border-t border-white/10 text-[11px] text-slate-300/80 leading-relaxed">
            {riskRes.assumptions}
          </div>
        </div>

        <div className="lg:col-span-7 prithvi-panel rounded-xl p-5">
          <div className="flex items-baseline justify-between mb-3">
            <div>
              <h2 className="text-sm font-semibold text-white">Multi-Hazard Comparative Matrix</h2>
              <p className="text-xs text-slate-300/80 mt-0.5">Risk index vs probability and exposure across active layers</p>
            </div>
            <ProvenanceText label="SIMULATED" />
          </div>
          <div className="h-[260px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={compareData}>
                <CartesianGrid stroke="rgba(148,163,184,0.12)" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="name" stroke="#94a3b8" fontSize={10} interval={0} angle={-18} textAnchor="end" height={50} tickLine={false} axisLine={false} />
                <YAxis stroke="#94a3b8" fontSize={11} domain={[0, 100]} tickLine={false} axisLine={false} />
                <Tooltip contentStyle={{ backgroundColor: 'rgba(8,14,28,0.92)', borderColor: 'rgba(148,163,184,0.2)', borderRadius: 10, fontSize: 12 }} />
                <Bar dataKey="risk" name="Risk Score" fill="#f43f5e" radius={[4, 4, 0, 0]} />
                <Bar dataKey="prob" name="Probability Proxy" fill="#38bdf8" radius={[4, 4, 0, 0]} />
                <Bar dataKey="exposure" name="Exposure" fill="#fbbf24" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Forecast curve */}
      <div className="prithvi-panel rounded-xl p-5">
        <div className="flex items-baseline justify-between mb-3">
          <h2 className="text-sm font-semibold text-white">Scenario Forecast Timeline (Hydro-Meteorological)</h2>
          <span className="text-[11px] font-mono text-slate-300">Simulated Curve · T+0 to T+18</span>
        </div>
        <div className="h-[210px]">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={HAZARD_TREND_SERIES}>
              <CartesianGrid stroke="rgba(148,163,184,0.12)" strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="time" stroke="#94a3b8" fontSize={11} tickLine={false} axisLine={false} />
              <YAxis stroke="#94a3b8" fontSize={11} tickLine={false} axisLine={false} />
              <Tooltip contentStyle={{ backgroundColor: 'rgba(8,14,28,0.92)', borderColor: 'rgba(148,163,184,0.2)', borderRadius: 10, fontSize: 12 }} />
              <Line type="monotone" dataKey="flood" name="Flood Depth Proxy" stroke="#38bdf8" strokeWidth={2.2} dot={false} />
              <Line type="monotone" dataKey="rainfall" name="Rain Proxy (mm/hr)" stroke="#2dd4bf" strokeWidth={2.2} dot={false} />
              <Line type="monotone" dataKey="heat" name="Heat Index (°C)" stroke="#fbbf24" strokeWidth={2} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Hazard register table */}
      <div className="prithvi-panel rounded-xl overflow-x-auto">
        <table className="w-full text-xs text-left">
          <thead className="prithvi-panel-head">
            <tr>
              <th className="py-2.5 px-4 font-medium">Hazard Event</th>
              <th className="py-2.5 px-4 font-medium">Region</th>
              <th className="py-2.5 px-4 font-medium">Severity</th>
              <th className="py-2.5 px-4 font-medium text-right">Risk</th>
              <th className="py-2.5 px-4 font-medium">Forecast Window</th>
              <th className="py-2.5 px-4 font-medium">Recommended Intervention</th>
              <th className="py-2.5 px-4 font-medium">Source</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/10">
            {visibleHazards.map((h) => (
              <tr key={h.id} className="align-top">
                <td className="py-3 px-4">
                  <div className="font-medium text-slate-100">{h.title}</div>
                  <div className="text-[11px] text-slate-400 mt-0.5">{h.category} · {h.status}</div>
                </td>
                <td className="py-3 px-4 text-slate-300">{h.regionName}</td>
                <td className="py-3 px-4 whitespace-nowrap"><SeverityText severity={h.severity} /></td>
                <td className="py-3 px-4 text-right font-mono tabular-nums font-medium text-slate-100">
                  {Math.round(h.riskScore * 100)}
                </td>
                <td className="py-3 px-4 text-slate-400 max-w-[180px]">{h.forecastTimeline}</td>
                <td className="py-3 px-4 text-slate-300 max-w-[260px] leading-relaxed">{h.recommendedIntervention}</td>
                <td className="py-3 px-4 whitespace-nowrap"><ProvenanceText label={h.provenance} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
