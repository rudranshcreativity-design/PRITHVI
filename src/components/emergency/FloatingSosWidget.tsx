import { useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  Compass,
  ExternalLink,
  HeartPulse,
  MapPin,
  MessageSquare,
  PhoneCall,
  Plus,
  ShieldAlert,
  Siren,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { usePrithvi } from '../../context/PrithviContext';
import {
  buildEmergencySmsUrl,
  EMERGENCY_AGENCIES,
  validateFamilyContact,
} from '../../lib/emergency/sosLogic';

interface FloatingSosWidgetProps {
  currentPlaceName?: string;
  currentLat?: number;
  currentLng?: number;
}

export function FloatingSosWidget({
  currentPlaceName,
  currentLat,
  currentLng,
}: FloatingSosWidgetProps) {
  const {
    portalMode,
    accountProfile,
    user,
    familyContacts,
    addFamilyContact,
    removeFamilyContact,
    activeSos,
    lastAutoDispatch,
    triggerOneStepSos,
    cancelActiveSos,
    sosPanelOpen,
    setSosPanelOpen,
    setLostModeOpen,
    pushToast,
  } = usePrithvi();

  const [showAddFamily, setShowAddFamily] = useState(false);
  const [famName, setFamName] = useState('');
  const [famPhone, setFamPhone] = useState('');
  const [famRel, setFamRel] = useState('Family');
  const [famError, setFamError] = useState('');
  const [busy, setBusy] = useState(false);
  const [pipNote, setPipNote] = useState('');

  const resolvedPlace = currentPlaceName || accountProfile?.locality || 'Cuttack, Odisha';
  const resolvedLat = currentLat ?? 20.464;
  const resolvedLng = currentLng ?? 85.88;

  // Single-step instant SOS switch handler: zero intermediate forms or confirmation popups
  const handleOneStepSwitch = async () => {
    if (activeSos) {
      await cancelActiveSos();
      return;
    }
    setBusy(true);
    try {
      await triggerOneStepSos({
        placeName: resolvedPlace,
        lat: resolvedLat,
        lng: resolvedLng,
        situation: 'One-Step Emergency SOS Activated',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleAddContact = (e: FormEvent) => {
    e.preventDefault();
    const res = validateFamilyContact(famName, famPhone, famRel);
    if (!res.ok || !res.contact) {
      setFamError(res.error || 'Please check the contact details.');
      return;
    }
    setFamError('');
    addFamilyContact(res.contact);
    setFamName('');
    setFamPhone('');
    setFamRel('Family');
    setShowAddFamily(false);
  };

  // Optional floating mini-window over other tabs/apps using Document Picture-in-Picture (where browser allows)
  const handlePopOutFloatingSos = async () => {
    setPipNote('');
    const pipApi = (window as unknown as {
      documentPictureInPicture?: {
        requestWindow: (opts: { width: number; height: number }) => Promise<Window>;
      };
    }).documentPictureInPicture;

    if (!pipApi) {
      setPipNote(
        'Pop-out floating window requires Chrome/Edge desktop outside an iframe. On phones, use "Add to Home Screen" for the 1-tap SOS shortcut.'
      );
      return;
    }

    try {
      const pipWin = await pipApi.requestWindow({ width: 290, height: 260 });
      pipWin.document.title = 'PRITHVI Quick SOS';
      pipWin.document.body.style.cssText =
        'margin:0;background:#090d16;color:#fff;font-family:system-ui,sans-serif;display:flex;flex-direction:column;gap:10px;padding:14px;box-sizing:border-box;';
      const title = pipWin.document.createElement('div');
      title.textContent = 'PRITHVI Quick SOS (Always On Top)';
      title.style.cssText = 'font-size:12px;font-weight:700;color:#fda4af;letter-spacing:0.04em;';
      const btn = pipWin.document.createElement('button');
      btn.textContent = activeSos ? 'SOS ACTIVE — TAP TO STOP' : 'ACTIVATE SOS NOW';
      btn.style.cssText =
        'width:100%;padding:16px 12px;border:none;border-radius:12px;background:#e11d48;color:#fff;font-size:14px;font-weight:800;cursor:pointer;';
      btn.onclick = () => {
        void handleOneStepSwitch();
        btn.textContent = 'SOS SENT TO GOV & CONTACTS';
        btn.style.background = '#9f1239';
      };
      const callRow = pipWin.document.createElement('div');
      callRow.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:8px;';
      const mkCall = (num: string, label: string, bg: string) => {
        const a = pipWin.document.createElement('a');
        a.href = `tel:${num}`;
        a.textContent = label;
        a.style.cssText = `text-align:center;text-decoration:none;padding:10px 6px;border-radius:10px;background:${bg};color:#fff;font-size:12px;font-weight:700;`;
        return a;
      };
      callRow.append(mkCall('112', 'Call 112', '#be123c'), mkCall('108', 'Ambulance 108', '#0284c7'));
      const sub = pipWin.document.createElement('div');
      sub.textContent = `${resolvedPlace} · Police 100 · Fire 101`;
      sub.style.cssText = 'font-size:11px;color:#94a3b8;text-align:center;';
      pipWin.document.body.append(title, btn, callRow, sub);
      pushToast('Floating SOS mini-window opened.', 'success');
    } catch {
      setPipNote(
        'This preview blocked pop-out windows. The in-app floating SOS switch stays pinned across every screen.'
      );
    }
  };

  const smsAllUrl = buildEmergencySmsUrl({
    phones: [...familyContacts.map((c) => c.phone), '112'],
    citizenName: accountProfile?.fullName || user?.displayName || 'Citizen User',
    placeName: resolvedPlace,
    lat: resolvedLat,
    lng: resolvedLng,
    situation: activeSos?.situation || 'Immediate Emergency SOS',
  });

  const dockPositionClass =
    portalMode === 'citizen'
      ? 'bottom-20 md:bottom-5 left-4'
      : portalMode === 'command_centre'
        ? 'bottom-5 left-4 lg:left-[272px]'
        : 'bottom-5 left-4';

  return (
    <>
      {/* Always-on-top Floating SOS Switch (hidden on Login where it sits above the PRITHVI login card) */}
      {portalMode !== 'login' && (
        <div className={`fixed z-[70] flex items-center gap-2 no-print ${dockPositionClass}`}>
          <button
            type="button"
            onClick={handleOneStepSwitch}
            disabled={busy}
            aria-pressed={Boolean(activeSos)}
            aria-label={activeSos ? 'Active SOS — tap to stand down' : 'One-step Emergency SOS switch'}
            data-testid="floating-sos-switch"
            className={`group inline-flex items-center gap-2.5 pl-2.5 pr-4 py-2 rounded-full border text-xs font-bold shadow-[0_10px_30px_rgba(225,29,72,0.5)] transition-transform active:scale-95 ${
              activeSos
                ? 'bg-rose-700 border-rose-200 text-white animate-pulse'
                : 'bg-rose-600 hover:bg-rose-500 border-rose-300/60 text-white hover:scale-[1.03]'
            }`}
          >
            <span className="w-7 h-7 rounded-full bg-white/20 flex items-center justify-center shrink-0">
              <Siren className="w-4 h-4" />
            </span>
            <span className="flex flex-col items-start leading-none">
              <span>{activeSos ? 'SOS ACTIVE' : 'ONE-TAP SOS'}</span>
              <span className="text-[9px] font-medium text-rose-100/90 mt-0.5">
                {activeSos ? 'Tap to cancel' : '1-Switch Alert'}
              </span>
            </span>
          </button>

          {!sosPanelOpen && (
            <button
              type="button"
              onClick={() => setSosPanelOpen(true)}
              aria-label="Open SOS dispatch panel and family contacts"
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2.5 rounded-full bg-[#090E1C]/90 border border-rose-500/40 text-rose-200 hover:text-white hover:bg-[#111827] text-[11px] font-semibold shadow-lg transition-colors"
            >
              <Users className="w-3.5 h-3.5" />
              <span>SOS Panel</span>
            </button>
          )}
        </div>
      )}

      {/* Slide-up Instant Dispatch Panel */}
      {sosPanelOpen && (
        <div
          className="fixed inset-0 z-[95] flex items-end sm:items-center justify-center p-3 sm:p-5 bg-black/78 no-print"
          role="dialog"
          aria-modal="true"
          aria-label="One-Step Emergency SOS Dispatch"
        >
          <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl bg-[#0B1020] border border-rose-500/50 shadow-[0_24px_70px_rgba(225,29,72,0.3)] p-5 space-y-4 animate-modal-reveal">
            <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-3">
              <div className="flex items-start gap-2.5">
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center border shrink-0 ${
                    activeSos
                      ? 'bg-rose-600 text-white border-rose-300 animate-pulse'
                      : 'bg-rose-500/20 text-rose-300 border-rose-500/40'
                  }`}
                >
                  <ShieldAlert className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-white leading-tight">
                    {activeSos ? 'SOS Active — Help Dispatch Opened' : 'One-Step Emergency SOS'}
                  </h2>
                  <div className="text-[11px] text-slate-300 mt-0.5 flex items-center gap-1.5">
                    <MapPin className="w-3 h-3 text-rose-400 shrink-0" />
                    <span className="truncate">
                      {resolvedPlace} · {resolvedLat.toFixed(4)}°N, {resolvedLng.toFixed(4)}°E
                    </span>
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSosPanelOpen(false)}
                aria-label="Close SOS panel"
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Single Master Switch */}
            <div className="rounded-xl p-3.5 bg-rose-500/12 border border-rose-500/35 flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-xs font-bold text-rose-100">
                  {activeSos
                    ? `Alert ${activeSos.id} sent to Gov Command Centre`
                    : 'Single Switch: Notify Gov + Police + Hospital + Family'}
                </div>
                <div className="text-[11px] text-rose-200/80 mt-0.5">
                  {activeSos
                    ? `Status: ${activeSos.status} · ${activeSos.notifiedTargets.length} channels alerted`
                    : 'No login or multi-step form needed. Instant GPS alert.'}
                </div>
              </div>
              <button
                type="button"
                onClick={handleOneStepSwitch}
                disabled={busy}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition-colors shrink-0 ${
                  activeSos
                    ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                    : 'bg-rose-600 hover:bg-rose-500 text-white shadow-lg shadow-rose-900/40'
                }`}
              >
                {activeSos ? "I'm Safe / Stop SOS" : 'FLIP SOS ON'}
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                setSosPanelOpen(false);
                setLostModeOpen(true);
              }}
              className="w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/45 text-amber-100 text-xs font-semibold transition-colors"
            >
              <span className="inline-flex items-center gap-2">
                <Compass className="w-4 h-4 text-amber-300" />
                I Am Lost — Find Shortest Route Home
              </span>
              <span className="text-[10px] text-amber-200/80">Police + Family</span>
            </button>

            {activeSos && (
              <div
                data-testid="auto-dispatch-status"
                className="rounded-xl p-3 bg-emerald-500/10 border border-emerald-500/40 text-[11px] text-emerald-100 space-y-2"
              >
                <div className="flex items-center gap-1.5 font-semibold text-emerald-200">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  Simultaneous Auto-Call &amp; Notification Dispatched
                </div>
                {lastAutoDispatch.length > 0 && (
                  <div className="space-y-1">
                    {lastAutoDispatch.map((ch) => (
                      <div
                        key={`${ch.target}-${ch.number}`}
                        className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-black/35 border border-emerald-500/20"
                      >
                        <div className="min-w-0">
                          <div className="font-semibold text-white truncate">{ch.target}</div>
                          <div className="text-[10px] text-emerald-200/80 truncate">{ch.mode}</div>
                        </div>
                        <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-200 shrink-0">
                          {ch.status === 'dialing' ? `DIALING ${ch.number}` : 'ALERTED'}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
                <p className="text-[10px] text-emerald-100/75 leading-snug">
                  Mobile browsers open the primary phone call automatically from your tap; multi-party silent carrier calls/SMS require connecting Twilio or MSG91 on the server.
                </p>
              </div>
            )}

            {/* Direct 1-tap Call Grid: Police, Hospital, Fire, Disaster, Unified 112 */}
            <div className="space-y-2">
              <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                Emergency Services (1-Tap Dial)
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {EMERGENCY_AGENCIES.map((agency) => (
                  <a
                    key={agency.id}
                    href={`tel:${agency.number}`}
                    className={`flex flex-col gap-0.5 p-2.5 rounded-xl border text-left transition-colors ${
                      agency.tone === 'rose'
                        ? 'bg-rose-600/25 border-rose-400/50 hover:bg-rose-600/35 text-rose-100'
                        : agency.tone === 'sky'
                          ? 'bg-sky-500/15 border-sky-400/40 hover:bg-sky-500/25 text-sky-100'
                          : agency.tone === 'indigo'
                            ? 'bg-indigo-500/15 border-indigo-400/40 hover:bg-indigo-500/25 text-indigo-100'
                            : 'bg-amber-500/15 border-amber-400/40 hover:bg-amber-500/25 text-amber-100'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1 text-xs font-bold">
                      <span>{agency.shortLabel}</span>
                      <PhoneCall className="w-3.5 h-3.5 shrink-0" />
                    </div>
                    <span className="text-[10px] opacity-80 leading-tight">{agency.role}</span>
                  </a>
                ))}
                <a
                  href={smsAllUrl}
                  className="flex flex-col gap-0.5 p-2.5 rounded-xl border bg-emerald-500/15 border-emerald-400/40 hover:bg-emerald-500/25 text-emerald-100 transition-colors"
                >
                  <div className="flex items-center justify-between gap-1 text-xs font-bold">
                    <span>SMS GPS Pin</span>
                    <MessageSquare className="w-3.5 h-3.5 shrink-0" />
                  </div>
                  <span className="text-[10px] opacity-80 leading-tight">Send location to all</span>
                </a>
              </div>
            </div>

            {/* Family Emergency Contacts */}
            <div className="space-y-2 pt-1 border-t border-white/10">
              <div className="flex items-center justify-between gap-2">
                <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400 flex items-center gap-1.5">
                  <HeartPulse className="w-3.5 h-3.5 text-rose-300" />
                  Family Emergency Contacts ({familyContacts.length})
                </div>
                <button
                  type="button"
                  onClick={() => setShowAddFamily((v) => !v)}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-sky-300 hover:text-sky-200"
                >
                  <Plus className="w-3.5 h-3.5" />
                  {showAddFamily ? 'Cancel' : 'Add Contact'}
                </button>
              </div>

              {showAddFamily && (
                <form onSubmit={handleAddContact} className="rounded-xl p-3 bg-black/40 border border-white/12 space-y-2 text-xs">
                  {famError && <div className="text-[11px] text-rose-300">{famError}</div>}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <input
                      type="text"
                      value={famName}
                      onChange={(e) => setFamName(e.target.value)}
                      placeholder="Name"
                      aria-label="Family contact name"
                      className="bg-black/40 border border-white/14 rounded-lg px-2.5 py-1.5 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
                    />
                    <input
                      type="tel"
                      value={famPhone}
                      onChange={(e) => setFamPhone(e.target.value)}
                      placeholder="Phone number"
                      aria-label="Family contact phone"
                      className="bg-black/40 border border-white/14 rounded-lg px-2.5 py-1.5 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
                    />
                    <input
                      type="text"
                      value={famRel}
                      onChange={(e) => setFamRel(e.target.value)}
                      placeholder="Relation"
                      aria-label="Relation"
                      className="bg-black/40 border border-white/14 rounded-lg px-2.5 py-1.5 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
                    />
                  </div>
                  <button
                    type="submit"
                    className="w-full py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-semibold"
                  >
                    Save Family Contact
                  </button>
                </form>
              )}

              {familyContacts.length === 0 ? (
                <p className="text-[11px] text-slate-400 bg-white/[0.03] rounded-lg px-3 py-2 border border-white/8">
                  Add family members so one-tap SOS can call or text them your GPS pin immediately.
                </p>
              ) : (
                <div className="space-y-1.5">
                  {familyContacts.map((c) => (
                    <div
                      key={c.id}
                      className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white/[0.04] border border-white/10 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="font-semibold text-white truncate">
                          {c.name}{' '}
                          <span className="text-[10px] font-normal text-slate-400">({c.relation})</span>
                        </div>
                        <div className="font-mono text-[11px] text-slate-300">{c.phone}</div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <a
                          href={`tel:${c.phone}`}
                          aria-label={`Call ${c.name}`}
                          className="p-2 rounded-lg bg-emerald-600/25 border border-emerald-400/40 text-emerald-200 hover:bg-emerald-600/40"
                        >
                          <PhoneCall className="w-3.5 h-3.5" />
                        </a>
                        <a
                          href={buildEmergencySmsUrl({
                            phones: [c.phone],
                            citizenName: accountProfile?.fullName || user?.displayName || 'PRITHVI User',
                            placeName: resolvedPlace,
                            lat: resolvedLat,
                            lng: resolvedLng,
                            situation: activeSos?.situation || 'Emergency SOS',
                          })}
                          aria-label={`SMS ${c.name}`}
                          className="p-2 rounded-lg bg-sky-600/25 border border-sky-400/40 text-sky-200 hover:bg-sky-600/40"
                        >
                          <MessageSquare className="w-3.5 h-3.5" />
                        </a>
                        <button
                          type="button"
                          onClick={() => removeFamilyContact(c.id)}
                          aria-label={`Remove ${c.name}`}
                          className="p-2 rounded-lg text-slate-400 hover:text-rose-300 hover:bg-rose-500/15"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Always-on-top mini window + honest browser limitation note */}
            <div className="pt-2 border-t border-white/10 space-y-2">
              <button
                type="button"
                onClick={handlePopOutFloatingSos}
                className="w-full inline-flex items-center justify-center gap-2 py-2 px-3 rounded-xl border border-amber-400/40 bg-amber-500/10 hover:bg-amber-500/20 text-amber-200 text-xs font-semibold transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                Pop Out Floating SOS Mini-Window (Above Other Tabs)
              </button>
              {pipNote && (
                <div className="text-[11px] text-amber-200/90 bg-amber-500/10 border border-amber-400/25 rounded-lg px-3 py-2">
                  {pipNote}
                </div>
              )}
              <p className="text-[10px] text-slate-400 leading-relaxed">
                Platform note: Web apps cannot bypass phone lock screens, draw over native Android/iOS apps, or silently dial calls without your tap. Install PRITHVI to your home screen for the 1-tap <strong>SOS Now</strong> shortcut.
              </p>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
