import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Compass,
  Crosshair,
  Home,
  Loader2,
  MapPin,
  MessageSquare,
  Navigation,
  PhoneCall,
  Save,
  X,
} from 'lucide-react';
import { usePrithvi } from '../../context/PrithviContext';
import { useAutoLocation } from '../../hooks/useAutoLocation';
import { CuttackGisMap } from '../maps/CuttackGisMap';
import {
  findShortestGroundRouteHome,
  type GroundRouteResult,
} from '../../lib/emergency/lostRoute';
import { buildEmergencySmsUrl } from '../../lib/emergency/sosLogic';
import { BUILTIN_PLACES } from '../../lib/emergency/cityDirectory';

const HOME_PRESETS = [
  { label: 'CDA Sector 6, Cuttack', lat: 20.4795, lng: 85.8535 },
  { label: 'Badambadi, Cuttack', lat: 20.4534, lng: 85.8828 },
  { label: 'College Square, Cuttack', lat: 20.4655, lng: 85.8938 },
  { label: 'Buxi Bazar, Cuttack', lat: 20.4694, lng: 85.8758 },
  { label: 'Bhubaneswar City Centre', lat: 20.2961, lng: 85.8245 },
];

export function IAmLostPanel() {
  const {
    lostModeOpen,
    setLostModeOpen,
    homeLocation,
    saveHomeLocation,
    familyContacts,
    accountProfile,
    user,
    regions,
    hazards,
    hospitals,
    shelters,
    sensors,
    roadEdges,
    citizenReports,
    lastAutoDispatch,
    triggerLostAlert,
  } = usePrithvi();

  const autoLoc = useAutoLocation(lostModeOpen);
  const [editingHome, setEditingHome] = useState(false);
  const [homeLabel, setHomeLabel] = useState(homeLocation?.label || 'CDA Sector 6, Cuttack');
  const [homeLat, setHomeLat] = useState(String(homeLocation?.lat ?? 20.4795));
  const [homeLng, setHomeLng] = useState(String(homeLocation?.lng ?? 85.8535));
  const [route, setRoute] = useState<GroundRouteResult | null>(null);
  const [routing, setRouting] = useState(false);
  const [alertSentId, setAlertSentId] = useState<string | null>(null);

  useEffect(() => {
    if (homeLocation) {
      setHomeLabel(homeLocation.label);
      setHomeLat(homeLocation.lat.toFixed(5));
      setHomeLng(homeLocation.lng.toFixed(5));
    }
  }, [homeLocation]);

  useEffect(() => {
    if (!lostModeOpen) {
      setAlertSentId(null);
      setRoute(null);
    }
  }, [lostModeOpen]);

  if (!lostModeOpen) return null;

  // Fallback origin near Badambadi if GPS unavailable so route guidance still computes cleanly
  const userCoords: [number, number] = autoLoc.coords ?? [20.4534, 85.8828];
  const userPlaceLabel =
    autoLoc.locality || accountProfile?.locality || BUILTIN_PLACES[0].name;

  const activeHome = homeLocation ?? {
    label: 'CDA Sector 6, Cuttack (Default Demo Home)',
    lat: 20.4795,
    lng: 85.8535,
  };

  const nearestFamily = familyContacts[0];

  const handleSaveHome = () => {
    const lat = Number(homeLat);
    const lng = Number(homeLng);
    if (!homeLabel.trim() || !Number.isFinite(lat) || !Number.isFinite(lng)) return;
    saveHomeLocation({ label: homeLabel.trim(), lat, lng });
    setEditingHome(false);
  };

  const handleUseCurrentAsHome = () => {
    setHomeLabel(userPlaceLabel || 'My Saved Home');
    setHomeLat(userCoords[0].toFixed(5));
    setHomeLng(userCoords[1].toFixed(5));
  };

  const handleActivateLostMode = async () => {
    setRouting(true);
    try {
      const calculated = await findShortestGroundRouteHome(
        userCoords[0],
        userCoords[1],
        activeHome.lat,
        activeHome.lng,
        roadEdges
      );
      setRoute(calculated);
      const record = await triggerLostAlert({
        placeName: userPlaceLabel,
        lat: userCoords[0],
        lng: userCoords[1],
        homeLabel: activeHome.label,
        distanceKm: calculated.distanceKm,
      });
      setAlertSentId(record.id);
    } finally {
      setRouting(false);
    }
  };

  const smsUrl = buildEmergencySmsUrl({
    phones: [...(nearestFamily ? [nearestFamily.phone] : []), '100'],
    citizenName: accountProfile?.fullName || user?.displayName || 'PRITHVI User',
    placeName: userPlaceLabel,
    lat: userCoords[0],
    lng: userCoords[1],
    situation: `I AM LOST — heading to ${activeHome.label}${route ? ` (${route.distanceKm} km)` : ''}`,
  });

  const externalMapsUrl = `https://www.google.com/maps/dir/?api=1&origin=${userCoords[0].toFixed(5)},${userCoords[1].toFixed(5)}&destination=${activeHome.lat.toFixed(5)},${activeHome.lng.toFixed(5)}&travelmode=walking`;

  return (
    <div
      className="fixed inset-0 z-[105] flex items-end sm:items-center justify-center p-2.5 sm:p-5 bg-black/82 no-print"
      role="dialog"
      aria-modal="true"
      aria-label="I Am Lost — Shortest Route Home & Police Alert"
      data-testid="i-am-lost-panel"
    >
      <div className="w-full max-w-4xl max-h-[92vh] overflow-y-auto rounded-2xl bg-[#0B1020] border border-amber-400/50 shadow-[0_24px_70px_rgba(245,158,11,0.22)] p-4 sm:p-5 space-y-4 animate-modal-reveal">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-3">
          <div className="flex items-start gap-2.5 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-400/45 text-amber-300 flex items-center justify-center shrink-0">
              <Compass className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold text-white leading-tight">
                I Am Lost — Shortest Route Home
              </h2>
              <p className="text-[11px] text-slate-300 mt-0.5">
                Alerts Police (100/112), Gov Command Centre &amp; nearest family member while showing the actual shortest ground route home.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setLostModeOpen(false)}
            aria-label="Close I Am Lost panel"
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Home Destination + Action Row */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-5 space-y-3">
            {/* Current Location */}
            <div className="rounded-xl bg-white/[0.04] border border-white/12 p-3 text-xs space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-semibold uppercase tracking-wide text-rose-300 flex items-center gap-1">
                  <MapPin className="w-3 h-3" />
                  Your Location {autoLoc.coords ? '(Live GPS)' : '(Cuttack Default)'}
                </span>
                <button
                  type="button"
                  onClick={() => autoLoc.locateOnce()}
                  className="inline-flex items-center gap-1 text-[10px] text-sky-300 hover:text-sky-200"
                >
                  <Crosshair className="w-3 h-3" />
                  Refresh GPS
                </button>
              </div>
              <div className="font-semibold text-white truncate">{userPlaceLabel}</div>
              <div className="font-mono text-[10px] text-slate-400">
                {userCoords[0].toFixed(4)}°N, {userCoords[1].toFixed(4)}°E
              </div>
            </div>

            {/* Saved Home Card */}
            <div className="rounded-xl bg-white/[0.04] border border-emerald-500/35 p-3 text-xs space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-semibold uppercase tracking-wide text-emerald-300 flex items-center gap-1">
                  <Home className="w-3 h-3" />
                  Home Destination
                </span>
                <button
                  type="button"
                  onClick={() => setEditingHome((v) => !v)}
                  className="text-[10px] font-medium text-sky-300 hover:text-sky-200"
                >
                  {editingHome ? 'Cancel' : 'Change Home'}
                </button>
              </div>

              {!editingHome ? (
                <>
                  <div className="font-semibold text-white truncate">{activeHome.label}</div>
                  <div className="font-mono text-[10px] text-slate-400">
                    {activeHome.lat.toFixed(4)}°N, {activeHome.lng.toFixed(4)}°E
                    {!homeLocation && ' · Tap Change Home to set yours'}
                  </div>
                </>
              ) : (
                <div className="space-y-2 pt-1">
                  <div className="flex flex-wrap gap-1">
                    {HOME_PRESETS.map((p) => (
                      <button
                        key={p.label}
                        type="button"
                        onClick={() => {
                          setHomeLabel(p.label);
                          setHomeLat(String(p.lat));
                          setHomeLng(String(p.lng));
                        }}
                        className="px-2 py-0.5 rounded bg-black/40 border border-white/15 text-[10px] text-slate-200 hover:border-emerald-400"
                      >
                        {p.label.split(',')[0]}
                      </button>
                    ))}
                  </div>
                  <input
                    type="text"
                    value={homeLabel}
                    onChange={(e) => setHomeLabel(e.target.value)}
                    placeholder="Home address / landmark"
                    className="w-full bg-black/45 border border-white/15 rounded-lg px-2.5 py-1.5 text-slate-100"
                  />
                  <div className="grid grid-cols-2 gap-1.5">
                    <input
                      type="text"
                      value={homeLat}
                      onChange={(e) => setHomeLat(e.target.value)}
                      placeholder="Latitude"
                      className="bg-black/45 border border-white/15 rounded-lg px-2 py-1 text-[11px] font-mono text-slate-100"
                    />
                    <input
                      type="text"
                      value={homeLng}
                      onChange={(e) => setHomeLng(e.target.value)}
                      placeholder="Longitude"
                      className="bg-black/45 border border-white/15 rounded-lg px-2 py-1 text-[11px] font-mono text-slate-100"
                    />
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={handleUseCurrentAsHome}
                      className="flex-1 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-[11px] text-slate-100"
                    >
                      Use Current GPS
                    </button>
                    <button
                      type="button"
                      onClick={handleSaveHome}
                      className="flex-1 inline-flex items-center justify-center gap-1 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-[11px] font-semibold text-white"
                    >
                      <Save className="w-3 h-3" />
                      Save Home
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Primary 1-Tap Action */}
            <button
              type="button"
              onClick={handleActivateLostMode}
              disabled={routing}
              data-testid="activate-i-am-lost-btn"
              className="w-full py-3 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs inline-flex items-center justify-center gap-2 shadow-lg shadow-amber-900/30 disabled:opacity-60"
            >
              {routing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Navigation className="w-4 h-4" />}
              {routing ? 'Finding Shortest Route Home...' : 'I Am Lost — Alert Police, Family & Guide Home'}
            </button>

            {alertSentId && (
              <div className="rounded-xl p-3 bg-emerald-500/12 border border-emerald-500/40 text-[11px] text-emerald-100 space-y-2">
                <div className="flex items-center gap-1.5 font-semibold text-emerald-200">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  Simultaneous Auto-Call &amp; Alert Sent ({alertSentId})
                </div>
                {lastAutoDispatch.slice(0, 4).map((ch) => (
                  <div
                    key={`${ch.target}-${ch.number}`}
                    className="flex items-center justify-between gap-2 px-2 py-1 rounded-md bg-black/35 border border-emerald-500/20 text-[10px]"
                  >
                    <span className="truncate font-medium text-white">{ch.target}</span>
                    <span className="font-mono text-emerald-200 shrink-0">
                      {ch.status === 'dialing' ? `DIALING ${ch.number}` : 'ALERTED'}
                    </span>
                  </div>
                ))}
              </div>
            )}

            {/* Quick Call & SMS Links */}
            <div className="grid grid-cols-2 gap-2 text-xs">
              <a
                href="tel:100"
                className="inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-indigo-500/20 border border-indigo-400/45 text-indigo-100 font-semibold hover:bg-indigo-500/30"
              >
                <PhoneCall className="w-3.5 h-3.5" />
                Police 100
              </a>
              <a
                href={nearestFamily ? `tel:${nearestFamily.phone}` : 'tel:112'}
                className="inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-rose-500/20 border border-rose-400/45 text-rose-100 font-semibold hover:bg-rose-500/30 truncate"
              >
                <PhoneCall className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{nearestFamily ? nearestFamily.name : 'Call 112'}</span>
              </a>
              <a
                href={smsUrl}
                className="inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-emerald-500/18 border border-emerald-400/45 text-emerald-100 font-semibold hover:bg-emerald-500/28"
              >
                <MessageSquare className="w-3.5 h-3.5" />
                SMS GPS Pin
              </a>
              <a
                href={externalMapsUrl}
                rel="noreferrer"
                className="inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-sky-500/18 border border-sky-400/45 text-sky-100 font-semibold hover:bg-sky-500/28"
              >
                <Navigation className="w-3.5 h-3.5" />
                Maps App
              </a>
            </div>

            {/* Turn-by-turn steps */}
            {route && (
              <div className="rounded-xl bg-black/40 border border-white/12 p-3 space-y-2">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-semibold text-emerald-300">{route.sourceLabel}</span>
                  <span className="font-mono text-white">
                    {route.distanceKm} km · ~{route.durationMin} min
                  </span>
                </div>
                <ol className="space-y-1 text-[11px] text-slate-200 list-decimal list-inside max-h-36 overflow-y-auto pr-1">
                  {route.steps.map((st, idx) => (
                    <li key={idx} className="leading-snug">
                      {st}
                    </li>
                  ))}
                </ol>
              </div>
            )}
          </div>

          {/* Right Map Column showing actual shortest ground route */}
          <div className="lg:col-span-7 space-y-2">
            <div className="text-[11px] text-slate-300 flex items-center justify-between gap-2">
              <span>Live Ground Route Map (Red = You · Green = Home)</span>
              <span className="text-[10px] text-slate-400">Tap map to update Home pin</span>
            </div>
            <CuttackGisMap
              heightClass="h-[320px] lg:h-[460px]"
              regions={regions}
              hazards={hazards}
              hospitals={hospitals}
              shelters={shelters}
              sensors={sensors}
              roadEdges={roadEdges}
              reports={citizenReports}
              customRoutePolyline={route?.polyline}
              userMarkerCoords={userCoords}
              homeMarkerCoords={[activeHome.lat, activeHome.lng]}
              showLayerControls={false}
              onMapClick={(lat, lng) => {
                setHomeLabel(`Pinned Home (${lat.toFixed(3)}, ${lng.toFixed(3)})`);
                setHomeLat(lat.toFixed(5));
                setHomeLng(lng.toFixed(5));
                setEditingHome(true);
              }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
