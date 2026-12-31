import { useMemo, useState } from 'react';
import {
  PolarAngleAxis,
  PolarGrid,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
} from 'recharts';
import { Download, Printer } from 'lucide-react';
import { usePrithvi } from '../../context/PrithviContext';
import { computeCompositeResilience, simulateFloodWaterBalance, type ResilienceWeights } from '../../lib/math/pmie';
import { MetricBlock, ProvenanceText, SectionHeader } from '../layout/DataBadge';

type AnalyticsMode =
  | 'risk-forecasting'
  | 'resilience-index'
  | 'statistical-analysis'
  | 'simulation-lab'
  | 'research-reports';

const SCENARIO_PRESETS = [
  { id: 'A', name: 'Scenario A: Heavy Urban Rainfall', rain: 75, drain: 0.4, infil: 7, popImpact: 1.0, notes: 'Focuses on Badambadi & Link Road stormwater accumulation.' },
  { id: 'B', name: 'Scenario B: Coastal Cyclone Approach', rain: 95, drain: 0.35, infil: 5, popImpact: 1.35, notes: 'High wind + heavy rain + feeder power failure stress.' },
  { id: 'C', name: 'Scenario C: Urban Earthquake Screening', rain: 10, drain: 0.6, infil: 12, popImpact: 1.25, notes: 'Zone III synthetic shaking + structural debris blocking roads.' },
  { id: 'D', name: 'Scenario D: Flood + Power + Road Outage', rain: 85, drain: 0.3, infil: 6, popImpact: 1.45, notes: 'Compound cascading failure across hospitals & arterial roads.' },
  { id: 'E', name: 'Scenario E: Heatwave + Water Shortage', rain: 2, drain: 0.8, infil: 15, popImpact: 0.9, notes: 'Thermal stress elevating grid demand & dehydration alerts.' },
  { id: 'F', name: 'Scenario F: Landslide Isolating Rural Belt', rain: 68, drain: 0.45, infil: 4, popImpact: 0.65, notes: 'Slope failure on Naraj embankment spur delaying medical referral.' },
];

