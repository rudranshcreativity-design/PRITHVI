/**
 * PRITHVI Mathematical Intelligence Engine (PMIE)
 * Pure TypeScript mathematical & physics-informed approximations.
 * Clearly labeled as educational/screening prototype calculations,
 * not engineering-grade calibrated forecasts.
 */

export function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export interface RiskComponents {
  hazardProbability: number; // 0-1
  exposure: number; // 0-1
  vulnerability: number; // 0-1
  consequence: number; // 0-1
  weights?: { h: number; e: number; v: number; c: number };
}

export interface UnifiedRiskResult {
  multiplicativeScore: number; // H * E * V * C (0-1)
  weightedScore: number; // Weighted average (0-1)
  level: 'Low' | 'Moderate' | 'High' | 'Critical';
  assumptions: string;
}

export function computeUnifiedRisk(input: RiskComponents): UnifiedRiskResult {
  const h = clamp(input.hazardProbability, 0, 1);
  const e = clamp(input.exposure, 0, 1);
  const v = clamp(input.vulnerability, 0, 1);
  const c = clamp(input.consequence, 0, 1);
  const w = input.weights ?? { h: 0.3, e: 0.25, v: 0.25, c: 0.2 };
  const wSum = w.h + w.e + w.v + w.c || 1;

  const multiplicativeScore = Number((h * e * v * c).toFixed(4));
  const weightedScore = Number(((h * w.h + e * w.e + v * w.v + c * w.c) / wSum).toFixed(4));

  let level: UnifiedRiskResult['level'] = 'Low';
  if (weightedScore >= 0.72 || multiplicativeScore >= 0.35) level = 'Critical';
  else if (weightedScore >= 0.52 || multiplicativeScore >= 0.18) level = 'High';
  else if (weightedScore >= 0.32) level = 'Moderate';

  return {
    multiplicativeScore,
    weightedScore,
    level,
    assumptions:
      'Normalized screening index [0,1]. Not a calibrated probability of loss or physical damage.',
  };
}

export interface BayesianEvidenceItem {
  id: string;
  label: string;
  active: boolean;
  likelihoodIfHazard: number; // P(E|H)
  likelihoodIfNoHazard: number; // P(E|~H)
  independenceFactor: number; // 0.1-1.0 (discounts correlated sources)
}

export interface BayesianFusionResult {
  prior: number;
  posterior: number;
  confidenceLabel: 'Low' | 'Moderate' | 'High';
  contributions: {
    id: string;
    label: string;
    effectiveLikelihoodRatio: number;
    deltaLogOdds: number;
    posteriorAfterStep: number;
    discounted: boolean;
  }[];
  doubleCountPrevented: boolean;
}

/**
 * Sequential Bayesian Evidence Fusion in log-odds space with correlation discounting
 * to prevent double-counting correlated evidence sources (e.g. duplicate citizen reports).
 */
export function computeBayesianFusion(
  priorProb: number,
  evidence: BayesianEvidenceItem[],
  applyCorrelationDiscount = true
): BayesianFusionResult {
  const prior = clamp(priorProb, 0.01, 0.99);
  let logOdds = Math.log(prior / (1 - prior));
  const contributions: BayesianFusionResult['contributions'] = [];
  let doubleCountPrevented = false;

  for (const item of evidence) {
    if (!item.active) continue;
    const pEH = clamp(item.likelihoodIfHazard, 0.01, 0.99);
    const pEnH = clamp(item.likelihoodIfNoHazard, 0.01, 0.99);
    const rawLR = pEH / pEnH;
    const factor = applyCorrelationDiscount ? clamp(item.independenceFactor, 0.1, 1) : 1;
    if (applyCorrelationDiscount && factor < 0.99) {
      doubleCountPrevented = true;
    }
    const deltaLogOdds = factor * Math.log(rawLR);
    logOdds = clamp(logOdds + deltaLogOdds, -8, 8);
    const posteriorAfterStep = 1 / (1 + Math.exp(-logOdds));

    contributions.push({
      id: item.id,
      label: item.label,
      effectiveLikelihoodRatio: Number(Math.exp(deltaLogOdds).toFixed(3)),
      deltaLogOdds: Number(deltaLogOdds.toFixed(3)),
      posteriorAfterStep: Number(posteriorAfterStep.toFixed(4)),
      discounted: factor < 0.99 && applyCorrelationDiscount,
    });
  }

  const posterior = Number((1 / (1 + Math.exp(-logOdds))).toFixed(4));
  const activeCount = evidence.filter((e) => e.active).length;
  const effectiveIndependentWeight = evidence
    .filter((e) => e.active)
    .reduce((acc, e) => acc + (applyCorrelationDiscount ? e.independenceFactor : 1), 0);

  let confidenceLabel: BayesianFusionResult['confidenceLabel'] = 'Low';
  if (activeCount >= 4 && effectiveIndependentWeight >= 3.0) confidenceLabel = 'High';
  else if (activeCount >= 2 && effectiveIndependentWeight >= 1.4) confidenceLabel = 'Moderate';

  return {
    prior,
    posterior,
    confidenceLabel,
    contributions,
    doubleCountPrevented,
  };
}

