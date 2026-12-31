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
import {
  computeBayesianFusion,
  runKalmanFilter,
  runMonteCarloFlood,
  simulateFloodWaterBalance,
  simulateHeatDiffusion,
  type BayesianEvidenceItem,
} from '../../lib/math/pmie';
import { analyzeNetworkCentrality } from '../../lib/math/graphRouting';
import { ROAD_NODES } from '../../lib/data/cuttackData';
import { usePrithvi } from '../../context/PrithviContext';
import { MetricBlock, ProvenanceText, SectionHeader } from '../layout/DataBadge';

type MathMode =
  | 'pmie-dashboard'
  | 'bayesian-fusion'
  | 'kalman-filter'
  | 'physics-pde'
  | 'monte-carlo'
  | 'graph-analytics'
  | 'uncertainty-analysis';

const DEFAULT_EVIDENCE: BayesianEvidenceItem[] = [
  { id: 'rain', label: 'Rainfall Gauge Proxy (>40 mm/hr)', active: true, likelihoodIfHazard: 0.82, likelihoodIfNoHazard: 0.14, independenceFactor: 1.0 },
  { id: 'river', label: 'Culvert Ultrasonic Rise (ESP32)', active: true, likelihoodIfHazard: 0.8, likelihoodIfNoHazard: 0.1, independenceFactor: 1.0 },
  { id: 'soil', label: 'High Soil Moisture (>75%)', active: true, likelihoodIfHazard: 0.7, likelihoodIfNoHazard: 0.28, independenceFactor: 0.8 },
  { id: 'rep1', label: 'Independent Citizen Report #1', active: true, likelihoodIfHazard: 0.74, likelihoodIfNoHazard: 0.18, independenceFactor: 0.9 },
  { id: 'rep2', label: 'Forwarded Duplicate Report (Correlated)', active: false, likelihoodIfHazard: 0.74, likelihoodIfNoHazard: 0.18, independenceFactor: 0.2 },
];

const TRUE_WATER = [18, 19, 20, 22, 26, 30, 35, 38, 41, 42, 40, 37, 34, 30, 27, 25];
const NOISY_WATER = [21.4, 15.8, 22.7, 19.1, 29.8, 26.2, 39.2, 34.4, 45.1, 38.0, 44.3, 33.8, 37.9, 26.4, 30.2, 22.1];

