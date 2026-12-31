import { useEffect, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  ChevronRight,
  Compass,
  Crosshair,
  Loader2,
  MapPin,
  Siren,
  Users,
} from 'lucide-react';
import { PrithviLogo } from '../brand/PrithviLogo';
import { usePrithvi } from '../../context/PrithviContext';
import { useAutoLocation } from '../../hooks/useAutoLocation';
import type { UserRole } from '../../types/prithvi';

import heritagePanorama from '../../assets/images/odisha_cuttack_cinema_a_1798712814298.jpg';

function GoogleGlyph() {
  return (
    <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" aria-hidden="true">
      <path
        fill="#EA4335"
        d="M12 10.2v3.9h5.5c-.2 1.3-1.5 3.9-5.5 3.9-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.2.8 3.9 1.5l2.7-2.6C16.9 3.3 14.7 2.4 12 2.4 6.7 2.4 2.4 6.7 2.4 12s4.3 9.6 9.6 9.6c5.5 0 9.2-3.9 9.2-9.4 0-.6-.1-1.1-.2-1.6H12Z"
      />
      <path
        fill="#34A853"
        d="M3.5 7.4l3.2 2.3C7.6 7.9 9.6 6.5 12 6.5c1.9 0 3.2.8 3.9 1.5l2.7-2.6C16.9 3.3 14.7 2.4 12 2.4c-3.7 0-6.9 2.1-8.5 5Z"
      />
      <path
        fill="#FBBC05"
        d="M12 21.6c2.6 0 4.8-.9 6.4-2.4l-3-2.5c-.8.6-1.9 1-3.4 1-2.6 0-4.8-1.8-5.6-4.1l-3.2 2.4c1.6 3.3 5 5.6 8.8 5.6Z"
      />
      <path
        fill="#4285F4"
        d="M21.2 12.2c0-.6-.1-1.1-.2-1.6H12v3.9h5.5c-.3 1.4-1.2 2.6-2.1 3.2l3 2.5c1.8-1.6 2.8-4.1 2.8-8Z"
      />
    </svg>
  );
}

const COMMAND_ROLES: { value: UserRole; label: string }[] = [
  { value: 'disaster_authority', label: 'Disaster Management Authority' },
  { value: 'district_admin', label: 'District Administration' },
  { value: 'emergency_response', label: 'Emergency Response Team' },
  { value: 'hospital_admin', label: 'Hospital Administrator' },
  { value: 'env_researcher', label: 'Environmental Researcher' },
];

