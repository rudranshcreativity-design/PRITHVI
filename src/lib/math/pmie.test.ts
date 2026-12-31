import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeUnifiedRisk,
  computeBayesianFusion,
  runKalmanFilter,
  simulateFloodWaterBalance,
  runMonteCarloFlood,
  computeCompositeResilience,
} from './pmie';
import { findEmergencyRoute, analyzeNetworkCentrality } from './graphRouting';
import { propagateCascade } from './cascading';
import { evaluateCitizenReport } from './verification';
import type { RoadEdge, RoadNode, CitizenReport } from '../../types/prithvi';

test('Unified Risk matches proposal example H=0.80, E=0.70, V=0.60, C=1.0', () => {
  const res = computeUnifiedRisk({
    hazardProbability: 0.8,
    exposure: 0.7,
    vulnerability: 0.6,
    consequence: 1.0,
  });
  assert.equal(res.multiplicativeScore, 0.336);
  assert.equal(res.level, 'Critical');
});

test('Bayesian fusion matches proposal worked example P(H)=0.20, P(E|H)=0.80, P(E|~H)=0.10', () => {
  const res = computeBayesianFusion(0.2, [
    {
      id: 'sensor',
      label: 'River Gauge',
      active: true,
      likelihoodIfHazard: 0.8,
      likelihoodIfNoHazard: 0.1,
      independenceFactor: 1.0,
    },
  ]);
  assert.ok(Math.abs(res.posterior - 0.6667) < 0.002, `Expected ~0.6667, got ${res.posterior}`);
});

test('Bayesian correlation discount prevents double-counting copied evidence', () => {
  const evidence = [
    { id: 'r1', label: 'Report A', active: true, likelihoodIfHazard: 0.75, likelihoodIfNoHazard: 0.15, independenceFactor: 1.0 },
    { id: 'r2', label: 'Report B (copied)', active: true, likelihoodIfHazard: 0.75, likelihoodIfNoHazard: 0.15, independenceFactor: 0.2 },
  ];
  const discounted = computeBayesianFusion(0.25, evidence, true);
  const naive = computeBayesianFusion(0.25, evidence, false);
  assert.ok(discounted.posterior < naive.posterior, 'Discounted posterior should be lower than naive');
  assert.equal(discounted.doubleCountPrevented, true);
});

test('Kalman filter reduces measurement noise relative to true water level', () => {
  const truth = [20, 20, 20, 22, 24, 26, 28, 30, 30, 30];
  const noisy = [23.2, 16.5, 22.8, 19.2, 27.6, 23.1, 31.8, 27.0, 33.4, 26.8];
  const res = runKalmanFilter(noisy, 0.2, 4.5, 20, truth);
  assert.ok(res.filteredMae < res.rawMae, `Expected filtered MAE ${res.filteredMae} < raw MAE ${res.rawMae}`);
  assert.equal(res.series.length, noisy.length);
});

test('Flood water balance responds to drainage efficiency', () => {
  const poorDrain = simulateFloodWaterBalance({
    rainfallMmHr: 65,
    infiltrationMmHr: 8,
    drainageEfficiency: 0.25,
    durationHours: 6,
    initialStorageCm: 10,
  });
  const goodDrain = simulateFloodWaterBalance({
    rainfallMmHr: 65,
    infiltrationMmHr: 8,
    drainageEfficiency: 0.85,
    durationHours: 6,
    initialStorageCm: 10,
  });
  assert.ok(poorDrain.peakDepthCm > goodDrain.peakDepthCm);
});

test('Monte Carlo returns ordered percentiles p5 <= median <= p95', () => {
  const mc = runMonteCarloFlood({
    runs: 300,
    meanRainfallMmHr: 55,
    rainfallStd: 15,
    meanDrainageEff: 0.5,
    drainageStd: 0.12,
    meanInfiltrationMmHr: 8,
    criticalDepthCm: 40,
    seed: 123,
  });
  assert.ok(mc.p5 <= mc.median && mc.median <= mc.p95);
  assert.equal(mc.histogram.reduce((a, b) => a + b.count, 0), 300);
});

test('Composite resilience inverts hazard exposure', () => {
  const lowRisk = computeCompositeResilience(
    {
      hazardExposure: 20,
      infrastructureStrength: 80,
      environmentalStability: 80,
      healthcareAccess: 80,
      emergencyPreparedness: 80,
      transportConnectivity: 80,
      communityPreparedness: 80,
      recoveryCapacity: 80,
    },
    {
      hazardExposure: 1,
      infrastructureStrength: 1,
      environmentalStability: 1,
      healthcareAccess: 1,
      emergencyPreparedness: 1,
      transportConnectivity: 1,
      communityPreparedness: 1,
      recoveryCapacity: 1,
    }
  );
  assert.equal(lowRisk, 80);
});

