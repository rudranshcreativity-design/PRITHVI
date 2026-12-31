import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeRiskFromWeather,
  findNearestPlace,
  searchBuiltinPlaces,
} from './cityDirectory';
import {
  buildAutoDispatchTargets,
  buildEmergencySmsUrl,
  buildSosRecord,
  sanitizePhoneNumber,
  shouldTriggerUrgentAlert,
  validateFamilyContact,
} from './sosLogic';
import { evaluateEmergencyThreshold } from './thresholdEngine';
import { computeDigitalTwinShortestRoute } from './lostRoute';
import { INITIAL_ROAD_EDGES } from '../data/cuttackData';

test('findNearestPlace matches Cuttack for Cuttack GPS coordinates', () => {
  const place = findNearestPlace(20.4716, 85.8686);
  assert.equal(place.id, 'cuttack');
  assert.equal(place.isCurrentLocation, true);
});

test('findNearestPlace matches Puri for Puri coastal coordinates', () => {
  const place = findNearestPlace(19.81, 85.83);
  assert.equal(place.id, 'puri');
  assert.equal(place.isCurrentLocation, true);
});

test('findNearestPlace creates GPS fallback for far coordinates', () => {
  const place = findNearestPlace(51.5074, -0.1278);
  assert.equal(place.state, 'Current GPS Location');
  assert.equal(place.isCurrentLocation, true);
});

test('searchBuiltinPlaces finds Odisha and national cities', () => {
  const res = searchBuiltinPlaces('bhub');
  assert.ok(res.some((p) => p.id === 'bhubaneswar'));
  const odisha = searchBuiltinPlaces('odisha');
  assert.ok(odisha.length >= 4);
});

test('computeRiskFromWeather flags severe rainfall and extreme heat as Critical', () => {
  assert.equal(
    computeRiskFromWeather({ rainfallMmHr: 42, windKmh: 20, temperatureC: 29 }).riskLevel,
    'Critical'
  );
  assert.equal(
    computeRiskFromWeather({ rainfallMmHr: 0, windKmh: 12, temperatureC: 45 }).riskLevel,
    'Critical'
  );
  assert.equal(
    computeRiskFromWeather({ rainfallMmHr: 0, windKmh: 10, temperatureC: 26 }).riskLevel,
    'Low'
  );
});

test('validateFamilyContact validates phone and name cleanly', () => {
  const badName = validateFamilyContact('A', '9876543210', 'Parent');
  assert.equal(badName.ok, false);
  const badPhone = validateFamilyContact('Mother', '12', 'Parent');
  assert.equal(badPhone.ok, false);
  const good = validateFamilyContact('Mother', '+91 98765-43210', 'Parent');
  assert.equal(good.ok, true);
  assert.equal(good.contact?.phone, '+919876543210');
});

test('sanitizePhoneNumber strips unsafe characters', () => {
  assert.equal(sanitizePhoneNumber('+91 (987) 654-3210'), '+919876543210');
  assert.equal(sanitizePhoneNumber('abc'), '');
});

test('buildEmergencySmsUrl encodes GPS map pin and recipients', () => {
  const url = buildEmergencySmsUrl({
    phones: ['+91 9876543210', '108'],
    citizenName: 'Asha',
    placeName: 'Cuttack',
    lat: 20.464,
    lng: 85.88,
    situation: 'Flood trapped',
  });
  assert.ok(url.startsWith('sms:+919876543210,108?body='));
  assert.ok(url.includes('20.46400'));
  assert.ok(url.includes('maps.google.com'));
});

test('buildSosRecord always notifies government command, agencies, and family', () => {
  const rec = buildSosRecord({
    citizenName: 'Ravi',
    citizenPhone: '+919999988888',
    placeName: 'Badambadi, Cuttack',
    lat: 20.4534,
    lng: 85.8828,
    situation: 'Medical SOS',
    familyContacts: [{ id: 'f1', name: 'Sister', relation: 'Sibling', phone: '9876500000' }],
  });
  assert.equal(rec.governmentNotified, true);
  assert.equal(rec.status, 'Active');
  assert.ok(rec.notifiedTargets.some((t) => t.includes('Gov Command')));
  assert.ok(rec.notifiedTargets.some((t) => t.includes('Police')));
  assert.ok(rec.notifiedTargets.some((t) => t.includes('Ambulance')));
  assert.ok(rec.notifiedTargets.some((t) => t.includes('Sister')));
});

