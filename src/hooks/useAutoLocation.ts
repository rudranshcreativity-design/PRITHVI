import { useCallback, useEffect, useRef, useState } from 'react';

export type LocationStatus = 'idle' | 'locating' | 'tracking' | 'paused' | 'denied' | 'unavailable';

interface LandmarkPoint {
  name: string;
  lat: number;
  lng: number;
}

const ODISHA_LANDMARKS: LandmarkPoint[] = [
  { name: 'Barabati Fort, Cuttack', lat: 20.4716, lng: 85.8686 },
  { name: 'CDA Sector 6, Cuttack', lat: 20.4865, lng: 85.8452 },
  { name: 'Badambadi, Cuttack', lat: 20.4534, lng: 85.8828 },
  { name: 'Ravenshaw University, Cuttack', lat: 20.4648, lng: 85.8955 },
  { name: 'SCB Medical, Cuttack', lat: 20.4711, lng: 85.8878 },
  { name: 'Jobra Barrage, Cuttack', lat: 20.4754, lng: 85.9025 },
  { name: 'Chandi Chhak, Cuttack', lat: 20.4682, lng: 85.8758 },
  { name: 'Link Road, Cuttack', lat: 20.4496, lng: 85.8754 },
  { name: 'Naraj, Cuttack', lat: 20.4748, lng: 85.7642 },
  { name: 'Dhabaleswar, Cuttack', lat: 20.5112, lng: 85.7885 },
  { name: 'Bhubaneswar, Odisha', lat: 20.2961, lng: 85.8245 },
  { name: 'Puri, Odisha', lat: 19.8135, lng: 85.8312 },
  { name: 'Konark, Odisha', lat: 19.8876, lng: 86.0945 },
  { name: 'Chilika Lagoon, Odisha', lat: 19.7199, lng: 85.3206 },
];

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function matchNearestLocality(lat: number, lng: number): string {
  let best = ODISHA_LANDMARKS[0];
  let bestDist = Infinity;
  for (const pt of ODISHA_LANDMARKS) {
    const d = haversineKm(lat, lng, pt.lat, pt.lng);
    if (d < bestDist) {
      bestDist = d;
      best = pt;
    }
  }
  if (bestDist <= 25) {
    return bestDist < 1.2 ? `Near ${best.name}` : `${best.name} (~${bestDist.toFixed(1)} km)`;
  }
  return `${lat.toFixed(4)}°N, ${lng.toFixed(4)}°E`;
}

export function useAutoLocation(autoStart = false) {
  const [coords, setCoords] = useState<[number, number] | null>(null);
  const [accuracyM, setAccuracyM] = useState<number | null>(null);
  const [locality, setLocality] = useState<string>('');
  const [status, setStatus] = useState<LocationStatus>('idle');
  const [error, setError] = useState<string>('');
  const [lastUpdated, setLastUpdated] = useState<string | null>(null);
  const watchIdRef = useRef<number | null>(null);
  const mountedRef = useRef(true);

  const applyPosition = useCallback((pos: GeolocationPosition, nextStatus: LocationStatus) => {
    if (!mountedRef.current) return;
    const lat = pos.coords.latitude;
    const lng = pos.coords.longitude;
    setCoords([lat, lng]);
    setAccuracyM(Math.round(pos.coords.accuracy));
    setLocality(matchNearestLocality(lat, lng));
    setStatus(nextStatus);
    setError('');
    setLastUpdated(
      new Date().toLocaleTimeString('en-IN', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false,
      })
    );
  }, []);

  const handleGeoError = useCallback((err: GeolocationPositionError) => {
    if (!mountedRef.current) return;
    if (err.code === err.PERMISSION_DENIED) {
      setStatus('denied');
      setError('Location permission denied. Enable GPS in your browser or enter locality manually.');
    } else if (err.code === err.POSITION_UNAVAILABLE) {
      setStatus('unavailable');
      setError('Location signal unavailable right now. You can pick a point on the map.');
    } else {
      setStatus('paused');
      setError('Location request timed out. Tap to retry.');
    }
  }, []);

  const stopTracking = useCallback(() => {
    if (watchIdRef.current !== null && typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    setStatus((prev) => (prev === 'tracking' || prev === 'locating' ? 'paused' : prev));
  }, []);

  const startTracking = useCallback(() => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setStatus('unavailable');
      setError('Geolocation is not supported in this browser.');
      return;
    }
    if (watchIdRef.current !== null) {
      navigator.geolocation.clearWatch(watchIdRef.current);
    }
    setStatus('locating');
    setError('');
    watchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => applyPosition(pos, 'tracking'),
      handleGeoError,
      { enableHighAccuracy: true, maximumAge: 15000, timeout: 12000 }
    );
  }, [applyPosition, handleGeoError]);

  const locateOnce = useCallback(() => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setStatus('unavailable');
      setError('Geolocation is not supported in this browser.');
      return;
    }
    setStatus('locating');
    setError('');
    navigator.geolocation.getCurrentPosition(
      (pos) => applyPosition(pos, watchIdRef.current !== null ? 'tracking' : 'paused'),
      handleGeoError,
      { enableHighAccuracy: true, maximumAge: 10000, timeout: 12000 }
    );
  }, [applyPosition, handleGeoError]);

  useEffect(() => {
    mountedRef.current = true;
    if (autoStart) {
      startTracking();
    }
    return () => {
      mountedRef.current = false;
      if (watchIdRef.current !== null && typeof navigator !== 'undefined' && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
    };
  }, [autoStart, startTracking]);

  return {
    coords,
    accuracyM,
    locality,
    status,
    error,
    lastUpdated,
    startTracking,
    stopTracking,
    locateOnce,
  };
}
