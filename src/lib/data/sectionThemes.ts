import type { NavSectionId } from '../../types/prithvi';

import overviewBarabati from '../../assets/images/odisha_barabati_cuttack_1797847708040.jpg';
import hazardsPuri from '../../assets/images/odisha_puri_beach_1797837717554.jpg';
import geospatialEasternGhats from '../../assets/images/odisha_eastern_ghats_1797847709473.jpg';
import mathKonarkWheel from '../../assets/images/odisha_konark_wheel_night_1797847710916.jpg';
import operationsDhabaleswar from '../../assets/images/odisha_dhabaleswar_night_1797847711031.jpg';
import citizenMahanadi from '../../assets/images/odisha_cuttack_mahanadi_1797837717799.jpg';
import environmentBhitarkanika from '../../assets/images/odisha_bhitarkanika_dusk_1797847711724.jpg';
import analyticsChilika from '../../assets/images/odisha_chilika_lake_1797837716692.jpg';
import adminLingaraj from '../../assets/images/odisha_lingaraj_twilight_1797847712409.jpg';

export interface SectionTheme {
  id: NavSectionId;
  backdrop: string;
  backdropAlt: string;
  opacityClass: string;
  scrim: string;
  accentHex: string;
  accentText: string;
  accentBg: string;
  accentBorder: string;
  kickerLabel: string;
}

