import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Battery,
  Check,
  CloudRain,
  Copy,
  Cpu,
  Download,
  Droplets,
  Loader2,
  Radio,
  ShieldAlert,
  Thermometer,
  Wifi,
  WifiOff,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { usePrithvi } from '../../context/PrithviContext';

export interface LiveSensorPacket {
  device_id: string;
  station_name?: string;
  sequence_number: number;
  observed_at: string;
  received_at: string;
  sensor_type: string;
  value: number;
  unit: string;
  source: 'hardware' | 'tester';
  quality_status: 'valid' | 'suspect' | 'fault';
  water_level_cm?: number;
  rain_wet?: boolean;
  rainfall_mm_hr?: number;
  temperature_c?: number;
  humidity_pct?: number;
  battery_pct?: number;
  rssi_dbm?: number;
  lat?: number;
  lng?: number;
}

export interface LiveStation {
  device_id: string;
  station_name: string;
  source: 'hardware' | 'tester';
  packet_count: number;
  duplicate_count: number;
  first_seen_at: string;
  last_seen_at: string;
  last_sequence_number: number;
  status: 'online' | 'stale' | 'offline';
  age_seconds: number;
  latest: LiveSensorPacket;
}

type ChartMetric = 'water_level_cm' | 'temperature_c' | 'humidity_pct' | 'rainfall_mm_hr';

const METRIC_META: Record<ChartMetric, { label: string; unit: string; color: string }> = {
  water_level_cm: { label: 'Water Level', unit: 'cm', color: '#38bdf8' },
  temperature_c: { label: 'Temperature', unit: '°C', color: '#f59e0b' },
  humidity_pct: { label: 'Humidity', unit: '%', color: '#14b8a6' },
  rainfall_mm_hr: { label: 'Rainfall Proxy', unit: 'mm/h', color: '#818cf8' },
};

function formatAge(seconds: number): string {
  if (seconds < 5) return 'just now';
  if (seconds < 60) return `${seconds}s ago`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
  return `${Math.floor(seconds / 3600)}h ago`;
}

