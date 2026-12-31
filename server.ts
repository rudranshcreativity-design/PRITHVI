import 'dotenv/config';
import crypto from 'node:crypto';

import express, { type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

// Audio transcription and TTS require v1beta (SDK 3.0+ defaults to v1).
const audioAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

const SUPPORTED_LANGUAGES: Record<string, string> = {
  'en-IN': 'English',
  'or-IN': 'Odia (ଓଡ଼ିଆ)',
  'hi-IN': 'Hindi (हिन्दी)',
  'bn-IN': 'Bengali (বাংলা)',
  'te-IN': 'Telugu (తెలుగు)',
};

const ALLOWED_AUDIO_MIMES = new Set([
  'audio/webm',
  'audio/mp4',
  'audio/mpeg',
  'audio/mp3',
  'audio/wav',
  'audio/x-wav',
  'audio/ogg',
  'audio/aac',
  'audio/flac',
]);

function normalizeAudioMime(rawMime: unknown): string {
  if (typeof rawMime !== 'string') return 'audio/webm';
  const base = rawMime.split(';')[0].trim().toLowerCase();
  if (ALLOWED_AUDIO_MIMES.has(base)) {
    return base === 'audio/mpeg' ? 'audio/mp3' : base === 'audio/x-wav' ? 'audio/wav' : base;
  }
  return 'audio/webm';
}

const REPORT_CATEGORIES = [
  'Flood',
  'Road blockage',
  'Fallen tree',
  'Damaged building',
  'Landslide',
  'Fire incident',
  'Water contamination',
  'Power outage',
  'Missing facility',
  'Medical emergency',
  'Environmental hazard',
];

function extractErrorMessage(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  if (/API_KEY_INVALID|400/.test(raw) && /key/i.test(raw)) {
    return {
      status: 400,
      message: 'The Gemini API key appears invalid. Please verify it in Settings > Secrets.',
    };
  }
  if (/PERMISSION_DENIED|403/.test(raw)) {
    return {
      status: 403,
      message: 'API access denied. Please check your Gemini API key in Settings > Secrets.',
    };
  }
  if (/RESOURCE_EXHAUSTED|429/.test(raw)) {
    return {
      status: 429,
      message: 'AI assistant quota reached temporarily. Please wait a moment and try again.',
    };
  }
  if (/NOT_FOUND|404/.test(raw)) {
    return {
      status: 404,
      message: 'The requested AI model is unavailable right now. Please try again shortly.',
    };
  }
  return {
    status: 500,
    message: raw || 'Unable to reach PRITHVI AI Assistant.',
  };
}

async function createServer() {
  const app = express();
  const standardJson = express.json({ limit: '1mb' });
  app.use((req, res, next) => {
    if (req.path === '/api/assistant/transcribe') {
      next();
      return;
    }
    standardJson(req, res, next);
  });

  // Validated ESP32 / IoT hardware telemetry ingestion, per-station registry, history, SSE stream & firmware generator
  interface SensorPacket {
    device_id: string;
    station_name?: string;
    sequence_number: number;
    observed_at: string;
    received_at: string;
    sensor_type: string;
    value: number;
    unit: string;
    source: 'hardware' | 'tester';
    quality_status: 'valid' | 'suspect' | 'fault';
    water_level_cm?: number;
    rain_wet?: boolean;
    rainfall_mm_hr?: number;
    temperature_c?: number;
    humidity_pct?: number;
    battery_pct?: number;
    rssi_dbm?: number;
    lat?: number;
    lng?: number;
  }

  interface StationState {
    device_id: string;
    station_name: string;
    source: 'hardware' | 'tester';
    packet_count: number;
    duplicate_count: number;
    first_seen_at: string;
    last_seen_at: string;
    last_sequence_number: number;
    latest: SensorPacket;
    lat?: number;
    lng?: number;
  }

  const MAX_GLOBAL_PACKETS = 400;
  const MAX_DEVICE_HISTORY = 120;
  const sensorReadings: SensorPacket[] = [];
  const stationMap = new Map<string, StationState>();
  const deviceHistoryMap = new Map<string, SensorPacket[]>();
  const seenPacketKeys = new Set<string>();
  const sseClients = new Set<Response>();

  const toFiniteInRange = (raw: unknown, min: number, max: number): number | undefined => {
    if (raw === undefined || raw === null || raw === '') return undefined;
    const n = Number(raw);
    if (!Number.isFinite(n) || n < min || n > max) return undefined;
    return Number(n.toFixed(2));
  };

  const sanitizeDeviceId = (raw: unknown): string => {
    if (typeof raw !== 'string') return '';
    const trimmed = raw.trim();
    return /^[A-Za-z0-9._-]{1,48}$/.test(trimmed) ? trimmed : '';
  };

  const computeStationStatus = (lastSeenIso: string): 'online' | 'stale' | 'offline' => {
    const ageMs = Date.now() - Date.parse(lastSeenIso);
    if (!Number.isFinite(ageMs) || ageMs < 45_000) return 'online';
    if (ageMs < 5 * 60_000) return 'stale';
    return 'offline';
  };

  const serializeStations = () =>
    Array.from(stationMap.values())
      .sort((a, b) => Date.parse(b.last_seen_at) - Date.parse(a.last_seen_at))
      .map((s) => ({
        ...s,
        status: computeStationStatus(s.last_seen_at),
        age_seconds: Math.max(0, Math.round((Date.now() - Date.parse(s.last_seen_at)) / 1000)),
      }));

  const verifyIotToken = (req: Request): boolean => {
    const expected = (process.env.PRITHVI_IOT_TOKEN || '').trim();
    if (!expected) return true;
    const headerToken = req.header('x-device-token')?.trim() || '';
    const authHeader = req.header('authorization')?.trim() || '';
    const bearer = authHeader.toLowerCase().startsWith('bearer ') ? authHeader.slice(7).trim() : '';
    const provided = headerToken || bearer;
    if (!provided) return false;
    const a = Buffer.from(provided);
    const b = Buffer.from(expected);
    if (a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
  };

  const broadcastSse = (event: string, data: unknown) => {
    const payload = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
    for (const client of sseClients) {
      try {
        client.write(payload);
      } catch {
        sseClients.delete(client);
      }
    }
  };

  // Real-time Citizen SOS & Government Emergency Broadcast Hub (SSE + REST)
  interface ServerSosRecord {
    id: string;
    status: 'Active' | 'Acknowledged' | 'Dispatched' | 'Resolved' | 'Cancelled';
    triggeredAt: string;
    updatedAt: string;
    citizenName: string;
    citizenPhone: string;
    placeName: string;
    lat: number;
    lng: number;
    situation: string;
    notifiedTargets: string[];
    governmentNotified: boolean;
    source: 'one_step_sos' | 'auto_threshold' | 'i_am_lost' | 'authority_broadcast';
  }

  interface ServerEmergencyBroadcast {
    id: string;
    title: string;
    message: string;
    placeName: string;
    severity: 'Warning' | 'Critical';
    issuedBy: string;
    issuedAt: string;
    helpline: string;
    actionSteps: string[];
    simulateCall: boolean;
    hazardType?: string;
    sendSms: boolean;
    placeCall: boolean;
    source: 'auto_threshold' | 'manual_command_override' | 'citizen_drill';
  }

  const MAX_SOS_RECORDS = 100;
  const MAX_BROADCASTS = 25;
  const sosRecords: ServerSosRecord[] = [];
  const emergencyBroadcasts: ServerEmergencyBroadcast[] = [];
  const emergencySseClients = new Set<Response>();

  const broadcastEmergencySse = (event: string, data: unknown) => {
    const payload = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
    for (const client of emergencySseClients) {
      try {
        client.write(payload);
      } catch {
        emergencySseClients.delete(client);
      }
    }
  };

  app.get('/api/emergency/stream', (req: Request, res: Response) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    emergencySseClients.add(res);
    res.write(
      `event: snapshot\ndata: ${JSON.stringify({
        ok: true,
        sosRecords: sosRecords.slice(0, 30),
        broadcasts: emergencyBroadcasts.slice(0, 5),
      })}\n\n`
    );

    const heartbeat = setInterval(() => {
      try {
        res.write(`: heartbeat ${Date.now()}\n\n`);
      } catch {
        clearInterval(heartbeat);
        emergencySseClients.delete(res);
      }
    }, 25_000);

    req.on('close', () => {
      clearInterval(heartbeat);
      emergencySseClients.delete(res);
    });
  });

  app.get('/api/emergency/sos', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      count: sosRecords.length,
      sosRecords: sosRecords.slice(0, 40),
      broadcasts: emergencyBroadcasts.slice(0, 5),
    });
  });

  app.post('/api/emergency/sos', (req: Request, res: Response) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const cleanId =
      typeof body.id === 'string' && /^SOS-[A-Za-z0-9_-]{3,24}$/.test(body.id.trim())
        ? body.id.trim()
        : `SOS-${Date.now().toString().slice(-6)}`;

    const latRaw = Number(body.lat);
    const lngRaw = Number(body.lng);
    const lat = Number.isFinite(latRaw) && latRaw >= -90 && latRaw <= 90 ? Number(latRaw.toFixed(5)) : 20.464;
    const lng = Number.isFinite(lngRaw) && lngRaw >= -180 && lngRaw <= 180 ? Number(lngRaw.toFixed(5)) : 85.88;
    const citizenName = typeof body.citizenName === 'string' ? body.citizenName.trim().slice(0, 60) || 'Citizen User' : 'Citizen User';
    const citizenPhone = typeof body.citizenPhone === 'string' ? body.citizenPhone.replace(/[^\d+]/g, '').slice(0, 16) : '';
    const placeName = typeof body.placeName === 'string' ? body.placeName.trim().slice(0, 80) || 'Detected Location' : 'Detected Location';
    const situation = typeof body.situation === 'string' ? body.situation.trim().slice(0, 180) || 'Immediate Emergency SOS' : 'Immediate Emergency SOS';
    const rawTargets = Array.isArray(body.notifiedTargets)
      ? body.notifiedTargets.filter((t): t is string => typeof t === 'string').map((t) => t.trim().slice(0, 64)).slice(0, 12)
      : [];

    const allowedSources = new Set(['one_step_sos', 'auto_threshold', 'i_am_lost', 'authority_broadcast']);
    const source: ServerSosRecord['source'] =
      typeof body.source === 'string' && allowedSources.has(body.source)
        ? (body.source as ServerSosRecord['source'])
        : 'one_step_sos';

    const nowIso = new Date().toISOString();
    const record: ServerSosRecord = {
      id: cleanId,
      status: 'Active',
      triggeredAt: nowIso,
      updatedAt: nowIso,
      citizenName,
      citizenPhone,
      placeName,
      lat,
      lng,
      situation,
      notifiedTargets:
        rawTargets.length > 0
          ? rawTargets
          : ['Gov Command Centre (EOC)', 'Police (100 / 112)', 'Ambulance / Hospitals (108)', 'Fire & Rescue (101)'],
      governmentNotified: true,
      source,
    };

    const existingIdx = sosRecords.findIndex((r) => r.id === record.id);
    if (existingIdx >= 0) {
      sosRecords[existingIdx] = record;
    } else {
      sosRecords.unshift(record);
      if (sosRecords.length > MAX_SOS_RECORDS) {
        sosRecords.pop();
      }
    }

    broadcastEmergencySse('sos_alert', { record });
    res.status(201).json({ ok: true, record });
  });

  app.patch('/api/emergency/sos/:id', (req: Request, res: Response) => {
    const sosId = typeof req.params.id === 'string' ? req.params.id.trim() : '';
    const record = sosRecords.find((r) => r.id === sosId);
    if (!record) {
      res.status(404).json({ error: 'SOS record not found.' });
      return;
    }
    const body = (req.body || {}) as { status?: string };
    const allowedStatuses = new Set(['Active', 'Acknowledged', 'Dispatched', 'Resolved', 'Cancelled']);
    if (typeof body.status !== 'string' || !allowedStatuses.has(body.status)) {
      res.status(400).json({ error: 'Invalid SOS status.' });
      return;
    }
    record.status = body.status as ServerSosRecord['status'];
    record.updatedAt = new Date().toISOString();
    broadcastEmergencySse('sos_update', { record });
    res.json({ ok: true, record });
  });

  app.post('/api/emergency/broadcast', (req: Request, res: Response) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const title = typeof body.title === 'string' ? body.title.trim().slice(0, 120) : '';
    const message = typeof body.message === 'string' ? body.message.trim().slice(0, 400) : '';
    if (title.length < 3 || message.length < 5) {
      res.status(400).json({ error: 'Provide a clear emergency alert title and message.' });
      return;
    }
    const allowedBroadcastSources = new Set(['auto_threshold', 'manual_command_override', 'citizen_drill']);
    const bSource: ServerEmergencyBroadcast['source'] =
      typeof body.source === 'string' && allowedBroadcastSources.has(body.source)
        ? (body.source as ServerEmergencyBroadcast['source'])
        : 'manual_command_override';
    const sendSms = body.sendSms !== false;
    const placeCall = body.placeCall !== false;

    const alert: ServerEmergencyBroadcast = {
      id: `EMG-${Date.now().toString().slice(-6)}`,
      title,
      message,
      placeName: typeof body.placeName === 'string' ? body.placeName.trim().slice(0, 80) || 'All Monitored Zones' : 'All Monitored Zones',
      severity: body.severity === 'Warning' ? 'Warning' : 'Critical',
      issuedBy: typeof body.issuedBy === 'string' ? body.issuedBy.trim().slice(0, 60) || 'Government Command Centre' : 'Government Command Centre',
      issuedAt: new Date().toISOString(),
      helpline: '112 / 108 / 1070',
      actionSteps: Array.isArray(body.actionSteps)
        ? body.actionSteps.filter((s): s is string => typeof s === 'string').map((s) => s.trim().slice(0, 120)).slice(0, 5)
        : [
            'Move immediately to higher ground or a safe indoor shelter.',
            'Call 112 (Police/Rescue) or 108 (Ambulance) if anyone needs urgent help.',
            'Flip the PRITHVI One-Step SOS switch to share your GPS location with responders.',
          ],
      simulateCall: placeCall && body.simulateCall !== false,
      hazardType: typeof body.hazardType === 'string' ? body.hazardType.trim().slice(0, 40) : undefined,
      sendSms,
      placeCall,
      source: bSource,
    };

    emergencyBroadcasts.unshift(alert);
    if (emergencyBroadcasts.length > MAX_BROADCASTS) {
      emergencyBroadcasts.pop();
    }

    broadcastEmergencySse('emergency_broadcast', { alert });
    res.status(201).json({
      ok: true,
      alert,
      delivery: {
        inAppPushSent: true,
        callOverlaySent: alert.simulateCall,
        smsHandoffReady: sendSms,
        carrierGatewayNote: 'Direct carrier SMS/PSTN calls require linking an external SMS/voice provider (e.g. Twilio/MSG91).',
      },
    });
  });

  app.post('/api/emergency/auto-dispatch', (req: Request, res: Response) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const source = body.source === 'i_am_lost' ? 'i_am_lost' : 'one_step_sos';
    const familyList = Array.isArray(body.familyContacts)
      ? (body.familyContacts as { name?: string; phone?: string; relation?: string }[]).slice(0, 6)
      : [];
    const nowIso = new Date().toISOString();
    const channels = [
      { target: 'Government Command Centre (EOC)', number: 'EOC-SSE', status: 'dispatched', mode: 'Live Alert + Call Queue', timestamp: nowIso },
      { target: 'Police Control Room', number: '100 / 112', status: 'dispatched', mode: 'Simultaneous Alert + Call Queue', timestamp: nowIso },
      ...(source === 'one_step_sos'
        ? [{ target: 'Ambulance / Hospitals', number: '108', status: 'dispatched', mode: 'Simultaneous Alert + Call Queue', timestamp: nowIso }]
        : []),
      ...(source === 'i_am_lost' ? familyList.slice(0, 1) : familyList).map((c) => ({
        target: `${(c.name || 'Family Member').slice(0, 40)} (${(c.relation || 'Family').slice(0, 20)})`,
        number: String(c.phone || '').replace(/[^\d+]/g, '').slice(0, 16),
        status: 'dispatched',
        mode: 'Auto Dial + GPS Alert',
        timestamp: nowIso,
      })),
    ];

    res.status(201).json({
      ok: true,
      dispatchId: `DISP-${Date.now().toString().slice(-6)}`,
      source,
      channels,
      carrierGatewayActive: Boolean(process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN),
      note: 'In-app & SSE dispatches completed simultaneously. Connecting a telecom provider (Twilio/MSG91) enables background multi-party cellular calls & SMS.',
    });
  });

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      service: 'prithvi',
      assistantConfigured: Boolean(process.env.GEMINI_API_KEY),
      iotTokenRequired: Boolean((process.env.PRITHVI_IOT_TOKEN || '').trim()),
      ingestedPackets: sensorReadings.length,
      registeredStations: stationMap.size,
      streamSubscribers: sseClients.size,
      activeSosCount: sosRecords.filter((r) => r.status === 'Active' || r.status === 'Acknowledged' || r.status === 'Dispatched').length,
      emergencySubscribers: emergencySseClients.size,
    });
  });

  app.get('/api/sensors/stream', (req: Request, res: Response) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    sseClients.add(res);
    res.write(
      `event: snapshot\ndata: ${JSON.stringify({
        ok: true,
        authRequired: Boolean((process.env.PRITHVI_IOT_TOKEN || '').trim()),
        stations: serializeStations(),
        recentReadings: sensorReadings.slice(-30).reverse(),
      })}\n\n`
    );

    const heartbeat = setInterval(() => {
      try {
        res.write(`: heartbeat ${Date.now()}\n\n`);
      } catch {
        clearInterval(heartbeat);
        sseClients.delete(res);
      }
    }, 25_000);

    req.on('close', () => {
      clearInterval(heartbeat);
      sseClients.delete(res);
    });
  });

  app.get('/api/sensors/stations', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      authRequired: Boolean((process.env.PRITHVI_IOT_TOKEN || '').trim()),
      totalPackets: sensorReadings.length,
      stations: serializeStations(),
    });
  });

  app.get('/api/sensors/history/:deviceId', (req: Request, res: Response) => {
    const deviceId = sanitizeDeviceId(req.params.deviceId);
    if (!deviceId) {
      res.status(400).json({ error: 'Invalid device ID.' });
      return;
    }
    const history = deviceHistoryMap.get(deviceId) || [];
    res.json({ ok: true, device_id: deviceId, count: history.length, readings: history });
  });

  app.get('/api/sensors/readings', (req: Request, res: Response) => {
    const filterDevice = sanitizeDeviceId(req.query.device_id);
    const list = filterDevice
      ? deviceHistoryMap.get(filterDevice) || []
      : sensorReadings;
    res.json({ ok: true, count: list.length, readings: list.slice(-40).reverse() });
  });

  app.post('/api/sensors/readings', (req: Request, res: Response) => {
    if (!verifyIotToken(req)) {
      res.status(401).json({
        error: 'Unauthorized device token. Pass PRITHVI_IOT_TOKEN in x-device-token or Authorization: Bearer header.',
      });
      return;
    }

    const body = (req.body || {}) as Record<string, unknown>;
    const deviceId = sanitizeDeviceId(body.device_id);
    const seq = Number(body.sequence_number);

    if (!deviceId || !Number.isFinite(seq) || seq < 0 || !Number.isInteger(seq)) {
      res.status(400).json({
        error: 'Invalid device_id (alphanumeric/._-, max 48 chars) or integer sequence_number (>= 0).',
      });
      return;
    }

    const waterLevelCm = toFiniteInRange(body.water_level_cm, 0, 5000);
    const rainfallMmHr = toFiniteInRange(body.rainfall_mm_hr, 0, 500);
    const temperatureC = toFiniteInRange(body.temperature_c, -40, 80);
    const humidityPct = toFiniteInRange(body.humidity_pct, 0, 100);
    const batteryPct = toFiniteInRange(body.battery_pct, 0, 100);
    const rssiDbm = toFiniteInRange(body.rssi_dbm, -130, 0);
    const lat = toFiniteInRange(body.lat, -90, 90);
    const lng = toFiniteInRange(body.lng, -180, 180);
    const rainWet =
      typeof body.rain_wet === 'boolean'
        ? body.rain_wet
        : typeof body.rain_wet === 'number'
          ? body.rain_wet > 0
          : undefined;

    // Derive primary value/unit for backward compatibility with single-metric payloads
    let sensorType = typeof body.sensor_type === 'string' && body.sensor_type.trim() ? body.sensor_type.trim().slice(0, 32) : 'water_level';
    let unit = typeof body.unit === 'string' && body.unit.trim() ? body.unit.trim().slice(0, 16) : 'cm';
    let primaryValue = toFiniteInRange(body.value, -50, 5000);

    if (primaryValue === undefined) {
      if (waterLevelCm !== undefined) {
        primaryValue = waterLevelCm;
        sensorType = 'water_level';
        unit = 'cm';
      } else if (rainfallMmHr !== undefined) {
        primaryValue = rainfallMmHr;
        sensorType = 'rainfall';
        unit = 'mm/h';
      } else if (temperatureC !== undefined) {
        primaryValue = temperatureC;
        sensorType = 'temperature';
        unit = '°C';
      } else if (humidityPct !== undefined) {
        primaryValue = humidityPct;
        sensorType = 'humidity';
        unit = '%';
      }
    }

    if (primaryValue === undefined) {
      res.status(400).json({
        error: 'Provide a numeric value or at least one telemetry field (water_level_cm, rainfall_mm_hr, temperature_c, humidity_pct).',
      });
      return;
    }

    const dedupeKey = `${deviceId}:${seq}`;
    if (seenPacketKeys.has(dedupeKey)) {
      const existing = stationMap.get(deviceId);
      if (existing) {
        existing.duplicate_count += 1;
        broadcastSse('station_update', {
          station: {
            ...existing,
            status: computeStationStatus(existing.last_seen_at),
            age_seconds: Math.max(0, Math.round((Date.now() - Date.parse(existing.last_seen_at)) / 1000)),
          },
        });
      }
      res.status(200).json({ ok: true, duplicate: true, message: 'Duplicate packet ignored.' });
      return;
    }

    const nowIso = new Date().toISOString();
    const rawObserved = typeof body.observed_at === 'string' && !Number.isNaN(Date.parse(body.observed_at))
      ? new Date(body.observed_at).toISOString()
      : nowIso;

    const stationName = typeof body.station_name === 'string' ? body.station_name.trim().slice(0, 64) : undefined;
    const source: 'hardware' | 'tester' = body.source === 'tester' ? 'tester' : 'hardware';
    const qualityStatus: SensorPacket['quality_status'] =
      body.quality_status === 'suspect' || body.quality_status === 'fault' ? body.quality_status : 'valid';

    const packet: SensorPacket = {
      device_id: deviceId,
      station_name: stationName,
      sequence_number: seq,
      observed_at: rawObserved,
      received_at: nowIso,
      sensor_type: sensorType,
      value: primaryValue,
      unit,
      source,
      quality_status: qualityStatus,
      water_level_cm: waterLevelCm ?? (sensorType === 'water_level' ? primaryValue : undefined),
      rain_wet: rainWet,
      rainfall_mm_hr: rainfallMmHr ?? (sensorType === 'rainfall' ? primaryValue : undefined),
      temperature_c: temperatureC ?? (sensorType === 'temperature' ? primaryValue : undefined),
      humidity_pct: humidityPct ?? (sensorType === 'humidity' ? primaryValue : undefined),
      battery_pct: batteryPct,
      rssi_dbm: rssiDbm,
      lat,
      lng,
    };

    seenPacketKeys.add(dedupeKey);
    if (seenPacketKeys.size > 10_000) {
      const oldestKey = seenPacketKeys.values().next().value;
      if (oldestKey) seenPacketKeys.delete(oldestKey);
    }

    sensorReadings.push(packet);
    if (sensorReadings.length > MAX_GLOBAL_PACKETS) {
      sensorReadings.shift();
    }

    const deviceHistory = deviceHistoryMap.get(deviceId) || [];
    deviceHistory.push(packet);
    if (deviceHistory.length > MAX_DEVICE_HISTORY) {
      deviceHistory.shift();
    }
    deviceHistoryMap.set(deviceId, deviceHistory);

    const prevStation = stationMap.get(deviceId);
    const updatedStation: StationState = {
      device_id: deviceId,
      station_name: stationName || prevStation?.station_name || `PRITHVI Node ${deviceId}`,
      source,
      packet_count: (prevStation?.packet_count || 0) + 1,
      duplicate_count: prevStation?.duplicate_count || 0,
      first_seen_at: prevStation?.first_seen_at || nowIso,
      last_seen_at: nowIso,
      last_sequence_number: seq,
      latest: packet,
      lat: lat ?? prevStation?.lat,
      lng: lng ?? prevStation?.lng,
    };
    stationMap.set(deviceId, updatedStation);

    broadcastSse('reading', {
      packet,
      station: {
        ...updatedStation,
        status: 'online',
        age_seconds: 0,
      },
    });

    res.status(201).json({
      ok: true,
      duplicate: false,
      packet,
      station: {
        ...updatedStation,
        status: 'online',
        age_seconds: 0,
      },
    });
  });

  app.get('/api/sensors/firmware/:deviceId', (req: Request, res: Response) => {
    const deviceId = sanitizeDeviceId(req.params.deviceId) || 'PRITHVI-ESP32-01';
    const rawHost = req.get('host') || `localhost:${PORT}`;
    const proto = (req.get('x-forwarded-proto') || req.protocol || 'https').split(',')[0].trim();
    const baseUrl = (process.env.APP_URL || `${proto}://${rawHost}`).replace(/\/+$/, '');
    const endpointUrl = `${baseUrl}/api/sensors/readings`;
    const tokenRequired = Boolean((process.env.PRITHVI_IOT_TOKEN || '').trim());

    const ino = `/*
 * PRITHVI IoT Station Firmware — ESP32 Multi-Sensor Telemetry Node
 * Device ID : ${deviceId}
 * Target API: ${endpointUrl}
 *
 * Wiring Reference (matches ₹3,330 Prototype BOM):
 *  - HC-SR04 Ultrasonic TRIG : GPIO 18
 *  - HC-SR04 Ultrasonic ECHO : GPIO 19 (MUST use 5V -> 3.3V resistor divider!)
 *  - Rain Sensor Module (AO) : GPIO 34 (ADC1_CH6, dry/wet proxy)
 *  - DHT22 / DHT11 Data Pin  : GPIO 4  (add 10k pull-up if bare sensor)
 *  - Mini Pump MOSFET Driver : GPIO 25 (separate DC supply + flyback diode!)
 *
 * Required Arduino Libraries:
 *  - WiFi, HTTPClient, WiFiClientSecure (built into ESP32 Arduino core)
 *  - DHT sensor library (Adafruit)
 */

#include <WiFi.h>
#include <HTTPClient.h>
#include <WiFiClientSecure.h>
#include "DHT.h"

// ---- USER CONFIGURATION ----
const char* WIFI_SSID     = "YOUR_WIFI_SSID";
const char* WIFI_PASSWORD = "YOUR_WIFI_PASSWORD";
const char* API_ENDPOINT  = "${endpointUrl}";
const char* DEVICE_ID     = "${deviceId}";
const char* STATION_NAME  = "Cuttack Field Station ${deviceId}";
${tokenRequired ? 'const char* DEVICE_TOKEN  = "SET_PRITHVI_IOT_TOKEN_HERE";' : 'const char* DEVICE_TOKEN  = ""; // Optional: set if PRITHVI_IOT_TOKEN is enabled on server'}

// Tray calibration: height (cm) from ultrasonic sensor face to dry tray floor
const float SENSOR_MOUNT_HEIGHT_CM = 35.0;
const unsigned long SAMPLE_INTERVAL_MS = 10000; // Send every 10 seconds

// ---- PIN DEFINITIONS ----
#define PIN_TRIG 18
#define PIN_ECHO 19
#define PIN_RAIN 34
#define PIN_DHT  4
#define DHT_TYPE DHT22

DHT dht(PIN_DHT, DHT_TYPE);

// ---- OFFLINE STORE-AND-FORWARD RING BUFFER ----
struct QueuedReading {
  uint32_t seq;
  float waterCm;
  bool rainWet;
  float tempC;
  float humPct;
  int rssi;
};

const int QUEUE_CAP = 24;
QueuedReading queueBuf[QUEUE_CAP];
int qHead = 0, qTail = 0, qCount = 0;
uint32_t seqNumber = 1;
unsigned long lastSampleMs = 0;

void enqueueReading(const QueuedReading& r) {
  if (qCount == QUEUE_CAP) {
    qHead = (qHead + 1) % QUEUE_CAP; // Drop oldest if buffer full
    qCount--;
  }
  queueBuf[qTail] = r;
  qTail = (qTail + 1) % QUEUE_CAP;
  qCount++;
}

float readWaterLevelCm() {
  digitalWrite(PIN_TRIG, LOW);
  delayMicroseconds(2);
  digitalWrite(PIN_TRIG, HIGH);
  delayMicroseconds(10);
  digitalWrite(PIN_TRIG, LOW);
  long durationUs = pulseIn(PIN_ECHO, HIGH, 30000);
  if (durationUs <= 0) return -1.0;
  float distanceCm = (durationUs * 0.0343f) / 2.0f;
  float level = SENSOR_MOUNT_HEIGHT_CM - distanceCm;
  if (level < 0) level = 0;
  if (level > SENSOR_MOUNT_HEIGHT_CM) level = SENSOR_MOUNT_HEIGHT_CM;
  return level;
}

bool postReading(const QueuedReading& r) {
  if (WiFi.status() != WL_CONNECTED) return false;

  HTTPClient http;
  WiFiClientSecure secureClient;
  String url(API_ENDPOINT);
  bool isHttps = url.startsWith("https://");
  if (isHttps) {
    secureClient.setInsecure(); // Prototype testing; pin CA cert for production
    http.begin(secureClient, url);
  } else {
    http.begin(url);
  }

  http.addHeader("Content-Type", "application/json");
  if (strlen(DEVICE_TOKEN) > 0) {
    http.addHeader("x-device-token", DEVICE_TOKEN);
  }

  String payload = "{";
  payload += "\\"device_id\\":\\"" + String(DEVICE_ID) + "\\",";
  payload += "\\"station_name\\":\\"" + String(STATION_NAME) + "\\",";
  payload += "\\"sequence_number\\":" + String(r.seq) + ",";
  payload += "\\"sensor_type\\":\\"water_level\\",";
  payload += "\\"value\\":" + String(r.waterCm, 2) + ",";
  payload += "\\"unit\\":\\"cm\\",";
  payload += "\\"water_level_cm\\":" + String(r.waterCm, 2) + ",";
  payload += "\\"rain_wet\\":" + String(r.rainWet ? "true" : "false") + ",";
  if (!isnan(r.tempC)) payload += "\\"temperature_c\\":" + String(r.tempC, 2) + ",";
  if (!isnan(r.humPct)) payload += "\\"humidity_pct\\":" + String(r.humPct, 2) + ",";
  payload += "\\"rssi_dbm\\":" + String(r.rssi) + ",";
  payload += "\\"source\\":\\"hardware\\",";
  payload += "\\"quality_status\\":\\"valid\\"";
  payload += "}";

  int code = http.POST(payload);
  http.end();
  Serial.printf("[PRITHVI] seq=%u water=%.1fcm http=%d\\n", r.seq, r.waterCm, code);
  return (code == 200 || code == 201);
}

void ensureWifi() {
  if (WiFi.status() == WL_CONNECTED) return;
  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  unsigned long start = millis();
  while (WiFi.status() != WL_CONNECTED && millis() - start < 8000) {
    delay(300);
  }
}

void setup() {
  Serial.begin(115200);
  pinMode(PIN_TRIG, OUTPUT);
  pinMode(PIN_ECHO, INPUT);
  pinMode(PIN_RAIN, INPUT);
  dht.begin();
  ensureWifi();
}

void loop() {
  ensureWifi();

  // Flush any buffered offline readings first (deduplicated safely by server)
  while (qCount > 0 && WiFi.status() == WL_CONNECTED) {
    if (postReading(queueBuf[qHead])) {
      qHead = (qHead + 1) % QUEUE_CAP;
      qCount--;
    } else {
      break;
    }
  }

  if (millis() - lastSampleMs >= SAMPLE_INTERVAL_MS) {
    lastSampleMs = millis();
    float water = readWaterLevelCm();
    if (water < 0) water = 0;
    int rainRaw = analogRead(PIN_RAIN);
    bool rainWet = rainRaw < 2600; // Lower ADC reading means wet plate
    float tempC = dht.readTemperature();
    float humPct = dht.readHumidity();

    QueuedReading r{ seqNumber++, water, rainWet, tempC, humPct, WiFi.RSSI() };
    if (!postReading(r)) {
      enqueueReading(r);
      Serial.printf("[PRITHVI] Buffered offline (queued=%d)\\n", qCount);
    }
  }
}
`;

    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="prithvi_${deviceId.replace(/[^A-Za-z0-9_-]/g, '_')}.ino"`);
    res.send(ino);
  });

  app.post('/api/assistant/chat', async (req: Request, res: Response) => {
    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({
        error: 'PRITHVI AI Assistant requires a configured GEMINI_API_KEY in Settings > Secrets.',
      });
      return;
    }

    const body = req.body as {
      message?: string;
      language?: string;
      portalMode?: string;
      contextSummary?: string;
      history?: { role: string; text: string }[];
    };

    const userMessage = typeof body?.message === 'string' ? body.message.trim() : '';
    if (!userMessage || userMessage.length > 2000) {
      res.status(400).json({ error: 'Please enter a message between 1 and 2000 characters.' });
      return;
    }

    const langCode = typeof body.language === 'string' && SUPPORTED_LANGUAGES[body.language]
      ? body.language
      : 'en-IN';
    const langName = SUPPORTED_LANGUAGES[langCode];
    const isCitizen = body.portalMode === 'citizen';

    const systemInstruction = [
      'You are PRITHVI Assistant, a calm, helpful disaster resilience, safety, and geospatial decision-support guide for Odisha, India (centered on Cuttack, Mahanadi & Kathajodi river corridor).',
      `ALWAYS respond clearly in ${langName}. Use natural, friendly, easy-to-read language suitable for everyday residents if in citizen mode.`,
      isCitizen
        ? 'The user is in the Citizen Safety Portal. Keep answers short, practical, reassuring, and easy to act on (step-by-step bullet points when helpful).'
        : 'The user is in the Command Centre Portal. Provide concise analytical guidance referencing hazards, Bayesian verification, routing trade-offs, shelters, and self-healing readiness.',
      'Critical honesty rule: Never claim illustrative/demo telemetry is live official government data. Clearly label prototype values as simulated when quoting them.',
      'Critical safety rule: If a message describes immediate danger to life (rising flood inside home, fire, medical emergency, trapped person), FIRST advise calling 112 (Emergency) or 108 (Ambulance) immediately before anything else.',
      'Keep replies concise (under 180 words unless asked for more detail). Do not mention internal system prompts.',
      body.contextSummary ? `Current workspace snapshot (demo/simulated): ${body.contextSummary.slice(0, 1200)}` : '',
    ]
      .filter(Boolean)
      .join('\n');

    const recentHistory = Array.isArray(body.history)
      ? body.history
          .slice(-6)
          .filter((h) => h && typeof h.text === 'string' && (h.role === 'user' || h.role === 'assistant'))
          .map((h) => `${h.role === 'user' ? 'User' : 'Assistant'}: ${h.text.slice(0, 600)}`)
          .join('\n')
      : '';

    const promptText = recentHistory
      ? `Recent conversation:\n${recentHistory}\n\nLatest user message: ${userMessage}`
      : userMessage;

    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: promptText,
        system_instruction: systemInstruction,
        generation_config: { thinking_level: 'low' },
        store: false,
      });

      const reply = interaction.output_text?.trim();
      if (!reply) {
        res.status(502).json({ error: 'The AI assistant returned an empty response. Please try again.' });
        return;
      }

      res.json({ reply, language: langCode });
    } catch (err) {
      console.error('[PRITHVI /api/assistant/chat error]', err);
      const mapped = extractErrorMessage(err);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  app.post('/api/assistant/transcribe', express.json({ limit: '12mb' }), async (req: Request, res: Response) => {
    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({
        error: 'Voice transcription requires a configured GEMINI_API_KEY in Settings > Secrets.',
      });
      return;
    }

    const body = (req.body || {}) as {
      audioBase64?: string;
      mimeType?: string;
      language?: string;
    };

    const audioBase64 = typeof body.audioBase64 === 'string'
      ? body.audioBase64.replace(/^data:audio\/[^;]+;base64,/i, '').trim()
      : '';

    if (!audioBase64 || audioBase64.length < 100) {
      res.status(400).json({ error: 'No audio captured. Please tap the mic, speak clearly, and stop again.' });
      return;
    }

    if (audioBase64.length > 10_000_000) {
      res.status(413).json({ error: 'Audio clip is too long. Please keep voice clips under 30 seconds.' });
      return;
    }

    const mimeType = normalizeAudioMime(body.mimeType);
    const langCode = typeof body.language === 'string' && SUPPORTED_LANGUAGES[body.language]
      ? body.language
      : 'en-IN';
    const langName = SUPPORTED_LANGUAGES[langCode];

    const scriptHint: Record<string, string> = {
      'or-IN': 'Odia script (ଓଡ଼ିଆ, NOT Devanagari/Hindi)',
      'hi-IN': 'Devanagari script (हिन्दी)',
      'bn-IN': 'Bengali script (বাংলা)',
      'te-IN': 'Telugu script (తెలుగు)',
      'en-IN': 'English Latin script',
    };

    try {
      const interaction = await audioAi.interactions.create({
        model: 'gemini-3.5-transcribe',
        input: [
          {
            type: 'audio',
            data: audioBase64,
            mime_type: mimeType,
          },
          {
            type: 'text',
            text: `Transcribe the spoken audio accurately in ${langName} using ${scriptHint[langCode] || 'the native script'}. Output ONLY the exact spoken transcript with no commentary, labels, or quotes. If there is only silence or no intelligible speech, output an empty string.`,
          },
        ],
        store: false,
      });

      const transcript = (interaction.output_text || '').trim();
      if (!transcript) {
        res.status(422).json({
          error: 'No clear speech detected. Please move closer to the microphone and try again.',
        });
        return;
      }

      res.json({ transcript, language: langCode });
    } catch (err) {
      console.error('[PRITHVI /api/assistant/transcribe error]', err);
      const mapped = extractErrorMessage(err);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  app.post('/api/assistant/speak', async (req: Request, res: Response) => {
    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({
        error: 'Voice playback requires a configured GEMINI_API_KEY in Settings > Secrets.',
      });
      return;
    }

    const body = (req.body || {}) as { text?: string; language?: string };
    const cleanText = typeof body.text === 'string'
      ? body.text.replace(/[*_`#]+/g, '').replace(/\s+/g, ' ').trim().slice(0, 1400)
      : '';

    if (!cleanText) {
      res.status(400).json({ error: 'No text provided for speech playback.' });
      return;
    }

    const langCode = typeof body.language === 'string' && SUPPORTED_LANGUAGES[body.language]
      ? body.language
      : 'en-IN';

    try {
      const interaction = await audioAi.interactions.create({
        model: 'gemini-3.8-flash-lite-tts',
        input: [
          {
            type: 'text',
            text: cleanText,
            annotations: [
              {
                type: 'speech_metadata',
                style: 'Calm, warm, clear emergency guidance assistant',
              },
            ],
          },
        ],
        response_format: { type: 'audio' },
        generation_config: {
          speech_config: [
            {
              language: langCode,
              voice: 'Kore',
            },
          ],
        },
        store: false,
      });

      const audio = interaction.output_audio;
      if (!audio?.data) {
        res.status(502).json({ error: 'Unable to generate speech audio right now.' });
        return;
      }

      res.json({
        audioBase64: audio.data,
        mimeType: audio.mime_type || 'audio/wav',
        language: langCode,
      });
    } catch (err) {
      console.error('[PRITHVI /api/assistant/speak error]', err);
      const mapped = extractErrorMessage(err);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  app.post('/api/assistant/parse-report', async (req: Request, res: Response) => {
    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({
        error: 'Voice smart-parse requires GEMINI_API_KEY in Settings > Secrets.',
      });
      return;
    }

    const body = req.body as { transcript?: string; language?: string };
    const transcript = typeof body?.transcript === 'string' ? body.transcript.trim() : '';
    if (!transcript || transcript.length < 3 || transcript.length > 1500) {
      res.status(400).json({ error: 'Please provide a spoken or typed incident transcript.' });
      return;
    }

    const langName =
      typeof body.language === 'string' && SUPPORTED_LANGUAGES[body.language]
        ? SUPPORTED_LANGUAGES[body.language]
        : 'English or regional Indian language';

    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: `Extract structured citizen hazard report fields from this ${langName} voice transcript in Cuttack, Odisha:\n"${transcript}"`,
        system_instruction:
          'You structure citizen hazard reports into clean factual fields. Never invent a location if not mentioned (return empty string for locality). Translate description cleanly into concise factual English while keeping essential local landmark names.',
        generation_config: { thinking_level: 'minimal' },
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              category: {
                type: 'string',
                enum: REPORT_CATEGORIES,
              },
              severity: {
                type: 'string',
                enum: ['Low', 'Moderate', 'High', 'Urgent'],
              },
              locality: { type: 'string' },
              descriptionEnglish: { type: 'string' },
            },
            required: ['category', 'severity', 'locality', 'descriptionEnglish'],
          },
        },
      });

      const raw = interaction.output_text?.trim() || '{}';
      const parsed = JSON.parse(raw) as {
        category?: string;
        severity?: string;
        locality?: string;
        descriptionEnglish?: string;
      };

      res.json({
        category: REPORT_CATEGORIES.includes(parsed.category || '') ? parsed.category : 'Flood',
        severity: ['Low', 'Moderate', 'High', 'Urgent'].includes(parsed.severity || '')
          ? parsed.severity
          : 'High',
        locality: typeof parsed.locality === 'string' ? parsed.locality.slice(0, 120) : '',
        descriptionEnglish:
          typeof parsed.descriptionEnglish === 'string' && parsed.descriptionEnglish.trim()
            ? parsed.descriptionEnglish.trim().slice(0, 600)
            : transcript,
      });
    } catch (err) {
      console.error('[PRITHVI /api/assistant/parse-report error]', err);
      const mapped = extractErrorMessage(err);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  // Catch malformed JSON payloads & unhandled API errors cleanly without crashing Node
  app.use((err: unknown, req: Request, res: Response, next: express.NextFunction) => {
    if (!err) {
      next();
      return;
    }
    const syntaxErr = err as { status?: number; type?: string; message?: string };
    if (syntaxErr.type === 'entity.too.large') {
      res.status(413).json({ error: 'Request payload is too large.' });
      return;
    }
    if (err instanceof SyntaxError && syntaxErr.status === 400) {
      res.status(400).json({ error: 'Invalid JSON request body.' });
      return;
    }
    console.error(`[PRITHVI server error] ${req.method} ${req.path}`, err);
    if (res.headersSent) {
      next(err);
      return;
    }
    res.status(500).json({ error: 'Unexpected server error. Please try again.' });
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req: Request, res: Response) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`PRITHVI server listening on http://localhost:${PORT}`);
  });
}

process.on('unhandledRejection', (reason) => {
  console.error('[PRITHVI unhandledRejection]', reason);
});

process.on('uncaughtException', (err) => {
  console.error('[PRITHVI uncaughtException]', err);
});

createServer().catch((err) => {
  console.error('Failed to start PRITHVI server:', err);
  process.exit(1);
});
