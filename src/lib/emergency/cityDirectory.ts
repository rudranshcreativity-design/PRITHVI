export type PlaceRiskLevel = 'Low' | 'Moderate' | 'Warning' | 'Critical';

export interface PlaceSnapshot {
  id: string;
  name: string;
  state: string;
  lat: number;
  lng: number;
  regionId?: string; // matches DEMO_REGIONS when inside Cuttack demo corridor
  temperatureC: number;
  humidityPct: number;
  windKmh: number;
  rainfallMmHr: number;
  aqi: number;
  riskLevel: PlaceRiskLevel;
  headline: string;
  advisory: string;
  recommendedAction: string;
  nearbyHospitals: { name: string; distanceLabel: string; phone: string; type: string }[];
  nearbyShelters: { name: string; freeSpots: number; elevationM: number }[];
  provenance: 'LIVE' | 'SIMULATED';
  isCurrentLocation?: boolean;
}

export const BUILTIN_PLACES: PlaceSnapshot[] = [
  {
    id: 'cuttack',
    name: 'Cuttack',
    state: 'Odisha',
    lat: 20.464,
    lng: 85.88,
    regionId: 'central-cuttack',
    temperatureC: 31,
    humidityPct: 78,
    windKmh: 28,
    rainfallMmHr: 42,
    aqi: 146,
    riskLevel: 'Critical',
    headline: 'Heavy waterlogging watch near Badambadi & Link Road',
    advisory: 'Simulated culvert gauge near Badambadi crossed 35 cm threshold. Avoid low-lying underpasses.',
    recommendedAction: 'Use Ring Road / CDA bypass, keep emergency kit ready, and dial 112 if trapped.',
    nearbyHospitals: [
      { name: 'SCB Medical College & Hospital', distanceLabel: '1.8 km', phone: '108', type: 'Tertiary Trauma' },
      { name: 'City Hospital — CDA Sector 9', distanceLabel: '4.2 km', phone: '108', type: 'District' },
      { name: 'District HQ Hospital Cuttack', distanceLabel: '1.2 km', phone: '108', type: 'District' },
    ],
    nearbyShelters: [
      { name: 'Elevated School Complex — CDA Sector 6', freeSpots: 460, elevationM: 25 },
      { name: 'Barabati Community Hall Shelter', freeSpots: 280, elevationM: 23 },
      { name: 'Naraj High-Ground Cyclone Shelter', freeSpots: 335, elevationM: 31 },
    ],
    provenance: 'SIMULATED',
  },
  {
    id: 'bhubaneswar',
    name: 'Bhubaneswar',
    state: 'Odisha',
    lat: 20.2961,
    lng: 85.8245,
    temperatureC: 32,
    humidityPct: 72,
    windKmh: 22,
    rainfallMmHr: 18,
    aqi: 124,
    riskLevel: 'Warning',
    headline: 'Urban storm-drain advisory around Acharya Vihar & Nayapalli',
    advisory: 'Localized showers may slow NH-16 service lanes during peak evening hours.',
    recommendedAction: 'Allow extra travel time and avoid parking beside open stormwater drains.',
    nearbyHospitals: [
      { name: 'AIIMS Bhubaneswar', distanceLabel: '6.5 km', phone: '108', type: 'Tertiary' },
      { name: 'Capital Hospital Unit-6', distanceLabel: '2.9 km', phone: '108', type: 'District' },
    ],
    nearbyShelters: [
      { name: 'Kalinga Stadium Relief Hall (Demo)', freeSpots: 620, elevationM: 45 },
      { name: 'Unit-9 Community Shelter (Demo)', freeSpots: 210, elevationM: 42 },
    ],
    provenance: 'SIMULATED',
  },
  {
    id: 'puri',
    name: 'Puri',
    state: 'Odisha',
    lat: 19.8135,
    lng: 85.8312,
    temperatureC: 29,
    humidityPct: 86,
    windKmh: 38,
    rainfallMmHr: 29,
    aqi: 82,
    riskLevel: 'Warning',
    headline: 'Coastal swell & high-wind watch along Puri beach corridor',
    advisory: 'Strong Bay of Bengal onshore gusts expected. Fishermen advised to stay ashore.',
    recommendedAction: 'Stay back from high-tide seafront and monitor official OSDMA coastal alerts.',
    nearbyHospitals: [
      { name: 'Puri District HQ Hospital', distanceLabel: '2.1 km', phone: '108', type: 'District' },
      { name: 'Sri Jagannath Medical College', distanceLabel: '4.4 km', phone: '108', type: 'Tertiary' },
    ],
    nearbyShelters: [
      { name: 'Puri Multipurpose Cyclone Shelter', freeSpots: 540, elevationM: 16 },
      { name: 'Talabania Elevated Relief Centre', freeSpots: 390, elevationM: 14 },
    ],
    provenance: 'SIMULATED',
  },
  {
    id: 'konark',
    name: 'Konark',
    state: 'Odisha',
    lat: 19.8876,
    lng: 86.0945,
    temperatureC: 30,
    humidityPct: 84,
    windKmh: 34,
    rainfallMmHr: 14,
    aqi: 74,
    riskLevel: 'Moderate',
    headline: 'Moderate coastal gust advisory near Chandrabhaga',
    advisory: 'Passing rain squalls possible along Marine Drive.',
    recommendedAction: 'Check wind updates before coastal travel.',
    nearbyHospitals: [
      { name: 'Konark Primary Health Centre', distanceLabel: '1.5 km', phone: '108', type: 'PHC' },
      { name: 'Gop Community Health Centre', distanceLabel: '8.2 km', phone: '108', type: 'Community' },
    ],
    nearbyShelters: [
      { name: 'Konark Cyclone Shelter (Demo)', freeSpots: 320, elevationM: 15 },
    ],
    provenance: 'SIMULATED',
  },
  {
    id: 'paradip',
    name: 'Paradip',
    state: 'Odisha',
    lat: 20.3166,
    lng: 86.6114,
    temperatureC: 29,
    humidityPct: 88,
    windKmh: 44,
    rainfallMmHr: 36,
    aqi: 158,
    riskLevel: 'Critical',
    headline: 'High coastal wind & port approach surge watch',
    advisory: 'Elevated squall risk near estuary docks and low-lying coastal settlements.',
    recommendedAction: 'Secure loose rooftops and move to designated cyclone shelters if advised.',
    nearbyHospitals: [
      { name: 'Paradip Port Trust Hospital', distanceLabel: '2.4 km', phone: '108', type: 'District' },
    ],
    nearbyShelters: [
      { name: 'Paradip High-Elevation Shelter', freeSpots: 480, elevationM: 18 },
    ],
    provenance: 'SIMULATED',
  },
  {
    id: 'sambalpur',
    name: 'Sambalpur',
    state: 'Odisha',
    lat: 21.4669,
    lng: 83.9812,
    temperatureC: 35,
    humidityPct: 54,
    windKmh: 16,
    rainfallMmHr: 4,
    aqi: 108,
    riskLevel: 'Moderate',
    headline: 'Warm afternoon conditions · Hirakud upstream steady',
    advisory: 'Dry spells prevailing; stay hydrated during midday outdoor work.',
    recommendedAction: 'Carry drinking water and follow local river-release advisories.',
    nearbyHospitals: [
      { name: 'VIMSAR Burla Medical College', distanceLabel: '9.5 km', phone: '108', type: 'Tertiary' },
      { name: 'Sambalpur DHH', distanceLabel: '2.2 km', phone: '108', type: 'District' },
    ],
    nearbyShelters: [
      { name: 'Ainthapali Civic Relief Hall', freeSpots: 290, elevationM: 154 },
    ],
    provenance: 'SIMULATED',
  },
  {
    id: 'rourkela',
    name: 'Rourkela',
    state: 'Odisha',
    lat: 22.2604,
    lng: 84.8536,
    temperatureC: 33,
    humidityPct: 48,
    windKmh: 14,
    rainfallMmHr: 2,
    aqi: 138,
    riskLevel: 'Low',
    headline: 'Normal weather conditions across Rourkela urban zones',
    advisory: 'Light industrial particulate rise in the evening; conditions otherwise stable.',
    recommendedAction: 'No active weather emergency. Keep SOS accessible for quick help.',
    nearbyHospitals: [
      { name: 'Ispat General Hospital', distanceLabel: '3.1 km', phone: '108', type: 'Tertiary' },
      { name: 'RGH Panposh', distanceLabel: '4.8 km', phone: '108', type: 'District' },
    ],
    nearbyShelters: [
      { name: 'Sector-5 Civic Relief Centre', freeSpots: 350, elevationM: 218 },
    ],
    provenance: 'SIMULATED',
  },
  {
    id: 'balasore',
    name: 'Balasore',
    state: 'Odisha',
    lat: 21.4934,
    lng: 86.9135,
    temperatureC: 30,
    humidityPct: 81,
    windKmh: 26,
    rainfallMmHr: 21,
    aqi: 94,
    riskLevel: 'Moderate',
    headline: 'Subarnarekha / Budhabalanga monitoring watch',
    advisory: 'Light to moderate rain across northern coastal blocks.',
    recommendedAction: 'Avoid swollen river crossings after dark.',
    nearbyHospitals: [
      { name: 'Fakir Mohan Medical College', distanceLabel: '3.2 km', phone: '108', type: 'Tertiary' },
    ],
    nearbyShelters: [
      { name: 'Balasore Multipurpose Shelter', freeSpots: 410, elevationM: 19 },
    ],
    provenance: 'SIMULATED',
  },
  {
    id: 'berhampur',
    name: 'Berhampur',
    state: 'Odisha',
    lat: 19.3149,
    lng: 84.7941,
    temperatureC: 31,
    humidityPct: 76,
    windKmh: 20,
    rainfallMmHr: 9,
    aqi: 89,
    riskLevel: 'Low',
    headline: 'Generally calm conditions in Ganjam corridor',
    advisory: 'Scattered coastal breeze with mild evening showers possible.',
    recommendedAction: 'Normal travel; keep helpline 112 handy.',
    nearbyHospitals: [
      { name: 'MKCG Medical College & Hospital', distanceLabel: '2.6 km', phone: '108', type: 'Tertiary' },
    ],
    nearbyShelters: [
      { name: 'Berhampur Town Hall Shelter', freeSpots: 310, elevationM: 24 },
    ],
    provenance: 'SIMULATED',
  },
  {
    id: 'kolkata',
    name: 'Kolkata',
    state: 'West Bengal',
    lat: 22.5726,
    lng: 88.3639,
    temperatureC: 31,
    humidityPct: 77,
    windKmh: 19,
    rainfallMmHr: 12,
    aqi: 162,
    riskLevel: 'Moderate',
    headline: 'Humid urban air advisory with passing rain',
    advisory: 'Elevated particulate levels and minor evening waterlogging risk in central lanes.',
    recommendedAction: 'Sensitive groups should limit strenuous outdoor activity.',
    nearbyHospitals: [
      { name: 'SSKM Medical College Hospital', distanceLabel: '3.5 km', phone: '108', type: 'Tertiary' },
    ],
    nearbyShelters: [
      { name: 'Metro Civic Relief Centre (Demo)', freeSpots: 500, elevationM: 9 },
    ],
    provenance: 'SIMULATED',
  },
  {
    id: 'delhi',
    name: 'New Delhi',
    state: 'Delhi',
    lat: 28.6139,
    lng: 77.209,
    temperatureC: 24,
    humidityPct: 52,
    windKmh: 12,
    rainfallMmHr: 0,
    aqi: 248,
    riskLevel: 'Warning',
    headline: 'Poor air quality advisory across NCR corridor',
    advisory: 'High PM2.5 haze reducing morning visibility.',
    recommendedAction: 'Wear an N95 mask outdoors and keep windows closed at night.',
    nearbyHospitals: [
      { name: 'AIIMS New Delhi', distanceLabel: '4.1 km', phone: '108', type: 'Tertiary' },
    ],
    nearbyShelters: [
      { name: 'District Emergency Relief Hub (Demo)', freeSpots: 640, elevationM: 216 },
    ],
    provenance: 'SIMULATED',
  },
  {
    id: 'mumbai',
    name: 'Mumbai',
    state: 'Maharashtra',
    lat: 19.076,
    lng: 72.8777,
    temperatureC: 30,
    humidityPct: 80,
    windKmh: 24,
    rainfallMmHr: 16,
    aqi: 132,
    riskLevel: 'Moderate',
    headline: 'High-tide coastal caution along western seafront',
    advisory: 'Moderate coastal winds and localized traffic slowdowns during showers.',
    recommendedAction: 'Monitor tide timings before visiting coastal promenades.',
    nearbyHospitals: [
      { name: 'KEM Hospital Parel', distanceLabel: '3.8 km', phone: '108', type: 'Tertiary' },
    ],
    nearbyShelters: [
      { name: 'BMC Civic School Shelter (Demo)', freeSpots: 420, elevationM: 14 },
    ],
    provenance: 'SIMULATED',
  },
  {
    id: 'bengaluru',
    name: 'Bengaluru',
    state: 'Karnataka',
    lat: 12.9716,
    lng: 77.5946,
    temperatureC: 25,
    humidityPct: 62,
    windKmh: 15,
    rainfallMmHr: 3,
    aqi: 78,
    riskLevel: 'Low',
    headline: 'Pleasant & stable conditions across Bengaluru',
    advisory: 'No major hazard warnings active right now.',
    recommendedAction: 'Standard safety readiness.',
    nearbyHospitals: [
      { name: 'Victoria Hospital', distanceLabel: '2.9 km', phone: '108', type: 'Tertiary' },
    ],
    nearbyShelters: [
      { name: 'Civic Community Hall (Demo)', freeSpots: 360, elevationM: 920 },
    ],
    provenance: 'SIMULATED',
  },
  {
    id: 'hyderabad',
    name: 'Hyderabad',
    state: 'Telangana',
    lat: 17.385,
    lng: 78.4867,
    temperatureC: 29,
    humidityPct: 58,
    windKmh: 14,
    rainfallMmHr: 0,
    aqi: 112,
    riskLevel: 'Low',
    headline: 'Clear skies & steady visibility in Hyderabad',
    advisory: 'Mild afternoon warmth; normal emergency readiness.',
    recommendedAction: 'Stay hydrated and keep emergency numbers saved.',
    nearbyHospitals: [
      { name: 'Osmania General Hospital', distanceLabel: '3.4 km', phone: '108', type: 'Tertiary' },
    ],
    nearbyShelters: [
      { name: 'GHMC Relief Hall (Demo)', freeSpots: 380, elevationM: 505 },
    ],
    provenance: 'SIMULATED',
  },
  {
    id: 'chennai',
    name: 'Chennai',
    state: 'Tamil Nadu',
    lat: 13.0827,
    lng: 80.2707,
    temperatureC: 31,
    humidityPct: 79,
    windKmh: 27,
    rainfallMmHr: 15,
    aqi: 96,
    riskLevel: 'Moderate',
    headline: 'Bay of Bengal sea-breeze & passing rain watch',
    advisory: 'Light coastal squalls possible near Marina & Adyar corridors.',
    recommendedAction: 'Avoid waterlogged subways during downpours.',
    nearbyHospitals: [
      { name: 'Rajiv Gandhi Govt General Hospital', distanceLabel: '2.5 km', phone: '108', type: 'Tertiary' },
    ],
    nearbyShelters: [
      { name: 'GCC Relief Centre (Demo)', freeSpots: 450, elevationM: 6 },
    ],
    provenance: 'SIMULATED',
  },
];