export function IotStationHub() {
  const { ingestSensorReading, pushToast } = usePrithvi();

  const [streamState, setStreamState] = useState<'connecting' | 'connected' | 'reconnecting'>('connecting');
  const [authRequired, setAuthRequired] = useState(false);
  const [stations, setStations] = useState<LiveStation[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>('');
  const selectedDeviceIdRef = useRef<string>('');
  selectedDeviceIdRef.current = selectedDeviceId;
  const [history, setHistory] = useState<LiveSensorPacket[]>([]);
  const [metric, setMetric] = useState<ChartMetric>('water_level_cm');
  const [lastTick, setLastTick] = useState(0);

  // Firmware & curl device ID
  const [provisionDeviceId, setProvisionDeviceId] = useState('PRITHVI-HW-01');
  const [copiedCurl, setCopiedCurl] = useState(false);

  // Multi-sensor packet tester state
  const [testDeviceId, setTestDeviceId] = useState('PRITHVI-HW-01');
  const [testStationName, setTestStationName] = useState('Cuttack Jobra Tray Station');
  const [waterCm, setWaterCm] = useState('12.4');
  const [rainWet, setRainWet] = useState(false);
  const [tempC, setTempC] = useState('29.8');
  const [humPct, setHumPct] = useState('76');
  const [batteryPct, setBatteryPct] = useState('92');
  const [rssiDbm, setRssiDbm] = useState('-61');
  const [sending, setSending] = useState(false);
  const [lastResp, setLastResp] = useState<{ ok: boolean; text: string } | null>(null);
  const seqRef = useRef<Record<string, number>>({});

  // Periodic ticker so "age_seconds" & stale/offline labels update honestly
  useEffect(() => {
    const id = setInterval(() => setLastTick((t) => t + 1), 10_000);
    return () => clearInterval(id);
  }, []);

  const loadHistory = useCallback(async (deviceId: string) => {
    if (!deviceId) {
      setHistory([]);
      return;
    }
    try {
      const res = await fetch(`/api/sensors/history/${encodeURIComponent(deviceId)}`);
      if (!res.ok) return;
      const data = (await res.json()) as { readings?: LiveSensorPacket[] };
      if (Array.isArray(data.readings)) {
        setHistory(data.readings);
      }
    } catch {
      // Ignore transient history fetch error
    }
  }, []);

  useEffect(() => {
    if (selectedDeviceId) {
      loadHistory(selectedDeviceId);
    }
  }, [selectedDeviceId, loadHistory]);

  // Real-time Server-Sent Events subscription
  useEffect(() => {
    const es = new EventSource('/api/sensors/stream');

    es.onopen = () => {
      setStreamState('connected');
    };

    es.onerror = () => {
      setStreamState('reconnecting');
    };

    es.addEventListener('snapshot', (evt) => {
      try {
        const data = JSON.parse((evt as MessageEvent).data) as {
          authRequired?: boolean;
          stations?: LiveStation[];
        };
        setAuthRequired(Boolean(data.authRequired));
        const list = Array.isArray(data.stations) ? data.stations : [];
        setStations(list);
        if (list.length > 0) {
          setSelectedDeviceId((prev) => prev || list[0].device_id);
          for (const st of list) {
            seqRef.current[st.device_id] = Math.max(seqRef.current[st.device_id] || 0, st.last_sequence_number);
          }
        }
      } catch {
        // Malformed SSE snapshot
      }
    });

    es.addEventListener('reading', (evt) => {
      try {
        const data = JSON.parse((evt as MessageEvent).data) as {
          packet?: LiveSensorPacket;
          station?: LiveStation;
        };
        const st = data.station;
        const pkt = data.packet;
        if (!st || !pkt) return;

        seqRef.current[st.device_id] = Math.max(seqRef.current[st.device_id] || 0, st.last_sequence_number);

        setStations((prev) => {
          const rest = prev.filter((item) => item.device_id !== st.device_id);
          return [st, ...rest];
        });

        const targetDeviceId = selectedDeviceIdRef.current || st.device_id;
        if (!selectedDeviceIdRef.current) {
          selectedDeviceIdRef.current = st.device_id;
          setSelectedDeviceId(st.device_id);
        }
        if (targetDeviceId === st.device_id) {
          setHistory((hPrev) => {
            if (hPrev.some((x) => x.sequence_number === pkt.sequence_number && x.device_id === pkt.device_id)) {
              return hPrev;
            }
            return [...hPrev, pkt].slice(-120);
          });
        }

        ingestSensorReading(pkt.device_id, pkt.water_level_cm ?? pkt.value, pkt.sequence_number);
      } catch {
        // Malformed SSE reading
      }
    });

    es.addEventListener('station_update', (evt) => {
      try {
        const data = JSON.parse((evt as MessageEvent).data) as { station?: LiveStation };
        const st = data.station;
        if (!st) return;
        setStations((prev) => prev.map((item) => (item.device_id === st.device_id ? st : item)));
      } catch {
        // Ignore
      }
    });

    return () => {
      es.close();
    };
  }, [ingestSensorReading]);

  const enrichedStations = useMemo(() => {
    void lastTick; // Trigger recalculation on timer tick
    return stations.map((s) => {
      const ageSec = Math.max(0, Math.round((Date.now() - Date.parse(s.last_seen_at)) / 1000));
      const status: LiveStation['status'] = ageSec < 45 ? 'online' : ageSec < 300 ? 'stale' : 'offline';
      return { ...s, age_seconds: ageSec, status };
    });
  }, [stations, lastTick]);

  const activeStation = enrichedStations.find((s) => s.device_id === selectedDeviceId) || enrichedStations[0];

  const chartData = useMemo(
    () =>
      history.map((pkt) => {
        const d = new Date(pkt.received_at || pkt.observed_at);
        const timeLabel = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:${String(d.getSeconds()).padStart(2, '0')}`;
        return {
          seq: `#${pkt.sequence_number}`,
          time: timeLabel,
          water_level_cm: pkt.water_level_cm ?? null,
          temperature_c: pkt.temperature_c ?? null,
          humidity_pct: pkt.humidity_pct ?? null,
          rainfall_mm_hr: pkt.rainfall_mm_hr ?? null,
        };
      }),
    [history]
  );

  const sendPacket = async (reuseLastSeq = false) => {
    const cleanId = testDeviceId.trim().replace(/[^A-Za-z0-9._-]/g, '') || 'PRITHVI-HW-01';
    const currentSeq = seqRef.current[cleanId] ?? 100;
    const nextSeq = reuseLastSeq ? currentSeq : currentSeq + 1;

    setSending(true);
    try {
      const payload = {
        device_id: cleanId,
        station_name: testStationName.trim() || `Station ${cleanId}`,
        sequence_number: nextSeq,
        observed_at: new Date().toISOString(),
        sensor_type: 'water_level',
        value: Number(waterCm) || 0,
        unit: 'cm',
        water_level_cm: Number(waterCm),
        rain_wet: rainWet,
        rainfall_mm_hr: rainWet ? Number((6 + Math.random() * 14).toFixed(1)) : 0,
        temperature_c: Number(tempC),
        humidity_pct: Number(humPct),
        battery_pct: Number(batteryPct),
        rssi_dbm: Number(rssiDbm),
        source: 'hardware',
        quality_status: 'valid',
      };

      const res = await fetch('/api/sensors/readings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as { ok?: boolean; duplicate?: boolean; error?: string; message?: string };

      if (!res.ok || !data.ok) {
        setLastResp({ ok: false, text: `HTTP ${res.status}: ${data.error || 'Rejected'}` });
        pushToast(data.error || 'Telemetry packet rejected.', 'error');
        return;
      }

      if (data.duplicate) {
        setLastResp({ ok: true, text: `HTTP 200 Deduplicated · ${cleanId} seq #${nextSeq} safely ignored.` });
        pushToast(`Duplicate packet #${nextSeq} ignored by server.`, 'warning');
      } else {
        seqRef.current[cleanId] = nextSeq;
        setLastResp({
          ok: true,
          text: `HTTP 201 Streamed · ${cleanId} seq #${nextSeq} (${Number(waterCm).toFixed(1)} cm, ${rainWet ? 'WET' : 'DRY'})`,
        });
        setSelectedDeviceId(cleanId);
        pushToast(`Live packet #${nextSeq} received on ${cleanId}.`, 'success');
      }
    } catch {
      setLastResp({ ok: false, text: 'Network error contacting /api/sensors/readings' });
      pushToast('Could not reach live ingestion API.', 'error');
    } finally {
      setSending(false);
    }
  };

  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://YOUR_APP_URL';
  const safeProvisionId = provisionDeviceId.trim().replace(/[^A-Za-z0-9._-]/g, '') || 'PRITHVI-HW-01';
  const curlCommand = `curl -X POST "${origin}/api/sensors/readings" \\
  -H "Content-Type: application/json"${authRequired ? ' \\\n  -H "x-device-token: YOUR_PRITHVI_IOT_TOKEN"' : ''} \\
  -d '{
    "device_id": "${safeProvisionId}",
    "sequence_number": 1,
    "water_level_cm": 11.5,
    "rain_wet": false,
    "temperature_c": 29.4,
    "humidity_pct": 74,
    "battery_pct": 96,
    "rssi_dbm": -58
  }'`;

  const copyCurl = async () => {
    try {
      await navigator.clipboard.writeText(curlCommand);
      setCopiedCurl(true);
      pushToast('Copied curl command to clipboard.', 'success');
      setTimeout(() => setCopiedCurl(false), 2000);
    } catch {
      pushToast('Could not copy automatically. Select the command text manually.', 'warning');
    }
  };

  const totalPackets = enrichedStations.reduce((sum, s) => sum + s.packet_count, 0);
  const totalDupes = enrichedStations.reduce((sum, s) => sum + s.duplicate_count, 0);
  const onlineCount = enrichedStations.filter((s) => s.status === 'online').length;
  const activeMeta = METRIC_META[metric];

  return (
    <section className="space-y-4">
      {/* Live Stream Header Bar */}
      <div className="prithvi-panel rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start sm:items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-lg bg-sky-500/15 border border-sky-400/35 flex items-center justify-center text-sky-300 shrink-0">
            <Radio className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-semibold text-white">Live IoT Hardware Station Hub</h2>
              <span
                className={`text-[10px] font-mono font-semibold uppercase tracking-wide ${
                  streamState === 'connected'
                    ? 'text-emerald-400'
                    : streamState === 'reconnecting'
                      ? 'text-amber-300'
                      : 'text-slate-400'
                }`}
              >
                {streamState === 'connected'
                  ? 'Live Stream Connected'
                  : streamState === 'reconnecting'
                    ? 'Reconnecting'
                    : 'Connecting'}
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              Real-time Server-Sent Events feed for connected ESP32 hardware nodes. Distinct from simulated demo rows below.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-4 text-[11px] font-mono tabular-nums shrink-0">
          <div>
            <span className="text-slate-500 block text-[10px]">ONLINE</span>
            <span className="text-emerald-400 font-semibold">{onlineCount}/{enrichedStations.length}</span>
          </div>
          <div>
            <span className="text-slate-500 block text-[10px]">PACKETS</span>
            <span className="text-sky-300 font-semibold">{totalPackets}</span>
          </div>
          <div>
            <span className="text-slate-500 block text-[10px]">DEDUPED</span>
            <span className="text-amber-300 font-semibold">{totalDupes}</span>
          </div>
          {authRequired && (
            <div className="text-emerald-300 font-semibold border-l border-white/15 pl-3">
              Token Auth On
            </div>
          )}
        </div>
      </div>

      {/* Connected Hardware Stations Grid */}
      {enrichedStations.length === 0 ? (
        <div className="prithvi-panel rounded-xl border-dashed border-white/20 p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1 max-w-2xl">
            <div className="text-sm font-semibold text-slate-100 flex items-center gap-2">
              <WifiOff className="w-4 h-4 text-slate-400" />
              No live hardware packets received yet
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              This panel only shows real observed packets pushed to <code className="font-mono text-sky-300">POST /api/sensors/readings</code>. Flash an ESP32 using the downloadable firmware below, run the <code className="font-mono text-sky-300">curl</code> snippet, or fire a multi-sensor test packet to watch live streaming in action.
            </p>
          </div>
          <button
            type="button"
            disabled={sending}
            onClick={() => sendPacket(false)}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 disabled:opacity-50 text-white text-xs font-semibold whitespace-nowrap shrink-0 transition-colors"
          >
            {sending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Activity className="w-3.5 h-3.5" />}
            Send First Live Packet
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
          {enrichedStations.map((st) => {
            const selected = activeStation?.device_id === st.device_id;
            const statusClass =
              st.status === 'online'
                ? 'text-emerald-400'
                : st.status === 'stale'
                  ? 'text-amber-300'
                  : 'text-rose-400';
            return (
              <button
                key={st.device_id}
                type="button"
                onClick={() => setSelectedDeviceId(st.device_id)}
                className={`text-left rounded-xl p-4 backdrop-blur-xl transition-all space-y-3 ${
                  selected
                    ? 'prithvi-panel border-sky-400/65 shadow-[0_0_0_1px_rgba(56,189,248,0.25)]'
                    : 'prithvi-panel hover:border-white/25'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[10px] font-mono uppercase tracking-wider text-emerald-300">
                      Observed · Hardware
                    </div>
                    <div className="text-sm font-semibold text-white truncate mt-0.5">
                      {st.station_name}
                    </div>
                    <div className="text-[11px] font-mono text-sky-400">{st.device_id}</div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className={`text-[11px] font-mono font-semibold uppercase ${statusClass}`}>
                      {st.status}
                    </div>
                    <div className="text-[10px] font-mono text-slate-500 mt-0.5">
                      {formatAge(st.age_seconds)}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-4 gap-2 pt-2 border-t border-white/10 text-[11px] font-mono tabular-nums">
                  <div>
                    <span className="text-[10px] text-slate-500 flex items-center gap-1">
                      <Droplets className="w-3 h-3 text-sky-400" />
                      LVL
                    </span>
                    <span className="text-slate-100 font-semibold">
                      {st.latest.water_level_cm !== undefined ? `${st.latest.water_level_cm}cm` : `${st.latest.value}${st.latest.unit}`}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-500 flex items-center gap-1">
                      <Thermometer className="w-3 h-3 text-amber-400" />
                      TMP
                    </span>
                    <span className="text-slate-100 font-semibold">
                      {st.latest.temperature_c !== undefined ? `${st.latest.temperature_c}°C` : '—'}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-500 flex items-center gap-1">
                      <CloudRain className="w-3 h-3 text-indigo-300" />
                      RAIN
                    </span>
                    <span className={st.latest.rain_wet ? 'text-amber-300 font-semibold' : 'text-slate-300'}>
                      {st.latest.rain_wet === undefined ? '—' : st.latest.rain_wet ? 'WET' : 'DRY'}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-500 flex items-center gap-1">
                      <Battery className="w-3 h-3 text-emerald-400" />
                      BAT
                    </span>
                    <span className="text-slate-100 font-semibold">
                      {st.latest.battery_pct !== undefined ? `${st.latest.battery_pct}%` : '—'}
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between text-[10px] font-mono text-slate-500">
                  <span>
                    seq #{st.last_sequence_number} · {st.packet_count} ok · {st.duplicate_count} dup
                  </span>
                  <span className="flex items-center gap-1">
                    <Wifi className="w-3 h-3" />
                    {st.latest.rssi_dbm !== undefined ? `${st.latest.rssi_dbm} dBm` : 'Wi-Fi'}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Live Chart + Multi-Sensor Packet Tester */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Time-series Recharts panel */}
        <div className="lg:col-span-7 prithvi-panel rounded-xl p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-white">
                Live Incoming Telemetry {activeStation ? `· ${activeStation.device_id}` : ''}
              </h3>
              <p className="text-[11px] text-slate-400">
                Appends packets automatically over SSE (last 120 samples per station).
              </p>
            </div>
            <div className="flex flex-wrap gap-1">
              {(Object.keys(METRIC_META) as ChartMetric[]).map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setMetric(key)}
                  className={`px-2 py-1 rounded text-[11px] font-medium transition-colors ${
                    metric === key
                      ? 'bg-sky-500/20 text-sky-200 border border-sky-400/50'
                      : 'bg-black/30 text-slate-300 border border-white/12 hover:text-white'
                  }`}
                >
                  {METRIC_META[key].label}
                </button>
              ))}
            </div>
          </div>

          <div className="h-[220px] w-full">
            {chartData.length === 0 ? (
              <div className="h-full rounded-lg border border-white/10 bg-black/25 flex items-center justify-center text-xs text-slate-300/75">
                Waiting for first live reading on this station…
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                  <defs>
                    <linearGradient id="iotMetricGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor={activeMeta.color} stopOpacity={0.38} />
                      <stop offset="95%" stopColor={activeMeta.color} stopOpacity={0.03} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke="rgba(148,163,184,0.12)" strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="time" stroke="#94a3b8" fontSize={10} tickLine={false} axisLine={false} />
                  <YAxis stroke="#94a3b8" fontSize={10} tickLine={false} axisLine={false} unit={activeMeta.unit === 'cm' ? '' : ''} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'rgba(8,14,28,0.92)',
                      borderColor: 'rgba(148,163,184,0.22)',
                      borderRadius: '10px',
                      fontSize: '11px',
                    }}
                    formatter={(val: unknown) => [`${val ?? '—'} ${activeMeta.unit}`, activeMeta.label]}
                  />
                  <Area
                    type="monotone"
                    dataKey={metric}
                    stroke={activeMeta.color}
                    strokeWidth={2}
                    fill="url(#iotMetricGrad)"
                    connectNulls
                    isAnimationActive={false}
                  />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Multi-Sensor Live Packet Tester */}
        <div className="lg:col-span-5 prithvi-panel rounded-xl p-4 space-y-3">
          <div>
            <h3 className="text-sm font-semibold text-white">Multi-Sensor Hardware Packet Tester</h3>
            <p className="text-[11px] text-slate-400">
              Posts a real JSON packet to <code className="font-mono text-sky-300">/api/sensors/readings</code> to verify live streaming &amp; deduplication.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs">
            <label className="space-y-1">
              <span className="text-[10px] font-mono text-slate-400 uppercase">Device ID</span>
              <input
                type="text"
                value={testDeviceId}
                onChange={(e) => setTestDeviceId(e.target.value)}
                className="w-full rounded-lg bg-black/35 border border-white/12 px-2.5 py-1.5 font-mono text-xs text-slate-100 focus:outline-none focus:border-sky-400"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[10px] font-mono text-slate-300 uppercase">Station Name</span>
              <input
                type="text"
                value={testStationName}
                onChange={(e) => setTestStationName(e.target.value)}
                className="w-full rounded-lg bg-black/35 border border-white/12 px-2.5 py-1.5 text-xs text-slate-100 focus:outline-none focus:border-sky-400"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[10px] font-mono text-slate-300 uppercase">Water (cm)</span>
              <input
                type="number"
                step="0.1"
                value={waterCm}
                onChange={(e) => setWaterCm(e.target.value)}
                className="w-full rounded-lg bg-black/35 border border-white/12 px-2.5 py-1.5 font-mono text-xs text-slate-100 focus:outline-none focus:border-sky-400"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[10px] font-mono text-slate-300 uppercase">Temp (°C)</span>
              <input
                type="number"
                step="0.1"
                value={tempC}
                onChange={(e) => setTempC(e.target.value)}
                className="w-full rounded-lg bg-black/35 border border-white/12 px-2.5 py-1.5 font-mono text-xs text-slate-100 focus:outline-none focus:border-sky-400"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[10px] font-mono text-slate-300 uppercase">Humidity (%)</span>
              <input
                type="number"
                value={humPct}
                onChange={(e) => setHumPct(e.target.value)}
                className="w-full rounded-lg bg-black/35 border border-white/12 px-2.5 py-1.5 font-mono text-xs text-slate-100 focus:outline-none focus:border-sky-400"
              />
            </label>
            <div className="grid grid-cols-2 gap-1.5">
              <label className="space-y-1">
                <span className="text-[10px] font-mono text-slate-300 uppercase">Bat %</span>
                <input
                  type="number"
                  value={batteryPct}
                  onChange={(e) => setBatteryPct(e.target.value)}
                  className="w-full rounded-lg bg-black/35 border border-white/12 px-2 py-1.5 font-mono text-xs text-slate-100 focus:outline-none focus:border-sky-400"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[10px] font-mono text-slate-300 uppercase">RSSI</span>
                <input
                  type="number"
                  value={rssiDbm}
                  onChange={(e) => setRssiDbm(e.target.value)}
                  className="w-full rounded-lg bg-black/35 border border-white/12 px-2 py-1.5 font-mono text-xs text-slate-100 focus:outline-none focus:border-sky-400"
                />
              </label>
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={rainWet}
              onChange={(e) => setRainWet(e.target.checked)}
              className="rounded border-[#1E2B44] accent-sky-500"
            />
            Rain sensor plate wet (triggers simulated rainfall proxy)
          </label>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={sending}
              onClick={() => sendPacket(false)}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-semibold transition-colors"
            >
              {sending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Radio className="w-3.5 h-3.5" />}
              Push Live Packet
            </button>
            <button
              type="button"
              disabled={sending || !seqRef.current[testDeviceId.trim()]}
              onClick={() => sendPacket(true)}
              className="px-3 py-2 rounded-lg border border-amber-500/40 bg-amber-500/10 hover:bg-amber-500/20 disabled:opacity-40 text-amber-200 text-xs font-medium whitespace-nowrap transition-colors"
            >
              Test Duplicate
            </button>
          </div>

          {lastResp && (
            <div
              role="status"
              className={`p-2 rounded-md border text-[11px] font-mono ${
                lastResp.ok
                  ? 'bg-emerald-500/10 border-emerald-500/35 text-emerald-200'
                  : 'bg-rose-500/10 border-rose-500/35 text-rose-200'
              }`}
            >
              {lastResp.text}
            </div>
          )}
        </div>
      </div>

      {/* ESP32 Provisioning: Firmware Download + curl + Wiring Safety */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 prithvi-panel rounded-xl p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Cpu className="w-4 h-4 text-sky-400" />
              <h3 className="text-sm font-semibold text-white">Connect Real ESP32 Station Hardware</h3>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={provisionDeviceId}
                onChange={(e) => setProvisionDeviceId(e.target.value)}
                aria-label="Provisioning Device ID"
                placeholder="PRITHVI-HW-01"
                className="w-36 rounded-lg bg-black/35 border border-white/12 px-2.5 py-1 font-mono text-[11px] text-sky-300 focus:outline-none focus:border-sky-400"
              />
              <a
                href={`/api/sensors/firmware/${encodeURIComponent(safeProvisionId)}`}
                download={`prithvi_${safeProvisionId}.ino`}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-[11px] font-semibold whitespace-nowrap transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                Download .ino
              </a>
            </div>
          </div>

          <div className="relative">
            <pre className="p-3 rounded-lg bg-black/38 border border-white/10 text-[11px] font-mono text-sky-300 overflow-x-auto leading-relaxed">
              {curlCommand}
            </pre>
            <button
              type="button"
              onClick={copyCurl}
              className="absolute top-2 right-2 inline-flex items-center gap-1 px-2 py-1 rounded-md bg-slate-900/90 border border-white/15 hover:border-sky-400 text-[10px] text-slate-100 transition-colors"
            >
              {copiedCurl ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
              {copiedCurl ? 'Copied' : 'Copy'}
            </button>
          </div>
          <p className="text-[11px] text-slate-300/80 leading-relaxed">
            The downloaded sketch includes Wi-Fi auto-reconnect, HC-SR04 ultrasonic height calibration, rain plate reading, DHT22 temperature/humidity, and an offline 24-packet ring buffer that replays safely without duplicate counting.
          </p>
        </div>

        <div className="lg:col-span-5 prithvi-panel rounded-xl p-4 space-y-2.5">
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <ShieldAlert className="w-4 h-4 text-amber-400" />
            Wiring &amp; Electrical Safety Checklist
          </div>
          <ul className="space-y-1.5 text-xs text-slate-300 leading-relaxed">
            <li className="flex gap-2">
              <span className="font-mono text-sky-400 shrink-0">GPIO 18/19</span>
              <span>HC-SR04 TRIG/ECHO. Use a 5V→3.3V resistor divider on ECHO to protect the ESP32.</span>
            </li>
            <li className="flex gap-2">
              <span className="font-mono text-sky-400 shrink-0">GPIO 34</span>
              <span>Rain sensor analog output (dry/wet proxy indicator, not calibrated mm/hr).</span>
            </li>
            <li className="flex gap-2">
              <span className="font-mono text-sky-400 shrink-0">GPIO 4</span>
              <span>DHT22/DHT11 temperature &amp; humidity data pin (shared ground).</span>
            </li>
            <li className="flex gap-2">
              <span className="font-mono text-sky-400 shrink-0">GPIO 25</span>
              <span>Mini pump via MOSFET/relay driver &amp; flyback diode on a separate DC supply.</span>
            </li>
            <li className="flex gap-2">
              <span className="font-mono text-amber-300 shrink-0">Enclosure</span>
              <span>Keep ESP32 &amp; USB power dry above the water tray; never connect mains electricity near water.</span>
            </li>
          </ul>
        </div>
      </div>
    </section>
  );
}
