import type { CitizenReport, ReportCategory } from '../../types/prithvi';

export function haversineMeters(a: [number, number], b: [number, number]): number {
  const R = 6371000;
  const dLat = ((b[0] - a[0]) * Math.PI) / 180;
  const dLon = ((b[1] - a[1]) * Math.PI) / 180;
  const lat1 = (a[0] * Math.PI) / 180;
  const lat2 = (b[0] * Math.PI) / 180;
  const h =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.sin(dLon / 2) * Math.sin(dLon / 2) * Math.cos(lat1) * Math.cos(lat2);
  return 2 * R * Math.asin(Math.sqrt(h));
}

export interface VerificationResult {
  valid: boolean;
  validationErrors: string[];
  duplicateClusterId?: string;
  corroboratingCount: number;
  evidenceConfidence: number; // 0-1 (separate from priority!)
  responsePriority: number; // 0-1 (separate from confidence!)
  sensorAgreement: number; // S
  timeLocationPlausibility: number; // T
  independentCorroboration: number; // I
  mediaContextCompleteness: number; // M
  urgentEscalation: boolean;
}

/**
 * Citizen Report Verification Pipeline (Section T4.1 of PRITHVI Proposal):
 * C = 0.35S + 0.25T + 0.25I + 0.15M
 * Keeps EVENT CONFIDENCE strictly separate from RESPONSE PRIORITY so urgent reports
 * are never dropped because their confidence is low.
 */
export function evaluateCitizenReport(
  candidate: {
    category: ReportCategory;
    description: string;
    locality: string;
    coordinates: [number, number];
    severity: 'Low' | 'Moderate' | 'High' | 'Urgent';
    hasPhoto: boolean;
    consentGiven: boolean;
  },
  existingReports: CitizenReport[],
  nearbySensorActiveHazard: boolean
): VerificationResult {
  const errors: string[] = [];
  if (!candidate.description || candidate.description.trim().length < 12) {
    errors.push('Description must be at least 12 factual characters.');
  }
  if (!candidate.locality || candidate.locality.trim().length < 3) {
    errors.push('Locality or approximate landmark is required.');
  }
  if (!candidate.consentGiven) {
    errors.push('Please confirm privacy and verification consent before submitting.');
  }

  // Duplicate & proximity cluster check (within 650 m & same category)
  const matches = existingReports.filter(
    (r) => r.category === candidate.category && haversineMeters(r.coordinates, candidate.coordinates) <= 650
  );
  const duplicateClusterId =
    matches.length > 0 ? matches[0].duplicateClusterId ?? `CLU-${matches[0].id.slice(-4)}` : undefined;

  const S = nearbySensorActiveHazard ? 0.85 : 0.45;
  const T = candidate.coordinates[0] >= 20.3 && candidate.coordinates[0] <= 20.65 ? 0.88 : 0.5;
  const I = Math.min(1, 0.35 + matches.length * 0.28);
  const M = (candidate.hasPhoto ? 0.55 : 0.25) + (candidate.description.trim().length >= 40 ? 0.4 : 0.2);

  const evidenceConfidence = Number(
    Math.min(0.98, 0.35 * S + 0.25 * T + 0.25 * I + 0.15 * Math.min(1, M)).toFixed(3)
  );

  const sevScore =
    candidate.severity === 'Urgent'
      ? 0.96
      : candidate.severity === 'High'
        ? 0.78
        : candidate.severity === 'Moderate'
          ? 0.52
          : 0.28;
  const lifeSafetyBonus =
    candidate.category === 'Medical emergency' || candidate.category === 'Fire incident' ? 0.12 : 0;
  const responsePriority = Number(Math.min(0.99, sevScore + lifeSafetyBonus).toFixed(3));

  return {
    valid: errors.length === 0,
    validationErrors: errors,
    duplicateClusterId,
    corroboratingCount: matches.length,
    evidenceConfidence,
    responsePriority,
    sensorAgreement: S,
    timeLocationPlausibility: T,
    independentCorroboration: Number(I.toFixed(2)),
    mediaContextCompleteness: Number(Math.min(1, M).toFixed(2)),
    urgentEscalation: candidate.severity === 'Urgent' || candidate.category === 'Medical emergency',
  };
}