export function distanceKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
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

export function findNearestPlace(lat: number, lng: number): PlaceSnapshot {
  let best = BUILTIN_PLACES[0];
  let bestDist = Infinity;
  for (const place of BUILTIN_PLACES) {
    const d = distanceKm(lat, lng, place.lat, place.lng);
    if (d < bestDist) {
      bestDist = d;
      best = place;
    }
  }
  if (bestDist <= 65) {
    return { ...best, isCurrentLocation: true };
  }
  return {
    id: `gps-${lat.toFixed(2)}-${lng.toFixed(2)}`,
    name: `${lat.toFixed(3)}°N, ${lng.toFixed(3)}°E`,
    state: 'Current GPS Location',
    lat,
    lng,
    temperatureC: 29,
    humidityPct: 70,
    windKmh: 18,
    rainfallMmHr: 0,
    aqi: 95,
    riskLevel: 'Low',
    headline: 'Monitoring live coordinates',
    advisory: 'Using your live GPS coordinates. Search any city above to compare conditions.',
    recommendedAction: 'Keep Emergency 112 and One-Step SOS ready in case conditions change.',
    nearbyHospitals: [
      { name: 'Nearest Emergency Hospital (Call 108)', distanceLabel: 'Live dispatch', phone: '108', type: 'Ambulance' },
    ],
    nearbyShelters: [
      { name: 'Follow local district shelter advisory', freeSpots: 0, elevationM: 0 },
    ],
    provenance: 'SIMULATED',
    isCurrentLocation: true,
  };
}

