import { useMemo, useState } from 'react';
import { usePrithvi } from '../../context/PrithviContext';
import { ROAD_NODES } from '../../lib/data/cuttackData';
import { findEmergencyRoute } from '../../lib/math/graphRouting';
import { CuttackGisMap } from '../maps/CuttackGisMap';
import { MetricBlock, ProvenanceText, SectionHeader } from '../layout/DataBadge';

type OpsMode =
  | 'emergency-response'
  | 'ambulance-router'
  | 'evacuation-planner'
  | 'hospital-coord'
  | 'shelter-mgmt'
  | 'infra-monitoring';

export function OperationsView({ mode }: { mode: OpsMode }) {
  const {
    regions,
    hazards,
    hospitals,
    shelters,
    sensors,
    roadEdges,
    citizenReports,
    toggleRoadClosed,
    updateRoadFloodDepth,
    resetRoadConditions,
    updateHospitalBeds,
    setActiveRoute,
  } = usePrithvi();

  const [originId, setOriginId] = useState('n-badambadi');
  const [destId, setDestId] = useState('n-scb');
  const [algorithm, setAlgorithm] = useState<'A*' | 'Dijkstra'>('A*');
  const [maxSafeFlood, setMaxSafeFlood] = useState(45);

  const optimized = useMemo(
    () =>
      findEmergencyRoute(ROAD_NODES, roadEdges, originId, destId, {
        algorithm,
        hazardAware: true,
        maxSafeFloodCm: maxSafeFlood,
      }),
    [roadEdges, originId, destId, algorithm, maxSafeFlood]
  );

  const naiveRoute = useMemo(
    () =>
      findEmergencyRoute(ROAD_NODES, roadEdges, originId, destId, {
        algorithm: 'Dijkstra',
        hazardAware: false,
      }),
    [roadEdges, originId, destId]
  );

  const titles: Record<OpsMode, string> = {
    'emergency-response': 'Emergency Response Coordination',
    'ambulance-router': 'Intelligent Ambulance Route Optimizer',
    'evacuation-planner': 'Evacuation & Shelter Demand Planner',
    'hospital-coord': 'Hospital & Healthcare Coordination',
    'shelter-mgmt': 'Evacuation Shelter Management',
    'infra-monitoring': 'Infrastructure Asset Monitoring',
  };

  const totalShelterCap = shelters.reduce((a, s) => a + s.capacity, 0);
  const totalShelterOcc = shelters.reduce((a, s) => a + s.occupied, 0);
  const totalFreeBeds = hospitals.reduce((a, h) => a + h.availableBeds, 0);
  const totalIcuFree = hospitals.reduce((a, h) => a + h.icuAvailable, 0);

  return (
    <div className="space-y-6">
      <SectionHeader
        title={titles[mode]}
        subtitle="Hazard-aware A* / Dijkstra ambulance routing, hospital capacity, and shelter coordination."
        provenance="SIMULATED"
        right={
          <button
            type="button"
            onClick={() => setActiveRoute('self-healing')}
            className="prithvi-panel rounded-lg px-3.5 py-1.5 hover:border-sky-400/50 text-xs font-medium text-sky-200 transition-colors"
          >
            Self-Healing &amp; Recovery
          </button>
        }
      />

      {/* Operations KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <MetricBlock
          label="Optimized Route Distance"
          value={optimized.found ? optimized.totalDistanceKm : 'Blocked'}
          unit={optimized.found ? 'km' : ''}
          tone={optimized.found ? 'safe' : 'critical'}
          delta={optimized.found ? `ETA ${optimized.totalEstimatedMin} min (sim.) · ${algorithm}` : 'Human dispatch review'}
        />
        <MetricBlock
          label="Flooded / Closed Links"
          value={roadEdges.filter((e) => e.closed || e.floodDepthCm >= 25).length}
          unit={`/ ${roadEdges.length}`}
          tone="warn"
          delta={`${optimized.avoidedFloodedSegments} avoided on route`}
        />
        <MetricBlock
          label="Available Hospital Beds"
          value={totalFreeBeds}
          unit={`(${totalIcuFree} ICU)`}
          tone="accent"
          delta="Demo profiles — not live feeds"
        />
        <MetricBlock
          label="Shelter Capacity Free"
          value={totalShelterCap - totalShelterOcc}
          unit={`/ ${totalShelterCap}`}
          tone="safe"
          delta={`${shelters.length} elevated shelters tracked`}
        />
      </div>

      {/* Ambulance Route Optimizer interactive panel */}
      {(mode === 'ambulance-router' || mode === 'emergency-response' || mode === 'evacuation-planner') && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          <div className="xl:col-span-4 prithvi-panel rounded-xl p-5 space-y-4">
            <div className="border-b border-white/10 pb-2.5 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-white">Route Configuration</h2>
              <button
                type="button"
                onClick={resetRoadConditions}
                className="text-[11px] text-sky-300 hover:underline"
              >
                Reset roads
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label htmlFor="route-origin" className="block text-slate-200 mb-1">Emergency Origin</label>
                <select
                  id="route-origin"
                  value={originId}
                  onChange={(e) => setOriginId(e.target.value)}
                  className="w-full bg-black/35 border border-white/12 rounded-lg px-2.5 py-2 text-slate-100 focus:outline-none focus:border-sky-400"
                >
                  {ROAD_NODES.map((n) => (
                    <option key={n.id} value={n.id} className="bg-[#0B1120]">{n.label} ({n.kind})</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="route-dest" className="block text-slate-200 mb-1">Destination (Hospital / Shelter)</label>
                <select
                  id="route-dest"
                  value={destId}
                  onChange={(e) => setDestId(e.target.value)}
                  className="w-full bg-black/35 border border-white/12 rounded-lg px-2.5 py-2 text-slate-100 focus:outline-none focus:border-sky-400"
                >
                  {ROAD_NODES.map((n) => (
                    <option key={n.id} value={n.id} className="bg-[#0B1120]">{n.label} ({n.kind})</option>
                  ))}
                </select>
              </div>
              <div className="flex items-center gap-2">
                {(['A*', 'Dijkstra'] as const).map((alg) => (
                  <button
                    key={alg}
                    type="button"
                    onClick={() => setAlgorithm(alg)}
                    className={`flex-1 py-1.5 rounded-lg border text-xs font-medium transition-colors ${
                      algorithm === alg
                        ? 'bg-sky-600 border-sky-400 text-white'
                        : 'bg-black/30 border-white/12 text-slate-300 hover:text-white'
                    }`}
                  >
                    {alg}
                  </button>
                ))}
              </div>
              <div>
                <div className="flex justify-between mb-1">
                  <label htmlFor="safe-depth" className="text-slate-300">Max Safe Flood Depth</label>
                  <span className="font-mono text-sky-300">{maxSafeFlood} cm</span>
                </div>
                <input
                  id="safe-depth"
                  type="range"
                  min={15}
                  max={80}
                  step={5}
                  value={maxSafeFlood}
                  onChange={(e) => setMaxSafeFlood(Number(e.target.value))}
                  className="w-full"
                />
              </div>
            </div>

            <div className="pt-3 border-t border-white/10 space-y-2 text-xs">
              <div className="text-emerald-300 font-medium">
                Hazard-Aware Path ({optimized.algorithm}):
              </div>
              <p className="text-slate-200 leading-relaxed">{optimized.explanation}</p>
              {naiveRoute.found && optimized.found && (
                <div className="p-2.5 rounded-lg bg-black/30 border border-white/10 font-mono text-[11px] text-slate-300 space-y-1">
                  <div>
                    <span className="text-emerald-300">Safe:</span> {optimized.totalDistanceKm} km · {optimized.totalEstimatedMin} min · max flood {optimized.maxFloodDepthOnRouteCm} cm
                  </div>
                  <div>
                    <span className="text-amber-300">Shortest (unweighted):</span> {naiveRoute.totalDistanceKm} km · max flood {naiveRoute.maxFloodDepthOnRouteCm} cm
                  </div>
                  <div>Nodes expanded: {optimized.visitedNodesCount}</div>
                </div>
              )}
              <p className="text-[11px] text-amber-200/80">
                Planning demonstration only. Traffic is simulated; live dispatch requires official authority confirmation.
              </p>
            </div>
          </div>

          <div className="xl:col-span-8">
            <CuttackGisMap
              heightClass="h-[460px]"
              regions={regions}
              hazards={hazards}
              hospitals={hospitals}
              shelters={shelters}
              sensors={sensors}
              roadEdges={roadEdges}
              reports={citizenReports}
              highlightRouteEdgeIds={optimized.pathEdges.map((e) => e.id)}
              secondaryRouteEdgeIds={
                naiveRoute.pathEdges
                  .filter((e) => !optimized.pathEdges.some((oe) => oe.id === e.id))
                  .map((e) => e.id)
              }
            />
          </div>
        </div>
      )}

      {/* Interactive Road Network Disruption Controls */}
      {(mode === 'ambulance-router' || mode === 'infra-monitoring' || mode === 'emergency-response') && (
        <div className="prithvi-panel rounded-xl overflow-x-auto">
          <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-white">Road Segments &amp; Simulated Disruptions</h2>
              <p className="text-xs text-slate-300/80">Toggle closures or adjust flood depth to see A* / Dijkstra dynamically reroute.</p>
            </div>
            <ProvenanceText label="SIMULATED" />
          </div>
          <table className="w-full text-xs text-left">
            <thead className="prithvi-panel-head">
              <tr>
                <th className="py-2 px-4 font-medium">Segment</th>
                <th className="py-2 px-4 font-medium text-right">Dist (km)</th>
                <th className="py-2 px-4 font-medium">Flood Depth (cm)</th>
                <th className="py-2 px-4 font-medium text-right">Congestion</th>
                <th className="py-2 px-4 font-medium text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {roadEdges.slice(0, 10).map((e) => (
                <tr key={e.id}>
                  <td className="py-2.5 px-4 font-medium text-slate-100">
                    {e.name} {e.isBridge ? <span className="text-[10px] text-sky-400 ml-1">(Bridge)</span> : null}
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-300">{e.distanceKm}</td>
                  <td className="py-2.5 px-4">
                    <div className="flex items-center gap-2">
                      <input
                        type="range"
                        min={0}
                        max={80}
                        value={e.floodDepthCm}
                        aria-label={`Flood depth on ${e.name}`}
                        onChange={(ev) => updateRoadFloodDepth(e.id, Number(ev.target.value))}
                        className="w-24"
                      />
                      <span className={`font-mono tabular-nums w-12 ${e.floodDepthCm >= 35 ? 'text-rose-400' : 'text-slate-300'}`}>
                        {e.floodDepthCm} cm
                      </span>
                    </div>
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-400">
                    ×{e.congestionFactor.toFixed(2)}
                  </td>
                  <td className="py-2.5 px-4 text-right">
                    <button
                      type="button"
                      onClick={() => toggleRoadClosed(e.id)}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-medium border transition-colors ${
                        e.closed
                          ? 'bg-rose-500/20 border-rose-400/50 text-rose-200'
                          : 'bg-black/30 border-white/12 text-slate-200 hover:border-amber-400/50'
                      }`}
                    >
                      {e.closed ? 'Closed — Reopen' : 'Simulate Closure'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Hospital Coordination Table */}
      <div className="prithvi-panel rounded-xl overflow-x-auto">
        <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-white">Hospital Capacity &amp; Healthcare Coordination (Demo)</h2>
          <ProvenanceText label="SIMULATED" />
        </div>
        <table className="w-full text-xs text-left">
          <thead className="prithvi-panel-head">
            <tr>
              <th className="py-2.5 px-4 font-medium">Facility</th>
              <th className="py-2.5 px-4 font-medium">Type</th>
              <th className="py-2.5 px-4 font-medium text-right">Beds Free</th>
              <th className="py-2.5 px-4 font-medium text-right">ICU Free</th>
              <th className="py-2.5 px-4 font-medium text-right">Ambulances</th>
              <th className="py-2.5 px-4 font-medium">Status</th>
              <th className="py-2.5 px-4 font-medium text-right">Quick Update</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/10">
            {hospitals.map((h) => (
              <tr key={h.id}>
                <td className="py-2.5 px-4">
                  <div className="font-medium text-slate-100">{h.name}</div>
                  <div className="text-[11px] text-slate-400">{h.services.join(', ')}</div>
                </td>
                <td className="py-2.5 px-4 text-slate-400">{h.type}</td>
                <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-200">
                  {h.availableBeds} / {h.totalBeds}
                </td>
                <td className="py-2.5 px-4 text-right font-mono tabular-nums text-sky-300">
                  {h.icuAvailable} / {h.icuTotal}
                </td>
                <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-300">
                  {h.ambulancesAvailable}
                </td>
                <td className="py-2.5 px-4">
                  <span className={h.status === 'Operational' ? 'text-emerald-400' : h.status === 'High Load' ? 'text-amber-400' : 'text-rose-400'}>
                    {h.status}
                  </span>
                </td>
                <td className="py-2.5 px-4 text-right whitespace-nowrap space-x-1">
                  <button
                    type="button"
                    onClick={() => updateHospitalBeds(h.id, h.availableBeds - 5, h.icuAvailable)}
                    className="px-2 py-1 rounded-md border border-white/12 bg-black/30 hover:bg-white/10 text-[11px]"
                  >
                    −5 beds
                  </button>
                  <button
                    type="button"
                    onClick={() => updateHospitalBeds(h.id, h.availableBeds + 5, h.icuAvailable)}
                    className="px-2 py-1 rounded-md border border-white/12 bg-black/30 hover:bg-white/10 text-[11px]"
                  >
                    +5 beds
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Shelter Management */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3.5">
        {shelters.map((s) => {
          const pct = Math.round((s.occupied / s.capacity) * 100);
          return (
            <div key={s.id} className="prithvi-panel rounded-xl p-4 space-y-2 prithvi-card-hover">
              <div className="flex items-start justify-between gap-2">
                <div className="text-xs font-semibold text-white leading-snug">{s.name}</div>
                <span className={`text-[10px] font-mono shrink-0 ${s.status === 'Open' ? 'text-emerald-300' : 'text-amber-300'}`}>
                  {s.status}
                </span>
              </div>
              <div className="font-mono tabular-nums text-xs text-slate-200">
                {s.occupied} / {s.capacity} ({pct}%) · Elev. {s.elevationM} m
              </div>
              <div className="h-1.5 bg-white/10 rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full ${pct >= 80 ? 'bg-amber-400' : 'bg-sky-400'}`}
                  style={{ width: `${pct}%` }}
                />
              </div>
              <div className="text-[11px] text-slate-300/80">{s.amenities.join(' · ')}</div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
