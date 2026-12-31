import { useMemo, useState, type FormEvent } from 'react';
import {
  AlertOctagon,
  CheckCircle2,
  Compass,
  Gauge,
  MapPin,
  MessageSquare,
  PhoneCall,
  Radio,
  ShieldAlert,
  Siren,
  Zap,
} from 'lucide-react';
import { usePrithvi } from '../../context/PrithviContext';
import {
  deriveThresholdFromDomain,
  THRESHOLD_CONFIG,
} from '../../lib/emergency/thresholdEngine';
import type { SosSource } from '../../lib/emergency/sosLogic';

const HAZARD_TYPES = [
  'Flood',
  'Cyclone / Storm',
  'Heavy Rainfall',
  'Heatwave',
  'Fire Incident',
  'Landslide',
  'Gas / Chemical Leak',
  'Medical Emergency',
];

function sourceBadge(source: SosSource) {
  if (source === 'i_am_lost') {
    return {
      label: 'I AM LOST',
      cls: 'bg-amber-500/20 border-amber-400/50 text-amber-200',
    };
  }
  if (source === 'auto_threshold') {
    return {
      label: 'AUTO THRESHOLD',
      cls: 'bg-purple-500/20 border-purple-400/50 text-purple-200',
    };
  }
  return {
    label: 'ONE-STEP SOS',
    cls: 'bg-rose-500/25 border-rose-400/50 text-rose-200',
  };
}