test('Hazard-aware A* and Dijkstra avoid flooded closed roads', () => {
  const nodes: RoadNode[] = [
    { id: 'A', label: 'Start', coordinates: [20.46, 85.85], kind: 'depot' },
    { id: 'B', label: 'Flooded Mid', coordinates: [20.465, 85.865], kind: 'junction' },
    { id: 'C', label: 'Safe Bypass', coordinates: [20.48, 85.865], kind: 'junction' },
    { id: 'D', label: 'Hospital', coordinates: [20.47, 85.88], kind: 'hospital' },
  ];
  const edges: RoadEdge[] = [
    { id: 'e1', from: 'A', to: 'B', name: 'Direct', distanceKm: 1.5, baseTravelMin: 4, floodDepthCm: 55, congestionFactor: 1.2, damageScore: 0.2, closed: false, isBridge: false, emergencyPriority: 1, provenance: 'SIMULATED' },
    { id: 'e2', from: 'B', to: 'D', name: 'Direct 2', distanceKm: 1.5, baseTravelMin: 4, floodDepthCm: 20, congestionFactor: 1.0, damageScore: 0, closed: false, isBridge: false, emergencyPriority: 1, provenance: 'SIMULATED' },
    { id: 'e3', from: 'A', to: 'C', name: 'Bypass 1', distanceKm: 2.5, baseTravelMin: 6, floodDepthCm: 0, congestionFactor: 1.0, damageScore: 0, closed: false, isBridge: false, emergencyPriority: 2, provenance: 'SIMULATED' },
    { id: 'e4', from: 'C', to: 'D', name: 'Bypass 2', distanceKm: 2.5, baseTravelMin: 6, floodDepthCm: 0, congestionFactor: 1.0, damageScore: 0, closed: false, isBridge: false, emergencyPriority: 2, provenance: 'SIMULATED' },
  ];
  const dijkstra = findEmergencyRoute(nodes, edges, 'A', 'D', { algorithm: 'Dijkstra', hazardAware: true });
  const astar = findEmergencyRoute(nodes, edges, 'A', 'D', { algorithm: 'A*', hazardAware: true });
  const naive = findEmergencyRoute(nodes, edges, 'A', 'D', { algorithm: 'Dijkstra', hazardAware: false });

  assert.deepEqual(dijkstra.pathNodes, ['A', 'C', 'D']);
  assert.deepEqual(astar.pathNodes, ['A', 'C', 'D']);
  assert.deepEqual(naive.pathNodes, ['A', 'B', 'D']);

  const cent = analyzeNetworkCentrality(nodes, edges);
  assert.equal(cent.length, 4);
});

test('Cascading propagation reduces downstream probability when breakpoints active', () => {
  const preset = {
    id: 'test',
    name: 'Test',
    description: 'Test',
    nodes: [
      { id: 'p', label: 'Rain', layer: 'Primary' as const, x: 0, y: 0, baseProb: 0.9 },
      { id: 's', label: 'Flood', layer: 'Secondary' as const, x: 1, y: 0, baseProb: 0 },
    ],
    edges: [{ from: 'p', to: 's', weight: 0.9, lagHours: 2, mechanism: 'Runoff' }],
    breakpoints: [{ nodeId: 's', label: 'Clear Drains', reductionFactor: 0.35 }],
  };
  const base = propagateCascade(preset, 1.0, []);
  const mitigated = propagateCascade(preset, 1.0, ['s']);
  assert.ok(mitigated.nodeStates.s.probability < base.nodeStates.s.probability);
});

test('Citizen verification validates inputs and keeps confidence separate from priority', () => {
  const existing: CitizenReport[] = [
    {
      id: 'R1',
      category: 'Flood',
      description: 'Knee-deep water near underpass.',
      locality: 'Badambadi',
      coordinates: [20.453, 85.875],
      observedAt: '2026-12-20T10:00:00Z',
      submittedAt: '2026-12-20T10:05:00Z',
      severity: 'High',
      anonymous: true,
      hasPhoto: false,
      consentGiven: true,
      status: 'Under verification',
      evidenceConfidence: 0.6,
      responsePriority: 0.78,
      corroboratingCount: 0,
      verificationNotes: '',
      provenance: 'SIMULATED',
    },
  ];
  const bad = evaluateCitizenReport(
    {
      category: 'Flood',
      description: 'short',
      locality: 'X',
      coordinates: [20.453, 85.875],
      severity: 'Low',
      hasPhoto: false,
      consentGiven: false,
    },
    existing,
    false
  );
  assert.equal(bad.valid, false);
  assert.ok(bad.validationErrors.length >= 2);

  const urgentUnverified = evaluateCitizenReport(
    {
      category: 'Medical emergency',
      description: 'Ambulance access blocked near main culvert, patient waiting safely inside.',
      locality: 'Badambadi Junction',
      coordinates: [20.4531, 85.8752],
      severity: 'Urgent',
      hasPhoto: false,
      consentGiven: true,
    },
    existing,
    false
  );
  assert.equal(urgentUnverified.valid, true);
  assert.equal(urgentUnverified.urgentEscalation, true);
  assert.ok(urgentUnverified.responsePriority > urgentUnverified.evidenceConfidence);
});
