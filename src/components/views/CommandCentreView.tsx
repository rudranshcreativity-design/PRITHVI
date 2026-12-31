import { useMemo } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Activity,
  ArrowRight,
  BarChart3,
  Bot,
  Clock,
  Cpu,
  Hospital as HospitalIcon,
  Network,
  Radio,
  Route,
  ShieldCheck,
  TrendingUp,
  Users,
} from 'lucide-react';
import { usePrithvi } from '../../context/PrithviContext';
import { HAZARD_TREND_SERIES } from '../../lib/data/cuttackData';
import { CuttackGisMap } from '../maps/CuttackGisMap';
import { CommandSosPanel } from '../emergency/CommandSosPanel';
import { MetricBlock, ProvenanceText, SectionHeader, SeverityText } from '../layout/DataBadge';

const STAGE_STYLES: Record<string, string> = {
  SOS: 'bg-rose-500 border-rose-300',
  'I Am Lost': 'bg-amber-400 border-amber-200',
  'Auto Threshold': 'bg-purple-400 border-purple-200',
  Citizen: 'bg-sky-400 border-sky-200',
  Verify: 'bg-emerald-400 border-emerald-200',
  Dispatch: 'bg-indigo-400 border-indigo-200',
  Recover: 'bg-teal-400 border-teal-200',
  Fault: 'bg-rose-500 border-rose-200',
};

