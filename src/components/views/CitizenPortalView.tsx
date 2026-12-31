import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BellRing,
  Bot,
  CheckCircle2,
  CloudRain,
  Compass,
  Crosshair,
  Droplets,
  Globe2,
  Home,
  Loader2,
  LogOut,
  Map as MapIcon,
  MapPin,
  Mic,
  PhoneCall,
  ShieldCheck,
  Siren,
  Thermometer,
  Wind,
} from 'lucide-react';
import { usePrithvi } from '../../context/PrithviContext';
import { useAutoLocation } from '../../hooks/useAutoLocation';
import { CuttackGisMap } from '../maps/CuttackGisMap';
import { IconVoiceReportForm, REPORT_CATEGORY_TILES } from '../citizen/IconVoiceReportForm';
import { REGIONAL_LANGUAGES } from '../assistant/AiAssistantDrawer';
import { CitySearchControl } from '../emergency/CitySearchControl';
import { SeverityText } from '../layout/DataBadge';
import type { ReportCategory } from '../../types/prithvi';
import { CITIZEN_PORTAL_THEME } from '../../lib/data/sectionThemes';
import {
  BUILTIN_PLACES,
  fetchLiveWeatherForPlace,
  findNearestPlace,
  type PlaceSnapshot,
} from '../../lib/emergency/cityDirectory';
import { evaluateEmergencyThreshold } from '../../lib/emergency/thresholdEngine';
import { requestAlertNotificationPermission } from '../../lib/emergency/emergencyAudio';

type CitizenTab = 'home' | 'report' | 'map' | 'reports';

const STATUS_STEPS = [
  'Submitted',
  'Under verification',
  'Verified',
  'Forwarded to authority',
  'Action initiated',
  'Resolved',
];