export interface KalmanPoint {
  step: number;
  rawMeasurement: number;
  predicted: number;
  estimate: number;
  gain: number;
  covariance: number;
  residual: number;
  trueSignal?: number;
}

export interface KalmanResult {
  series: KalmanPoint[];
  rawMae: number;
  filteredMae: number;
  noiseReductionPct: number;
}

/**
 * 1D Scalar Linear Kalman Filter for smoothing noisy river water-level / rainfall / temp sensor streams.
 */
export function runKalmanFilter(
  measurements: number[],
  processNoiseQ: number,
  measurementNoiseR: number,
  initialEstimate?: number,
  trueSignal?: number[]
): KalmanResult {
  if (measurements.length === 0) {
    return { series: [], rawMae: 0, filteredMae: 0, noiseReductionPct: 0 };
  }
  const Q = Math.max(0.001, processNoiseQ);
  const R = Math.max(0.001, measurementNoiseR);
  let x = initialEstimate ?? measurements[0];
  let P = 1.0;

  const series: KalmanPoint[] = [];
  let rawErrSum = 0;
  let filtErrSum = 0;

  for (let k = 0; k < measurements.length; k++) {
    const z = measurements[k];
    // Prediction step (A = 1, u = 0)
    const xPred = x;
    const pPred = P + Q;
    // Update step (H = 1)
    const K = pPred / (pPred + R);
    const residual = z - xPred;
    x = xPred + K * residual;
    P = (1 - K) * pPred;

    const truth = trueSignal?.[k];
    if (truth !== undefined) {
      rawErrSum += Math.abs(z - truth);
      filtErrSum += Math.abs(x - truth);
    }

    series.push({
      step: k + 1,
      rawMeasurement: Number(z.toFixed(2)),
      predicted: Number(xPred.toFixed(2)),
      estimate: Number(x.toFixed(2)),
      gain: Number(K.toFixed(3)),
      covariance: Number(P.toFixed(3)),
      residual: Number(residual.toFixed(2)),
      trueSignal: truth !== undefined ? Number(truth.toFixed(2)) : undefined,
    });
  }

  const n = trueSignal && trueSignal.length === measurements.length ? measurements.length : 1;
  const rawMae = trueSignal ? Number((rawErrSum / n).toFixed(3)) : 0;
  const filteredMae = trueSignal ? Number((filtErrSum / n).toFixed(3)) : 0;
  const noiseReductionPct =
    rawMae > 0 ? Number((((rawMae - filteredMae) / rawMae) * 100).toFixed(1)) : 0;

  return { series, rawMae, filteredMae, noiseReductionPct };
}

export interface FloodPdeParams {
  rainfallMmHr: number;
  infiltrationMmHr: number;
  drainageEfficiency: number; // 0.1-1.0
  durationHours: number;
  initialStorageCm: number;
  gridSize?: number;
}

export interface FloodPdeResult {
  timeSeries: {
    hour: number;
    storageCm: number;
    inflowCmHr: number;
    outflowCmHr: number;
    infiltrationCmHr: number;
    thresholdExceeded: boolean;
  }[];
  finalGrid: number[][]; // Water depth (cm) across simplified 2D catchment cells
  peakDepthCm: number;
  hoursAboveWarning: number;
}

/**
 * Simplified coupled water-balance ODE (dS/dt = I - O - L) and diffusive 2D grid
 * illustrating shallow-water accumulation (∂h/∂t + ∇·(hu) = R - I).
 * Educational prototype approximation; NOT a certified hydrodynamic flood model.
 */