export const SECTION_THEMES: Record<NavSectionId, SectionTheme> = {
  overview: {
    id: 'overview',
    backdrop: overviewBarabati,
    backdropAlt: 'Barabati Fort moat and Mahanadi riverfront in Cuttack, Odisha at twilight',
    opacityClass: 'opacity-[0.54]',
    scrim:
      'radial-gradient(circle at 18% 0%, rgba(14, 165, 233, 0.20), transparent 46%), radial-gradient(circle at 86% 14%, rgba(251, 191, 36, 0.14), transparent 40%), linear-gradient(180deg, rgba(6, 11, 22, 0.44) 0%, rgba(6, 11, 22, 0.72) 100%)',
    accentHex: '#38bdf8',
    accentText: 'text-sky-300',
    accentBg: 'bg-sky-500/18',
    accentBorder: 'border-sky-400/45',
    kickerLabel: 'Command Overview · Cuttack',
  },
  hazards: {
    id: 'hazards',
    backdrop: hazardsPuri,
    backdropAlt: 'Puri coastline and temple silhouette along the Bay of Bengal at dusk, Odisha',
    opacityClass: 'opacity-[0.50]',
    scrim:
      'radial-gradient(circle at 75% 15%, rgba(245, 158, 11, 0.20), transparent 44%), radial-gradient(circle at 15% 8%, rgba(239, 68, 68, 0.14), transparent 40%), linear-gradient(180deg, rgba(8, 11, 22, 0.48) 0%, rgba(6, 10, 19, 0.76) 100%)',
    accentHex: '#fbbf24',
    accentText: 'text-amber-300',
    accentBg: 'bg-amber-500/18',
    accentBorder: 'border-amber-400/45',
    kickerLabel: 'Hazard Intelligence · Puri Coast',
  },
  geospatial: {
    id: 'geospatial',
    backdrop: geospatialEasternGhats,
    backdropAlt: 'Eastern Ghats hills and braided Mahanadi river delta in Odisha at twilight',
    opacityClass: 'opacity-[0.58]',
    scrim:
      'radial-gradient(circle at 22% 10%, rgba(34, 211, 238, 0.20), transparent 44%), radial-gradient(circle at 80% 25%, rgba(14, 165, 233, 0.15), transparent 42%), linear-gradient(180deg, rgba(5, 10, 20, 0.42) 0%, rgba(5, 10, 20, 0.70) 100%)',
    accentHex: '#22d3ee',
    accentText: 'text-cyan-300',
    accentBg: 'bg-cyan-500/18',
    accentBorder: 'border-cyan-400/45',
    kickerLabel: 'Geospatial Twin · Eastern Ghats',
  },
  math: {
    id: 'math',
    backdrop: mathKonarkWheel,
    backdropAlt: 'Konark Sun Temple carved stone chariot wheel under indigo night sky, Odisha',
    opacityClass: 'opacity-[0.50]',
    scrim:
      'radial-gradient(circle at 72% 18%, rgba(139, 92, 246, 0.22), transparent 45%), radial-gradient(circle at 18% 12%, rgba(251, 191, 36, 0.12), transparent 40%), linear-gradient(180deg, rgba(8, 10, 26, 0.46) 0%, rgba(6, 9, 22, 0.76) 100%)',
    accentHex: '#a78bfa',
    accentText: 'text-violet-300',
    accentBg: 'bg-violet-500/18',
    accentBorder: 'border-violet-400/45',
    kickerLabel: 'PMIE Mathematics · Konark',
  },
  operations: {
    id: 'operations',
    backdrop: operationsDhabaleswar,
    backdropAlt: 'Dhabaleswar suspension bridge over the Mahanadi River near Cuttack at blue hour',
    opacityClass: 'opacity-[0.54]',
    scrim:
      'radial-gradient(circle at 30% 20%, rgba(245, 158, 11, 0.16), transparent 42%), radial-gradient(circle at 80% 10%, rgba(14, 165, 233, 0.20), transparent 45%), linear-gradient(180deg, rgba(6, 12, 24, 0.44) 0%, rgba(6, 10, 20, 0.74) 100%)',
    accentHex: '#38bdf8',
    accentText: 'text-sky-300',
    accentBg: 'bg-sky-500/18',
    accentBorder: 'border-sky-400/45',
    kickerLabel: 'Resilience Operations · Dhabaleswar',
  },
  citizen: {
    id: 'citizen',
    backdrop: citizenMahanadi,
    backdropAlt: 'Mahanadi river corridor at Cuttack twilight, Odisha',
    opacityClass: 'opacity-[0.50]',
    scrim:
      'radial-gradient(circle at 20% 8%, rgba(251, 191, 36, 0.20), transparent 45%), radial-gradient(circle at 82% 16%, rgba(14, 165, 233, 0.18), transparent 42%), linear-gradient(180deg, rgba(8, 12, 24, 0.48) 0%, rgba(6, 10, 20, 0.76) 100%)',
    accentHex: '#fbbf24',
    accentText: 'text-amber-300',
    accentBg: 'bg-amber-500/18',
    accentBorder: 'border-amber-400/45',
    kickerLabel: 'Citizen Intelligence · Mahanadi',
  },
  environment: {
    id: 'environment',
    backdrop: environmentBhitarkanika,
    backdropAlt: 'Bhitarkanika mangrove forest waterways and coastal estuary in Odisha at dusk',
    opacityClass: 'opacity-[0.56]',
    scrim:
      'radial-gradient(circle at 80% 14%, rgba(45, 212, 191, 0.18), transparent 45%), radial-gradient(circle at 20% 10%, rgba(16, 185, 129, 0.16), transparent 42%), linear-gradient(180deg, rgba(5, 14, 18, 0.44) 0%, rgba(5, 11, 16, 0.74) 100%)',
    accentHex: '#2dd4bf',
    accentText: 'text-teal-300',
    accentBg: 'bg-teal-500/18',
    accentBorder: 'border-teal-400/45',
    kickerLabel: 'Environment & Climate · Bhitarkanika',
  },
  analytics: {
    id: 'analytics',
    backdrop: analyticsChilika,
    backdropAlt: 'Chilika lagoon dusk horizon over Odisha coast',
    opacityClass: 'opacity-[0.52]',
    scrim:
      'radial-gradient(circle at 75% 15%, rgba(56, 189, 248, 0.20), transparent 44%), radial-gradient(circle at 18% 12%, rgba(99, 102, 241, 0.20), transparent 42%), linear-gradient(180deg, rgba(7, 11, 24, 0.46) 0%, rgba(6, 10, 20, 0.76) 100%)',
    accentHex: '#818cf8',
    accentText: 'text-indigo-300',
    accentBg: 'bg-indigo-500/18',
    accentBorder: 'border-indigo-400/45',
    kickerLabel: 'Analytics & Research · Chilika',
  },
  admin: {
    id: 'admin',
    backdrop: adminLingaraj,
    backdropAlt: 'Lingaraj Temple spire illuminated at twilight in Bhubaneswar, Odisha',
    opacityClass: 'opacity-[0.50]',
    scrim:
      'radial-gradient(circle at 20% 10%, rgba(56, 189, 248, 0.18), transparent 42%), radial-gradient(circle at 82% 20%, rgba(251, 191, 36, 0.16), transparent 40%), linear-gradient(180deg, rgba(7, 11, 22, 0.48) 0%, rgba(6, 10, 19, 0.78) 100%)',
    accentHex: '#38bdf8',
    accentText: 'text-sky-300',
    accentBg: 'bg-sky-500/18',
    accentBorder: 'border-sky-400/45',
    kickerLabel: 'Administration · Bhubaneswar',
  },
};

export const CITIZEN_PORTAL_THEME = {
  backdrop: citizenMahanadi,
  scrim:
    'radial-gradient(circle at 18% 0%, rgba(251, 191, 36, 0.22), transparent 46%), radial-gradient(circle at 84% 10%, rgba(14, 165, 233, 0.22), transparent 44%), linear-gradient(180deg, rgba(7, 11, 24, 0.46) 0%, rgba(6, 10, 20, 0.74) 100%)',
};
