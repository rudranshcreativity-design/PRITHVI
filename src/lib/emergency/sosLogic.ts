export interface FamilyContact {
  id: string;
  name: string;
  relation: string;
  phone: string;
}

export interface EmergencyAgency {
  id: string;
  label: string;
  shortLabel: string;
  number: string;
  role: string;
  tone: 'rose' | 'sky' | 'amber' | 'indigo';
}

export type SosSource =
  | 'one_step_sos'
  | 'auto_threshold'
  | 'i_am_lost'
  | 'authority_broadcast';

export interface SosDispatchRecord {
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
  source: SosSource;
}

export interface IncomingEmergencyAlert {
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
  sendSms?: boolean;
  placeCall?: boolean;
  source?: 'auto_threshold' | 'manual_command_override' | 'citizen_drill';
  lat?: number;
  lng?: number;
}

export const EMERGENCY_AGENCIES: EmergencyAgency[] = [
  { id: 'national', label: 'Unified Emergency', shortLabel: '112 All-in-One', number: '112', role: 'Police · Fire · Ambulance', tone: 'rose' },
  { id: 'police', label: 'Police Control Room', shortLabel: 'Police 100', number: '100', role: 'Law & rescue dispatch', tone: 'indigo' },
  { id: 'hospital', label: 'Hospital / Ambulance', shortLabel: 'Ambulance 108', number: '108', role: 'Emergency medical response', tone: 'sky' },
  { id: 'fire', label: 'Fire & Rescue', shortLabel: 'Fire 101', number: '101', role: 'Fire & trapped rescue', tone: 'amber' },
  { id: 'disaster', label: 'State Disaster Control', shortLabel: 'OSDMA 1070', number: '1070', role: 'Gov disaster authority', tone: 'amber' },
];

export const FAMILY_STORAGE_KEY = 'prithvi_family_contacts_v1';

export function sanitizePhoneNumber(raw: string): string {
  const cleaned = raw.replace(/[^\d+]/g, '');
  if (!cleaned) return '';
  const digits = cleaned.replace(/\D/g, '');
  if (digits.length < 3 || digits.length > 15) return '';
  return cleaned;
}