export function simulateFloodWaterBalance(params: FloodPdeParams): FloodPdeResult {
  const N = params.gridSize ?? 8;
  const dt = 0.25; // hour
  const steps = Math.max(4, Math.round(params.durationHours / dt));
  const warningThresholdCm = 35;

  // Deterministic elevation bowl (lower center/river corridor)
  const elevation: number[][] = [];
  let grid: number[][] = [];
  for (let r = 0; r < N; r++) {
    elevation[r] = [];
    grid[r] = [];
    for (let c = 0; c < N; c++) {
      const distRiver = Math.abs(r - (N - 1) / 2);
      const bank = distRiver * 6 + Math.abs(c - N / 2) * 1.4;
      elevation[r][c] = bank;
      grid[r][c] = Math.max(0, params.initialStorageCm * 0.4 - bank * 0.2);
    }
  }

  let storage = params.initialStorageCm;
  const timeSeries: FloodPdeResult['timeSeries'] = [];
  let peakDepthCm = storage;
  let hoursAboveWarning = 0;

  for (let s = 0; s <= steps; s++) {
    const hour = Number((s * dt).toFixed(2));
    // Storm pulse profile
    const pulse =
      Math.sin(Math.PI * clamp(hour / Math.max(1, params.durationHours), 0, 1)) * 0.85 + 0.3;
    const inflowCmHr = (params.rainfallMmHr / 10) * pulse;
    const infilCmHr = params.infiltrationMmHr / 10;
    const outflowCmHr = Math.max(0, storage * 0.14 * params.drainageEfficiency);

    if (s % 4 === 0 || s === steps) {
      timeSeries.push({
        hour,
        storageCm: Number(storage.toFixed(1)),
        inflowCmHr: Number(inflowCmHr.toFixed(2)),
        outflowCmHr: Number(outflowCmHr.toFixed(2)),
        infiltrationCmHr: Number(infilCmHr.toFixed(2)),
        thresholdExceeded: storage >= warningThresholdCm,
      });
    }

    if (storage > peakDepthCm) peakDepthCm = storage;
    if (storage >= warningThresholdCm) hoursAboveWarning += dt;

    // ODE integration step
    const dS = (inflowCmHr - outflowCmHr - infilCmHr) * dt;
    storage = Math.max(0, storage + dS);

    // 2D diffusive cellular update
    const next = grid.map((row) => [...row]);
    for (let r = 0; r < N; r++) {
      for (let c = 0; c < N; c++) {
        next[r][c] = Math.max(0, next[r][c] + (inflowCmHr - infilCmHr - outflowCmHr * 0.65) * dt);
        const hTot = next[r][c] + elevation[r][c];
        const neighbors: [number, number][] = [
          [r - 1, c],
          [r + 1, c],
          [r, c - 1],
          [r, c + 1],
        ];
        for (const [nr, nc] of neighbors) {
          if (nr >= 0 && nr < N && nc >= 0 && nc < N) {
            const nhTot = grid[nr][nc] + elevation[nr][nc];
            const diff = hTot - nhTot;
            if (diff > 0.5 && next[r][c] > 0.2) {
              const transfer = Math.min(next[r][c] * 0.12, diff * 0.08);
              next[r][c] -= transfer;
              next[nr][nc] += transfer;
            }
          }
        }
      }
    }
    grid = next;
  }

  return {
    timeSeries,
    finalGrid: grid.map((row) => row.map((v) => Number(v.toFixed(1)))),
    peakDepthCm: Number(peakDepthCm.toFixed(1)),
    hoursAboveWarning: Number(hoursAboveWarning.toFixed(1)),
  };
}

/**
 * Simplified 1D/2D heat diffusion model: ∂T/∂t = α∇²T + Q
 */
export function simulateHeatDiffusion(
  ambientC: number,
  urbanHeatSource: number,
  greenCoverPct: number,
  steps = 12
): { step: number; urbanCoreC: number; shadedZoneC: number; ruralEdgeC: number }[] {
  const cooling = (greenCoverPct / 100) * 3.8;
  let core = ambientC;
  let shaded = ambientC - 0.8;
  let rural = ambientC - 1.8;
  const out = [];
  for (let t = 0; t <= steps; t++) {
    out.push({
      step: t,
      urbanCoreC: Number(core.toFixed(1)),
      shadedZoneC: Number(shaded.toFixed(1)),
      ruralEdgeC: Number(rural.toFixed(1)),
    });
    const nextCore = core + 0.18 * (shaded - core) + urbanHeatSource * 0.28 - 0.12 * (core - ambientC);
    const nextShaded =
      shaded + 0.2 * (core + rural - 2 * shaded) + (urbanHeatSource * 0.12 - cooling * 0.18);
    const nextRural = rural + 0.15 * (shaded - rural) - 0.05 * (rural - (ambientC - 2));
    core = nextCore;
    shaded = nextShaded;
    rural = nextRural;
  }
  return out;
}

export interface MonteCarloParams {
  runs: number;
  meanRainfallMmHr: number;
  rainfallStd: number;
  meanDrainageEff: number;
  drainageStd: number;
  meanInfiltrationMmHr: number;
  criticalDepthCm: number;
  seed?: number;
}

export interface MonteCarloResult {
  runs: number;
  mean: number;
  median: number;
  p5: number;
  p95: number;
  exceedanceProbPct: number;
  histogram: { binLabel: string; count: number; critical: boolean }[];
  sensitivity: { factor: string; correlation: number }[];
}

