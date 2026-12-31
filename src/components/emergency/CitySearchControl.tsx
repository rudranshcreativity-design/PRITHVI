import { useEffect, useRef, useState } from 'react';
import { Crosshair, Loader2, MapPin, Search, X } from 'lucide-react';
import {
  BUILTIN_PLACES,
  searchBuiltinPlaces,
  searchRemotePlaces,
  type PlaceSnapshot,
} from '../../lib/emergency/cityDirectory';

interface CitySearchControlProps {
  activePlace: PlaceSnapshot;
  isUsingGps: boolean;
  gpsStatus?: 'idle' | 'locating' | 'tracking' | 'paused' | 'denied' | 'unavailable';
  locating: boolean;
  onSelectPlace: (place: PlaceSnapshot) => void;
  onUseMyLocation: () => void;
}

export function CitySearchControl({
  activePlace,
  isUsingGps,
  gpsStatus = 'idle',
  locating,
  onSelectPlace,
  onUseMyLocation,
}: CitySearchControlProps) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [searching, setSearching] = useState(false);
  const [results, setResults] = useState<PlaceSnapshot[]>(BUILTIN_PLACES.slice(0, 7));
  const wrapperRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, []);

  useEffect(() => {
    const q = query.trim();
    if (!q) {
      setResults(BUILTIN_PLACES.slice(0, 7));
      setSearching(false);
      return;
    }

    // Immediate local matches so typing never lags
    setResults(searchBuiltinPlaces(q));
    if (q.length < 2) return;

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setSearching(true);
      const list = await searchRemotePlaces(q, controller.signal);
      if (!controller.signal.aborted) {
        setResults(list);
        setSearching(false);
      }
    }, 280);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  const handlePick = (place: PlaceSnapshot) => {
    onSelectPlace(place);
    setQuery('');
    setOpen(false);
  };

  return (
    <div ref={wrapperRef} className="relative flex flex-col sm:flex-row sm:items-center gap-2 w-full">
      <div className="relative flex-1 min-w-0">
        <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="search"
          value={query}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          placeholder="Search another city or place (e.g. Puri, Bhubaneswar, Delhi)…"
          aria-label="Search city or place"
          className="w-full h-10 bg-black/40 border border-white/15 rounded-xl pl-9 pr-9 text-xs text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-sky-400 transition-colors"
        />
        {(query || searching) && (
          <div className="absolute right-2.5 top-1/2 -translate-y-1/2 flex items-center gap-1">
            {searching ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin text-sky-400" />
            ) : (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Clear city search"
                className="p-0.5 text-slate-400 hover:text-white"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        )}

        {open && (
          <div className="absolute left-0 right-0 mt-1.5 rounded-xl bg-[#0B1120]/98 border border-white/15 shadow-2xl overflow-hidden z-50 max-h-72 overflow-y-auto">
            <div className="px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wide text-slate-400 border-b border-white/10">
              {query.trim() ? 'Matching Cities & Places' : 'Quick Select City / Place'}
            </div>
            {results.length === 0 ? (
              <div className="px-3 py-4 text-xs text-slate-400 text-center">
                No matching places found. Try a city name like Puri or Mumbai.
              </div>
            ) : (
              results.map((p) => {
                const isActive = p.id === activePlace.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => handlePick(p)}
                    className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 text-left text-xs border-b last:border-b-0 border-white/8 transition-colors ${
                      isActive ? 'bg-sky-500/20 text-sky-100' : 'hover:bg-white/[0.06] text-slate-100'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <MapPin className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                      <div className="min-w-0">
                        <div className="font-semibold truncate">{p.name}</div>
                        <div className="text-[10px] text-slate-400 truncate">{p.state}</div>
                      </div>
                    </div>
                    <span
                      className={`text-[10px] font-mono px-2 py-0.5 rounded-md shrink-0 ${
                        p.riskLevel === 'Critical'
                          ? 'bg-rose-500/20 text-rose-300'
                          : p.riskLevel === 'Warning'
                            ? 'bg-amber-500/20 text-amber-300'
                            : p.riskLevel === 'Moderate'
                              ? 'bg-sky-500/20 text-sky-300'
                              : 'bg-emerald-500/20 text-emerald-300'
                      }`}
                    >
                      {p.riskLevel}
                    </span>
                  </button>
                );
              })
            )}
          </div>
        )}
      </div>

      <button
        type="button"
        onClick={onUseMyLocation}
        className={`h-10 px-3.5 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 border transition-colors ${
          isUsingGps && gpsStatus === 'tracking'
            ? 'bg-emerald-500/18 border-emerald-400/45 text-emerald-200 hover:bg-emerald-500/25'
            : isUsingGps && (gpsStatus === 'denied' || gpsStatus === 'unavailable')
              ? 'bg-amber-500/15 border-amber-400/45 text-amber-200 hover:bg-amber-500/25'
              : 'bg-sky-600 hover:bg-sky-500 border-sky-400/50 text-white'
        }`}
      >
        {locating ? (
          <Loader2 className="w-3.5 h-3.5 animate-spin" />
        ) : (
          <Crosshair className="w-3.5 h-3.5" />
        )}
        <span>
          {isUsingGps && gpsStatus === 'tracking'
            ? 'Live GPS Active'
            : isUsingGps && (gpsStatus === 'denied' || gpsStatus === 'unavailable')
              ? 'Retry GPS'
              : 'My Location'}
        </span>
      </button>
    </div>
  );
}
