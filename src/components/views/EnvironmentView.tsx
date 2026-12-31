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
import { AIR_QUALITY_DATA, WATER_QUALITY_DATA } from '../../lib/data/cuttackData';
import { MetricBlock, ProvenanceText, SectionHeader } from '../layout/DataBadge';

type EnvMode =
  | 'air-quality'
  | 'water-quality'
  | 'biodiversity'
  | 'land-forest'
  | 'climate-risk'
  | 'waste-pollution';

const CLIMATE_SCENARIOS = [
  { decade: '2020', baseline: 1.1, low: 1.1, high: 1.1 },
  { decade: '2030', baseline: 1.3, low: 1.25, high: 1.45 },
  { decade: '2040', baseline: 1.5, low: 1.4, high: 1.8 },
  { decade: '2050', baseline: 1.75, low: 1.5, high: 2.3 },
  { decade: '2060', baseline: 1.95, low: 1.52, high: 2.8 },
];

const BIODIVERSITY_INDICATORS = [
  { zone: 'Naraj Riparian Belt', forestPct: 38, fragmentation: 0.28, ecosystemResilience: 78 },
  { zone: 'Mahanadi Island Margin', forestPct: 24, fragmentation: 0.44, ecosystemResilience: 66 },
  { zone: 'CDA Green Buffer', forestPct: 19, fragmentation: 0.56, ecosystemResilience: 61 },
  { zone: 'Jagatpur Industrial Edge', forestPct: 11, fragmentation: 0.72, ecosystemResilience: 46 },
  { zone: 'Tangi Agricultural Plain', forestPct: 22, fragmentation: 0.39, ecosystemResilience: 64 },
];