export function CitizenPortalView() {
  const {
    user,
    accountProfile,
    regions,
    hazards,
    hospitals,
    shelters,
    sensors,
    roadEdges,
    citizenReports,
    alerts,
    submitCitizenReport,
    signOutAccount,
    setAiAssistantOpen,
    preferredLanguage: lang,
    setPreferredLanguage: setLang,
    activeSos,
    triggerOneStepSos,
    triggerAutoThresholdAlert,
    setSosPanelOpen,
    setLostModeOpen,
    triggerIncomingEmergencyAlert,
    pushToast,
  } = usePrithvi();

  const [tab, setTab] = useState<CitizenTab>('home');
  const [coords, setCoords] = useState<[number, number]>([20.462, 85.882]);
  const [quickCategory, setQuickCategory] = useState<ReportCategory>('Flood');
  const [selectedPlace, setSelectedPlace] = useState<PlaceSnapshot | null>(null);
  const [livePlace, setLivePlace] = useState<PlaceSnapshot>(BUILTIN_PLACES[0]);
  const [weatherLoading, setWeatherLoading] = useState(false);
  const [notifPerm, setNotifPerm] = useState<'granted' | 'denied' | 'default' | 'unsupported'>(() => {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      return Notification.permission;
    }
    return 'unsupported';
  });
  const autoAlertedPlacesRef = useRef<Set<string>>(new Set());

  // Automatically request current location on entering the Citizen User page
  const autoLoc = useAutoLocation(true);

  const gpsPlace = useMemo(() => {
    if (autoLoc.coords) {
      return findNearestPlace(autoLoc.coords[0], autoLoc.coords[1]);
    }
    return BUILTIN_PLACES[0];
  }, [autoLoc.coords]);

  const basePlace = selectedPlace ?? gpsPlace;
  const isUsingGps = selectedPlace === null;

  useEffect(() => {
    if (autoLoc.coords && isUsingGps) {
      setCoords(autoLoc.coords);
    }
  }, [autoLoc.coords, isUsingGps]);

  useEffect(() => {
    if (selectedPlace) {
      setCoords([selectedPlace.lat, selectedPlace.lng]);
    }
  }, [selectedPlace]);

  // Fetch live weather for active place (gracefully falls back to built-in snapshot)
  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    setLivePlace(basePlace);
    setWeatherLoading(true);
    fetchLiveWeatherForPlace(basePlace, controller.signal).then((enriched) => {
      if (!active || controller.signal.aborted) return;
      setLivePlace(enriched);
      setWeatherLoading(false);
      // Dual automatic threshold check: notifies BOTH Command Centre and Citizen User
      if (enriched.provenance === 'LIVE' && !autoAlertedPlacesRef.current.has(enriched.id)) {
        const evalRes = evaluateEmergencyThreshold({
          compositeRiskScore:
            enriched.riskLevel === 'Critical' ? 0.88 : enriched.riskLevel === 'Warning' ? 0.65 : 0.3,
          casualtyExposureScore: enriched.riskLevel === 'Critical' ? 0.82 : 0.45,
          rainfallMmHr: enriched.rainfallMmHr,
          windKmh: enriched.windKmh,
          temperatureC: enriched.temperatureC,
          aqi: enriched.aqi,
          maxWaterLevelCm: 0,
          severityLabel: enriched.riskLevel,
        });
        if (evalRes.autoTriggerMet) {
          autoAlertedPlacesRef.current.add(enriched.id);
          void triggerAutoThresholdAlert({
            placeName: `${enriched.name}, ${enriched.state}`,
            lat: enriched.lat,
            lng: enriched.lng,
            title: enriched.headline,
            message: enriched.advisory,
            reasons: evalRes.reasons,
            severityScore: evalRes.severityScore,
            casualtyRiskScore: evalRes.casualtyRiskScore,
          });
        }
      }
    });
    return () => {
      active = false;
      controller.abort();
    };
  }, [basePlace, triggerAutoThresholdAlert]);

  const handleUseMyLocation = () => {
    setSelectedPlace(null);
    autoLoc.startTracking();
    pushToast('Switched to your current GPS location.', 'info');
  };

  const handleEnableNotifications = async () => {
    const result = await requestAlertNotificationPermission();
    setNotifPerm(result);
    if (result === 'granted') {
      pushToast('Priority emergency notifications enabled.', 'success');
    } else if (result === 'denied') {
      pushToast('Notifications blocked in browser settings. In-app full-screen alerts stay active.', 'warning');
    } else {
      pushToast('Browser notifications unavailable here. In-app full-screen alerts stay active.', 'info');
    }
  };

  const handleTestEmergencyCall = () => {
    const isSevere = livePlace.riskLevel === 'Critical' || livePlace.riskLevel === 'Warning';
    triggerIncomingEmergencyAlert({
      title: isSevere
        ? `URGENT: ${livePlace.headline}`
        : `Emergency Alert Drill — ${livePlace.name}`,
      message: isSevere
        ? livePlace.advisory
        : `Simulated severe weather & flood emergency test for ${livePlace.name}. In a real crisis, this prominent alert and call appears over the app immediately.`,
      placeName: `${livePlace.name}, ${livePlace.state}`,
      severity: 'Critical',
      issuedBy: 'District Emergency Control (Test)',
      helpline: '112 / 108 / 1070',
      lat: livePlace.lat,
      lng: livePlace.lng,
      actionSteps: [
        isSevere ? livePlace.recommendedAction : 'Move to higher ground or a safe indoor shelter immediately.',
        'Dial 112 (All-in-one) or 108 (Ambulance) right away for urgent rescue.',
        'Use the One-Step SOS switch to alert Government Command Centre & family.',
      ],
      simulateCall: true,
    });
  };

  const handleQuickIconClick = (cat: ReportCategory) => {
    setQuickCategory(cat);
    if (autoLoc.status === 'idle') {
      autoLoc.locateOnce();
    }
    setTab('report');
  };

  const displayName = accountProfile?.fullName || user?.displayName || '';
  const isCuttackView = livePlace.id === 'cuttack';
  const activeAlerts = isCuttackView
    ? alerts.filter((a) => a.status === 'Active' || a.status === 'Awaiting Approval')
    : [
        {
          id: `loc-${livePlace.id}`,
          title: livePlace.headline,
          regionName: `${livePlace.name}, ${livePlace.state}`,
          severity: livePlace.riskLevel === 'Critical' ? ('Critical' as const) : livePlace.riskLevel === 'Warning' ? ('Warning' as const) : ('Advisory' as const),
          message: `${livePlace.advisory} ${livePlace.recommendedAction}`,
          status: 'Active' as const,
        },
      ];
  const totalShelterFree = isCuttackView
    ? shelters.reduce((sum, s) => sum + Math.max(0, s.capacity - s.occupied), 0)
    : livePlace.nearbyShelters.reduce((sum, s) => sum + s.freeSpots, 0);

  const greeting =
    lang === 'or-IN'
      ? 'ନମସ୍କାର! ସୁରକ୍ଷିତ ରୁହନ୍ତୁ।'
      : lang === 'hi-IN'
        ? 'नमस्कार! सुरक्षित रहें।'
        : lang === 'bn-IN'
          ? 'নমস্কার! সুরক্ষিত থাকুন।'
          : lang === 'te-IN'
            ? 'నమస్కారం! సురక్షితంగా ఉండండి.'
            : 'Namaskar! Stay safe today.';

  return (
    <div className="relative min-h-screen bg-[#060A13] text-slate-100 flex flex-col pb-24 md:pb-16">
      {/* Tailored Cuttack Mahanadi twilight backdrop */}
      <div className="fixed inset-0 z-0 pointer-events-none overflow-hidden" aria-hidden="true">
        <img
          src={CITIZEN_PORTAL_THEME.backdrop}
          alt=""
          decoding="async"
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover object-center opacity-[0.52] scale-[1.02]"
        />
        <div
          className="absolute inset-0"
          style={{ background: CITIZEN_PORTAL_THEME.scrim }}
        />
      </div>

      {/* Clean frosted citizen top bar */}
      <header className="sticky top-0 z-30 h-14 bg-[#060B16]/82 backdrop-blur-md border-b border-white/10 px-4 sm:px-6 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-amber-500/20 border border-amber-400/40 flex items-center justify-center text-amber-300 shrink-0">
            <Globe2 className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="text-sm font-semibold text-white leading-none truncate">PRITHVI Citizen</div>
            <div className="text-[10px] text-slate-300 mt-0.5 truncate">
              {livePlace.name}, {livePlace.state}
              {isUsingGps ? ' · Current Place' : ' · Searched'}
            </div>
          </div>
        </div>

        {/* Desktop tab links */}
        <nav className="hidden md:flex items-center gap-1" aria-label="Citizen portal tabs">
          {(
            [
              ['home', 'Home'],
              ['report', 'Report'],
              ['map', 'Safe Map'],
              ['reports', 'My Reports'],
            ] as [CitizenTab, string][]
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                tab === id
                  ? 'bg-sky-500/15 text-sky-300'
                  : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              {label}
            </button>
          ))}
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setAiAssistantOpen(true)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-sky-600/20 border border-sky-500/40 text-sky-200 hover:bg-sky-600/30 text-xs font-medium transition-colors"
          >
            <Bot className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">AI Help</span>
          </button>
          <button
            type="button"
            onClick={signOutAccount}
            aria-label="Sign out"
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-rose-500/35 bg-rose-500/10 text-rose-200 hover:bg-rose-500/20 text-xs font-medium transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Sign Out</span>
          </button>
        </div>
      </header>

      <main className="relative z-10 flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 py-5 sm:py-7 space-y-6">
        {/* HOME TAB */}
        {tab === 'home' && (
          <div className="space-y-6 animate-fade-up">
            {/* Hero safety banner */}
            <div className="prithvi-panel relative overflow-hidden rounded-2xl p-5 sm:p-7">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
                <div className="space-y-2 max-w-xl">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-amber-300">
                    <ShieldCheck className="w-4 h-4" />
                    <span>
                      {isUsingGps ? 'Showing Your Current Location' : 'Viewing Searched Place'} · {livePlace.name}
                    </span>
                  </div>
                  <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight leading-snug py-0.5">
                    {greeting}
                  </h1>
                  <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                    {displayName ? `Welcome, ${displayName}. ` : ''}
                    Live safety view for <strong>{livePlace.name}, {livePlace.state}</strong>. Search another city anytime, or flip One-Step SOS for instant dispatch.
                  </p>
                  {/* Regional language switch */}
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {REGIONAL_LANGUAGES.map((l) => (
                      <button
                        key={l.code}
                        type="button"
                        onClick={() => setLang(l.code)}
                        className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors ${
                          lang === l.code
                            ? 'bg-amber-500/20 text-amber-200 border border-amber-400/50'
                            : 'bg-black/35 text-slate-300 border border-white/12 hover:text-white hover:bg-white/10'
                        }`}
                      >
                        {l.native}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Urgent One-Step SOS Switch + Direct Calls */}
                <div className="grid grid-cols-1 sm:flex sm:flex-col gap-2 shrink-0 min-w-[205px]">
                  <button
                    type="button"
                    onClick={() =>
                      activeSos
                        ? setSosPanelOpen(true)
                        : triggerOneStepSos({
                            placeName: `${livePlace.name}, ${livePlace.state}`,
                            lat: livePlace.lat,
                            lng: livePlace.lng,
                            situation: livePlace.headline,
                          })
                    }
                    className={`flex items-center justify-center gap-2 py-3 px-4 rounded-xl text-white text-xs font-bold shadow-lg transition-colors ${
                      activeSos
                        ? 'bg-rose-700 border border-rose-200 animate-pulse'
                        : 'bg-rose-600 hover:bg-rose-500 border border-rose-300/60'
                    }`}
                  >
                    <Siren className="w-4 h-4" />
                    {activeSos ? 'SOS ACTIVE — Open Dispatch' : 'ONE-STEP SOS (Gov + Family)'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setLostModeOpen(true)}
                    data-testid="citizen-i-am-lost-btn"
                    className="flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/50 text-amber-100 text-xs font-bold transition-colors"
                  >
                    <Compass className="w-4 h-4 text-amber-300" />
                    I Am Lost — Route Home
                  </button>
                  <div className="grid grid-cols-2 gap-2">
                    <a
                      href="tel:112"
                      className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-rose-500/18 border border-rose-400/45 hover:bg-rose-500/28 text-rose-100 text-xs font-semibold transition-colors"
                    >
                      <PhoneCall className="w-3.5 h-3.5" />
                      112
                    </a>
                    <a
                      href="tel:108"
                      className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-sky-500/15 border border-sky-400/50 hover:bg-sky-500/25 text-sky-100 text-xs font-semibold transition-colors"
                    >
                      <PhoneCall className="w-3.5 h-3.5" />
                      108
                    </a>
                  </div>
                </div>
              </div>
            </div>

            {/* Search Any City / Place + Auto-Location Bar */}
            <div className="prithvi-panel rounded-2xl p-4 space-y-3">
              <CitySearchControl
                activePlace={livePlace}
                isUsingGps={isUsingGps}
                gpsStatus={autoLoc.status}
                locating={autoLoc.status === 'locating'}
                onSelectPlace={(place) => setSelectedPlace(place)}
                onUseMyLocation={handleUseMyLocation}
              />

              {/* Active Place Live Snapshot */}
              <div className="grid grid-cols-2 md:grid-cols-5 gap-2.5 pt-1">
                <div className="rounded-xl bg-black/30 border border-white/10 p-3">
                  <div className="text-[10px] text-slate-400 flex items-center gap-1">
                    <MapPin className="w-3 h-3 text-sky-400" />
                    Status ({livePlace.provenance === 'LIVE' ? 'Live' : 'Demo'})
                  </div>
                  <div
                    className={`text-sm font-bold mt-1 ${
                      livePlace.riskLevel === 'Critical'
                        ? 'text-rose-300'
                        : livePlace.riskLevel === 'Warning'
                          ? 'text-amber-300'
                          : livePlace.riskLevel === 'Moderate'
                            ? 'text-sky-300'
                            : 'text-emerald-300'
                    }`}
                  >
                    {weatherLoading ? 'Updating…' : livePlace.riskLevel}
                  </div>
                </div>
                <div className="rounded-xl bg-black/30 border border-white/10 p-3">
                  <div className="text-[10px] text-slate-400 flex items-center gap-1">
                    <Thermometer className="w-3 h-3 text-amber-300" />
                    Temperature
                  </div>
                  <div className="text-sm font-bold text-white mt-1 tabular-nums">{livePlace.temperatureC}°C</div>
                </div>
                <div className="rounded-xl bg-black/30 border border-white/10 p-3">
                  <div className="text-[10px] text-slate-400 flex items-center gap-1">
                    <CloudRain className="w-3 h-3 text-sky-300" />
                    Rainfall
                  </div>
                  <div className="text-sm font-bold text-white mt-1 tabular-nums">{livePlace.rainfallMmHr} mm/h</div>
                </div>
                <div className="rounded-xl bg-black/30 border border-white/10 p-3">
                  <div className="text-[10px] text-slate-400 flex items-center gap-1">
                    <Wind className="w-3 h-3 text-teal-300" />
                    Wind Speed
                  </div>
                  <div className="text-sm font-bold text-white mt-1 tabular-nums">{livePlace.windKmh} km/h</div>
                </div>
                <div className="rounded-xl bg-black/30 border border-white/10 p-3 col-span-2 md:col-span-1">
                  <div className="text-[10px] text-slate-400 flex items-center gap-1">
                    <Droplets className="w-3 h-3 text-indigo-300" />
                    Humidity
                  </div>
                  <div className="text-sm font-bold text-white mt-1 tabular-nums">{livePlace.humidityPct}%</div>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-1 border-t border-white/10 text-[11px] text-slate-300">
                <div className="flex items-center gap-1.5 min-w-0">
                  <Crosshair className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span className="truncate">
                    {isUsingGps && autoLoc.locality
                      ? `Auto-detected: ${autoLoc.locality}`
                      : autoLoc.error && isUsingGps
                        ? `${autoLoc.error} Showing Cuttack default.`
                        : `Coords: ${livePlace.lat.toFixed(4)}°N, ${livePlace.lng.toFixed(4)}°E`}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {notifPerm !== 'granted' && (
                    <button
                      type="button"
                      onClick={handleEnableNotifications}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-500/18 border border-sky-400/40 text-sky-200 hover:bg-sky-500/28 font-medium"
                    >
                      <BellRing className="w-3 h-3" />
                      Enable Priority Alerts
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleTestEmergencyCall}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-500/15 border border-amber-400/40 text-amber-200 hover:bg-amber-500/25 font-medium"
                  >
                    <PhoneCall className="w-3 h-3" />
                    Test Alert &amp; Call
                  </button>
                </div>
              </div>
            </div>

            {/* Fast 1-Tap Citizen Icon Reporting Grid */}
            <section className="prithvi-panel rounded-2xl p-4 sm:p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold text-white">Fast Icon Reporting</h2>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    Tap any icon to open the report form pre-filled with that emergency &amp; your location
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setTab('report')}
                  className="text-xs font-medium text-sky-400 hover:underline whitespace-nowrap"
                >
                  Open voice report
                </button>
              </div>
              <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2.5">
                {REPORT_CATEGORY_TILES.map((tile) => {
                  const localSub =
                    lang === 'or-IN' ? tile.odia : lang === 'hi-IN' ? tile.hindi : '';
                  return (
                    <button
                      key={tile.id}
                      type="button"
                      onClick={() => handleQuickIconClick(tile.id)}
                      className={`flex flex-col items-center justify-center gap-1.5 p-3 rounded-xl border text-center transition-all duration-150 hover:scale-[1.03] active:scale-[0.98] min-h-[82px] ${tile.tone}`}
                    >
                      <span>{tile.icon}</span>
                      <span className="text-[11px] font-semibold text-slate-100 leading-tight">
                        {tile.label}
                      </span>
                      {localSub && (
                        <span className="text-[9px] text-slate-200/80 leading-tight">{localSub}</span>
                      )}
                    </button>
                  );
                })}
              </div>
            </section>

            {/* 3 Primary Citizen Action Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <button
                type="button"
                onClick={() => setTab('report')}
                className="prithvi-panel text-left p-5 rounded-2xl prithvi-card-hover space-y-2.5"
              >
                <div className="w-11 h-11 rounded-xl bg-amber-500/18 border border-amber-400/45 flex items-center justify-center text-amber-300">
                  <Mic className="w-5 h-5" />
                </div>
                <div className="text-sm font-semibold text-white">Icon &amp; Voice Report</div>
                <p className="text-xs text-slate-300/90 leading-relaxed">
                  Tap an incident picture and speak in Odia, Hindi, Bengali, Telugu, or English.
                </p>
              </button>

              <button
                type="button"
                onClick={() => setTab('map')}
                className="prithvi-panel text-left p-5 rounded-2xl prithvi-card-hover space-y-2.5"
              >
                <div className="w-11 h-11 rounded-xl bg-emerald-500/18 border border-emerald-400/45 flex items-center justify-center text-emerald-300">
                  <MapIcon className="w-5 h-5" />
                </div>
                <div className="text-sm font-semibold text-white">Nearby Shelters &amp; Map</div>
                <p className="text-xs text-slate-300/90 leading-relaxed">
                  {totalShelterFree} demo shelter spots across {shelters.length} locations and {hospitals.length} hospitals.
                </p>
              </button>

              <button
                type="button"
                onClick={() => setAiAssistantOpen(true)}
                className="prithvi-panel text-left p-5 rounded-2xl prithvi-card-hover space-y-2.5"
              >
                <div className="w-11 h-11 rounded-xl bg-sky-500/18 border border-sky-400/45 flex items-center justify-center text-sky-300">
                  <Bot className="w-5 h-5" />
                </div>
                <div className="text-sm font-semibold text-white">Ask PRITHVI AI</div>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Get instant preparedness checklists, safe routes, and answers read aloud.
                </p>
              </button>
            </div>

            {/* Active local alerts & shelters side by side */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <div className="lg:col-span-7 prithvi-panel rounded-2xl p-5 space-y-3">
                <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
                  <h2 className="text-sm font-semibold text-white flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 text-amber-400" />
                    Advisories for {livePlace.name}
                  </h2>
                  <span className="font-mono text-[11px] text-slate-300 tabular-nums">{activeAlerts.length} active</span>
                </div>
                <div className="space-y-3">
                  {activeAlerts.map((al) => (
                    <div key={al.id} className="pb-3 border-b last:border-b-0 border-white/10">
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <SeverityText severity={al.severity} />
                        <span className="text-slate-400 font-mono">{al.regionName}</span>
                      </div>
                      <div className="text-sm font-medium text-white mt-1">{al.title}</div>
                      <p className="text-xs text-slate-300/90 mt-0.5 leading-relaxed">{al.message}</p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="lg:col-span-5 prithvi-panel rounded-2xl p-5 space-y-3">
                <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
                  <h2 className="text-sm font-semibold text-white">
                    {isCuttackView ? 'Open Shelters (Demo)' : `Hospitals & Shelters · ${livePlace.name}`}
                  </h2>
                  <button
                    type="button"
                    onClick={() => setTab('map')}
                    className="text-xs text-sky-300 hover:underline"
                  >
                    View map
                  </button>
                </div>
                <div className="space-y-3">
                  {isCuttackView ? (
                    shelters.map((s) => {
                      const free = Math.max(0, s.capacity - s.occupied);
                      const pct = Math.round((s.occupied / s.capacity) * 100);
                      return (
                        <div key={s.id} className="space-y-1">
                          <div className="flex justify-between text-xs">
                            <span className="text-slate-100 font-medium truncate pr-2">{s.name}</span>
                            <span className="font-mono text-emerald-300 shrink-0 tabular-nums">{free} free</span>
                          </div>
                          <div className="h-1.5 bg-white/10 rounded-full overflow-hidden">
                            <div
                              className={`h-full rounded-full ${pct >= 85 ? 'bg-amber-400' : 'bg-emerald-400'}`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })
                  ) : (
                    <>
                      {livePlace.nearbyHospitals.map((h) => (
                        <a
                          key={h.name}
                          href={`tel:${h.phone}`}
                          className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-black/30 border border-white/10 hover:border-sky-400/40 text-xs transition-colors"
                        >
                          <div className="min-w-0">
                            <div className="font-semibold text-slate-100 truncate">{h.name}</div>
                            <div className="text-[10px] text-slate-400">{h.type} · {h.distanceLabel}</div>
                          </div>
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-sky-300 shrink-0">
                            <PhoneCall className="w-3 h-3" />
                            {h.phone}
                          </span>
                        </a>
                      ))}
                      {livePlace.nearbyShelters.map((sh) => (
                        <div key={sh.name} className="flex items-center justify-between gap-2 text-xs py-1.5 border-t border-white/10">
                          <span className="text-slate-200 truncate">{sh.name}</span>
                          {sh.freeSpots > 0 && (
                            <span className="font-mono text-emerald-300 shrink-0">{sh.freeSpots} free</span>
                          )}
                        </div>
                      ))}
                    </>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* REPORT TAB */}
        {tab === 'report' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 animate-fade-up">
            <div className="lg:col-span-6">
              <IconVoiceReportForm
                coords={coords}
                initialCategory={quickCategory}
                detectedLocality={autoLoc.locality || accountProfile?.locality || ''}
                locationStatus={autoLoc.status}
                locationAccuracy={autoLoc.accuracyM}
                onLocateNow={autoLoc.locateOnce}
                defaultLanguage={lang}
                onSubmitReport={submitCitizenReport}
              />
            </div>
            <div className="lg:col-span-6 space-y-2">
              <div className="text-xs text-slate-300 font-medium">
                Tap anywhere on the Cuttack map to place your approximate location pin
              </div>
              <CuttackGisMap
                heightClass="h-[420px] lg:h-[580px]"
                regions={regions}
                hazards={hazards}
                hospitals={hospitals}
                shelters={shelters}
                sensors={sensors}
                roadEdges={roadEdges}
                reports={citizenReports}
                centerOverride={[livePlace.lat, livePlace.lng]}
                onMapClick={(lat, lng) => setCoords([lat, lng])}
              />
            </div>
          </div>
        )}

        {/* SAFE MAP TAB */}
        {tab === 'map' && (
          <div className="space-y-4 animate-fade-up">
            <div>
              <h1 className="text-xl font-semibold text-white">
                {livePlace.name} Safe Shelters &amp; Hospitals Map
              </h1>
              <p className="text-xs text-slate-400 mt-1">
                Map centered on {livePlace.name}, {livePlace.state}. Red dashed links indicate simulated closures in the Cuttack demo corridor.
              </p>
            </div>
            <CuttackGisMap
              heightClass="h-[480px] sm:h-[540px]"
              regions={regions}
              hazards={hazards}
              hospitals={hospitals}
              shelters={shelters}
              sensors={sensors}
              roadEdges={roadEdges}
              reports={citizenReports}
              centerOverride={[livePlace.lat, livePlace.lng]}
            />
          </div>
        )}

        {/* MY REPORTS TAB */}
        {tab === 'reports' && (
          <div className="space-y-4 animate-fade-up">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h1 className="text-xl font-semibold text-white">Community Reports &amp; Status</h1>
                <p className="text-xs text-slate-400 mt-1">
                  Track verification progress from submission to authority action.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setTab('report')}
                className="px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold"
              >
                + New Report
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {citizenReports.map((r) => {
                const stepIdx = Math.max(0, STATUS_STEPS.indexOf(r.status));
                return (
                  <div
                    key={r.id}
                    className="prithvi-panel rounded-2xl p-4 space-y-3 prithvi-card-hover"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-sm font-semibold text-white">
                          <span className="font-mono text-sky-400 mr-1.5">{r.id}</span>
                          {r.category}
                        </div>
                        <div className="text-xs text-slate-400 mt-0.5">{r.locality}</div>
                      </div>
                      <span className="text-[11px] font-medium text-emerald-300">
                        {r.status}
                      </span>
                    </div>
                    <p className="text-xs text-slate-300 leading-relaxed">{r.description}</p>
                    {/* Visual progress bar */}
                    <div className="flex items-center gap-1 pt-1">
                      {STATUS_STEPS.slice(0, 5).map((st, idx) => (
                        <div
                          key={st}
                          className={`h-1.5 flex-1 rounded-full ${
                            idx <= stepIdx ? 'bg-sky-400' : 'bg-white/10'
                          }`}
                          title={st}
                        />
                      ))}
                    </div>
                    <div className="text-[10px] text-slate-500 font-mono">
                      Confidence {Math.round(r.evidenceConfidence * 100)}% · Priority {Math.round(r.responsePriority * 100)}%
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </main>

      {/* Mobile bottom thumb navigation bar (<= 64px height) */}
      <nav
        aria-label="Citizen mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-16 bg-[#060B16]/88 backdrop-blur-xl border-t border-white/10 grid grid-cols-5 items-center"
      >
        {(
          [
            ['home', 'Home', <Home className="w-4 h-4" />],
            ['report', 'Report', <Mic className="w-4 h-4" />],
            ['map', 'Map', <MapIcon className="w-4 h-4" />],
            ['reports', 'Status', <CheckCircle2 className="w-4 h-4" />],
          ] as [CitizenTab, string, React.ReactNode][]
        ).map(([id, label, icon]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`flex flex-col items-center justify-center gap-0.5 h-full text-[10px] font-medium ${
              tab === id ? 'text-sky-400' : 'text-slate-400'
            }`}
          >
            {icon}
            <span>{label}</span>
          </button>
        ))}
        <button
          type="button"
          onClick={() => setAiAssistantOpen(true)}
          className="flex flex-col items-center justify-center gap-0.5 h-full text-[10px] font-medium text-amber-300"
        >
          <Bot className="w-4 h-4" />
          <span>AI Help</span>
        </button>
      </nav>
    </div>
  );
}