export function CommandCentreView({ mode }: { mode: 'command-centre' | 'global-overview' | 'situation-intel' }) {
  const {
    regions,
    hazards,
    hospitals,
    shelters,
    sensors,
    roadEdges,
    citizenReports,
    services,
    alerts,
    timeline,
    selectedRegionId,
    setSelectedRegionId,
    hazardFilter,
    setHazardFilter,
    setActiveRoute,
    setAiAssistantOpen,
  } = usePrithvi();

  const filteredHazards = useMemo(() => {
    return hazards.filter((h) => {
      if (selectedRegionId !== 'all' && h.regionId !== selectedRegionId) return false;
      if (hazardFilter !== 'All' && h.category !== hazardFilter) return false;
      return true;
    });
  }, [hazards, selectedRegionId, hazardFilter]);

  const filteredRegions = useMemo(
    () => (selectedRegionId === 'all' ? regions : regions.filter((r) => r.id === selectedRegionId)),
    [regions, selectedRegionId]
  );

  const exposedPopulation = useMemo(
    () => filteredRegions.reduce((acc, r) => acc + Math.round(r.populationEst * r.exposureIndex), 0),
    [filteredRegions]
  );

  const avgVulnerability = useMemo(() => {
    if (filteredRegions.length === 0) return 0;
    return Math.round(
      (filteredRegions.reduce((acc, r) => acc + r.vulnerabilityIndex, 0) / filteredRegions.length) * 100
    );
  }, [filteredRegions]);

  const totalBeds = hospitals.reduce((a, h) => a + h.totalBeds, 0);
  const availBeds = hospitals.reduce((a, h) => a + h.availableBeds, 0);
  const availIcu = hospitals.reduce((a, h) => a + h.icuAvailable, 0);
  const healthyServices = services.filter((s) => s.state === 'NORMAL' || s.state === 'VERIFIED RECOVERY').length;
  const activeHazardsCount = filteredHazards.filter((h) => h.status === 'Active').length;
  const criticalZones = filteredRegions.filter((r) => r.vulnerabilityIndex >= 0.72).length;
  const verifiedReports = citizenReports.filter(
    (r) => r.status === 'Verified' || r.status === 'Forwarded to authority' || r.status === 'Resolved'
  ).length;
  const readinessPct = Math.round(
    (healthyServices / Math.max(1, services.length)) * 45 +
      (availBeds / Math.max(1, totalBeds)) * 120 +
      25
  );

  const titleMap = {
    'command-centre': 'Command Centre',
    'global-overview': 'Global Resilience Overview',
    'situation-intel': 'Situation Intelligence',
  };

  const subtitleMap = {
    'command-centre': 'Authorized situational command, multi-hazard screening, and readiness across Cuttack.',
    'global-overview': 'Comparative resilience across urban wards, riverine corridors, and rural catchments.',
    'situation-intel': 'Real-time synthesis of sensor updates, road disruptions, and approved interventions.',
  };

  const regionChartData = regions.map((r) => ({
    name: r.name.split(' ')[0],
    vulnerability: Math.round(r.vulnerabilityIndex * 100),
    exposure: Math.round(r.exposureIndex * 100),
    resilience: r.resilienceBase,
  }));

  const closedRoadsCount = roadEdges.filter((e) => e.closed).length;

  return (
    <div className="space-y-6">
      <SectionHeader
        title={titleMap[mode]}
        subtitle={subtitleMap[mode]}
        provenance="SIMULATED"
        right={
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filter dashboard by region"
              value={selectedRegionId}
              onChange={(e) => setSelectedRegionId(e.target.value)}
              className="bg-[#0C1426] border border-slate-700/80 rounded-lg px-3 py-1.5 text-xs text-slate-100 focus:outline-none focus:border-sky-400"
            >
              <option value="all">All Regions ({regions.length})</option>
              {regions.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
            <select
              aria-label="Filter hazards by category"
              value={hazardFilter}
              onChange={(e) => setHazardFilter(e.target.value as typeof hazardFilter)}
              className="bg-[#0C1426] border border-slate-700/80 rounded-lg px-3 py-1.5 text-xs text-slate-100 focus:outline-none focus:border-sky-400"
            >
              <option value="All">All Hazards</option>
              <option value="Flood">Flood</option>
              <option value="Heavy Rainfall">Heavy Rainfall</option>
              <option value="Flash Flood">Flash Flood</option>
              <option value="Cyclone">Cyclone</option>
              <option value="Earthquake">Earthquake</option>
              <option value="Landslide">Landslide</option>
              <option value="Heatwave">Heatwave</option>
              <option value="Air Pollution">Air Pollution</option>
            </select>
          </div>
        }
      />

      {/* Live Citizen SOS Inbox, Dual Threshold Engine & Command Override */}
      <CommandSosPanel />

      {/* 8-KPI Executive Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <MetricBlock
          label="Monitored Regions"
          value={filteredRegions.length}
          unit={`/ ${regions.length}`}
          delta="Urban, riverine & rural zones"
        />
        <MetricBlock
          label="Active Hazards"
          value={activeHazardsCount}
          tone={activeHazardsCount >= 2 ? 'critical' : 'warn'}
          delta={`${filteredHazards.length} total tracked events`}
        />
        <MetricBlock
          label="Critical Risk Zones"
          value={criticalZones}
          tone={criticalZones > 0 ? 'critical' : 'safe'}
          delta="Vulnerability index ≥ 72"
        />
        <MetricBlock
          label="Population Exposed (Est.)"
          value={(exposedPopulation / 1000).toFixed(1)}
          unit="k"
          tone="warn"
          delta="Aggregated privacy-safe estimate"
        />
        <MetricBlock
          label="Infra Vulnerability Index"
          value={avgVulnerability}
          unit="/ 100"
          tone={avgVulnerability >= 68 ? 'warn' : 'accent'}
          delta="Higher = more susceptible"
        />
        <MetricBlock
          label="Response Readiness"
          value={Math.min(98, readinessPct)}
          unit="%"
          tone="safe"
          delta={`${availIcu} ICU beds available (demo)`}
        />
        <MetricBlock
          label="Verified Citizen Reports"
          value={verifiedReports}
          unit={`/ ${citizenReports.length}`}
          tone="accent"
          delta="Human-reviewed evidence queue"
        />
        <MetricBlock
          label="Self-Healing Health"
          value={`${healthyServices}/${services.length}`}
          tone={healthyServices === services.length ? 'safe' : 'warn'}
          delta="Core software & sensor queues"
        />
      </div>

      {/* Primary split: GIS Map + Active Alerts */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
        <div className="xl:col-span-8 flex flex-col gap-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-white">
              Cuttack Geographical Intelligence Map
            </h2>
            <button
              type="button"
              onClick={() => setActiveRoute('digital-twin-4d')}
              className="inline-flex items-center gap-1 text-xs text-sky-400 hover:text-sky-300 font-medium whitespace-nowrap shrink-0"
            >
              Open 4D Digital Twin
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <CuttackGisMap
            heightClass="h-[430px]"
            regions={regions}
            hazards={filteredHazards}
            hospitals={hospitals}
            shelters={shelters}
            sensors={sensors}
            roadEdges={roadEdges}
            reports={citizenReports}
            selectedRegionId={selectedRegionId}
            onRegionSelect={setSelectedRegionId}
          />
        </div>

        <div className="xl:col-span-4 rounded-2xl bg-[#0B1222] border border-slate-700/75 shadow-[0_18px_40px_-20px_rgba(0,0,0,0.9)] overflow-hidden flex flex-col">
          <div className="h-1 bg-gradient-to-r from-rose-500 via-amber-400 to-sky-500" />
          <div className="p-5 flex flex-col flex-1">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3 mb-3.5">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-rose-500/15 border border-rose-500/35 text-rose-300 flex items-center justify-center shrink-0">
                  <Activity className="w-4 h-4" />
                </div>
                <h2 className="text-sm font-bold text-white">Active Hazard Alerts</h2>
              </div>
              <button
                type="button"
                onClick={() => setActiveRoute('public-alerts')}
                className="text-xs text-sky-400 hover:text-sky-300 font-semibold"
              >
                Manage
              </button>
            </div>
            <div className="space-y-3 flex-1 overflow-y-auto max-h-[372px] pr-1">
              {alerts.map((al) => (
                <div
                  key={al.id}
                  className="rounded-xl bg-[#070C18] border border-slate-800 hover:border-slate-700 p-3 transition-colors"
                >
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <SeverityText severity={al.severity} />
                    <ProvenanceText label={al.provenance} />
                  </div>
                  <div className="text-[13px] font-semibold text-white mt-1.5 leading-snug">{al.title}</div>
                  <p className="text-[11px] text-slate-300 mt-1 leading-relaxed">{al.message}</p>
                  <div className="text-[10px] text-slate-400 mt-2 font-mono flex items-center justify-between gap-2">
                    <span className="truncate">{al.regionName}</span>
                    <span className="text-sky-300 shrink-0">{al.status}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Crisp Executive Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Hazard Intensity Trends & Forecast */}
        <section className="rounded-2xl bg-[#0B1222] border border-slate-700/75 shadow-[0_18px_40px_-20px_rgba(0,0,0,0.9)] overflow-hidden">
          <div className="h-1 bg-gradient-to-r from-sky-400 via-teal-400 to-amber-400" />
          <div className="p-5 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-sky-500/15 border border-sky-400/35 text-sky-300 flex items-center justify-center shrink-0">
                  <TrendingUp className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-white tracking-tight">
                    Hazard Intensity Trends &amp; Forecast*
                  </h2>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    14-hour Cuttack scenario curve · projected steps marked with *
                  </p>
                </div>
              </div>
              <ProvenanceText label="SIMULATED" />
            </div>

            {/* Clean inline legend */}
            <div className="flex flex-wrap items-center gap-4 px-3 py-2 rounded-lg bg-[#070C18] border border-slate-800/90 text-[11px] text-slate-200">
              <span className="inline-flex items-center gap-1.5 font-medium">
                <span className="w-2.5 h-2.5 rounded-full bg-sky-400" />
                Flood Index
              </span>
              <span className="inline-flex items-center gap-1.5 font-medium">
                <span className="w-2.5 h-2.5 rounded-full bg-teal-400" />
                Rainfall (mm/h)
              </span>
              <span className="inline-flex items-center gap-1.5 font-medium">
                <span className="w-3 h-0.5 bg-amber-400 inline-block" />
                Wind (km/h)
              </span>
            </div>

            <div className="h-[250px] rounded-xl bg-[#070C18] border border-slate-800/80 p-3">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={HAZARD_TREND_SERIES} margin={{ top: 10, right: 10, left: -12, bottom: 0 }}>
                  <defs>
                    <linearGradient id="floodGradCrisp" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#38bdf8" stopOpacity={0.42} />
                      <stop offset="100%" stopColor="#38bdf8" stopOpacity={0.02} />
                    </linearGradient>
                    <linearGradient id="rainGradCrisp" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#2dd4bf" stopOpacity={0.34} />
                      <stop offset="100%" stopColor="#2dd4bf" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke="rgba(148,163,184,0.14)" strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="time" stroke="#94a3b8" fontSize={11} tickLine={false} axisLine={{ stroke: '#1e293b' }} />
                  <YAxis stroke="#94a3b8" fontSize={11} tickLine={false} axisLine={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#060B16',
                      borderColor: '#334155',
                      borderRadius: 12,
                      fontSize: 12,
                      color: '#f8fafc',
                      boxShadow: '0 14px 32px rgba(0,0,0,0.75)',
                    }}
                    labelStyle={{ color: '#38bdf8', fontWeight: 700, marginBottom: 4 }}
                  />
                  <Area type="monotone" dataKey="flood" name="Flood Index" stroke="#38bdf8" fill="url(#floodGradCrisp)" strokeWidth={2.5} activeDot={{ r: 5, fill: '#38bdf8', stroke: '#0f172a', strokeWidth: 2 }} />
                  <Area type="monotone" dataKey="rainfall" name="Rainfall (mm/hr)" stroke="#2dd4bf" fill="url(#rainGradCrisp)" strokeWidth={2.2} activeDot={{ r: 4, fill: '#2dd4bf' }} />
                  <Area type="monotone" dataKey="wind" name="Wind (km/h)" stroke="#fbbf24" fill="none" strokeWidth={2.2} strokeDasharray="5 4" activeDot={{ r: 4, fill: '#fbbf24' }} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        </section>

        {/* Regional Risk vs. Resilience */}
        <section className="rounded-2xl bg-[#0B1222] border border-slate-700/75 shadow-[0_18px_40px_-20px_rgba(0,0,0,0.9)] overflow-hidden">
          <div className="h-1 bg-gradient-to-r from-rose-500 via-amber-400 to-emerald-400" />
          <div className="p-5 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-400/35 text-emerald-300 flex items-center justify-center shrink-0">
                  <BarChart3 className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-white tracking-tight">
                    Regional Risk vs. Resilience
                  </h2>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    Zone comparison of vulnerability, exposure &amp; baseline resilience (0–100)
                  </p>
                </div>
              </div>
              <ProvenanceText label="INFERRED" />
            </div>

            {/* Clean inline legend */}
            <div className="flex flex-wrap items-center gap-4 px-3 py-2 rounded-lg bg-[#070C18] border border-slate-800/90 text-[11px] text-slate-200">
              <span className="inline-flex items-center gap-1.5 font-medium">
                <span className="w-2.5 h-2.5 rounded-sm bg-rose-500" />
                Vulnerability
              </span>
              <span className="inline-flex items-center gap-1.5 font-medium">
                <span className="w-2.5 h-2.5 rounded-sm bg-amber-400" />
                Exposure
              </span>
              <span className="inline-flex items-center gap-1.5 font-medium">
                <span className="w-2.5 h-2.5 rounded-sm bg-emerald-400" />
                Resilience
              </span>
            </div>

            <div className="h-[250px] rounded-xl bg-[#070C18] border border-slate-800/80 p-3">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={regionChartData} barGap={4} margin={{ top: 10, right: 10, left: -12, bottom: 0 }}>
                  <CartesianGrid stroke="rgba(148,163,184,0.14)" strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="name" stroke="#94a3b8" fontSize={11} tickLine={false} axisLine={{ stroke: '#1e293b' }} />
                  <YAxis stroke="#94a3b8" fontSize={11} domain={[0, 100]} tickLine={false} axisLine={false} />
                  <Tooltip
                    cursor={{ fill: 'rgba(148,163,184,0.06)' }}
                    contentStyle={{
                      backgroundColor: '#060B16',
                      borderColor: '#334155',
                      borderRadius: 12,
                      fontSize: 12,
                      color: '#f8fafc',
                      boxShadow: '0 14px 32px rgba(0,0,0,0.75)',
                    }}
                    labelStyle={{ color: '#34d399', fontWeight: 700, marginBottom: 4 }}
                  />
                  <Bar dataKey="vulnerability" name="Vulnerability" fill="#f43f5e" radius={[5, 5, 0, 0]} maxBarSize={22} />
                  <Bar dataKey="exposure" name="Exposure" fill="#fbbf24" radius={[5, 5, 0, 0]} maxBarSize={22} />
                  <Bar dataKey="resilience" name="Resilience" fill="#10b981" radius={[5, 5, 0, 0]} maxBarSize={22} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </section>
      </div>

      {/* Crisp Executive Operations Triad */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Hospital Capacity */}
        <section className="rounded-2xl bg-[#0B1222] border border-slate-700/75 shadow-[0_18px_40px_-20px_rgba(0,0,0,0.9)] overflow-hidden flex flex-col">
          <div className="h-1 bg-gradient-to-r from-emerald-400 to-teal-500" />
          <div className="p-5 space-y-4 flex-1">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-400/35 text-emerald-300 flex items-center justify-center shrink-0">
                  <HospitalIcon className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <h2 className="text-sm font-bold text-white truncate">Hospital Capacity</h2>
                  <p className="text-[10px] text-slate-400">{availBeds} free beds · {availIcu} ICU (demo)</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveRoute('hospital-coord')}
                className="text-xs font-semibold text-emerald-300 hover:text-emerald-200 whitespace-nowrap"
              >
                Details →
              </button>
            </div>

            <div className="space-y-3">
              {hospitals.slice(0, 4).map((h) => {
                const pct = Math.round(((h.totalBeds - h.availableBeds) / h.totalBeds) * 100);
                const statusColor =
                  pct >= 85
                    ? 'text-rose-300 bg-rose-500/15 border-rose-500/35'
                    : pct >= 70
                      ? 'text-amber-300 bg-amber-500/15 border-amber-500/35'
                      : 'text-emerald-300 bg-emerald-500/15 border-emerald-500/35';
                const barColor =
                  pct >= 85
                    ? 'bg-gradient-to-r from-rose-500 to-orange-400'
                    : pct >= 70
                      ? 'bg-gradient-to-r from-amber-500 to-yellow-300'
                      : 'bg-gradient-to-r from-emerald-500 to-teal-300';
                return (
                  <div
                    key={h.id}
                    className="rounded-xl bg-[#070C18] border border-slate-800 p-3 space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-xs font-semibold text-white leading-snug truncate">
                        {h.name.replace(' (Demo Profile)', '')}
                      </span>
                      <span className={`px-2 py-0.5 rounded-md border font-mono text-[10px] font-bold shrink-0 ${statusColor}`}>
                        {pct}% full
                      </span>
                    </div>
                    <div className="h-2 w-full bg-slate-800/90 rounded-full overflow-hidden">
                      <div className={`h-full rounded-full ${barColor}`} style={{ width: `${pct}%` }} />
                    </div>
                    <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-300">
                      <span>{h.availableBeds}/{h.totalBeds} beds open</span>
                      <span className="text-sky-300">{h.icuAvailable} ICU free</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Core Engine Status */}
        <section className="rounded-2xl bg-[#0B1222] border border-slate-700/75 shadow-[0_18px_40px_-20px_rgba(0,0,0,0.9)] overflow-hidden flex flex-col">
          <div className="h-1 bg-gradient-to-r from-sky-400 via-indigo-400 to-purple-400" />
          <div className="p-5 space-y-4 flex-1">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-sky-500/15 border border-sky-400/35 text-sky-300 flex items-center justify-center shrink-0">
                  <Cpu className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-white">Core Engine Status</h2>
                  <p className="text-[10px] text-slate-400">Live platform modules &amp; hardware API</p>
                </div>
              </div>
              <ProvenanceText label="SIMULATED" />
            </div>

            <div className="space-y-2">
              <button
                type="button"
                onClick={() => setAiAssistantOpen(true)}
                className="w-full flex items-center justify-between gap-2.5 p-2.5 rounded-xl bg-sky-500/12 hover:bg-sky-500/20 border border-sky-400/35 text-left transition-colors"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <Bot className="w-4 h-4 text-sky-300 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-sky-100 truncate">PRITHVI AI Assistant</div>
                    <div className="text-[10px] text-sky-200/75 truncate">Multilingual voice &amp; safety chat</div>
                  </div>
                </div>
                <span className="px-2 py-0.5 rounded bg-sky-500/25 text-sky-200 font-mono text-[10px] font-semibold shrink-0">
                  Open
                </span>
              </button>

              {[
                { name: 'Live IoT Hardware Hub', detail: 'ESP32 SSE stream · .ino firmware', route: 'sensor-management' as const, state: 'Live API', warn: false, icon: <Radio className="w-3.5 h-3.5 text-teal-300" /> },
                { name: 'PMIE Mathematical Core', detail: 'Bayesian · Kalman · PDE · MC', route: 'pmie-dashboard' as const, state: 'Ready', warn: false, icon: <Cpu className="w-3.5 h-3.5 text-indigo-300" /> },
                { name: 'Cascading Hazard Engine', detail: '3 chains · Breakpoint analysis', route: 'cascading-hazards' as const, state: 'Ready', warn: false, icon: <Network className="w-3.5 h-3.5 text-purple-300" /> },
                { name: 'Ambulance Route Optimizer', detail: `${closedRoadsCount} closed · Dijkstra / A*`, route: 'ambulance-router' as const, state: 'Rerouting', warn: closedRoadsCount > 0, icon: <Route className="w-3.5 h-3.5 text-amber-300" /> },
                { name: 'Self-Healing Watchdog', detail: `${healthyServices}/${services.length} services nominal`, route: 'self-healing' as const, state: healthyServices === services.length ? 'Nominal' : 'Degraded', warn: healthyServices !== services.length, icon: <ShieldCheck className="w-3.5 h-3.5 text-emerald-300" /> },
                { name: 'Citizen Evidence Queue', detail: `${citizenReports.length} community reports`, route: 'report-verification' as const, state: 'Active', warn: false, icon: <Users className="w-3.5 h-3.5 text-sky-300" /> },
              ].map((item) => (
                <button
                  key={item.name}
                  type="button"
                  onClick={() => setActiveRoute(item.route)}
                  className="w-full flex items-center justify-between gap-2.5 p-2.5 rounded-xl bg-[#070C18] hover:bg-[#101930] border border-slate-800 hover:border-slate-700 text-left transition-colors"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-7 h-7 rounded-lg bg-slate-800/80 flex items-center justify-center shrink-0">
                      {item.icon}
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-white truncate">{item.name}</div>
                      <div className="text-[10px] text-slate-400 truncate">{item.detail}</div>
                    </div>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded font-mono text-[10px] font-semibold shrink-0 border ${
                      item.warn
                        ? 'bg-amber-500/15 border-amber-400/40 text-amber-200'
                        : 'bg-emerald-500/15 border-emerald-400/35 text-emerald-200'
                    }`}
                  >
                    {item.state}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* Incident Timeline */}
        <section className="rounded-2xl bg-[#0B1222] border border-slate-700/75 shadow-[0_18px_40px_-20px_rgba(0,0,0,0.9)] overflow-hidden flex flex-col">
          <div className="h-1 bg-gradient-to-r from-amber-400 via-rose-400 to-sky-400" />
          <div className="p-5 space-y-4 flex-1">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-400/35 text-amber-300 flex items-center justify-center shrink-0">
                  <Clock className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-white">Incident Timeline</h2>
                  <p className="text-[10px] text-slate-400">Chronological command &amp; field log</p>
                </div>
              </div>
              <span className="px-2 py-0.5 rounded-md bg-slate-800 border border-slate-700 text-[10px] font-mono text-slate-200">
                Latest {Math.min(6, timeline.length)}
              </span>
            </div>

            <div className="relative pl-5 space-y-3 max-h-[368px] overflow-y-auto pr-1">
              {/* Vertical rail line */}
              <div className="absolute left-[7px] top-2 bottom-2 w-px bg-slate-700/90" aria-hidden="true" />

              {timeline.slice(0, 6).map((item) => {
                const dotCls = STAGE_STYLES[item.stage] || 'bg-sky-400 border-sky-200';
                return (
                  <div key={item.id} className="relative">
                    <span
                      className={`absolute -left-[19px] top-3 w-3 h-3 rounded-full border-2 ${dotCls}`}
                      aria-hidden="true"
                    />
                    <div className="rounded-xl bg-[#070C18] border border-slate-800 hover:border-slate-700 p-3 space-y-1 transition-colors">
                      <div className="flex items-center justify-between gap-2 text-[10px] font-mono">
                        <span className="text-sky-300 font-bold">{item.time}</span>
                        <span className="px-1.5 py-0.5 rounded bg-slate-800/90 text-slate-200 border border-slate-700">
                          {item.stage}
                        </span>
                      </div>
                      <div className="text-xs font-semibold text-white leading-snug">{item.title}</div>
                      <div className="text-[11px] text-slate-400 leading-relaxed">{item.detail}</div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