// Seeded mulberry32 PRNG for deterministic reproducible runs & unit tests
function createPrng(seed: number) {
  let a = seed >>> 0;
  return function rand() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function boxMuller(rand: () => number): number {
  const u1 = Math.max(1e-7, rand());
  const u2 = rand();
  return Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);
}

function pearson(xs: number[], ys: number[]): number {
  const n = xs.length;
  if (n < 2) return 0;
  const mx = xs.reduce((a, b) => a + b, 0) / n;
  const my = ys.reduce((a, b) => a + b, 0) / n;
  let num = 0;
  let dx = 0;
  let dy = 0;
  for (let i = 0; i < n; i++) {
    const a = xs[i] - mx;
    const b = ys[i] - my;
    num += a * b;
    dx += a * a;
    dy += b * b;
  }
  const den = Math.sqrt(dx * dy);
  return den === 0 ? 0 : Number((num / den).toFixed(3));
}

export function runMonteCarloFlood(params: MonteCarloParams): MonteCarloResult {
  const runs = clamp(Math.round(params.runs), 50, 2000);
  const rand = createPrng(params.seed ?? 42026);
  const outcomes: number[] = [];
  const rainSamples: number[] = [];
  const drainSamples: number[] = [];
  const infilSamples: number[] = [];

  for (let i = 0; i < runs; i++) {
    const rain = Math.max(5, params.meanRainfallMmHr + boxMuller(rand) * params.rainfallStd);
    const drain = clamp(params.meanDrainageEff + boxMuller(rand) * params.drainageStd, 0.12, 1.0);
    const infil = Math.max(1, params.meanInfiltrationMmHr + boxMuller(rand) * 2.5);
    rainSamples.push(rain);
    drainSamples.push(drain);
    infilSamples.push(infil);

    // Simplified peak water depth surrogate
    const netRate = Math.max(0, rain - infil * 0.85);
    const peak = (netRate * 0.92) / (0.45 + drain * 1.15) + 4;
    outcomes.push(peak);
  }

  const sorted = [...outcomes].sort((a, b) => a - b);
  const mean = outcomes.reduce((a, b) => a + b, 0) / runs;
  const median = sorted[Math.floor(runs * 0.5)];
  const p5 = sorted[Math.floor(runs * 0.05)];
  const p95 = sorted[Math.floor(runs * 0.95)];
  const exceeded = outcomes.filter((v) => v >= params.criticalDepthCm).length;

  const minV = Math.floor(sorted[0]);
  const maxV = Math.ceil(sorted[sorted.length - 1]);
  const bins = 12;
  const width = Math.max(1, (maxV - minV) / bins);
  const histogram: MonteCarloResult['histogram'] = [];

  for (let b = 0; b < bins; b++) {
    const lo = minV + b * width;
    const hi = lo + width;
    const count = outcomes.filter((v) => (b === bins - 1 ? v >= lo && v <= hi : v >= lo && v < hi)).length;
    histogram.push({
      binLabel: `${Math.round(lo)}–${Math.round(hi)}`,
      count,
      critical: (lo + hi) / 2 >= params.criticalDepthCm,
    });
  }

  return {
    runs,
    mean: Number(mean.toFixed(1)),
    median: Number(median.toFixed(1)),
    p5: Number(p5.toFixed(1)),
    p95: Number(p95.toFixed(1)),
    exceedanceProbPct: Number(((exceeded / runs) * 100).toFixed(1)),
    histogram,
    sensitivity: [
      { factor: 'Rainfall Intensity', correlation: pearson(rainSamples, outcomes) },
      { factor: 'Drainage Efficiency', correlation: pearson(drainSamples, outcomes) },
      { factor: 'Soil Infiltration', correlation: pearson(infilSamples, outcomes) },
    ],
  };
}

export interface ResilienceWeights {
  hazardExposure: number;
  infrastructureStrength: number;
  environmentalStability: number;
  healthcareAccess: number;
  emergencyPreparedness: number;
  transportConnectivity: number;
  communityPreparedness: number;
  recoveryCapacity: number;
}

export function computeCompositeResilience(
  scores: Record<keyof ResilienceWeights, number>,
  weights: ResilienceWeights
): number {
  const keys = Object.keys(weights) as (keyof ResilienceWeights)[];
  let totalW = 0;
  let weighted = 0;
  for (const k of keys) {
    const w = Math.max(0, weights[k]);
    totalW += w;
    // hazardExposure is inverse (higher exposure lowers resilience)
    const effective = k === 'hazardExposure' ? 100 - clamp(scores[k], 0, 100) : clamp(scores[k], 0, 100);
    weighted += effective * w;
  }
  return totalW === 0 ? 0 : Number((weighted / totalW).toFixed(1));
}
