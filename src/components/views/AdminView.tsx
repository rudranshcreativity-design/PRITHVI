import { useState } from 'react';
import { Download, Loader2, Radio } from 'lucide-react';
import { usePrithvi } from '../../context/PrithviContext';
import { DATA_SOURCE_REGISTER, PROTOTYPE_HARDWARE_BOM } from '../../lib/data/cuttackData';
import { ROLE_LABELS, type UserRole } from '../../types/prithvi';
import { MetricBlock, ProvenanceText, SectionHeader } from '../layout/DataBadge';
import { IotStationHub } from '../iot/IotStationHub';

type AdminMode =
  | 'user-management'
  | 'data-management'
  | 'sensor-management'
  | 'alert-config'
  | 'audit-logs'
  | 'system-health'
  | 'settings';

export function AdminView({ mode }: { mode: AdminMode }) {
  const {
    sensors,
    auditLogs,
    services,
    userRole,
    setPreviewRole,
    dbStatus,
    user,
    setAuthModalOpen,
    ingestSensorReading,
    pushToast,
  } = usePrithvi();

  const [testingSensor, setTestingSensor] = useState(false);
  const [lastApiResp, setLastApiResp] = useState<string>('');

  const bomTotal = PROTOTYPE_HARDWARE_BOM.reduce((a, b) => a + b.costInr, 0);

  const sendTestEsp32Packet = async () => {
    setTestingSensor(true);
    try {
      const target = sensors[0];
      const nextSeq = target.sequenceNumber + 1;
      const simulatedVal = Number((28 + Math.random() * 14).toFixed(1));
      const payload = {
        device_id: target.deviceId,
        sequence_number: nextSeq,
        observed_at: new Date().toISOString(),
        sensor_type: target.type,
        value: simulatedVal,
        unit: target.unit,
        quality_status: 'valid',
      };
      const res = await fetch('/api/sensors/readings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as { ok?: boolean; duplicate?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setLastApiResp(`HTTP ${res.status}: ${data.error || 'Rejected'}`);
        pushToast(data.error || 'Sensor packet rejected.', 'error');
        return;
      }
      ingestSensorReading(target.deviceId, simulatedVal, nextSeq);
      setLastApiResp(`HTTP 201 OK · ${target.deviceId} seq #${nextSeq} = ${simulatedVal} ${target.unit}`);
      pushToast(`Test ESP32 packet #${nextSeq} ingested (${simulatedVal} ${target.unit}).`, 'success');
    } catch {
      setLastApiResp('Network error contacting /api/sensors/readings');
      pushToast('Could not reach sensor ingestion endpoint.', 'error');
    } finally {
      setTestingSensor(false);
    }
  };

  const exportAuditCsv = () => {
    const header = 'id,timestamp,actorRole,actorLabel,action,target,outcome,details\n';
    const rows = auditLogs
      .map((a) =>
        [a.id, a.timestamp, a.actorRole, a.actorLabel, a.action, a.target, a.outcome, a.details]
          .map((v) => `"${String(v).replace(/"/g, '""')}"`)
          .join(',')
      )
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `prithvi-audit-logs-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    pushToast('Audit log CSV exported.', 'success');
  };

  const titles: Record<AdminMode, string> = {
    'user-management': 'User Management & Role-Based Access',
    'data-management': 'Data Sources & Provenance Register',
    'sensor-management': 'Sensor Management & ESP32 Hardware Spec',
    'alert-config': 'Alert Rules & Approval Thresholds',
    'audit-logs': 'Governance & Security Audit Logs',
    'system-health': 'System Health & Reliability Overview',
    settings: 'Platform Settings & Privacy',
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title={titles[mode]}
        subtitle="Role access, live ESP32 hardware integration, data provenance register, and audit logs."
        provenance="SIMULATED"
        right={
          <button
            type="button"
            onClick={() => setAuthModalOpen(true)}
            className="px-3.5 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold transition-colors"
          >
            {user ? 'Manage Account' : 'Sign In with Google'}
          </button>
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <MetricBlock label="Registered Sensors" value={sensors.length} delta={`${sensors.filter((s) => s.status === 'online').length} online (demo)`} tone="accent" />
        <MetricBlock label="Prototype Hardware BOM" value={`₹${bomTotal.toLocaleString('en-IN')}`} tone="safe" delta="Below ₹10,000 student ceiling" />
        <MetricBlock label="Audit Log Events" value={auditLogs.length} delta="Append-only governance trail" />
        <MetricBlock label="Active Persistence" value={dbStatus === 'connected' ? 'Cloud' : 'Demo'} tone={dbStatus === 'connected' ? 'safe' : 'warn'} delta={user ? user.email || 'Signed in' : 'Sign in for cloud sync'} />
      </div>

      {/* Live IoT Hardware Station Integration Hub */}
      {mode === 'sensor-management' && <IotStationHub />}

      {/* Sensor Fleet Table */}
      <div className="prithvi-panel rounded-xl overflow-x-auto">
        <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-white">IoT / ESP32 Demonstration Sensor Fleet</h2>
            <p className="text-xs text-slate-300/80">Simulated baseline fleet. Live hardware stations stream separately in the hub above.</p>
          </div>
          <ProvenanceText label="SIMULATED" />
        </div>
        <table className="w-full text-xs text-left">
          <thead className="prithvi-panel-head">
            <tr>
              <th className="py-2.5 px-4 font-medium">Device ID</th>
              <th className="py-2.5 px-4 font-medium">Location / Name</th>
              <th className="py-2.5 px-4 font-medium">Type</th>
              <th className="py-2.5 px-4 font-medium text-right">Reading</th>
              <th className="py-2.5 px-4 font-medium text-right">Seq #</th>
              <th className="py-2.5 px-4 font-medium text-right">Battery</th>
              <th className="py-2.5 px-4 font-medium">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/10">
            {sensors.map((sn) => (
              <tr key={sn.id}>
                <td className="py-2.5 px-4 font-mono text-sky-400">{sn.deviceId}</td>
                <td className="py-2.5 px-4 font-medium text-slate-100">{sn.name}</td>
                <td className="py-2.5 px-4 text-slate-400">{sn.type.replace('_', ' ')}</td>
                <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-200">
                  {sn.lastReading} {sn.unit}
                </td>
                <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-400">{sn.sequenceNumber}</td>
                <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-300">{sn.batteryPct}%</td>
                <td className="py-2.5 px-4">
                  <span className={sn.status === 'online' ? 'text-emerald-400' : sn.status === 'fault' ? 'text-rose-400' : 'text-amber-400'}>
                    {sn.status}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* ESP32 Prototype BOM (& legacy Endpoint Spec only outside sensor-management where IotStationHub handles it) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className={`${mode === 'sensor-management' ? 'lg:col-span-12' : 'lg:col-span-7'} prithvi-panel rounded-xl overflow-x-auto`}>
          <div className="px-4 py-3 border-b border-white/10">
            <h2 className="text-sm font-semibold text-white">Student Prototype Hardware BOM (₹{bomTotal.toLocaleString('en-IN')})</h2>
          </div>
          <table className="w-full text-xs text-left">
            <thead className="prithvi-panel-head">
              <tr>
                <th className="py-2 px-4 font-medium">Component</th>
                <th className="py-2 px-4 font-medium">Qty</th>
                <th className="py-2 px-4 font-medium text-right">Est. Cost (₹)</th>
                <th className="py-2 px-4 font-medium">Role</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {PROTOTYPE_HARDWARE_BOM.map((b) => (
                <tr key={b.item}>
                  <td className="py-2 px-4 text-slate-100 font-medium">{b.item}</td>
                  <td className="py-2 px-4 text-slate-300">{b.qty}</td>
                  <td className="py-2 px-4 text-right font-mono tabular-nums text-emerald-300">₹{b.costInr}</td>
                  <td className="py-2 px-4 text-slate-300/85">{b.role}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {mode !== 'sensor-management' && (
          <div className="lg:col-span-5 prithvi-panel rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-white">ESP32 Ingestion Endpoint Spec</h2>
              <button
                type="button"
                disabled={testingSensor}
                onClick={sendTestEsp32Packet}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-[11px] font-semibold transition-colors whitespace-nowrap"
              >
                {testingSensor ? <Loader2 className="w-3 h-3 animate-spin" /> : <Radio className="w-3 h-3" />}
                Send Test Packet
              </button>
            </div>
            {lastApiResp && (
              <div className="p-2 rounded-lg bg-emerald-500/12 border border-emerald-400/40 text-[11px] font-mono text-emerald-200">
                {lastApiResp}
              </div>
            )}
            <pre className="p-3 rounded-lg bg-black/35 border border-white/10 text-[11px] font-mono text-sky-300 overflow-x-auto leading-relaxed">
{`POST /api/sensors/readings
{
  "device_id": "DEMO-ESP32-01",
  "sequence_number": 104,
  "observed_at": "2026-12-20T10:42:00Z",
  "sensor_type": "water_level",
  "value": 7.4,
  "unit": "cm",
  "quality_status": "valid"
}`}
            </pre>
            <p className="text-[11px] text-slate-300/80 leading-relaxed">
              Safety: Use 3.3V USB low-voltage supply, keep electronics dry above the demonstration tray, and use a MOSFET/relay driver for the mini pump. Never connect mains power near water.
            </p>
          </div>
        )}
      </div>

      {/* RBAC Matrix */}
      <div className="prithvi-panel rounded-xl p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2">
          <h2 className="text-sm font-semibold text-white">Role-Based Access Control (8 Roles)</h2>
          <span className="text-xs text-slate-300">Previewing: <strong className="text-sky-300">{ROLE_LABELS[userRole]}</strong></span>
        </div>
        <div className="flex flex-wrap gap-2">
          {(Object.keys(ROLE_LABELS) as UserRole[]).map((role) => (
            <button
              key={role}
              type="button"
              onClick={() => setPreviewRole(role)}
              className={`px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors ${
                userRole === role
                  ? 'bg-sky-500/20 border-sky-400/60 text-sky-100'
                  : 'bg-black/30 border-white/12 text-slate-200 hover:border-sky-400/40'
              }`}
            >
              {ROLE_LABELS[role]}
            </button>
          ))}
        </div>
      </div>

      {/* Data Source Register + Services Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="prithvi-panel rounded-xl overflow-x-auto">
          <div className="px-4 py-3 border-b border-white/10">
            <h2 className="text-sm font-semibold text-white">Data Source Register</h2>
          </div>
          <table className="w-full text-xs text-left">
            <thead className="prithvi-panel-head">
              <tr>
                <th className="py-2 px-4 font-medium">Source</th>
                <th className="py-2 px-4 font-medium">Type</th>
                <th className="py-2 px-4 font-medium">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {DATA_SOURCE_REGISTER.map((d) => (
                <tr key={d.name}>
                  <td className="py-2 px-4 text-slate-100 font-medium">{d.name}</td>
                  <td className="py-2 px-4 text-slate-300">{d.type}</td>
                  <td className="py-2 px-4 text-sky-300 font-mono text-[11px]">{d.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="prithvi-panel rounded-xl overflow-x-auto">
          <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-white">Recent Audit Logs</h2>
            <button
              type="button"
              onClick={exportAuditCsv}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-white/12 bg-black/30 hover:bg-white/10 text-[11px] text-slate-100 transition-colors"
            >
              <Download className="w-3 h-3 text-sky-300" />
              Export CSV
            </button>
          </div>
          <div className="divide-y divide-white/10 max-h-[260px] overflow-y-auto">
            {auditLogs.slice(0, 12).map((a) => (
              <div key={a.id} className="px-4 py-2.5 text-xs">
                <div className="flex justify-between gap-2">
                  <span className="font-mono text-sky-400">{a.action}</span>
                  <span className={a.outcome === 'Success' ? 'text-emerald-400' : 'text-amber-400'}>{a.outcome}</span>
                </div>
                <div className="text-slate-300 mt-0.5">{a.details}</div>
                <div className="text-[10px] font-mono text-slate-500 mt-0.5">
                  {a.actorLabel} · {a.target} · {services.length} services monitored
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