export function LoginPage() {
  const {
    enterPortal,
    saveAccountProfile,
    signInWithGoogle,
    user,
    accountProfile,
    activeSos,
    triggerOneStepSos,
    cancelActiveSos,
    setLostModeOpen,
  } = usePrithvi();
  const [selectedPortal, setSelectedPortal] = useState<'command_centre' | 'citizen' | null>(null);
  const [sosBusy, setSosBusy] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);
  const [signingIn, setSigningIn] = useState(false);

  // Account creation form fields (Step 2)
  const [fullName, setFullName] = useState(accountProfile?.fullName || '');
  const [contact, setContact] = useState(accountProfile?.contact || '');
  const [locality, setLocality] = useState(accountProfile?.locality || '');
  const [organization, setOrganization] = useState(accountProfile?.organization || '');
  const [selectedRole, setSelectedRole] = useState<UserRole>('disaster_authority');
  const [formError, setFormError] = useState('');
  const [authError, setAuthError] = useState('');

  const {
    locality: detectedLocality,
    status: locStatus,
    error: locError,
    locateOnce,
  } = useAutoLocation(false);

  useEffect(() => {
    if (detectedLocality && !locality.trim()) {
      setLocality(detectedLocality);
    }
  }, [detectedLocality, locality]);

  const handleChoosePortal = (portal: 'command_centre' | 'citizen') => {
    setFormError('');
    setAuthError('');
    setSelectedPortal(portal);
    if (user?.displayName && !fullName) {
      setFullName(user.displayName);
    }
    if (user?.email && !contact) {
      setContact(user.email);
    }
  };

  const handleGooglePortal = async () => {
    if (!selectedPortal) return;
    setAuthError('');
    setFormError('');
    if (user) {
      enterPortal(selectedPortal);
      return;
    }
    setSigningIn(true);
    try {
      const result = await signInWithGoogle();
      if (result.ok) {
        enterPortal(selectedPortal);
      } else {
        setAuthError(
          result.error ||
            'Google sign-in could not be completed. Use Create Account below to enter.'
        );
      }
    } finally {
      setSigningIn(false);
    }
  };

  const handleCreateAccount = (e: FormEvent) => {
    e.preventDefault();
    if (!selectedPortal) return;
    setAuthError('');
    if (fullName.trim().length < 2) {
      setFormError('Please enter your full name (at least 2 characters) to continue.');
      return;
    }
    setFormError('');
    saveAccountProfile(
      {
        fullName: fullName.trim(),
        contact: contact.trim(),
        locality: locality.trim() || 'Cuttack, Odisha',
        organization: selectedPortal === 'command_centre' ? organization.trim() : undefined,
        portal: selectedPortal,
      },
      selectedPortal === 'command_centre' ? selectedRole : 'citizen'
    );
  };

  const isCommand = selectedPortal === 'command_centre';

  return (
    <div className="relative min-h-screen w-full overflow-hidden bg-[#050A14] text-slate-100 flex items-center justify-end">
      {/* Single unified, sharp twilight panorama of Cuttack & Odisha heritage (never crops top/bottom on desktop) */}
      <div className="fixed inset-0 z-0 overflow-hidden bg-[#050A14]" aria-hidden="true">
        {imgFailed ? (
          <div className="w-full h-full bg-gradient-to-br from-[#060A14] via-[#101C33] to-[#1D1A18]" />
        ) : (
          <>
            {/* Ambient dusk hue layer fills any ultrawide margin seamlessly behind the right login card */}
            <img
              src={heritagePanorama}
              alt=""
              decoding="async"
              className="hidden sm:block absolute inset-0 w-full h-full object-cover object-right opacity-40 blur-2xl scale-110"
            />
            {/* Primary razor-sharp panorama: full 100% height on tablet/laptop/desktop so top arch and bottom drums are never cut */}
            <img
              src={heritagePanorama}
              alt="Unified twilight panorama of Cuttack and Odisha heritage featuring Lord Balabhadra, Devi Subhadra, Lord Jagannath, Barabati Fort, Ravenshaw University clocktower, Dhabaleswar suspension bridge, Puri Jagannath Temple, Konark Sun Temple, Chilika Lagoon, smiling Odissi dancers, and traditional instruments"
              decoding="async"
              onError={() => setImgFailed(true)}
              className="sm:hidden absolute inset-0 w-full h-full object-cover object-[22%_center]"
            />
            <img
              src={heritagePanorama}
              alt="Unified twilight panorama of Cuttack and Odisha heritage featuring Lord Balabhadra, Devi Subhadra, Lord Jagannath, Barabati Fort, Ravenshaw University clocktower, Dhabaleswar suspension bridge, Puri Jagannath Temple, Konark Sun Temple, Chilika Lagoon, smiling Odissi dancers, and traditional instruments"
              decoding="async"
              onError={() => setImgFailed(true)}
              style={{
                maskImage: 'linear-gradient(to right, #000 0%, #000 84%, transparent 100%)',
                WebkitMaskImage: 'linear-gradient(to right, #000 0%, #000 84%, transparent 100%)',
              }}
              className="hidden sm:block absolute top-0 left-0 h-full w-auto max-w-none"
            />
          </>
        )}
        {/* Subtle directional scrim strictly behind the right-side login card */}
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(to left, rgba(5, 10, 20, 0.88) 0%, rgba(5, 10, 20, 0.50) 24%, rgba(5, 10, 20, 0.08) 46%, rgba(5, 10, 20, 0) 64%)',
          }}
        />
      </div>

      {/* Subtle bottom-right attribution clear of all monuments, dancers & Step 2 form */}
      {selectedPortal === null && (
        <div className="hidden md:block fixed bottom-4 right-5 xl:right-8 z-10 text-[11px] font-medium text-slate-300/80 tracking-wide pointer-events-none">
          Barabati Fort · Ravenshaw University · Dhabaleswar · Puri · Konark · Chilika
        </div>
      )}

      {/* Far-right side-aligned login card with standalone One-Tap SOS & I Am Lost controls above it */}
      <main className="relative z-10 w-full flex items-center justify-end p-4 sm:p-5 lg:pr-6 xl:pr-8">
        <div className="w-full max-w-[356px] space-y-2.5 animate-modal-reveal">
          {/* Plain standalone One-Tap SOS & I Am Lost buttons (no surrounding box) */}
          <div className="flex items-center gap-2.5 px-0.5">
            <button
              type="button"
              disabled={sosBusy}
              onClick={async () => {
                if (activeSos) {
                  await cancelActiveSos();
                  return;
                }
                setSosBusy(true);
                try {
                  await triggerOneStepSos({
                    placeName: detectedLocality || accountProfile?.locality || 'Cuttack, Odisha',
                    situation: 'One-Tap Emergency SOS from Login Screen',
                  });
                } finally {
                  setSosBusy(false);
                }
              }}
              aria-pressed={Boolean(activeSos)}
              data-testid="login-top-sos-switch"
              className={`flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-3.5 rounded-xl text-xs font-bold shadow-[0_8px_22px_rgba(0,0,0,0.45)] transition-colors ${
                activeSos
                  ? 'bg-rose-700 text-white animate-pulse'
                  : 'bg-rose-600 hover:bg-rose-500 text-white'
              }`}
            >
              <Siren className="w-4 h-4 shrink-0" />
              <span>{activeSos ? 'SOS ACTIVE — Stop' : 'ONE-TAP SOS'}</span>
            </button>

            <button
              type="button"
              onClick={() => setLostModeOpen(true)}
              data-testid="login-top-lost-btn"
              className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold whitespace-nowrap shadow-[0_8px_22px_rgba(0,0,0,0.45)] transition-colors"
            >
              <Compass className="w-4 h-4 shrink-0" />
              I Am Lost
            </button>
          </div>

          {/* Crisp executive obsidian login card */}
          <div className="w-full rounded-2xl bg-[#070D1B]/95 border border-slate-300/20 shadow-[0_28px_80px_rgba(0,0,0,0.74)] p-6 space-y-5">
            {/* Brand mark */}
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <PrithviLogo className="w-10 h-10 shrink-0 drop-shadow-[0_4px_12px_rgba(14,165,233,0.28)]" />
                <div>
                  <h1 className="text-xl font-bold tracking-tight text-white leading-none">
                    PRITHVI
                  </h1>
                  <p className="text-xs text-slate-300/85 mt-1">
                    {selectedPortal === null
                      ? 'Choose your login type'
                      : isCommand
                        ? 'Command Centre Account'
                        : 'Citizen User Account'}
                  </p>
                </div>
              </div>

              {selectedPortal !== null && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedPortal(null);
                    setFormError('');
                    setAuthError('');
                  }}
                  aria-label="Back to login type selection"
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/12 text-[11px] font-medium text-slate-200 transition-colors"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  Back
                </button>
              )}
            </div>

            {/* STEP 1: Choose login type ONLY */}
            {selectedPortal === null ? (
              <div className="space-y-3 pt-1">
                <button
                  type="button"
                  onClick={() => handleChoosePortal('command_centre')}
                  className="w-full group flex items-center justify-between gap-3.5 p-4 rounded-xl bg-white/[0.04] hover:bg-sky-500/14 border border-white/12 hover:border-sky-400/50 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-11 h-11 rounded-xl bg-sky-500/15 border border-sky-400/35 flex items-center justify-center text-sky-300 shrink-0">
                      <Building2 className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-white">Command Centre</div>
                      <div className="text-[11px] text-slate-300/80 mt-0.5 leading-snug">
                        Full 49-module resilience &amp; response suite
                      </div>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-sky-300 group-hover:translate-x-0.5 transition-all shrink-0" />
                </button>

                <button
                  type="button"
                  onClick={() => handleChoosePortal('citizen')}
                  className="w-full group flex items-center justify-between gap-3.5 p-4 rounded-xl bg-white/[0.04] hover:bg-amber-500/14 border border-white/12 hover:border-amber-400/50 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-11 h-11 rounded-xl bg-amber-500/15 border border-amber-400/35 flex items-center justify-center text-amber-300 shrink-0">
                      <Users className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-white">Citizen User</div>
                      <div className="text-[11px] text-slate-300/80 mt-0.5 leading-snug">
                        Fast icon &amp; voice reporting, shelters &amp; alerts
                      </div>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-amber-300 group-hover:translate-x-0.5 transition-all shrink-0" />
                </button>
              </div>
            ) : (
              /* STEP 2: Name & details to create account OR Sign in with Google */
              <div className="space-y-4 pt-1">
                {authError && (
                  <div
                    role="alert"
                    className="p-3 rounded-lg bg-amber-500/15 border border-amber-400/40 text-[11px] text-amber-100 leading-relaxed"
                  >
                    {authError}
                  </div>
                )}

                <button
                  type="button"
                  disabled={signingIn}
                  onClick={handleGooglePortal}
                  className="w-full h-11 px-4 rounded-xl bg-white hover:bg-slate-100 border border-white/20 text-slate-900 text-xs font-semibold inline-flex items-center justify-center gap-2.5 transition-colors shadow-sm disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
                >
                  {signingIn ? (
                    <Loader2 className="w-4 h-4 animate-spin text-slate-700" />
                  ) : (
                    <GoogleGlyph />
                  )}
                  {signingIn
                    ? 'Opening Google Sign-In...'
                    : user
                      ? `Continue with Google (${user.displayName || user.email})`
                      : 'Sign in with Google'}
                </button>

                <div className="flex items-center gap-3">
                  <div className="flex-1 h-px bg-white/12" />
                  <span className="text-[11px] text-slate-400 font-medium">or create account</span>
                  <div className="flex-1 h-px bg-white/12" />
                </div>

                <form onSubmit={handleCreateAccount} noValidate className="space-y-3">
                  {formError && (
                    <div
                      role="alert"
                      className="p-2.5 rounded-lg bg-rose-500/15 border border-rose-500/40 text-[11px] text-rose-200"
                    >
                      {formError}
                    </div>
                  )}

                  <div className="text-xs">
                    <label htmlFor="acc-name" className="block text-slate-300 mb-1">
                      Full Name <span className="text-rose-400">*</span>
                    </label>
                    <input
                      id="acc-name"
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Enter your name"
                      className="w-full bg-[#040812] border border-white/15 rounded-lg px-3 py-2 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
                    />
                  </div>

                  <div className="text-xs">
                    <label htmlFor="acc-contact" className="block text-slate-300 mb-1">
                      Phone or Email
                    </label>
                    <input
                      id="acc-contact"
                      type="text"
                      value={contact}
                      onChange={(e) => setContact(e.target.value)}
                      placeholder="Optional contact"
                      className="w-full bg-[#040812] border border-white/15 rounded-lg px-3 py-2 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
                    />
                  </div>

                  <div className="text-xs">
                    <div className="flex items-center justify-between mb-1">
                      <label htmlFor="acc-locality" className="text-slate-300">
                        Area / Ward
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          setLocality('');
                          locateOnce();
                        }}
                        className="inline-flex items-center gap-1 text-[10px] font-medium text-sky-300 hover:text-sky-200"
                      >
                        {locStatus === 'locating' ? (
                          <Loader2 className="w-3 h-3 animate-spin" />
                        ) : (
                          <Crosshair className="w-3 h-3" />
                        )}
                        Auto-detect
                      </button>
                    </div>
                    <div className="relative">
                      <MapPin className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="acc-locality"
                        type="text"
                        value={locality}
                        onChange={(e) => setLocality(e.target.value)}
                        placeholder="e.g. CDA Sector 6, Cuttack"
                        className="w-full bg-[#040812] border border-white/15 rounded-lg pl-8 pr-3 py-2 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
                      />
                    </div>
                    {locError && (
                      <div className="text-[10px] text-amber-300/90 mt-1">{locError}</div>
                    )}
                  </div>

                  {isCommand && (
                    <div className="grid grid-cols-1 gap-3">
                      <div className="text-xs">
                        <label htmlFor="acc-role" className="block text-slate-300 mb-1">
                          Role
                        </label>
                        <select
                          id="acc-role"
                          value={selectedRole}
                          onChange={(e) => setSelectedRole(e.target.value as UserRole)}
                          className="w-full bg-[#040812] border border-white/15 rounded-lg px-3 py-2 text-slate-100 focus:outline-none focus:border-sky-400"
                        >
                          {COMMAND_ROLES.map((r) => (
                            <option key={r.value} value={r.value}>
                              {r.label}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="text-xs">
                        <label htmlFor="acc-org" className="block text-slate-300 mb-1">
                          Department / Unit
                        </label>
                        <input
                          id="acc-org"
                          type="text"
                          value={organization}
                          onChange={(e) => setOrganization(e.target.value)}
                          placeholder="e.g. Cuttack District EOC"
                          className="w-full bg-[#040812] border border-white/15 rounded-lg px-3 py-2 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
                        />
                      </div>
                    </div>
                  )}

                  <button
                    type="submit"
                    className={`w-full h-11 px-4 rounded-xl text-xs font-semibold text-white inline-flex items-center justify-center gap-2 transition-colors shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-[#070D1B] ${
                      isCommand
                        ? 'bg-sky-600 hover:bg-sky-500 focus-visible:ring-sky-400'
                        : 'bg-amber-600 hover:bg-amber-500 focus-visible:ring-amber-400'
                    }`}
                  >
                    Create Account &amp; Enter
                    <ArrowRight className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => enterPortal(selectedPortal)}
                    className="w-full py-2 text-[11px] font-medium text-slate-300 hover:text-white transition-colors"
                  >
                    Skip details &amp; continue in Demo Mode
                  </button>
                </form>
              </div>
            )}

            {/* Quiet emergency & prototype footer */}
            <div className="pt-3.5 border-t border-white/10 flex items-center justify-between text-[11px] text-slate-300/80">
              <span>Emergency 112 · Ambulance 108</span>
              <span className="text-slate-400/85">Demo Prototype</span>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