test('shouldTriggerUrgentAlert detects worsened emergencies', () => {
  assert.equal(shouldTriggerUrgentAlert('Critical', 80, 0), true);
  assert.equal(shouldTriggerUrgentAlert('Warning', 100, 40), true);
  assert.equal(shouldTriggerUrgentAlert('Warning', 320, 0), true);
  assert.equal(shouldTriggerUrgentAlert('Low', 80, 0), false);
});

test('evaluateEmergencyThreshold separates auto dual alert from manual command option', () => {
  const auto = evaluateEmergencyThreshold({
    compositeRiskScore: 0.88,
    casualtyExposureScore: 0.84,
    rainfallMmHr: 42,
    windKmh: 65,
    temperatureC: 29,
    aqi: 140,
    maxWaterLevelCm: 55,
    severityLabel: 'Critical',
  });
  assert.equal(auto.autoTriggerMet, true);
  assert.equal(auto.recommendedMode, 'auto_dual_alert');
  assert.ok(auto.reasons.length >= 2);

  const manual = evaluateEmergencyThreshold({
    compositeRiskScore: 0.62,
    casualtyExposureScore: 0.5,
    rainfallMmHr: 12,
    windKmh: 20,
    temperatureC: 31,
    aqi: 120,
    maxWaterLevelCm: 28,
    severityLabel: 'Warning',
  });
  assert.equal(manual.autoTriggerMet, false);
  assert.equal(manual.recommendedMode, 'manual_command_option');
});

test('buildSosRecord scopes i_am_lost notifications to Police, Gov Command, and nearest family', () => {
  const rec = buildSosRecord({
    citizenName: 'Meera',
    placeName: 'Link Road, Cuttack',
    lat: 20.453,
    lng: 85.886,
    situation: 'Lost near flooded lane',
    source: 'i_am_lost',
    familyContacts: [
      { id: 'f1', name: 'Father', relation: 'Parent', phone: '9876500001' },
      { id: 'f2', name: 'Cousin', relation: 'Relative', phone: '9876500002' },
    ],
  });
  assert.equal(rec.source, 'i_am_lost');
  assert.ok(rec.notifiedTargets.some((t) => t.includes('Police')));
  assert.ok(rec.notifiedTargets.some((t) => t.includes('Gov Command')));
  assert.ok(rec.notifiedTargets.some((t) => t.includes('Father')));
  assert.equal(rec.notifiedTargets.some((t) => t.includes('Cousin')), false);
});

test('computeDigitalTwinShortestRoute returns valid path and avoids closed edges', () => {
  const edges = INITIAL_ROAD_EDGES.map((e) =>
    e.id === 'e-bad-col' ? { ...e, closed: true } : e
  );
  const route = computeDigitalTwinShortestRoute(20.4534, 85.8828, 20.4716, 85.8686, edges);
  assert.equal(route.source, 'digital_twin_graph');
  assert.ok(route.polyline.length >= 2);
  assert.ok(route.distanceKm > 0);
  assert.ok(route.steps.length >= 2);
  assert.equal(route.steps.some((s) => s.includes('Badambadi - College Sq')), false);
});

test('buildAutoDispatchTargets queues simultaneous family, Police, Ambulance, and Gov Command dispatches', () => {
  const fam = [
    { id: 'f1', name: 'Mother', relation: 'Parent', phone: '9876500001' },
    { id: 'f2', name: 'Brother', relation: 'Sibling', phone: '9876500002' },
  ];
  const sosTargets = buildAutoDispatchTargets({ source: 'one_step_sos', familyContacts: fam });
  assert.equal(sosTargets[0].status, 'dialing');
  assert.ok(sosTargets[0].target.includes('Mother'));
  assert.ok(sosTargets.some((t) => t.number === '100'));
  assert.ok(sosTargets.some((t) => t.number === '108'));
  assert.ok(sosTargets.some((t) => t.target.includes('Gov Command')));

  const lostTargets = buildAutoDispatchTargets({ source: 'i_am_lost', familyContacts: fam });
  assert.equal(lostTargets[0].status, 'dialing');
  assert.ok(lostTargets.some((t) => t.target.includes('Mother')));
  assert.equal(lostTargets.some((t) => t.target.includes('Brother')), false);
  assert.equal(lostTargets.some((t) => t.number === '108'), false);
});
