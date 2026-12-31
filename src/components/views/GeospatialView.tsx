import { useEffect, useState } from 'react';
import { Pause, Play, RotateCcw } from 'lucide-react';
import { usePrithvi } from '../../context/PrithviContext';
import { CuttackGisMap, DEFAULT_GIS_LAYERS, type GisLayerFlags } from '../maps/CuttackGisMap';
import { MetricBlock, ProvenanceText, SectionHeader } from '../layout/DataBadge';

type GeoMode =
  | 'live-gis'
  | 'vulnerability-map'
  | 'critical-infra'
  | 'population-exposure'
  | 'risk-heatmaps'
  | 'digital-twin-4d';

export function GeospatialView({ mode }: { mode: GeoMode }) {
  const {
    regions,
    hazards,
    hospitals,
    shelters,
    sensors,
    roadEdges,
    citizenReports,
    selectedRegionId,
    setSelectedRegionId,
    twinTimeHour,
    setTwinTimeHour,
  } = usePrithvi();

  const [playing, setPlaying] = useState(false);
  const [branch, setBranch] = useState<'baseline' | 'drain-cleared'>('baseline');
  const [layers, setLayers] = useState<GisLayerFlags>(DEFAULT_GIS_LAYERS);

  useEffect(() => {
    if (mode === 'vulnerability-map') {
      setLayers({ ...DEFAULT_GIS_LAYERS, heatmap: false, roads: false, reports: false });
    } else if (mode === 'critical-infra') {
      setLayers({ ...DEFAULT_GIS_LAYERS, heatmap: false, floodplains: false, regions: false });
    } else if (mode === 'risk-heatmaps') {
      setLayers({ ...DEFAULT_GIS_LAYERS, roads: false, shelters: false });
    } else {
      setLayers(DEFAULT_GIS_LAYERS);
    }
  }, [mode]);

  useEffect(() => {
    if (!playing) return;
    const id = setInterval(() => {
      setTwinTimeHour((twinTimeHour + 1) % 25);
    }, 900);
    return () => clearInterval(id);
  }, [playing, twinTimeHour, setTwinTimeHour]);

  const stormIntensity = Math.max(
    0.2,
    Math.sin((Math.min(24, Math.max(0, twinTimeHour)) / 24) * Math.PI)
  );
  const mitigationFactor = branch === 'drain-cleared' ? 0.68 : 1.0;
  const exposedAtT = Math.round(
    regions.reduce((a, r) => a + r.populationEst * r.exposureIndex, 0) *
      (0.55 + stormIntensity * 0.6) *
      mitigationFactor
  );
  const floodDepthEstimateCm = Math.round(12 + stormIntensity * 44 * mitigationFactor);
  const phaseLabel =
    twinTimeHour < 6
      ? 'Before Event (Baseline)'
      : twinTimeHour <= 16
        ? 'During Event (Peak Evolution)'
        : 'Post-Event (Recovery & Drainage)';

  // Scale road flood depth dynamically for the 4D preview
  const temporalRoads =
    mode === 'digital-twin-4d'
      ? roadEdges.map((e) => ({
          ...e,
          floodDepthCm: Math.round(e.floodDepthCm * (0.4 + stormIntensity * 0.85) * mitigationFactor),
        }))
      : roadEdges;

  const titles: Record<GeoMode, string> = {
    'live-gis': 'Live GIS Intelligence Map',
    'vulnerability-map': 'Vulnerability Mapping',
    'critical-infra': 'Critical Infrastructure Mapping',
    'population-exposure': 'Population Exposure Analysis',
    'risk-heatmaps': 'Multi-Hazard Risk Heatmaps',
    'digital-twin-4d': '4D Geospatial Digital Twin',
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title={titles[mode]}
        subtitle="Time-synchronized GIS layers across Cuttack's Mahanadi & Kathajodi river corridor."
        provenance="SIMULATED"
        right={
          <div className="flex items-center gap-2">
            <select
              aria-label="Select focus region"
              value={selectedRegionId}
              onChange={(e) => setSelectedRegionId(e.target.value)}
              className="prithvi-panel rounded-lg px-3 py-1.5 text-xs text-slate-100 focus:outline-none focus:border-cyan-400"
            >
              <option value="all" className="bg-[#0B1120]">Full Study Area</option>
              {regions.map((r) => (
                <option key={r.id} value={r.id} className="bg-[#0B1120]">
                  {r.name}
                </option>
              ))}
            </select>
          </div>
        }
      />

      {/* 4D Time Engine Controls */}
      <div className="prithvi-panel rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-xs font-medium text-cyan-200/80">
              4D Temporal Evolution · {phaseLabel}
            </div>
            <div className="text-sm font-semibold text-white mt-0.5 font-mono tabular-nums">
              Timeline Step: T+{String(twinTimeHour).padStart(2, '0')}h / 24h
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center bg-black/35 border border-white/12 rounded-lg p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setBranch('baseline')}
                className={`px-2.5 py-1 rounded ${
                  branch === 'baseline' ? 'bg-sky-600 text-white' : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                Baseline Branch
              </button>
              <button
                type="button"
                onClick={() => setBranch('drain-cleared')}
                className={`px-2.5 py-1 rounded ${
                  branch === 'drain-cleared' ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                What-If: Drain Cleared
              </button>
            </div>
            <button
              type="button"
              onClick={() => setPlaying((p) => !p)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-sky-600 hover:bg-sky-500 text-white text-xs font-medium"
            >
              {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              {playing ? 'Pause' : 'Replay'}
            </button>
            <button
              type="button"
              onClick={() => {
                setPlaying(false);
                setTwinTimeHour(0);
              }}
              aria-label="Reset timeline to T+0"
              className="p-1.5 rounded-lg border border-white/12 text-slate-200 hover:bg-white/10"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <input
          type="range"
          min={0}
          max={24}
          step={1}
          value={twinTimeHour}
          onChange={(e) => setTwinTimeHour(Number(e.target.value))}
          aria-label="4D Digital Twin time slider in hours"
          className="w-full"
        />

        <div className="flex justify-between text-[11px] font-mono text-slate-500">
          <span>T+00h (Pre-Rain)</span>
          <span>T+06h (Onset)</span>
          <span>T+12h (Peak Inundation)</span>
          <span>T+18h (Receding)</span>
          <span>T+24h (Recovery)</span>
        </div>
      </div>

      {/* Synchronized KPI metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <MetricBlock
          label="Simulated Peak Water Depth"
          value={floodDepthEstimateCm}
          unit="cm"
          tone={floodDepthEstimateCm >= 40 ? 'critical' : floodDepthEstimateCm >= 25 ? 'warn' : 'safe'}
          delta={branch === 'drain-cleared' ? '-32% vs baseline branch' : 'Current baseline assumptions'}
        />
        <MetricBlock
          label="Exposed Population at T"
          value={(exposedAtT / 1000).toFixed(1)}
          unit="k"
          tone="warn"
          delta="Aggregated; no personal data"
        />
        <MetricBlock
          label="Impacted Road Links (≥20cm)"
          value={temporalRoads.filter((e) => e.floodDepthCm >= 20 || e.closed).length}
          unit={`/ ${temporalRoads.length}`}
          tone="accent"
          delta="Synced with routing engine"
        />
        <MetricBlock
          label="Critical Assets Mapped"
          value={hospitals.length + shelters.length + sensors.length}
          delta={`${hospitals.length} hospitals · ${shelters.length} shelters · ${sensors.length} sensors`}
        />
      </div>

      {/* Map + layer matrix */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-9">
          <CuttackGisMap
            heightClass="h-[520px]"
            regions={regions}
            hazards={hazards}
            hospitals={hospitals}
            shelters={shelters}
            sensors={sensors}
            roadEdges={temporalRoads}
            reports={citizenReports}
            layers={layers}
            selectedRegionId={selectedRegionId}
            twinTimeHour={twinTimeHour}
            onRegionSelect={setSelectedRegionId}
            showLayerControls={false}
          />
        </div>

        <div className="xl:col-span-3 prithvi-panel rounded-xl p-5 space-y-4">
          <div className="border-b border-white/10 pb-2.5 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-white">Thematic Layers</h2>
            <ProvenanceText label="SIMULATED" />
          </div>
          <div className="space-y-2 text-xs">
            {(
              [
                ['rivers', 'Mahanadi & Kathajodi Rivers'],
                ['floodplains', 'Floodplain Expansion'],
                ['regions', 'Urban Wards & Villages'],
                ['roads', 'Road Graph & Closures'],
                ['hospitals', 'Hospitals & Health Centres'],
                ['shelters', 'Evacuation Shelters'],
                ['sensors', 'ESP32 Sensor Nodes'],
                ['reports', 'Citizen Reports'],
                ['heatmap', 'Hazard Risk Zones'],
              ] as [keyof GisLayerFlags, string][]
            ).map(([key, label]) => (
              <label key={key} className="flex items-center justify-between gap-2 py-1 cursor-pointer text-slate-300">
                <span>{label}</span>
                <input
                  type="checkbox"
                  checked={layers[key]}
                  onChange={() => setLayers((prev) => ({ ...prev, [key]: !prev[key] }))}
                  className="accent-sky-500 rounded"
                />
              </label>
            ))}
          </div>

          <div className="pt-3 border-t border-white/10 text-[11px] text-slate-300/80 leading-relaxed">
            <div className="font-medium text-white mb-1">Twin Maturity &amp; Transparency</div>
            Illustrative 2D geospatial digital twin (Level 4 Scenario Twin prototype). Flood overlays and population figures are scenario-based demonstrations, not surveyed flood boundaries or satellite imagery.
          </div>
        </div>
      </div>

      {/* Ward / Village tabular breakdown */}
      <div className="prithvi-panel rounded-xl overflow-x-auto">
        <table className="w-full text-xs text-left">
          <thead className="prithvi-panel-head">
            <tr>
              <th className="py-2.5 px-4 font-medium">Region / Ward</th>
              <th className="py-2.5 px-4 font-medium">Type</th>
              <th className="py-2.5 px-4 font-medium text-right">Pop. Est.</th>
              <th className="py-2.5 px-4 font-medium text-right">Elev. (m)</th>
              <th className="py-2.5 px-4 font-medium text-right">Drainage</th>
              <th className="py-2.5 px-4 font-medium text-right">Vulnerability</th>
              <th className="py-2.5 px-4 font-medium text-right">Exposure</th>
              <th className="py-2.5 px-4 font-medium text-right">Resilience</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/10">
            {regions.map((r) => (
              <tr key={r.id}>
                <td className="py-2.5 px-4 font-medium text-slate-100">{r.name}</td>
                <td className="py-2.5 px-4 text-slate-400 capitalize">{r.type}</td>
                <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-300">
                  {r.populationEst.toLocaleString()}
                </td>
                <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-300">{r.elevationM}</td>
                <td className="py-2.5 px-4 text-right font-mono tabular-nums text-sky-300">
                  {Math.round(r.drainageIndex * 100)}%
                </td>
                <td className="py-2.5 px-4 text-right font-mono tabular-nums text-rose-300">
                  {Math.round(r.vulnerabilityIndex * 100)}%
                </td>
                <td className="py-2.5 px-4 text-right font-mono tabular-nums text-amber-300">
                  {Math.round(r.exposureIndex * 100)}%
                </td>
                <td className="py-2.5 px-4 text-right font-mono tabular-nums text-emerald-400">
                  {r.resilienceBase}/100
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
