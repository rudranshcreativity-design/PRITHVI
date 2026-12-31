import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  BellRing,
  CheckCircle2,
  PhoneCall,
  PhoneOff,
  Siren,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { usePrithvi } from '../../context/PrithviContext';
import {
  startEmergencyRingtone,
  stopEmergencyRingtone,
} from '../../lib/emergency/emergencyAudio';

export function EmergencyCallOverlay() {
  const {
    incomingEmergency,
    dismissIncomingEmergency,
    triggerOneStepSos,
  } = usePrithvi();

  const [answered, setAnswered] = useState(false);
  const [muted, setMuted] = useState(false);

  useEffect(() => {
    setAnswered(false);
    setMuted(false);
    if (!incomingEmergency) {
      stopEmergencyRingtone();
      return;
    }
    if (incomingEmergency.simulateCall) {
      const stop = startEmergencyRingtone();
      return () => stop();
    }
    return undefined;
  }, [incomingEmergency]);

  useEffect(() => {
    if (!incomingEmergency) return;
    if (muted || answered) {
      stopEmergencyRingtone();
    }
  }, [muted, answered, incomingEmergency]);

  if (!incomingEmergency) return null;

  const isCritical = incomingEmergency.severity === 'Critical';

  const handleClose = () => {
    stopEmergencyRingtone();
    dismissIncomingEmergency();
  };

  const handleFlipSos = async () => {
    stopEmergencyRingtone();
    dismissIncomingEmergency();
    await triggerOneStepSos({
      placeName: incomingEmergency.placeName,
      lat: incomingEmergency.lat,
      lng: incomingEmergency.lng,
      situation: `SOS after alert: ${incomingEmergency.title}`,
    });
  };

  return (
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-[#090306]/94 no-print"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="emergency-call-title"
      data-testid="emergency-call-overlay"
    >
      <div
        className={`w-full max-w-md rounded-3xl border shadow-2xl overflow-hidden animate-modal-reveal ${
          isCritical
            ? 'bg-gradient-to-b from-[#2b0912] via-[#13070e] to-[#080a12] border-rose-500/70 shadow-rose-900/50'
            : 'bg-gradient-to-b from-[#2a1c07] via-[#140f08] to-[#080a12] border-amber-400/70 shadow-amber-900/40'
        }`}
      >
        {/* Top live warning strip */}
        <div
          className={`px-5 py-2.5 flex items-center justify-between text-[11px] font-bold uppercase tracking-wider ${
            isCritical ? 'bg-rose-600 text-white' : 'bg-amber-500 text-slate-950'
          }`}
        >
          <span className="inline-flex items-center gap-1.5">
            <BellRing className="w-3.5 h-3.5" />
            {answered ? 'Emergency Instructions Active' : `Incoming Emergency Call · ${incomingEmergency.severity}`}
          </span>
          <button
            type="button"
            onClick={() => setMuted((m) => !m)}
            aria-label={muted ? 'Unmute alert ringtone' : 'Mute alert ringtone'}
            className="p-1 rounded-md bg-black/20 hover:bg-black/35"
          >
            {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
          </button>
        </div>

        <div className="p-6 text-center space-y-5">
          {/* Caller visual */}
          <div className="relative mx-auto w-20 h-20 flex items-center justify-center">
            {!answered && (
              <span
                className={`absolute -inset-2 rounded-full border-2 opacity-50 ${
                  isCritical ? 'border-rose-400/60 bg-rose-500/15' : 'border-amber-300/60 bg-amber-400/15'
                }`}
              />
            )}
            <div
              className={`relative w-20 h-20 rounded-full flex items-center justify-center border-2 ${
                isCritical
                  ? 'bg-rose-600/30 border-rose-300 text-rose-100'
                  : 'bg-amber-500/30 border-amber-200 text-amber-100'
              }`}
            >
              {answered ? <AlertTriangle className="w-9 h-9" /> : <PhoneCall className="w-9 h-9" />}
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="text-xs font-medium uppercase tracking-wide text-slate-300">
              {incomingEmergency.issuedBy} · {incomingEmergency.placeName}
            </div>
            <h2 id="emergency-call-title" className="text-xl font-bold text-white leading-snug">
              {incomingEmergency.title}
            </h2>
            <p className="text-xs sm:text-sm text-slate-200/90 leading-relaxed">
              {incomingEmergency.message}
            </p>
          </div>

          {answered ? (
            <div className="text-left rounded-2xl bg-black/40 border border-white/12 p-4 space-y-2">
              <div className="text-[11px] font-semibold uppercase tracking-wide text-amber-300">
                Immediate Safety Steps
              </div>
              <ul className="space-y-1.5 text-xs text-slate-100">
                {incomingEmergency.actionSteps.map((step, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                    <span>{step}</span>
                  </li>
                ))}
              </ul>
              <div className="pt-2 flex flex-wrap gap-2">
                <a
                  href="tel:112"
                  className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold"
                >
                  <PhoneCall className="w-4 h-4" />
                  Call 112
                </a>
                <button
                  type="button"
                  onClick={handleFlipSos}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold"
                >
                  <Siren className="w-4 h-4" />
                  Send SOS
                </button>
              </div>
              <button
                type="button"
                onClick={handleClose}
                className="w-full mt-1 py-2 rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 text-xs text-slate-200 font-medium"
              >
                Acknowledge &amp; Return to Portal
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-2.5 pt-2">
              <button
                type="button"
                onClick={handleClose}
                className="flex flex-col items-center gap-1.5 py-3 px-2 rounded-2xl bg-white/10 hover:bg-white/18 border border-white/15 text-slate-100 text-[11px] font-semibold"
              >
                <span className="w-10 h-10 rounded-full bg-slate-700/80 flex items-center justify-center">
                  <PhoneOff className="w-4 h-4" />
                </span>
                Dismiss
              </button>

              <button
                type="button"
                onClick={() => setAnswered(true)}
                className="flex flex-col items-center gap-1.5 py-3 px-2 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold shadow-lg shadow-emerald-900/40"
              >
                <span className="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center">
                  <PhoneCall className="w-4 h-4" />
                </span>
                Answer Alert
              </button>

              <button
                type="button"
                onClick={handleFlipSos}
                className="flex flex-col items-center gap-1.5 py-3 px-2 rounded-2xl bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-bold shadow-lg shadow-rose-900/40"
              >
                <span className="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center">
                  <Siren className="w-4 h-4" />
                </span>
                Trigger SOS
              </button>
            </div>
          )}

          <div className="text-[10px] text-slate-400">
            Simulated priority emergency alert call inside PRITHVI · Helpline: {incomingEmergency.helpline}
          </div>
        </div>
      </div>
    </div>
  );
}