export function searchBuiltinPlaces(query: string): PlaceSnapshot[] {
  const q = query.trim().toLowerCase();
  if (!q) return BUILTIN_PLACES.slice(0, 8);
  return BUILTIN_PLACES.filter(
    (p) =>
      p.name.toLowerCase().includes(q) ||
      p.state.toLowerCase().includes(q) ||
      p.id.toLowerCase().includes(q)
  ).slice(0, 8);
}

export function computeRiskFromWeather(input: {
  rainfallMmHr: number;
  windKmh: number;
  temperatureC: number;
}): { riskLevel: PlaceRiskLevel; headline: string; advisory: string; recommendedAction: string } {
  if (input.rainfallMmHr >= 35 || input.windKmh >= 60 || input.temperatureC >= 44) {
    return {
      riskLevel: 'Critical',
      headline:
        input.rainfallMmHr >= 35
          ? 'Severe rainfall / flood risk detected'
          : input.windKmh >= 60
            ? 'Severe storm wind warning'
            : 'Extreme heatwave danger',
      advisory: `Live weather reports ${input.rainfallMmHr.toFixed(1)} mm/h rain, ${Math.round(input.windKmh)} km/h wind, ${Math.round(input.temperatureC)}°C.`,
      recommendedAction: 'Stay indoors on higher ground, monitor official alerts, and keep 112 / SOS ready.',
    };
  }
  if (input.rainfallMmHr >= 15 || input.windKmh >= 40 || input.temperatureC >= 40) {
    return {
      riskLevel: 'Warning',
      headline:
        input.rainfallMmHr >= 15
          ? 'Heavy rainfall watch active'
          : input.windKmh >= 40
            ? 'Strong wind advisory'
            : 'High heat advisory',
      advisory: `Live weather reports ${input.rainfallMmHr.toFixed(1)} mm/h rain, ${Math.round(input.windKmh)} km/h wind, ${Math.round(input.temperatureC)}°C.`,
      recommendedAction: 'Limit non-essential travel and charge backup devices.',
    };
  }
  if (input.rainfallMmHr >= 4 || input.windKmh >= 26 || input.temperatureC >= 36) {
    return {
      riskLevel: 'Moderate',
      headline: 'Mild weather change observed',
      advisory: `Live weather shows ${input.rainfallMmHr.toFixed(1)} mm/h rain, ${Math.round(input.windKmh)} km/h wind, ${Math.round(input.temperatureC)}°C.`,
      recommendedAction: 'Plan outdoor travel with caution and watch local updates.',
    };
  }
  return {
    riskLevel: 'Low',
    headline: 'Stable local conditions right now',
    advisory: `Live weather shows ${Math.round(input.temperatureC)}°C, ${Math.round(input.windKmh)} km/h wind, dry skies.`,
    recommendedAction: 'No active weather alert. One-step SOS remains available anytime.',
  };
}