export function PmieMathView({ mode }: { mode: MathMode }) {
  const { roadEdges, setActiveRoute } = usePrithvi();

  // Bayesian state
  const [prior, setPrior] = useState(0.2);
  const [evidence, setEvidence] = useState<BayesianEvidenceItem[]>(DEFAULT_EVIDENCE);
  const [discountCorr, setDiscountCorr] = useState(true);

  // Kalman state (balanced for ~2-3 cm/step flood rise & ~3.5 cm sensor noise)
  const [procQ, setProcQ] = useState(2.0);
  const [measR, setMeasR] = useState(5.5);

  // PDE Water Balance state
  const [rainfallMm, setRainfallMm] = useState(62);
  const [infilMm, setInfilMm] = useState(8);
  const [drainEff, setDrainEff] = useState(0.45);
  const [durationHr, setDurationHr] = useState(8);

  // Monte Carlo state
  const [mcRuns, setMcRuns] = useState(400);
  const [mcRainStd, setMcRainStd] = useState(14);
  const [mcSeed, setMcSeed] = useState(42026);

  const bayes = useMemo(
    () => computeBayesianFusion(prior, evidence, discountCorr),
    [prior, evidence, discountCorr]
  );

  const kalman = useMemo(
    () => runKalmanFilter(NOISY_WATER, procQ, measR, 18, TRUE_WATER),
    [procQ, measR]
  );

  const pde = useMemo(
    () =>
      simulateFloodWaterBalance({
        rainfallMmHr: rainfallMm,
        infiltrationMmHr: infilMm,
        drainageEfficiency: drainEff,
        durationHours: durationHr,
        initialStorageCm: 10,
      }),
    [rainfallMm, infilMm, drainEff, durationHr]
  );

  const heatSeries = useMemo(() => simulateHeatDiffusion(36, 4.2, 32, 12), []);

  const mc = useMemo(
    () =>
      runMonteCarloFlood({
        runs: mcRuns,
        meanRainfallMmHr: rainfallMm,
        rainfallStd: mcRainStd,
        meanDrainageEff: drainEff,
        drainageStd: 0.12,
        meanInfiltrationMmHr: infilMm,
        criticalDepthCm: 38,
        seed: mcSeed,
      }),
    [mcRuns, rainfallMm, mcRainStd, drainEff, infilMm, mcSeed]
  );

  const centrality = useMemo(() => analyzeNetworkCentrality(ROAD_NODES, roadEdges), [roadEdges]);

  const showTab = (target: MathMode) => mode === 'pmie-dashboard' || mode === target || (mode === 'uncertainty-analysis' && target === 'monte-carlo');

  return (
    <div className="space-y-6">
      <SectionHeader
        title={
          mode === 'bayesian-fusion'
            ? 'Bayesian Evidence Fusion'
            : mode === 'kalman-filter'
              ? 'Kalman Filtering & Sensor Smoothing'
              : mode === 'physics-pde'
                ? 'Physics-Informed ODE / PDE Modelling'
                : mode === 'monte-carlo'
                  ? 'Monte Carlo Uncertainty Simulation'
                  : mode === 'graph-analytics'
                    ? 'Graph Theory & Network Centrality'
                    : mode === 'uncertainty-analysis'
                      ? 'Uncertainty & Sensitivity Analysis'
                      : 'PRITHVI Mathematical Intelligence Engine (PMIE)'
        }
        subtitle="Interactive verification core for Bayesian updating, Kalman smoothing, water-balance physics, Monte Carlo ranges, and graph centrality."
        provenance="INFERRED"
        right={
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                ['pmie-dashboard', 'All'],
                ['bayesian-fusion', 'Bayesian'],
                ['kalman-filter', 'Kalman'],
                ['physics-pde', 'PDE'],
                ['monte-carlo', 'Monte Carlo'],
                ['graph-analytics', 'Graph'],
              ] as [MathMode, string][]
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setActiveRoute(id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                  mode === id
                    ? 'bg-violet-500/22 border-violet-400/55 text-violet-100'
                    : 'prithvi-panel text-slate-300 hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        }
      />

      {/* Executive PMIE summary metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <MetricBlock
          label="Bayesian Posterior P(H|E)"
          value={`${(bayes.posterior * 100).toFixed(1)}%`}
          tone={bayes.posterior >= 0.7 ? 'critical' : 'warn'}
          delta={`Confidence: ${bayes.confidenceLabel} · Prior ${(prior * 100).toFixed(0)}%`}
        />
        <MetricBlock
          label="Kalman Noise Reduction"
          value={`${kalman.noiseReductionPct}%`}
          tone={kalman.noiseReductionPct >= 0 ? 'safe' : 'warn'}
          delta={`MAE ${kalman.filteredMae} cm vs ${kalman.rawMae} cm raw`}
        />
        <MetricBlock
          label="PDE Peak Water Depth"
          value={pde.peakDepthCm}
          unit="cm"
          tone={pde.peakDepthCm >= 35 ? 'critical' : 'accent'}
          delta={`${pde.hoursAboveWarning}h above 35 cm threshold`}
        />
        <MetricBlock
          label="Monte Carlo P5–P95 Range"
          value={`${mc.p5}–${mc.p95}`}
          unit="cm"
          tone="warn"
          delta={`Median ${mc.median} cm · Exceedance ${mc.exceedanceProbPct}%`}
        />
      </div>

      {/* 1. Bayesian Evidence Fusion */}
      {showTab('bayesian-fusion') && (
        <section className="prithvi-panel rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-white/10 pb-3">
            <div>
              <h2 className="text-sm font-semibold text-white">Bayesian Evidence Fusion</h2>
              <p className="text-xs text-slate-300/80 font-mono mt-0.5">P(H|E) = P(E|H)·P(H) / P(E) — log-odds updating with correlation discount</p>
            </div>
            <ProvenanceText label="INFERRED" />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-5 space-y-3">
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <label htmlFor="bayes-prior" className="text-slate-300">Prior Probability P(H)</label>
                  <span className="font-mono tabular-nums text-sky-300">{(prior * 100).toFixed(0)}%</span>
                </div>
                <input id="bayes-prior" type="range" min={0.05} max={0.85} step={0.01} value={prior} onChange={(e) => setPrior(Number(e.target.value))} className="w-full" />
              </div>

              <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer py-1">
                <input
                  type="checkbox"
                  checked={discountCorr}
                  onChange={(e) => setDiscountCorr(e.target.checked)}
                  className="accent-sky-500"
                />
                Apply correlation discount (prevents double-counting copied reports)
              </label>

              <div className="space-y-1.5 pt-1">
                {evidence.map((ev) => (
                  <label key={ev.id} className="flex items-center justify-between gap-2 text-xs p-2.5 rounded-lg bg-black/30 border border-white/10 cursor-pointer hover:border-violet-400/40 transition-colors">
                    <span className="flex items-center gap-2 text-slate-200 min-w-0">
                      <input
                        type="checkbox"
                        checked={ev.active}
                        onChange={() =>
                          setEvidence((prev) =>
                            prev.map((x) => (x.id === ev.id ? { ...x, active: !x.active } : x))
                          )
                        }
                        className="accent-sky-500 shrink-0"
                      />
                      <span className="truncate">{ev.label}</span>
                    </span>
                    <span className="font-mono text-[10px] text-slate-400 shrink-0">
                      ind={ev.independenceFactor.toFixed(1)}
                    </span>
                  </label>
                ))}
              </div>
            </div>

            <div className="lg:col-span-7">
              <div className="h-[240px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={bayes.contributions} layout="vertical" margin={{ left: 20 }}>
                    <CartesianGrid stroke="rgba(148,163,184,0.12)" strokeDasharray="3 3" horizontal={false} />
                    <XAxis type="number" stroke="#94a3b8" fontSize={11} domain={[0, 1]} tickLine={false} axisLine={false} />
                    <YAxis type="category" dataKey="label" stroke="#cbd5e1" fontSize={10} width={160} tickLine={false} axisLine={false} />
                    <Tooltip contentStyle={{ backgroundColor: 'rgba(8,14,28,0.92)', borderColor: 'rgba(148,163,184,0.2)', borderRadius: 10, fontSize: 12 }} />
                    <Bar dataKey="posteriorAfterStep" name="Cumulative Posterior" fill="#8b5cf6" radius={[0, 4, 4, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <p className="text-[11px] text-slate-400 mt-2">
                {bayes.doubleCountPrevented
                  ? 'Correlation discount active: dependent sources contribute scaled log-odds rather than full independent confirmation.'
                  : 'Naive independence assumed: correlated reports may inflate confidence.'}
              </p>
            </div>
          </div>
        </section>
      )}

      {/* 2. Kalman Filter */}
      {showTab('kalman-filter') && (
        <section className="prithvi-panel rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-white/10 pb-3">
            <div>
              <h2 className="text-sm font-semibold text-white">Kalman Filter State Estimation</h2>
              <p className="text-xs text-slate-300/80 mt-0.5 font-mono">x̂(k|k) = x̂(k|k-1) + K(k)[z(k) − x̂(k|k-1)]</p>
            </div>
            <span className={`font-mono text-[11px] ${kalman.noiseReductionPct >= 0 ? 'text-emerald-400' : 'text-amber-300'}`}>
              Raw MAE: {kalman.rawMae} cm → Filtered MAE: {kalman.filteredMae} cm
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <div className="flex justify-between text-xs mb-1">
                <label htmlFor="kalman-q" className="text-slate-300">Process Noise (Q)</label>
                <span className="font-mono tabular-nums text-sky-300">{procQ.toFixed(2)}</span>
              </div>
              <input id="kalman-q" type="range" min={0.05} max={4.0} step={0.05} value={procQ} onChange={(e) => setProcQ(Number(e.target.value))} className="w-full" />
            </div>
            <div>
              <div className="flex justify-between text-xs mb-1">
                <label htmlFor="kalman-r" className="text-slate-300">Measurement Noise (R)</label>
                <span className="font-mono tabular-nums text-sky-300">{measR.toFixed(1)}</span>
              </div>
              <input id="kalman-r" type="range" min={0.5} max={15} step={0.5} value={measR} onChange={(e) => setMeasR(Number(e.target.value))} className="w-full" />
            </div>
          </div>

          <div className="h-[240px]">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={kalman.series}>
                <CartesianGrid stroke="rgba(148,163,184,0.12)" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="step" stroke="#94a3b8" fontSize={11} tickLine={false} axisLine={false} />
                <YAxis stroke="#94a3b8" fontSize={11} domain={[10, 50]} tickLine={false} axisLine={false} />
                <Tooltip contentStyle={{ backgroundColor: 'rgba(8,14,28,0.92)', borderColor: 'rgba(148,163,184,0.2)', borderRadius: 10, fontSize: 12 }} />
                <Line type="monotone" dataKey="rawMeasurement" name="Raw Sensor (cm)" stroke="#fbbf24" strokeDasharray="3 3" strokeWidth={1.6} dot={{ r: 2 }} />
                <Line type="monotone" dataKey="estimate" name="Kalman Estimate (cm)" stroke="#38bdf8" strokeWidth={2.5} dot={false} />
                <Line type="monotone" dataKey="trueSignal" name="Reference Truth (cm)" stroke="#34d399" strokeWidth={1.6} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </section>
      )}

      {/* 3. Physics-Informed PDE Water Balance & Heat Diffusion */}
      {showTab('physics-pde') && (
        <section className="prithvi-panel rounded-xl p-5 space-y-5">
          <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-white/10 pb-3">
            <div>
              <h2 className="text-sm font-semibold text-white">Physics-Informed Water-Balance &amp; 2D Flood Grid</h2>
              <p className="text-xs text-slate-300/80 font-mono mt-0.5">∂h/∂t + ∇·(hu) = R − I · Prototype educational approximation</p>
            </div>
            <ProvenanceText label="SIMULATED" />
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { id: 'pde-rain', label: 'Rainfall (mm/hr)', val: rainfallMm, set: setRainfallMm, min: 15, max: 110, step: 1 },
              { id: 'pde-inf', label: 'Infiltration (mm/hr)', val: infilMm, set: setInfilMm, min: 2, max: 25, step: 1 },
              { id: 'pde-drn', label: 'Drainage Efficiency', val: drainEff, set: setDrainEff, min: 0.15, max: 1, step: 0.05 },
              { id: 'pde-dur', label: 'Duration (hours)', val: durationHr, set: setDurationHr, min: 4, max: 16, step: 1 },
            ].map((c) => (
              <div key={c.id} className="space-y-1">
                <div className="flex justify-between text-xs">
                  <label htmlFor={c.id} className="text-slate-300">{c.label}</label>
                  <span className="font-mono tabular-nums text-sky-300">{c.val}</span>
                </div>
                <input id={c.id} type="range" min={c.min} max={c.max} step={c.step} value={c.val} onChange={(e) => c.set(Number(e.target.value))} className="w-full" />
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-7 h-[230px]">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={pde.timeSeries}>
                  <CartesianGrid stroke="rgba(148,163,184,0.12)" strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="hour" stroke="#94a3b8" fontSize={11} tickLine={false} axisLine={false} />
                  <YAxis stroke="#94a3b8" fontSize={11} tickLine={false} axisLine={false} />
                  <Tooltip contentStyle={{ backgroundColor: 'rgba(8,14,28,0.92)', borderColor: 'rgba(148,163,184,0.2)', borderRadius: 10, fontSize: 12 }} />
                  <Line type="monotone" dataKey="storageCm" name="Water Depth (cm)" stroke="#38bdf8" strokeWidth={2.5} dot={false} />
                  <Line type="monotone" dataKey="inflowCmHr" name="Inflow (cm/hr)" stroke="#fbbf24" strokeWidth={1.8} dot={false} />
                  <Line type="monotone" dataKey="outflowCmHr" name="Outflow (cm/hr)" stroke="#34d399" strokeWidth={1.8} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>

            <div className="lg:col-span-5">
              <div className="text-xs text-slate-200 mb-2">Simplified 8×8 Catchment Depth Grid (cm)</div>
              <div className="grid grid-cols-8 gap-0.5 bg-black/35 p-1.5 rounded-lg border border-white/10">
                {pde.finalGrid.flatMap((row, rIdx) =>
                  row.map((val, cIdx) => {
                    const bg =
                      val >= 35
                        ? 'bg-rose-500/80 text-white'
                        : val >= 20
                          ? 'bg-amber-500/70 text-slate-950'
                          : val >= 8
                            ? 'bg-sky-500/60 text-white'
                            : 'bg-slate-800/80 text-slate-400';
                    return (
                      <div
                        key={`${rIdx}-${cIdx}`}
                        className={`aspect-square rounded-[2px] flex items-center justify-center font-mono text-[9px] tabular-nums ${bg}`}
                        title={`Cell (${rIdx + 1},${cIdx + 1}): ${val} cm`}
                      >
                        {Math.round(val)}
                      </div>
                    );
                  })
                )}
              </div>
              <p className="text-[11px] text-slate-500 mt-1.5">
                Center low-lying corridor accumulates runoff first. Not an engineering-grade hydraulic mesh.
              </p>
            </div>
          </div>

          <div className="pt-3 border-t border-white/10">
            <div className="text-xs font-medium text-slate-100 mb-2">Companion Model: Urban Heat Diffusion (∂T/∂t = α∇²T + Q)</div>
            <div className="h-[170px]">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={heatSeries}>
                  <CartesianGrid stroke="rgba(148,163,184,0.12)" strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="step" stroke="#94a3b8" fontSize={11} tickLine={false} axisLine={false} />
                  <YAxis stroke="#94a3b8" fontSize={11} domain={[30, 44]} tickLine={false} axisLine={false} />
                  <Tooltip contentStyle={{ backgroundColor: 'rgba(8,14,28,0.92)', borderColor: 'rgba(148,163,184,0.2)', borderRadius: 10, fontSize: 12 }} />
                  <Line type="monotone" dataKey="urbanCoreC" name="Urban Core (°C)" stroke="#f43f5e" strokeWidth={2.2} dot={false} />
                  <Line type="monotone" dataKey="shadedZoneC" name="Shaded Park Belt (°C)" stroke="#fbbf24" strokeWidth={2} dot={false} />
                  <Line type="monotone" dataKey="ruralEdgeC" name="Rural River Edge (°C)" stroke="#34d399" strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        </section>
      )}

      {/* 4. Monte Carlo Uncertainty */}
      {showTab('monte-carlo') && (
        <section className="prithvi-panel rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
            <div>
              <h2 className="text-sm font-semibold text-white">Monte Carlo Uncertainty &amp; Sensitivity</h2>
              <p className="text-xs text-slate-300/80 mt-0.5">
                {mc.runs} seeded simulations sampling rainfall, drainage efficiency, and soil infiltration uncertainty.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setMcSeed((s) => s + 17)}
              className="px-3 py-1.5 rounded-md bg-sky-600 hover:bg-sky-500 text-white text-xs font-medium"
            >
              Rerun Simulation
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <div className="flex justify-between text-xs mb-1">
                <label htmlFor="mc-runs" className="text-slate-300">Simulation Runs (N)</label>
                <span className="font-mono text-sky-300">{mcRuns}</span>
              </div>
              <input id="mc-runs" type="range" min={100} max={1500} step={100} value={mcRuns} onChange={(e) => setMcRuns(Number(e.target.value))} className="w-full" />
            </div>
            <div>
              <div className="flex justify-between text-xs mb-1">
                <label htmlFor="mc-std" className="text-slate-300">Rainfall Uncertainty (σ mm/hr)</label>
                <span className="font-mono text-sky-300">±{mcRainStd}</span>
              </div>
              <input id="mc-std" type="range" min={4} max={35} step={1} value={mcRainStd} onChange={(e) => setMcRainStd(Number(e.target.value))} className="w-full" />
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-8 h-[230px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={mc.histogram}>
                  <CartesianGrid stroke="rgba(148,163,184,0.12)" strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="binLabel" stroke="#94a3b8" fontSize={10} tickLine={false} axisLine={false} />
                  <YAxis stroke="#94a3b8" fontSize={11} tickLine={false} axisLine={false} />
                  <Tooltip contentStyle={{ backgroundColor: 'rgba(8,14,28,0.92)', borderColor: 'rgba(148,163,184,0.2)', borderRadius: 10, fontSize: 12 }} />
                  <Bar dataKey="count" name="Simulations (depth cm)" fill="#a78bfa" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="lg:col-span-4 space-y-3 text-xs">
              <div className="font-medium text-white">Sensitivity (Pearson r)</div>
              {mc.sensitivity.map((s) => (
                <div key={s.factor} className="space-y-1">
                  <div className="flex justify-between">
                    <span className="text-slate-200">{s.factor}</span>
                    <span className="font-mono tabular-nums text-violet-300">{s.correlation.toFixed(3)}</span>
                  </div>
                  <div className="h-1.5 bg-white/10 rounded-full overflow-hidden">
                    <div
                      className={`h-full ${s.correlation >= 0 ? 'bg-amber-400' : 'bg-emerald-400'}`}
                      style={{ width: `${Math.min(100, Math.abs(s.correlation) * 100)}%` }}
                    />
                  </div>
                </div>
              ))}
              <div className="pt-2 text-[11px] text-slate-400 font-mono">
                Mean: {mc.mean} cm · Median: {mc.median} cm<br />
                P5: {mc.p5} cm · P95: {mc.p95} cm<br />
                Exceeds 38 cm: {mc.exceedanceProbPct}%
              </div>
            </div>
          </div>
        </section>
      )}

      {/* 5. Graph Centrality */}
      {showTab('graph-analytics') && (
        <section className="prithvi-panel rounded-xl overflow-x-auto">
          <div className="p-4 border-b border-white/10 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-white">Road Network Criticality &amp; Connectivity</h2>
              <p className="text-xs text-slate-300/80 mt-0.5">Weighted degree centrality identifying bottleneck bridges &amp; hospital hubs</p>
            </div>
            <button
              type="button"
              onClick={() => setActiveRoute('ambulance-router')}
              className="text-xs text-violet-300 hover:underline font-medium"
            >
              Open Route Optimizer
            </button>
          </div>
          <table className="w-full text-xs text-left">
            <thead className="prithvi-panel-head">
              <tr>
                <th className="py-2.5 px-4 font-medium">Node / Facility</th>
                <th className="py-2.5 px-4 font-medium text-right">Total Links</th>
                <th className="py-2.5 px-4 font-medium text-right">Passable Links</th>
                <th className="py-2.5 px-4 font-medium text-right">Criticality</th>
                <th className="py-2.5 px-4 font-medium">Connectivity</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {centrality.slice(0, 10).map((c) => (
                <tr key={c.nodeId}>
                  <td className="py-2.5 px-4 font-medium text-slate-100">{c.label}</td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-300">{c.degree}</td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-300">{c.activeDegree}</td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums text-sky-300">{c.criticalityScore}</td>
                  <td className="py-2.5 px-4">
                    <span className={c.isolated ? 'text-rose-400' : 'text-emerald-400'}>
                      {c.isolated ? '✖ Isolated' : '● Connected'}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </div>
  );
}
