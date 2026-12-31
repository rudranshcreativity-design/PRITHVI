import type { HazardEvent, SensorNode } from '../../types/prithvi';

export interface ThresholdEvaluationInput {
  compositeRiskScore: number; // 0-1 (from hazards)
  casualtyExposureScore: number; // 0-1 (exposure * vulnerability)
  rainfallMmHr: number;
  windKmh: number;
  temperatureC: number;
  aqi: number;
  maxWaterLevelCm: number;
  severityLabel: 'Low' | 'Moderate' | 'Warning' | 'Critical';
}

export interface ThresholdEvaluationResult {
  severityScore: number; // 0-100
  casualtyRiskScore: number; // 0-100
  autoTriggerMet: boolean;
  reasons: string[];
  recommendedMode: 'auto_dual_alert' | 'manual_command_option' | 'monitor';
}

export const THRESHOLD_CONFIG = {
  AUTO_SEVERITY_MIN: 78,
  AUTO_CASUALTY_RISK_MIN: 72,
  EXTREME_RAIN_MM_HR: 35,
  EXTREME_WIND_KMH: 60,
  EXTREME_TEMP_C: 44,
  EXTREME_WATER_LEVEL_CM: 50,
  EXTREME_AQI: 300,
} as const;

/**
 * Pure deterministic threshold engine deciding whether the situation automatically
 * dispatches dual high-priority alert & incoming call to BOTH Command Centre and Citizens.
 */
export function evaluateEmergencyThreshold(
  input: ThresholdEvaluationInput
): ThresholdEvaluationResult {
  const clamp = (v: number) => Math.max(0, Math.min(100, Math.round(v)));

  const weatherSeverity =
    Math.max(
      (input.rainfallMmHr / 45) * 100,
      (input.windKmh / 75) * 100,
      input.temperatureC >= 38 ? ((input.temperatureC - 30) / 16) * 100 : 20,
      (input.aqi / 350) * 100,
      (input.maxWaterLevelCm / 60) * 100
    );

  const severityScore = clamp(
    Math.max(
      input.compositeRiskScore * 100,
      weatherSeverity,
      input.severityLabel === 'Critical' ? 80 : input.severityLabel === 'Warning' ? 62 : 30
    )
  );

  const casualtyRiskScore = clamp(
    input.casualtyExposureScore * 65 +
      (severityScore / 100) * 35
  );

  const reasons: string[] = [];
  if (input.maxWaterLevelCm >= THRESHOLD_CONFIG.EXTREME_WATER_LEVEL_CM) {
    reasons.push(`Water level reached ${input.maxWaterLevelCm.toFixed(1)} cm (>= ${THRESHOLD_CONFIG.EXTREME_WATER_LEVEL_CM} cm)`);
  }
  if (input.rainfallMmHr >= THRESHOLD_CONFIG.EXTREME_RAIN_MM_HR) {
    reasons.push(`Extreme rainfall ${input.rainfallMmHr.toFixed(1)} mm/h (>= ${THRESHOLD_CONFIG.EXTREME_RAIN_MM_HR} mm/h)`);
  }
  if (input.windKmh >= THRESHOLD_CONFIG.EXTREME_WIND_KMH) {
    reasons.push(`Severe wind ${Math.round(input.windKmh)} km/h (>= ${THRESHOLD_CONFIG.EXTREME_WIND_KMH} km/h)`);
  }
  if (input.temperatureC >= THRESHOLD_CONFIG.EXTREME_TEMP_C) {
    reasons.push(`Extreme heat ${Math.round(input.temperatureC)}°C (>= ${THRESHOLD_CONFIG.EXTREME_TEMP_C}°C)`);
  }
  if (input.aqi >= THRESHOLD_CONFIG.EXTREME_AQI) {
    reasons.push(`Hazardous AQI ${Math.round(input.aqi)} (>= ${THRESHOLD_CONFIG.EXTREME_AQI})`);
  }
  if (severityScore >= THRESHOLD_CONFIG.AUTO_SEVERITY_MIN && casualtyRiskScore >= THRESHOLD_CONFIG.AUTO_CASUALTY_RISK_MIN) {
    reasons.push(`Combined severity (${severityScore}/100) & casualty risk (${casualtyRiskScore}/100) breached auto threshold`);
  }

  const autoTriggerMet =
    (severityScore >= THRESHOLD_CONFIG.AUTO_SEVERITY_MIN &&
      casualtyRiskScore >= THRESHOLD_CONFIG.AUTO_CASUALTY_RISK_MIN) ||
    reasons.some((r) => !r.startsWith('Combined'));

  return {
    severityScore,
    casualtyRiskScore,
    autoTriggerMet,
    reasons,
    recommendedMode: autoTriggerMet
      ? 'auto_dual_alert'
      : severityScore >= 52
        ? 'manual_command_option'
        : 'monitor',
  };
}

export function deriveThresholdFromDomain(
  hazards: HazardEvent[],
  sensors: SensorNode[],
  weather?: { rainfallMmHr?: number; windKmh?: number; temperatureC?: number; aqi?: number }
): ThresholdEvaluationResult {
  const active = hazards.filter((h) => h.status === 'Active');
  const peakHazard = active.reduce<HazardEvent | null>(
    (best, cur) => (!best || cur.riskScore > best.riskScore ? cur : best),
    null
  );
  const maxWater = sensors
    .filter((s) => s.type === 'water_level')
    .reduce((max, s) => Math.max(max, Number(s.lastReading) || 0), 0);

  return evaluateEmergencyThreshold({
    compositeRiskScore: peakHazard?.riskScore ?? 0.35,
    casualtyExposureScore: peakHazard
      ? Math.min(1, peakHazard.exposure * 0.55 + peakHazard.vulnerability * 0.45)
      : 0.3,
    rainfallMmHr: weather?.rainfallMmHr ?? 0,
    windKmh: weather?.windKmh ?? 18,
    temperatureC: weather?.temperatureC ?? 30,
    aqi: weather?.aqi ?? 110,
    maxWaterLevelCm: maxWater,
    severityLabel:
      peakHazard?.severity === 'Critical'
        ? 'Critical'
        : peakHazard?.severity === 'Warning'
          ? 'Warning'
          : 'Moderate',
  });
}