export function validateFamilyContact(name: string, phone: string, relation: string): {
  ok: boolean;
  error?: string;
  contact?: FamilyContact;
} {
  const cleanName = name.trim().slice(0, 48);
  const cleanPhone = sanitizePhoneNumber(phone);
  const cleanRel = relation.trim().slice(0, 24) || 'Family';

  if (cleanName.length < 2) {
    return { ok: false, error: 'Enter a contact name (at least 2 characters).' };
  }
  if (!cleanPhone || cleanPhone.replace(/\D/g, '').length < 6) {
    return { ok: false, error: 'Enter a valid phone number.' };
  }
  return {
    ok: true,
    contact: {
      id: `fam-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: cleanName,
      relation: cleanRel,
      phone: cleanPhone,
    },
  };
}

export function buildEmergencySmsUrl(input: {
  phones: string[];
  citizenName: string;
  placeName: string;
  lat: number;
  lng: number;
  situation: string;
}): string {
  const validPhones = input.phones.map(sanitizePhoneNumber).filter(Boolean);
  const mapUrl = `https://maps.google.com/?q=${input.lat.toFixed(5)},${input.lng.toFixed(5)}`;
  const body = `SOS EMERGENCY (${input.citizenName || 'PRITHVI User'}): ${input.situation} at ${input.placeName}. GPS: ${input.lat.toFixed(5)}, ${input.lng.toFixed(5)} (${mapUrl}). Please call back immediately or contact 112/108.`;
  const recipient = validPhones.join(',');
  return `sms:${recipient}?body=${encodeURIComponent(body)}`;
}

export function buildSosRecord(input: {
  citizenName?: string;
  citizenPhone?: string;
  placeName: string;
  lat: number;
  lng: number;
  situation?: string;
  familyContacts: FamilyContact[];
  source?: SosSource;
  customTargets?: string[];
}): SosDispatchRecord {
  const now = new Date().toISOString();
  const source: SosSource = input.source || 'one_step_sos';
  const defaultTargets =
    source === 'i_am_lost'
      ? [
          'Police Control Room (100 / 112)',
          'Gov Command Centre (EOC)',
          ...(input.familyContacts.length > 0
            ? [`${input.familyContacts[0].name} (${input.familyContacts[0].relation}) — Nearest Family`]
            : []),
        ]
      : source === 'auto_threshold'
        ? [
            'Gov Command Centre (EOC — Auto Threshold)',
            'Citizen User Priority Call & Alert',
            'Police (100 / 112)',
            'Ambulance / Hospitals (108)',
            'State Disaster Helpline (1070)',
          ]
        : [
            'Gov Command Centre (EOC)',
            'Police (100 / 112)',
            'Ambulance / Hospitals (108)',
            'Fire & Rescue (101)',
            'State Disaster Helpline (1070)',
            ...input.familyContacts.map((c) => `${c.name} (${c.relation})`),
          ];
  return {
    id: `SOS-${Date.now().toString().slice(-6)}`,
    status: 'Active',
    triggeredAt: now,
    updatedAt: now,
    citizenName: (input.citizenName || '').trim() || 'Citizen User',
    citizenPhone: sanitizePhoneNumber(input.citizenPhone || ''),
    placeName: input.placeName.trim() || 'Detected Location',
    lat: Number.isFinite(input.lat) ? Number(input.lat.toFixed(5)) : 20.464,
    lng: Number.isFinite(input.lng) ? Number(input.lng.toFixed(5)) : 85.88,
    situation: (input.situation || 'Immediate Emergency SOS').trim().slice(0, 180),
    notifiedTargets: input.customTargets && input.customTargets.length > 0 ? input.customTargets : defaultTargets,
    governmentNotified: true,
    source,
  };
}

export interface AutoDispatchChannel {
  target: string;
  number: string;
  status: 'dispatched' | 'dialing';
  mode: string;
  timestamp: string;
}

export function buildAutoDispatchTargets(input: {
  source: 'one_step_sos' | 'i_am_lost';
  familyContacts: FamilyContact[];
}): AutoDispatchChannel[] {
  const now = new Date().toISOString();
  const fam = input.source === 'i_am_lost' ? input.familyContacts.slice(0, 1) : input.familyContacts;
  return [
    ...fam.map((c, idx) => ({
      target: `${c.name} (${c.relation})`,
      number: c.phone,
      status: (idx === 0 ? 'dialing' : 'dispatched') as AutoDispatchChannel['status'],
      mode: idx === 0 ? 'Auto-Dial Initiated + GPS Alert' : 'Simultaneous Alert + SMS Ready',
      timestamp: now,
    })),
    {
      target: 'Police Control Room',
      number: '100',
      status: fam.length === 0 ? 'dialing' : 'dispatched',
      mode: fam.length === 0 ? 'Auto-Dial Initiated + Live Alert' : 'Simultaneous Emergency Alert',
      timestamp: now,
    },
    ...(input.source === 'one_step_sos'
      ? [
          {
            target: 'Ambulance / Hospitals',
            number: '108',
            status: 'dispatched' as const,
            mode: 'Simultaneous Emergency Alert',
            timestamp: now,
          },
        ]
      : []),
    {
      target: 'Gov Command Centre (EOC)',
      number: '112 / EOC',
      status: 'dispatched',
      mode: 'Live Command Feed & Notification',
      timestamp: now,
    },
  ];
}

/**
 * Initiates a best-effort tel: dialer call from the user's direct SOS / I Am Lost tap gesture.
 * Never throws or blocks in headless/desktop browsers that lack a cellular handler.
 */
export function triggerBestEffortDial(phoneNumber: string): boolean {
  const clean = sanitizePhoneNumber(phoneNumber);
  if (!clean || typeof document === 'undefined' || typeof window === 'undefined') return false;
  // Avoid hijacking desktop headless navigation; auto-open native dialer on touch/mobile devices
  const isMobile = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '');
  if (!isMobile) return false;
  try {
    const a = document.createElement('a');
    a.href = `tel:${clean}`;
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    return true;
  } catch {
    return false;
  }
}

export function shouldTriggerUrgentAlert(riskLevel: string, aqi = 0, rainfallMmHr = 0): boolean {
  if (riskLevel === 'Critical') return true;
  if (rainfallMmHr >= 35) return true;
  if (aqi >= 300) return true;
  return false;
}