export function EnvironmentView({ mode }: { mode: EnvMode }) {
  const titles: Record<EnvMode, string> = {
    'air-quality': 'Air Quality Intelligence',
    'water-quality': 'Water Quality & River Telemetry',
    biodiversity: 'Biodiversity & Ecosystem Vulnerability',
    'land-forest': 'Land Cover & Forest Monitoring',
    'climate-risk': 'Climate Risk & 1.5°C Challenge Dashboard',
    'waste-pollution': 'Waste Accumulation & Pollution Hotspots',
  };

  const avgAqi = Math.round(AIR_QUALITY_DATA.reduce((a, x) => a + x.aqi, 0) / AIR_QUALITY_DATA.length);
  const avgPh = (WATER_QUALITY_DATA.reduce((a, x) => a + x.ph, 0) / WATER_QUALITY_DATA.length).toFixed(2);
  const worstTurb = Math.max(...WATER_QUALITY_DATA.map((x) => x.turbidityNtu));

  return (
    <div className="space-y-6">
      <SectionHeader
        title={titles[mode]}
        subtitle="Air quality, river chemistry, riparian canopy, and 1.5°C climate pathways for Cuttack."
        provenance="SIMULATED"
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <MetricBlock label="Mean District AQI" value={avgAqi} tone={avgAqi > 150 ? 'critical' : avgAqi > 100 ? 'warn' : 'safe'} delta="4 demo stations" />
        <MetricBlock label="Mean Surface Water pH" value={avgPh} tone="safe" delta="Target range: 6.5–8.5" />
        <MetricBlock label="Peak Outfall Turbidity" value={worstTurb} unit="NTU" tone="critical" delta="Badambadi stormwater outfall" />
        <MetricBlock label="1.5°C Local Anomaly Ref." value="+1.1" unit="°C" tone="warn" delta="Hypothetical warming benchmark" />
      </div>

      {/* Air Quality & Water Quality */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="prithvi-panel rounded-xl p-5">
          <div className="flex items-baseline justify-between mb-3">
            <h2 className="text-sm font-semibold text-white">Air Quality Comparison (AQI / PM2.5 / PM10)</h2>
            <ProvenanceText label="SIMULATED" />
          </div>
          <div className="h-[230px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={AIR_QUALITY_DATA}>
                <CartesianGrid stroke="rgba(148,163,184,0.12)" strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="station"
                  stroke="#94a3b8"
                  fontSize={10}
                  tickLine={false}
                  axisLine={false}
                  interval={0}
                  tickFormatter={(v: string) => v.replace(' (Demo)', '')}
                />
                <YAxis stroke="#94a3b8" fontSize={11} tickLine={false} axisLine={false} />
                <Tooltip contentStyle={{ backgroundColor: 'rgba(8,14,28,0.92)', borderColor: 'rgba(148,163,184,0.2)', borderRadius: 10, fontSize: 12 }} />
                <Bar dataKey="aqi" name="AQI" fill="#fbbf24" radius={[4, 4, 0, 0]} />
                <Bar dataKey="pm25" name="PM2.5 (µg/m³)" fill="#38bdf8" radius={[4, 4, 0, 0]} />
                <Bar dataKey="pm10" name="PM10 (µg/m³)" fill="#2dd4bf" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="prithvi-panel rounded-xl p-5">
          <div className="flex items-baseline justify-between mb-3">
            <h2 className="text-sm font-semibold text-white">1.5°C Climate Pathway Scenarios (Illustrative)</h2>
            <ProvenanceText label="SIMULATED" />
          </div>
          <div className="h-[230px]">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={CLIMATE_SCENARIOS}>
                <CartesianGrid stroke="rgba(148,163,184,0.12)" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="decade" stroke="#94a3b8" fontSize={11} tickLine={false} axisLine={false} />
                <YAxis stroke="#94a3b8" fontSize={11} domain={[0.8, 3.0]} unit="°C" tickLine={false} axisLine={false} />
                <Tooltip contentStyle={{ backgroundColor: 'rgba(8,14,28,0.92)', borderColor: 'rgba(148,163,184,0.2)', borderRadius: 10, fontSize: 12 }} />
                <Line type="monotone" dataKey="low" name="Low-Carbon Path (°C)" stroke="#34d399" strokeWidth={2.2} />
                <Line type="monotone" dataKey="baseline" name="Current Trajectory (°C)" stroke="#fbbf24" strokeWidth={2.2} />
                <Line type="monotone" dataKey="high" name="High-Stress Path (°C)" stroke="#f43f5e" strokeWidth={2.2} strokeDasharray="4 4" />
              </LineChart>
            </ResponsiveContainer>
          </div>
          <p className="text-[11px] text-slate-300/75 mt-2">
            Educational scenario illustration comparing warming trajectories. Not an official IPCC regional projection.
          </p>
        </div>
      </div>

      {/* Water Quality Table */}
      <div className="prithvi-panel rounded-xl overflow-x-auto">
        <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-white">Water Quality Monitoring Stations</h2>
          <ProvenanceText label="SIMULATED" />
        </div>
        <table className="w-full text-xs text-left">
          <thead className="prithvi-panel-head">
            <tr>
              <th className="py-2.5 px-4 font-medium">Station</th>
              <th className="py-2.5 px-4 font-medium text-right">pH</th>
              <th className="py-2.5 px-4 font-medium text-right">Turbidity (NTU)</th>
              <th className="py-2.5 px-4 font-medium text-right">Temp (°C)</th>
              <th className="py-2.5 px-4 font-medium text-right">DO (mg/L)</th>
              <th className="py-2.5 px-4 font-medium text-right">Conductivity</th>
              <th className="py-2.5 px-4 font-medium">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/10">
            {WATER_QUALITY_DATA.map((w) => (
              <tr key={w.station}>
                <td className="py-2.5 px-4 font-medium text-slate-100">{w.station}</td>
                <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-200">{w.ph.toFixed(1)}</td>
                <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-200">{w.turbidityNtu.toFixed(1)}</td>
                <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-200">{w.tempC.toFixed(1)}</td>
                <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-200">{w.dissolvedOxygenMgL.toFixed(1)}</td>
                <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-300">{w.conductivityUsCm} µS/cm</td>
                <td className="py-2.5 px-4">
                  <span className={w.status === 'Safe' ? 'text-emerald-300' : w.status === 'Watch' ? 'text-amber-300' : 'text-rose-400'}>
                    {w.status}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Biodiversity & Land Cover */}
      <div className="prithvi-panel rounded-xl overflow-x-auto">
        <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-white">Ecosystem &amp; Riparian Canopy Indicators</h2>
          <ProvenanceText label="INFERRED" />
        </div>
        <table className="w-full text-xs text-left">
          <thead className="prithvi-panel-head">
            <tr>
              <th className="py-2.5 px-4 font-medium">Ecological Zone</th>
              <th className="py-2.5 px-4 font-medium text-right">Canopy / Green Cover</th>
              <th className="py-2.5 px-4 font-medium text-right">Fragmentation Index</th>
              <th className="py-2.5 px-4 font-medium text-right">Ecosystem Resilience</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/10">
            {BIODIVERSITY_INDICATORS.map((b) => (
              <tr key={b.zone}>
                <td className="py-2.5 px-4 font-medium text-slate-100">{b.zone}</td>
                <td className="py-2.5 px-4 text-right font-mono tabular-nums text-emerald-300">{b.forestPct}%</td>
                <td className="py-2.5 px-4 text-right font-mono tabular-nums text-amber-300">{b.fragmentation.toFixed(2)}</td>
                <td className="py-2.5 px-4 text-right font-mono tabular-nums text-sky-300">{b.ecosystemResilience}/100</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
