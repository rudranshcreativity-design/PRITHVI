import { usePrithvi } from '../../context/PrithviContext';
import { MetricBlock, ProvenanceText, SectionHeader } from '../layout/DataBadge';

const STATE_COLOR: Record<string, string> = {
  NORMAL: 'text-emerald-400',
  DEGRADED: 'text-amber-400',
  'FAULT DETECTED': 'text-rose-400',
  'RECOVERY ATTEMPT': 'text-sky-400',
  'VERIFIED RECOVERY': 'text-teal-300',
  'RECOVERY FAILED': 'text-rose-500',
};

export function SelfHealingView() {
  const {
    services,
    recoveryTasks,
    injectServiceFault,
    triggerServiceRecovery,
    approveRecoveryTask,
  } = usePrithvi();

  const healthyCount = services.filter((s) => s.state === 'NORMAL' || s.state === 'VERIFIED RECOVERY').length;
  const totalFaults = services.reduce((a, s) => a + s.faultsDetected, 0);
  const avgSuccess = Math.round(
    services.reduce((a, s) => a + s.recoverySuccessRate, 0) / Math.max(1, services.length)
  );
  const totalCostInr = recoveryTasks.reduce((a, t) => a + t.estimatedCostInr, 0);

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Self-Healing & Infrastructure Regeneration"
        subtitle="Automated Level-1 digital recovery paired with human-authorized Level-2 infrastructure restoration."
        provenance="SIMULATED"
      />

      {/* State machine legend */}
      <div className="prithvi-panel rounded-xl px-4 py-3 text-xs font-mono text-slate-200 flex flex-wrap items-center gap-x-2 gap-y-1">
        <span className="text-emerald-400">NORMAL</span>
        <span className="text-slate-600">→</span>
        <span className="text-amber-400">DEGRADED</span>
        <span className="text-slate-600">→</span>
        <span className="text-rose-400">FAULT DETECTED</span>
        <span className="text-slate-600">→</span>
        <span className="text-sky-400">RECOVERY ATTEMPT</span>
        <span className="text-slate-600">→</span>
        <span className="text-teal-300">VERIFIED RECOVERY</span>
        <span className="text-slate-600">→</span>
        <span className="text-emerald-400">NORMAL</span>
      </div>

      {/* Reliability Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <MetricBlock
          label="Healthy Digital Services"
          value={`${healthyCount}/${services.length}`}
          tone={healthyCount === services.length ? 'safe' : 'warn'}
          delta="Level 1 automated software watchdog"
        />
        <MetricBlock
          label="Total Faults Recorded"
          value={totalFaults}
          tone={totalFaults > 5 ? 'warn' : 'accent'}
          delta="Capped retry & backoff active"
        />
        <MetricBlock
          label="Recovery Success Rate"
          value={`${avgSuccess}%`}
          tone="safe"
          delta="MTTD ~12s · MTTR ~18s (demo)"
        />
        <MetricBlock
          label="Planned Infra Recovery Cost"
          value={`₹${(totalCostInr / 100000).toFixed(1)}L`}
          tone="warn"
          delta="Illustrative restoration estimates"
        />
      </div>

      {/* Level 1: Software Self-Healing Control Centre */}
      <div className="prithvi-panel rounded-xl overflow-x-auto">
        <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-white">Level 1: Digital Platform Self-Healing</h2>
            <p className="text-xs text-slate-300/80">Inject a simulated timeout or heartbeat drop to verify automated containment and replay.</p>
          </div>
          <span className="text-[11px] font-mono text-emerald-300">Safe Automation</span>
        </div>
        <table className="w-full text-xs text-left">
          <thead className="prithvi-panel-head">
            <tr>
              <th className="py-2.5 px-4 font-medium">Service</th>
              <th className="py-2.5 px-4 font-medium">State</th>
              <th className="py-2.5 px-4 font-medium text-right">Faults / Retries</th>
              <th className="py-2.5 px-4 font-medium text-right">Downtime</th>
              <th className="py-2.5 px-4 font-medium">Last Event</th>
              <th className="py-2.5 px-4 font-medium text-right">Controls</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/10">
            {services.map((s) => (
              <tr key={s.id}>
                <td className="py-3 px-4">
                  <div className="font-medium text-slate-100">{s.name}</div>
                  <div className="text-[11px] text-slate-400">{s.layer} · retry limit {s.retryLimit}</div>
                </td>
                <td className="py-3 px-4 font-mono font-medium whitespace-nowrap">
                  <span className={STATE_COLOR[s.state] || 'text-slate-300'}>{s.state}</span>
                </td>
                <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-300">
                  {s.faultsDetected} / {s.recoveryAttempts}
                </td>
                <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-400">{s.downtimeSec}s</td>
                <td className="py-3 px-4 text-slate-300 max-w-[260px]">{s.lastAction}</td>
                <td className="py-3 px-4 text-right whitespace-nowrap space-x-1.5">
                  <button
                    type="button"
                    onClick={() => injectServiceFault(s.id)}
                    className="px-2.5 py-1 rounded border border-rose-500/40 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20 text-[11px] font-medium"
                  >
                    Inject Fault
                  </button>
                  <button
                    type="button"
                    onClick={() => triggerServiceRecovery(s.id)}
                    className="px-2.5 py-1 rounded border border-emerald-500/40 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20 text-[11px] font-medium"
                  >
                    Run Recovery
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Level 2: Physical Infrastructure Regeneration */}
      <div className="prithvi-panel rounded-xl overflow-x-auto">
        <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-white">Level 2: Infrastructure Regeneration Intelligence</h2>
            <p className="text-xs text-slate-300/80">
              PRITHVI recommends and prioritizes repairs; human authority approval is strictly required before physical action.
            </p>
          </div>
          <ProvenanceText label="PLANNED" />
        </div>
        <table className="w-full text-xs text-left">
          <thead className="prithvi-panel-head">
            <tr>
              <th className="py-2.5 px-4 font-medium">Asset</th>
              <th className="py-2.5 px-4 font-medium">Damage</th>
              <th className="py-2.5 px-4 font-medium text-right">Priority</th>
              <th className="py-2.5 px-4 font-medium text-right">Est. Cost</th>
              <th className="py-2.5 px-4 font-medium">Progress</th>
              <th className="py-2.5 px-4 font-medium">Approval</th>
              <th className="py-2.5 px-4 font-medium text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/10">
            {recoveryTasks.map((t) => (
              <tr key={t.id} className="align-top">
                <td className="py-3 px-4">
                  <div className="font-medium text-slate-100">{t.assetName}</div>
                  <div className="text-[11px] text-slate-300/80 mt-0.5 max-w-[260px]">{t.recommendedAction}</div>
                </td>
                <td className="py-3 px-4">
                  <span className={t.damageLevel === 'Critical' ? 'text-rose-400' : t.damageLevel === 'Severe' ? 'text-amber-300' : 'text-slate-200'}>
                    {t.damageLevel}
                  </span>
                </td>
                <td className="py-3 px-4 text-right font-mono tabular-nums text-sky-300">{t.priorityScore}</td>
                <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-200">
                  ₹{t.estimatedCostInr.toLocaleString('en-IN')}
                </td>
                <td className="py-3 px-4 min-w-[110px]">
                  <div className="font-mono text-[11px] text-slate-200 mb-1">{t.restorationProgress}%</div>
                  <div className="h-1.5 bg-white/10 rounded-full overflow-hidden">
                    <div className="h-full bg-emerald-400 rounded-full" style={{ width: `${t.restorationProgress}%` }} />
                  </div>
                </td>
                <td className="py-3 px-4 whitespace-nowrap text-slate-300">
                  {t.approvalStatus}
                  {t.approvedBy && <div className="text-[10px] text-slate-500">{t.approvedBy}</div>}
                </td>
                <td className="py-3 px-4 text-right whitespace-nowrap">
                  {t.approvalStatus === 'Pending Review' && (
                    <button
                      type="button"
                      onClick={() => approveRecoveryTask(t.id, 'Approved')}
                      className="px-2.5 py-1 rounded bg-sky-600 hover:bg-sky-500 text-white text-[11px] font-medium"
                    >
                      Approve Plan
                    </button>
                  )}
                  {t.approvalStatus === 'Approved' && (
                    <button
                      type="button"
                      onClick={() => approveRecoveryTask(t.id, 'In Progress')}
                      className="px-2.5 py-1 rounded border border-sky-500/40 bg-sky-500/15 text-sky-200 text-[11px] font-medium"
                    >
                      Start Work
                    </button>
                  )}
                  {t.approvalStatus === 'In Progress' && (
                    <button
                      type="button"
                      onClick={() => approveRecoveryTask(t.id, 'Completed')}
                      className="px-2.5 py-1 rounded border border-emerald-500/40 bg-emerald-500/15 text-emerald-200 text-[11px] font-medium"
                    >
                      Mark Verified
                    </button>
                  )}
                  {t.approvalStatus === 'Completed' && (
                    <span className="text-[11px] text-emerald-400">● Verified</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