export async function searchRemotePlaces(query: string, signal?: AbortSignal): Promise<PlaceSnapshot[]> {
  const q = query.trim();
  if (q.length < 2) return searchBuiltinPlaces(q);

  try {
    const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=6&language=en&format=json`;
    const res = await fetch(url, { signal });
    if (!res.ok) return searchBuiltinPlaces(q);
    const data = (await res.json()) as {
      results?: {
        id: number;
        name: string;
        admin1?: string;
        country?: string;
        latitude: number;
        longitude: number;
      }[];
    };
    const remote = (data.results || []).map((r): PlaceSnapshot => {
      const localMatch = BUILTIN_PLACES.find(
        (b) => b.name.toLowerCase() === r.name.toLowerCase() || distanceKm(b.lat, b.lng, r.latitude, r.longitude) < 12
      );
      if (localMatch) {
        return { ...localMatch, state: r.admin1 || r.country || localMatch.state };
      }
      return {
        id: `geo-${r.id}`,
        name: r.name,
        state: [r.admin1, r.country].filter(Boolean).join(', ') || 'Searched Place',
        lat: r.latitude,
        lng: r.longitude,
        temperatureC: 28,
        humidityPct: 64,
        windKmh: 16,
        rainfallMmHr: 0,
        aqi: 92,
        riskLevel: 'Low',
        headline: `Checking conditions for ${r.name}`,
        advisory: 'Showing real-time forecast when reachable, with local emergency shortcuts ready.',
        recommendedAction: 'Call 112 (India) or local emergency services for urgent help.',
        nearbyHospitals: [
          { name: `Emergency Ambulance (${r.name})`, distanceLabel: 'Quick Dial', phone: '108', type: 'Ambulance' },
        ],
        nearbyShelters: [
          { name: `Check local district relief centre (${r.name})`, freeSpots: 0, elevationM: 0 },
        ],
        provenance: 'SIMULATED',
      };
    });

    const local = searchBuiltinPlaces(q);
    const seen = new Set(local.map((p) => p.name.toLowerCase()));
    return [...local, ...remote.filter((r) => !seen.has(r.name.toLowerCase()))].slice(0, 8);
  } catch {
    return searchBuiltinPlaces(q);
  }
}

export async function fetchLiveWeatherForPlace(
  place: PlaceSnapshot,
  signal?: AbortSignal
): Promise<PlaceSnapshot> {
  try {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${place.lat.toFixed(4)}&longitude=${place.lng.toFixed(4)}&current=temperature_2m,relative_humidity_2m,precipitation,wind_speed_10m&timezone=auto`;
    const res = await fetch(url, { signal });
    if (!res.ok) return place;
    const json = (await res.json()) as {
      current?: {
        temperature_2m?: number;
        relative_humidity_2m?: number;
        precipitation?: number;
        wind_speed_10m?: number;
      };
    };
    const cur = json.current;
    if (!cur || typeof cur.temperature_2m !== 'number') return place;
    const temp = Math.round(cur.temperature_2m);
    const humidity = Math.round(cur.relative_humidity_2m ?? place.humidityPct);
    const wind = Math.round(cur.wind_speed_10m ?? place.windKmh);
    const rain = Number((cur.precipitation ?? 0).toFixed(1));
    const evalRisk = computeRiskFromWeather({
      rainfallMmHr: rain,
      windKmh: wind,
      temperatureC: temp,
    });
    return {
      ...place,
      temperatureC: temp,
      humidityPct: humidity,
      windKmh: wind,
      rainfallMmHr: rain,
      riskLevel: evalRisk.riskLevel,
      headline: evalRisk.headline,
      advisory: evalRisk.advisory,
      recommendedAction: evalRisk.recommendedAction,
      provenance: 'LIVE',
    };
  } catch {
    return place;
  }
}
