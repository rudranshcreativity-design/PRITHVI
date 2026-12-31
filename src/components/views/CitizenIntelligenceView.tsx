import { useState, type FormEvent } from 'react';
import { usePrithvi } from '../../context/PrithviContext';
import type { AlertSeverity, HazardCategory, ReportStatus } from '../../types/prithvi';
import { CuttackGisMap } from '../maps/CuttackGisMap';
import { IconVoiceReportForm } from '../citizen/IconVoiceReportForm';
import { MetricBlock, ProvenanceText, SectionHeader, SeverityText } from '../layout/DataBadge';

type CitizenMode = 'citizen-reports' | 'community-risk' | 'report-verification' | 'public-alerts';

const NEXT_STATUS: Partial<Record<ReportStatus, ReportStatus>> = {
  Submitted: 'Under verification',
  'Under verification': 'Verified',
  Verified: 'Forwarded to authority',
  'Forwarded to authority': 'Action initiated',
  'Action initiated': 'Resolved',
};

export function CitizenIntelligenceView({ mode }: { mode: CitizenMode }) {
  const {
    regions,
    hazards,
    hospitals,
    shelters,
    sensors,
    roadEdges,
    citizenReports,
    alerts,
    submitCitizenReport,
    advanceReportStatus,
    approveOrAckAlert,
    createAlert,
  } = usePrithvi();

  const [coords, setCoords] = useState<[number, number]>([20.458, 85.878]);

  // Alert creation form state
  const [alTitle, setAlTitle] = useState('');
  const [alMsg, setAlMsg] = useState('');
  const [alSeverity, setAlSeverity] = useState<AlertSeverity>('Watch');
  const [alCat, setAlCat] = useState<HazardCategory>('Flood');
  const [alRegion, setAlRegion] = useState(regions[1]?.name || 'Cuttack');

  const handleAlertSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (alTitle.trim().length < 4 || alMsg.trim().length < 6) return;
    await createAlert({
      title: alTitle.trim(),
      regionName: alRegion,
      hazardCategory: alCat,
      severity: alSeverity,
      message: alMsg.trim(),
      thresholdRule: 'Manual authority threshold draft',
      status: 'Awaiting Approval',
      requiresApproval: true,
    });
    setAlTitle('');
    setAlMsg('');
  };

  const titles: Record<CitizenMode, string> = {
    'citizen-reports': 'Citizen Intelligence & Community Reporting',
    'community-risk': 'Community Risk Intelligence Map',
    'report-verification': 'Intelligent Report Verification Queue',
    'public-alerts': 'Public Safety Alerts & Early Warnings',
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title={titles[mode]}
        subtitle="Duplicate-clustered citizen reporting with separate confidence vs. priority scores and human review."
        provenance="SIMULATED"
      />

      {/* Urgent safety notice */}
      <div className="bg-amber-500/12 backdrop-blur-md border border-amber-400/40 rounded-xl px-4 py-3 text-xs text-amber-100 flex flex-wrap items-center justify-between gap-2">
        <span>
          <strong>Urgent safety path:</strong> In a real emergency, always call official services directly (India: <strong>112</strong> / Ambulance: <strong>108</strong>). Never wait for report verification.
        </span>
        <span className="font-mono text-[11px] text-amber-300">Privacy: metadata stripped · approximate pin</span>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <MetricBlock label="Total Reports" value={citizenReports.length} delta="Demo & user submissions" />
        <MetricBlock
          label="Pending Verification"
          value={citizenReports.filter((r) => r.status === 'Submitted' || r.status === 'Under verification').length}
          tone="warn"
          delta="Awaiting human review"
        />
        <MetricBlock
          label="Verified / Forwarded"
          value={citizenReports.filter((r) => r.status === 'Verified' || r.status === 'Forwarded to authority').length}
          tone="safe"
          delta="Fused with sensor context"
        />
        <MetricBlock
          label="Active Alerts"
          value={alerts.filter((a) => a.status === 'Active').length}
          unit={`/ ${alerts.length}`}
          tone="critical"
          delta="Human approval required"
        />
      </div>

      {mode !== 'public-alerts' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          {/* Icon & Regional Voice Report Form */}
          <div className="xl:col-span-5">
            <IconVoiceReportForm coords={coords} onSubmitReport={submitCitizenReport} />
          </div>

          {/* Interactive report pin map */}
          <div className="xl:col-span-7">
            <CuttackGisMap
              heightClass="h-[540px]"
              regions={regions}
              hazards={hazards}
              hospitals={hospitals}
              shelters={shelters}
              sensors={sensors}
              roadEdges={roadEdges}
              reports={citizenReports}
              onMapClick={(lat, lng) => setCoords([lat, lng])}
            />
          </div>
        </div>
      )}

      {/* Verification Queue Table */}
      <div className="prithvi-panel rounded-xl overflow-x-auto">
        <div className="px-4 py-3 border-b border-white/10 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-white">Verification &amp; Review Queue</h2>
            <p className="text-xs text-slate-300/80">
              Event Confidence (C = 0.35S + 0.25T + 0.25I + 0.15M) is kept strictly separate from Response Priority.
            </p>
          </div>
          <ProvenanceText label="INFERRED" />
        </div>
        <table className="w-full text-xs text-left">
          <thead className="prithvi-panel-head">
            <tr>
              <th className="py-2.5 px-4 font-medium">ID / Observation</th>
              <th className="py-2.5 px-4 font-medium">Locality</th>
              <th className="py-2.5 px-4 font-medium text-right">Confidence</th>
              <th className="py-2.5 px-4 font-medium text-right">Priority</th>
              <th className="py-2.5 px-4 font-medium">Status</th>
              <th className="py-2.5 px-4 font-medium text-right">Reviewer Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/10">
            {citizenReports.map((r) => {
              const next = NEXT_STATUS[r.status];
              return (
                <tr key={r.id} className="align-top">
                  <td className="py-3 px-4 max-w-[300px]">
                    <div className="font-medium text-slate-100">
                      <span className="font-mono text-sky-400 mr-1.5">{r.id}</span>
                      {r.category}
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5 leading-relaxed">{r.description}</div>
                    {r.duplicateClusterId && (
                      <div className="text-[10px] font-mono text-amber-300 mt-1">
                        Cluster {r.duplicateClusterId} ({r.corroboratingCount} nearby)
                      </div>
                    )}
                  </td>
                  <td className="py-3 px-4 text-slate-300">{r.locality}</td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-sky-300">
                    {Math.round(r.evidenceConfidence * 100)}%
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-rose-300">
                    {Math.round(r.responsePriority * 100)}%
                  </td>
                  <td className="py-3 px-4">
                    <div className="text-slate-200 font-medium">{r.status}</div>
                    <div className="text-[10px] text-slate-500 mt-0.5 max-w-[160px]">{r.verificationNotes}</div>
                  </td>
                  <td className="py-3 px-4 text-right whitespace-nowrap space-x-1">
                    {next && (
                      <button
                        type="button"
                        onClick={() => advanceReportStatus(r.id, next, `Reviewer progressed status to ${next}.`)}
                        className="px-2.5 py-1 rounded bg-sky-600 hover:bg-sky-500 text-white text-[11px] font-medium"
                      >
                        → {next}
                      </button>
                    )}
                    {r.status !== 'Rejected' && r.status !== 'Resolved' && (
                      <button
                        type="button"
                        onClick={() => advanceReportStatus(r.id, 'Rejected', 'Rejected after reviewer check.')}
                        className="px-2 py-1 rounded border border-[#2B3C5C] text-slate-400 hover:text-rose-300 text-[11px]"
                      >
                        Reject
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Public Safety Alerts management */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <form onSubmit={handleAlertSubmit} className="lg:col-span-5 prithvi-panel rounded-xl p-5 space-y-3">
          <h2 className="text-sm font-semibold text-white border-b border-white/10 pb-2">
            Draft Early-Warning Alert
          </h2>
          <input
            type="text"
            value={alTitle}
            onChange={(e) => setAlTitle(e.target.value)}
            placeholder="Alert title (e.g. Kathajodi Bank Watch)"
            aria-label="Alert title"
            className="w-full bg-black/35 border border-white/12 rounded-lg px-3 py-2 text-xs text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-amber-400"
          />
          <div className="grid grid-cols-2 gap-2 text-xs">
            <select value={alSeverity} onChange={(e) => setAlSeverity(e.target.value as AlertSeverity)} className="bg-black/35 border border-white/12 rounded-lg px-2 py-2 text-slate-100 focus:outline-none focus:border-amber-400">
              {(['Informational', 'Advisory', 'Watch', 'Warning', 'Critical'] as AlertSeverity[]).map((s) => (
                <option key={s} value={s} className="bg-[#0B1120]">{s}</option>
              ))}
            </select>
            <select value={alCat} onChange={(e) => setAlCat(e.target.value as HazardCategory)} className="bg-black/35 border border-white/12 rounded-lg px-2 py-2 text-slate-100 focus:outline-none focus:border-amber-400">
              <option value="Flood" className="bg-[#0B1120]">Flood</option>
              <option value="Heavy Rainfall" className="bg-[#0B1120]">Heavy Rainfall</option>
              <option value="Cyclone" className="bg-[#0B1120]">Cyclone</option>
              <option value="Heatwave" className="bg-[#0B1120]">Heatwave</option>
              <option value="Air Pollution" className="bg-[#0B1120]">Air Pollution</option>
            </select>
          </div>
          <select value={alRegion} onChange={(e) => setAlRegion(e.target.value)} className="w-full bg-black/35 border border-white/12 rounded-lg px-2.5 py-2 text-xs text-slate-100 focus:outline-none focus:border-amber-400">
            {regions.map((r) => (
              <option key={r.id} value={r.name} className="bg-[#0B1120]">{r.name}</option>
            ))}
          </select>
          <textarea
            rows={2}
            value={alMsg}
            onChange={(e) => setAlMsg(e.target.value)}
            placeholder="Draft advisory message (held in Awaiting Approval queue until authorized human confirms)."
            className="w-full bg-black/35 border border-white/12 rounded-lg px-3 py-2 text-xs text-slate-100 placeholder:text-slate-400 resize-none focus:outline-none focus:border-amber-400"
          />
          <button
            type="submit"
            className="w-full py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold transition-colors"
          >
            Queue Draft for Human Approval
          </button>
        </form>

        <div className="lg:col-span-7 prithvi-panel rounded-xl p-5 space-y-3">
          <h2 className="text-sm font-semibold text-white border-b border-white/10 pb-2">
            Alert Workflow &amp; Approval History
          </h2>
          <div className="space-y-3 max-h-[300px] overflow-y-auto pr-1">
            {alerts.map((al) => (
              <div key={al.id} className="pb-3 border-b last:border-b-0 border-white/10 flex flex-col sm:flex-row sm:items-start justify-between gap-2 text-xs">
                <div>
                  <div className="flex items-center gap-2">
                    <SeverityText severity={al.severity} />
                    <span className="font-mono text-[10px] text-slate-400">{al.status}</span>
                  </div>
                  <div className="font-medium text-slate-100 mt-1">{al.title}</div>
                  <div className="text-slate-400 mt-0.5">{al.message}</div>
                </div>
                <div className="shrink-0 flex gap-1.5">
                  {al.status === 'Awaiting Approval' && (
                    <button
                      type="button"
                      onClick={() => approveOrAckAlert(al.id, 'Active')}
                      className="px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-medium"
                    >
                      Approve
                    </button>
                  )}
                  {al.status === 'Active' && (
                    <button
                      type="button"
                      onClick={() => approveOrAckAlert(al.id, 'Acknowledged')}
                      className="px-2.5 py-1 rounded border border-[#2B3C5C] text-slate-200 hover:bg-[#111A2E] text-[11px]"
                    >
                      Acknowledge
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