export function AnalyticsView({ mode }: { mode: AnalyticsMode }) {
  const { regions, hazards, citizenReports, recoveryTasks, pushToast } = usePrithvi();

  // Simulation Lab state
  const [scenarioId, setScenarioId] = useState('A');
  const [intensityMul, setIntensityMul] = useState(1.0);
  const [drainOverride, setDrainOverride] = useState(0.45);

  // Composite Resilience Index weights
  const [weights, setWeights] = useState<ResilienceWeights>({
    hazardExposure: 1.2,
    infrastructureStrength: 1.0,
    environmentalStability: 0.9,
    healthcareAccess: 1.1,
    emergencyPreparedness: 1.0,
    transportConnectivity: 1.0,
    communityPreparedness: 0.8,
    recoveryCapacity: 0.9,
  });

  const activeScenario = SCENARIO_PRESETS.find((s) => s.id === scenarioId) ?? SCENARIO_PRESETS[0];

  const simOutput = useMemo(
    () =>
      simulateFloodWaterBalance({
        rainfallMmHr: Math.max(2, activeScenario.rain * intensityMul),
        infiltrationMmHr: activeScenario.infil,
        drainageEfficiency: drainOverride,
        durationHours: 10,
        initialStorageCm: 8,
      }),
    [activeScenario, intensityMul, drainOverride]
  );

  const regionalScores = useMemo(
    () => ({
      hazardExposure: 68,
      infrastructureStrength: 62,
      environmentalStability: 58,
      healthcareAccess: 74,
      emergencyPreparedness: 70,
      transportConnectivity: 61,
      communityPreparedness: 66,
      recoveryCapacity: 63,
    }),
    []
  );

  const compositeScore = useMemo(
    () => computeCompositeResilience(regionalScores, weights),
    [regionalScores, weights]
  );

  const radarData = [
    { metric: 'Exposure (inv)', score: 100 - regionalScores.hazardExposure },
    { metric: 'Infrastructure', score: regionalScores.infrastructureStrength },
    { metric: 'Environment', score: regionalScores.environmentalStability },
    { metric: 'Healthcare', score: regionalScores.healthcareAccess },
    { metric: 'Preparedness', score: regionalScores.emergencyPreparedness },
    { metric: 'Transport', score: regionalScores.transportConnectivity },
    { metric: 'Community', score: regionalScores.communityPreparedness },
    { metric: 'Recovery', score: regionalScores.recoveryCapacity },
  ];

  const exportCsv = () => {
    const header = 'id,title,category,region,severity,riskScore,provenance\n';
    const rows = hazards
      .map(
        (h) =>
          `"${h.id}","${h.title.replace(/"/g, '""')}","${h.category}","${h.regionName}","${h.severity}",${h.riskScore},"${h.provenance}"`
      )
      .join('\n');
    const footer = `\n# Generated: ${new Date().toISOString()} | Scope: Cuttack Demo | Notice: Illustrative scenario data, not certified official forecasts.\n`;
    const blob = new Blob([header + rows + footer], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `prithvi-hazard-report-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    pushToast('CSV research dataset exported with provenance metadata.', 'success');
  };

  const titles: Record<AnalyticsMode, string> = {
    'risk-forecasting': 'Predictive Risk Forecasting',
    'resilience-index': 'Composite Resilience Index',
    'statistical-analysis': 'Statistical & Comparative Analysis',
    'simulation-lab': 'Interactive Disaster Simulation Laboratory',
    'research-reports': 'Scientific Research Reports & Exports',
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title={titles[mode]}
        subtitle="Hypothetical disaster scenarios (A–F), tunable resilience weights, and reproducible CSV / PDF exports."
        provenance="SIMULATED"
        right={
          <div className="flex items-center gap-2 no-print">
            <button
              type="button"
              onClick={exportCsv}
              className="prithvi-panel inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 hover:border-indigo-400/50 text-xs font-medium text-slate-100 transition-colors"
            >
              <Download className="w-3.5 h-3.5 text-indigo-300" />
              Export CSV
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold transition-colors"
            >
              <Printer className="w-3.5 h-3.5" />
              Print / PDF
            </button>
          </div>
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <MetricBlock
          label="Composite Resilience Index"
          value={compositeScore}
          unit="/ 100"
          tone={compositeScore >= 68 ? 'safe' : 'warn'}
          delta="Weighted across 8 dimensions"
        />
        <MetricBlock
          label="Sim Peak Water Depth"
          value={simOutput.peakDepthCm}
          unit="cm"
          tone={simOutput.peakDepthCm >= 35 ? 'critical' : 'accent'}
          delta={`Scenario ${activeScenario.id} (not a forecast)`}
        />
        <MetricBlock
          label="Sim Warning Duration"
          value={simOutput.hoursAboveWarning}
          unit="hrs"
          tone="warn"
          delta="Above 35 cm culvert threshold"
        />
        <MetricBlock
          label="Recovery Tasks Open"
          value={recoveryTasks.filter((t) => t.approvalStatus !== 'Completed').length}
          unit={`/ ${recoveryTasks.length}`}
          delta="Linked to Operations & Audit"
        />
      </div>

      {/* Simulation Laboratory */}
      <section className="prithvi-panel rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
          <div>
            <h2 className="text-sm font-semibold text-white">Simulation Laboratory (Hypothetical Scenarios A–F)</h2>
            <p className="text-xs text-slate-300/80 mt-0.5">{activeScenario.notes}</p>
          </div>
          <ProvenanceText label="SIMULATED" />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5">
          {SCENARIO_PRESETS.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => {
                setScenarioId(s.id);
                setDrainOverride(s.drain);
              }}
              className={`p-3.5 rounded-xl border text-left text-xs transition-colors ${
                scenarioId === s.id
                  ? 'bg-indigo-500/20 border-indigo-400/55 text-white'
                  : 'bg-black/30 border-white/10 text-slate-200 hover:border-indigo-400/40'
              }`}
            >
              <div className="font-semibold">{s.name}</div>
              <div className="text-[11px] text-slate-300/80 mt-1">{s.notes}</div>
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
          <div>
            <div className="flex justify-between text-xs mb-1">
              <label htmlFor="sim-mul" className="text-slate-300">Hazard Intensity Multiplier</label>
              <span className="font-mono text-sky-300">×{intensityMul.toFixed(2)}</span>
            </div>
            <input id="sim-mul" type="range" min={0.5} max={1.8} step={0.05} value={intensityMul} onChange={(e) => setIntensityMul(Number(e.target.value))} className="w-full" />
          </div>
          <div>
            <div className="flex justify-between text-xs mb-1">
              <label htmlFor="sim-drn" className="text-slate-300">Drainage Intervention Efficiency</label>
              <span className="font-mono text-emerald-300">{Math.round(drainOverride * 100)}%</span>
            </div>
            <input id="sim-drn" type="range" min={0.2} max={1.0} step={0.05} value={drainOverride} onChange={(e) => setDrainOverride(Number(e.target.value))} className="w-full" />
          </div>
        </div>
      </section>

      {/* Composite Resilience Index Radar + Tunable Weights */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-6 prithvi-panel rounded-xl p-5">
          <h2 className="text-sm font-semibold text-white mb-3">Resilience Profile (8 Dimensions)</h2>
          <div className="h-[280px]">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart data={radarData}>
                <PolarGrid stroke="rgba(148,163,184,0.18)" />
                <PolarAngleAxis dataKey="metric" stroke="#cbd5e1" fontSize={10} />
                <Tooltip contentStyle={{ backgroundColor: 'rgba(8,14,28,0.92)', borderColor: 'rgba(148,163,184,0.2)', borderRadius: 10, fontSize: 12 }} />
                <Radar name="Score" dataKey="score" stroke="#818cf8" fill="#818cf8" fillOpacity={0.28} strokeWidth={2.2} />
              </RadarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-6 prithvi-panel rounded-xl p-5 space-y-3">
          <div className="flex items-baseline justify-between border-b border-white/10 pb-2">
            <h2 className="text-sm font-semibold text-white">Transparent Index Weights</h2>
            <span className="font-mono text-xs text-indigo-300">Composite: {compositeScore}/100</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            {(Object.keys(weights) as (keyof ResilienceWeights)[]).map((k) => (
              <div key={k} className="space-y-1">
                <div className="flex justify-between">
                  <label className="text-slate-200 capitalize">{k.replace(/([A-Z])/g, ' $1')}</label>
                  <span className="font-mono text-slate-300">{weights[k].toFixed(1)}</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={2}
                  step={0.1}
                  value={weights[k]}
                  onChange={(e) => setWeights((prev) => ({ ...prev, [k]: Number(e.target.value) }))}
                  className="w-full"
                />
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Scientific Report Disclosure */}
      <div className="prithvi-panel rounded-xl p-5 text-xs text-slate-200 space-y-2 leading-relaxed">
        <h2 className="text-sm font-semibold text-white">Research Report Methodology &amp; Limitations</h2>
        <p>
          <strong>Geographic Scope:</strong> Cuttack, Odisha demonstration area ({regions.length} illustrative urban/rural zones).
          <strong> Generated:</strong> {new Date().toLocaleDateString('en-IN')}.
          <strong> Evidence Summary:</strong> {hazards.length} hazard records, {citizenReports.length} citizen observations, {recoveryTasks.length} restoration tasks.
        </p>
        <p className="text-slate-300/80">
          All risk scores, water-balance outputs, Monte Carlo intervals, and route ETAs in demonstration mode are educational approximations derived from transparent formulas and illustrative sample inputs. They must not be used as official warnings, structural certifications, or live medical dispatch replacements.
        </p>
      </div>
    </div>
  );
}