export function CommandSosPanel() {
  const {
    sosRecords,
    updateSosStatus,
    broadcastEmergencyToCitizens,
    triggerAutoThresholdAlert,
    hazards,
    sensors,
    user,
    accountProfile,
    familyContacts,
  } = usePrithvi();

  const [broadcastOpen, setBroadcastOpen] = useState(false);
  const [hazardType, setHazardType] = useState('Flood');
  const [title, setTitle] = useState('Flood Alert — Move to Elevated Ground');
  const [message, setMessage] = useState(
    'Floodwater is rising in low-lying roads near your area. Please move to higher ground or the nearest safe shelter.'
  );
  const [placeName, setPlaceName] = useState('Cuttack, Odisha');
  const [sendSms, setSendSms] = useState(true);
  const [placeCall, setPlaceCall] = useState(true);
  const [sending, setSending] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [lastSmsText, setLastSmsText] = useState('');
  const [carrierNote, setCarrierNote] = useState('');

  const threshold = useMemo(
    () => deriveThresholdFromDomain(hazards, sensors),
    [hazards, sensors]
  );

  const activeItems = sosRecords.filter(
    (s) => s.status === 'Active' || s.status === 'Acknowledged' || s.status === 'Dispatched'
  );

  const handleBroadcast = async (e: FormEvent) => {
    e.preventDefault();
    if (title.trim().length < 3 || message.trim().length < 5) {
      setFeedback('Enter a clear title and emergency message.');
      return;
    }
    setSending(true);
    setFeedback('');
    const res = await broadcastEmergencyToCitizens({
      title: `[${hazardType}] ${title.trim()}`,
      message: message.trim(),
      placeName: placeName.trim() || 'All Monitored Zones',
      severity: 'Critical',
      issuedBy: accountProfile?.organization || user?.displayName || 'Government Command Centre',
      helpline: '112 / 108 / 1070',
      hazardType,
      sendSms,
      placeCall,
      source: 'manual_command_override',
      actionSteps: [
        `Manual Command Centre Override issued for ${hazardType}.`,
        'Move immediately to elevated shelter or safe indoor upper floor.',
        'Call 112 (Emergency) or 108 (Ambulance) if anyone is trapped or injured.',
      ],
      simulateCall: placeCall,
    });
    setSending(false);
    if (!res.ok) {
      setFeedback(res.error || 'Could not send broadcast.');
    } else {
      setBroadcastOpen(false);
      setLastSmsText(
        sendSms
          ? `PRITHVI ${hazardType.toUpperCase()} ALERT (${placeName}): ${title.trim()}. ${message.trim()} Helpline: 112/108.`
          : ''
      );
      setCarrierNote(
        res.carrierNote ||
          'Direct carrier SMS/PSTN calls require linking an external SMS/voice provider (e.g. Twilio/MSG91).'
      );
      setFeedback(
        `Command override alert sent (${[
          'In-App Push',
          placeCall ? 'Incoming Call Overlay' : null,
          sendSms ? 'SMS Handoff Ready' : null,
        ]
          .filter(Boolean)
          .join(' · ')}).`
      );
    }
  };

  const handleSimulateAutoBreach = async () => {
    setFeedback('');
    await triggerAutoThresholdAlert({
      placeName: placeName.trim() || 'Cuttack, Odisha',
      lat: 20.464,
      lng: 85.88,
      title: 'Severe Flood & High Casualty Risk',
      message:
        'Automated model threshold breached! Water levels and casualty exposure exceeded critical limits. Dual alert & call triggered for BOTH Command Centre and Citizens.',
      reasons: [
        `Severity index simulated at 91/100 (>= ${THRESHOLD_CONFIG.AUTO_SEVERITY_MIN})`,
        `Casualty risk index simulated at 86/100 (>= ${THRESHOLD_CONFIG.AUTO_CASUALTY_RISK_MIN})`,
      ],
      severityScore: 91,
      casualtyRiskScore: 86,
    });
  };

  const smsBroadcastHref = lastSmsText
    ? `sms:${familyContacts.map((c) => c.phone).join(',')}?body=${encodeURIComponent(lastSmsText)}`
    : '';

  return (
    <section
      className={`prithvi-panel rounded-xl p-4 sm:p-5 space-y-3.5 border ${
        activeItems.length > 0 ? 'border-rose-500/60 bg-rose-950/25' : 'border-white/14'
      }`}
      aria-label="Live Citizen SOS, Threshold Engine, and Command Override Broadcast Console"
    >
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            className={`w-9 h-9 rounded-lg flex items-center justify-center border shrink-0 ${
              activeItems.length > 0
                ? 'bg-rose-600 text-white border-rose-300 animate-pulse'
                : 'bg-sky-500/15 text-sky-300 border-sky-400/35'
            }`}
          >
            {activeItems.length > 0 ? <Siren className="w-4 h-4" /> : <Radio className="w-4 h-4" />}
          </div>
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-white">
              {activeItems.length > 0
                ? `${activeItems.length} Active Emergency Dispatch${activeItems.length > 1 ? 'es' : ''} (SOS / Lost / Auto)`
                : 'Threshold Engine, Citizen SOS & Command Override'}
            </h2>
            <p className="text-[11px] text-slate-300/85 truncate">
              Separate from Community Citizen Reports · Auto-alerts both Command &amp; Citizens above threshold, or override manually below threshold.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleSimulateAutoBreach}
            data-testid="test-auto-threshold-btn"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-purple-600/25 hover:bg-purple-600/38 border border-purple-400/50 text-purple-100 text-xs font-semibold whitespace-nowrap transition-colors"
          >
            <Zap className="w-3.5 h-3.5" />
            Test Auto Breach
          </button>
          <button
            type="button"
            onClick={() => setBroadcastOpen((o) => !o)}
            data-testid="toggle-manual-override-btn"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold whitespace-nowrap transition-colors"
          >
            <ShieldAlert className="w-3.5 h-3.5" />
            {broadcastOpen ? 'Close Override' : 'Manual SOS Override'}
          </button>
        </div>
      </div>

      {/* Live Threshold Evaluation Strip */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 rounded-xl bg-black/35 border border-white/10 p-3 text-xs">
        <div className="md:col-span-4 flex items-center gap-2.5">
          <Gauge className={`w-5 h-5 shrink-0 ${threshold.autoTriggerMet ? 'text-rose-400' : 'text-amber-300'}`} />
          <div className="min-w-0">
            <div className="text-[10px] uppercase tracking-wide text-slate-400">Dual Threshold Status</div>
            <div className={`font-bold truncate ${threshold.autoTriggerMet ? 'text-rose-300' : 'text-amber-200'}`}>
              {threshold.autoTriggerMet
                ? 'BREACHED — Auto Dual Call Active'
                : threshold.recommendedMode === 'manual_command_option'
                  ? 'Below Auto Limit — Manual Override Ready'
                  : 'Monitoring Normal Conditions'}
            </div>
          </div>
        </div>

        <div className="md:col-span-4 space-y-1">
          <div className="flex justify-between text-[10px] text-slate-300">
            <span>Severity Score</span>
            <span className="font-mono">{threshold.severityScore} / {THRESHOLD_CONFIG.AUTO_SEVERITY_MIN} auto</span>
          </div>
          <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
            <div
              className={`h-full rounded-full ${threshold.severityScore >= THRESHOLD_CONFIG.AUTO_SEVERITY_MIN ? 'bg-rose-500' : 'bg-amber-400'}`}
              style={{ width: `${threshold.severityScore}%` }}
            />
          </div>
        </div>

        <div className="md:col-span-4 space-y-1">
          <div className="flex justify-between text-[10px] text-slate-300">
            <span>Casualty Risk Score</span>
            <span className="font-mono">{threshold.casualtyRiskScore} / {THRESHOLD_CONFIG.AUTO_CASUALTY_RISK_MIN} auto</span>
          </div>
          <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
            <div
              className={`h-full rounded-full ${threshold.casualtyRiskScore >= THRESHOLD_CONFIG.AUTO_CASUALTY_RISK_MIN ? 'bg-rose-500' : 'bg-sky-400'}`}
              style={{ width: `${threshold.casualtyRiskScore}%` }}
            />
          </div>
        </div>
      </div>

      {feedback && (
        <div className="text-[11px] text-emerald-200 bg-emerald-500/12 border border-emerald-500/30 rounded-lg px-3 py-2 space-y-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              {feedback}
            </span>
            {smsBroadcastHref && (
              <a
                href={smsBroadcastHref}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-600/30 border border-emerald-400/50 text-emerald-100 font-semibold"
              >
                <MessageSquare className="w-3 h-3" />
                Open SMS App
              </a>
            )}
          </div>
          {carrierNote && <div className="text-[10px] text-emerald-100/75">{carrierNote}</div>}
        </div>
      )}

      {/* Manual Below-Threshold Command Override Form */}
      {broadcastOpen && (
        <form
          onSubmit={handleBroadcast}
          data-testid="manual-override-form"
          className="rounded-xl bg-black/45 border border-rose-500/35 p-3.5 space-y-3 text-xs"
        >
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-rose-200">
            <AlertOctagon className="w-4 h-4 shrink-0" />
            Manual Command Centre Override (use when below auto threshold but public attention is needed)
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
            <select
              value={hazardType}
              onChange={(e) => setHazardType(e.target.value)}
              aria-label="Hazard type"
              className="bg-[#090F1E] border border-white/15 rounded-lg px-3 py-2 text-slate-100 focus:outline-none focus:border-rose-400"
            >
              {HAZARD_TYPES.map((ht) => (
                <option key={ht} value={ht}>
                  {ht}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Emergency alert headline"
              aria-label="Emergency broadcast headline"
              className="bg-black/40 border border-white/15 rounded-lg px-3 py-2 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-rose-400"
            />
            <input
              type="text"
              value={placeName}
              onChange={(e) => setPlaceName(e.target.value)}
              placeholder="Affected city or area"
              aria-label="Affected city or area"
              className="bg-black/40 border border-white/15 rounded-lg px-3 py-2 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-rose-400"
            />
          </div>
          <textarea
            rows={2}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Clear instruction pushed to citizen SMS handoff, notification & incoming call..."
            aria-label="Emergency broadcast message"
            className="w-full bg-black/40 border border-white/15 rounded-lg px-3 py-2 text-slate-100 placeholder:text-slate-500 resize-none focus:outline-none focus:border-rose-400"
          />

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-4 text-[11px] text-slate-200">
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={sendSms}
                  onChange={(e) => setSendSms(e.target.checked)}
                  className="accent-emerald-500"
                />
                SMS Notification
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={placeCall}
                  onChange={(e) => setPlaceCall(e.target.checked)}
                  className="accent-rose-500"
                />
                Incoming Phone Call Overlay
              </label>
            </div>

            <button
              type="submit"
              disabled={sending}
              className="w-full sm:w-auto px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-semibold disabled:opacity-60"
            >
              {sending ? 'Sending...' : 'Send Override SOS Notification & Call'}
            </button>
          </div>
          <p className="text-[10px] text-slate-400">
            Note: In-app push alerts, browser notifications &amp; call overlays fire live across connected sessions. Carrier-network SMS/PSTN voice calls require connecting an external provider (e.g. Twilio / MSG91).
          </p>
        </form>
      )}

      {/* Active Emergency Dispatches (Strictly Separate from Citizen Reports!) */}
      {activeItems.length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 pt-1">
          {activeItems.map((rec) => {
            const badge = sourceBadge(rec.source);
            return (
              <div
                key={rec.id}
                className={`rounded-xl bg-black/45 border p-3.5 space-y-2 text-xs ${
                  rec.source === 'i_am_lost'
                    ? 'border-amber-400/50'
                    : rec.source === 'auto_threshold'
                      ? 'border-purple-400/50'
                      : 'border-rose-500/45'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-bold text-white flex flex-wrap items-center gap-1.5">
                      <span className="font-mono text-rose-300">{rec.id}</span>
                      <span className={`px-1.5 py-0.5 rounded border text-[9px] font-bold inline-flex items-center gap-1 ${badge.cls}`}>
                        {rec.source === 'i_am_lost' && <Compass className="w-2.5 h-2.5" />}
                        {badge.label}
                      </span>
                      <span className="truncate">{rec.citizenName}</span>
                    </div>
                    <div className="text-[11px] text-slate-300 mt-0.5 flex items-center gap-1">
                      <MapPin className="w-3 h-3 text-rose-400 shrink-0" />
                      <span className="truncate">
                        {rec.placeName} ({rec.lat.toFixed(4)}°N, {rec.lng.toFixed(4)}°E)
                      </span>
                    </div>
                  </div>
                  <span className="px-2 py-0.5 rounded bg-white/10 border border-white/20 text-slate-100 text-[10px] font-semibold shrink-0">
                    {rec.status}
                  </span>
                </div>

                <p className="text-[11px] text-slate-200">{rec.situation}</p>
                <div className="text-[10px] text-slate-400">
                  Notified: {rec.notifiedTargets.slice(0, 4).join(' · ')}
                </div>

                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  {rec.citizenPhone && (
                    <a
                      href={`tel:${rec.citizenPhone}`}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600/25 border border-emerald-400/40 text-emerald-200 text-[11px] font-medium"
                    >
                      <PhoneCall className="w-3 h-3" />
                      Call Citizen
                    </a>
                  )}
                  {rec.status === 'Active' && (
                    <button
                      type="button"
                      onClick={() => updateSosStatus(rec.id, 'Acknowledged')}
                      className="px-2.5 py-1 rounded-lg bg-amber-500/20 border border-amber-400/45 text-amber-200 text-[11px] font-medium hover:bg-amber-500/30"
                    >
                      Acknowledge
                    </button>
                  )}
                  {(rec.status === 'Active' || rec.status === 'Acknowledged') && (
                    <button
                      type="button"
                      onClick={() => updateSosStatus(rec.id, 'Dispatched')}
                      className="px-2.5 py-1 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-[11px] font-medium"
                    >
                      Dispatch Team
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => updateSosStatus(rec.id, 'Resolved')}
                    className="px-2.5 py-1 rounded-lg bg-emerald-600/25 border border-emerald-400/40 text-emerald-200 text-[11px] font-medium hover:bg-emerald-600/40"
                  >
                    Mark Resolved
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
