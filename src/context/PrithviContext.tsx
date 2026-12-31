import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { auth, googleProvider, testFirestoreConnection } from '../lib/firebase';
import {
  appendAuditEvent,
  ensureUserProfile,
  loadMyReports,
  persistAlert,
  persistCitizenReport,
  persistRecoveryUpdate,
  updateCitizenReportStatus,
} from '../lib/firestoreService';
import {
  INITIAL_ALERTS,
  INITIAL_AUDIT_LOGS,
  INITIAL_CITIZEN_REPORTS,
  INITIAL_HAZARDS,
  INITIAL_HOSPITALS,
  INITIAL_RECOVERY_TASKS,
  INITIAL_ROAD_EDGES,
  INITIAL_SENSORS,
  INITIAL_SERVICES,
  INITIAL_SHELTERS,
  INITIAL_TIMELINE,
  DEMO_REGIONS,
} from '../lib/data/cuttackData';
import type {
  AlertRecord,
  AuditLogEntry,
  CitizenReport,
  GeoRegion,
  HazardCategory,
  HazardEvent,
  Hospital,
  IncidentTimelineItem,
  RecoveryTask,
  ReportCategory,
  ReportStatus,
  RoadEdge,
  RouteId,
  SensorNode,
  ServiceHealthItem,
  Shelter,
  UserRole,
} from '../types/prithvi';
import { evaluateCitizenReport } from '../lib/math/verification';
import {
  buildAutoDispatchTargets,
  buildSosRecord,
  FAMILY_STORAGE_KEY,
  triggerBestEffortDial,
  type AutoDispatchChannel,
  type FamilyContact,
  type IncomingEmergencyAlert,
  type SosDispatchRecord,
} from '../lib/emergency/sosLogic';
import {
  HOME_LOCATION_STORAGE_KEY,
  type SavedHomeLocation,
} from '../lib/emergency/lostRoute';
import { showPriorityBrowserNotification } from '../lib/emergency/emergencyAudio';

interface ToastMessage {
  id: string;
  title: string;
  tone: 'info' | 'success' | 'warning' | 'error';
}

export interface AccountProfile {
  fullName: string;
  contact: string;
  locality: string;
  organization?: string;
  portal: 'citizen' | 'command_centre';
  createdAt: string;
}

interface PrithviContextValue {
  // Navigation & Filters
  activeRoute: RouteId;
  setActiveRoute: (route: RouteId) => void;
  selectedRegionId: string;
  setSelectedRegionId: (id: string) => void;
  hazardFilter: HazardCategory | 'All';
  setHazardFilter: (cat: HazardCategory | 'All') => void;
  globalSearch: string;
  setGlobalSearch: (q: string) => void;
  dateRange: '24h' | '7d' | '30d' | 'All';
  setDateRange: (r: '24h' | '7d' | '30d' | 'All') => void;
  twinTimeHour: number; // 0-24 for 4D Digital Twin slider
  setTwinTimeHour: (h: number) => void;

  // Portal & AI Assistant
  portalMode: 'login' | 'citizen' | 'command_centre';
  enterPortal: (mode: 'citizen' | 'command_centre') => void;
  logoutToLogin: () => void;
  signOutAccount: () => Promise<void>;
  accountProfile: AccountProfile | null;
  saveAccountProfile: (profile: Omit<AccountProfile, 'createdAt'>, role?: UserRole) => void;
  aiAssistantOpen: boolean;
  setAiAssistantOpen: (open: boolean) => void;
  preferredLanguage: 'en-IN' | 'or-IN' | 'hi-IN' | 'bn-IN' | 'te-IN';
  setPreferredLanguage: (lang: 'en-IN' | 'or-IN' | 'hi-IN' | 'bn-IN' | 'te-IN') => void;

  // Auth & RBAC
  user: User | null;
  authReady: boolean;
  userRole: UserRole;
  setPreviewRole: (role: UserRole) => void;
  signInWithGoogle: () => Promise<{ ok: boolean; error?: string; user?: User }>;
  signOutUser: () => Promise<void>;
  dbStatus: 'connected' | 'offline' | 'unauthenticated';
  authModalOpen: boolean;
  setAuthModalOpen: (open: boolean) => void;

  // Shared Domain Data
  regions: GeoRegion[];
  hazards: HazardEvent[];
  hospitals: Hospital[];
  shelters: Shelter[];
  sensors: SensorNode[];
  roadEdges: RoadEdge[];
  citizenReports: CitizenReport[];
  services: ServiceHealthItem[];
  recoveryTasks: RecoveryTask[];
  alerts: AlertRecord[];
  auditLogs: AuditLogEntry[];
  timeline: IncidentTimelineItem[];

  // Interconnected Actions
  toggleRoadClosed: (edgeId: string) => void;
  updateRoadFloodDepth: (edgeId: string, depthCm: number) => void;
  resetRoadConditions: () => void;
  submitCitizenReport: (input: {
    category: ReportCategory;
    description: string;
    locality: string;
    coordinates: [number, number];
    severity: 'Low' | 'Moderate' | 'High' | 'Urgent';
    anonymous: boolean;
    hasPhoto: boolean;
    consentGiven: boolean;
  }) => Promise<{ ok: boolean; errors?: string[]; report?: CitizenReport }>;
  advanceReportStatus: (reportId: string, nextStatus: ReportStatus, note: string) => Promise<void>;
  updateHospitalBeds: (hospitalId: string, availableBeds: number, icuAvailable: number) => void;
  approveRecoveryTask: (taskId: string, status: RecoveryTask['approvalStatus']) => Promise<void>;
  injectServiceFault: (serviceId: string) => void;
  triggerServiceRecovery: (serviceId: string) => void;
  approveOrAckAlert: (alertId: string, status: AlertRecord['status']) => Promise<void>;
  createAlert: (alert: Omit<AlertRecord, 'id' | 'createdAt' | 'provenance'>) => Promise<void>;
  addAuditLog: (action: string, target: string, outcome: AuditLogEntry['outcome'], details: string) => void;
  addTimelineEvent: (stage: string, title: string, detail: string, module: string) => void;
  ingestSensorReading: (deviceId: string, value: number, sequenceNumber: number) => void;

  // Emergency SOS, Family Contacts, Home Location, I Am Lost & Dual Threshold Alerts
  familyContacts: FamilyContact[];
  addFamilyContact: (contact: FamilyContact) => void;
  removeFamilyContact: (id: string) => void;
  homeLocation: SavedHomeLocation | null;
  saveHomeLocation: (home: SavedHomeLocation) => void;
  lostModeOpen: boolean;
  setLostModeOpen: (open: boolean) => void;
  sosRecords: SosDispatchRecord[];
  activeSos: SosDispatchRecord | null;
  lastAutoDispatch: AutoDispatchChannel[];
  triggerOneStepSos: (opts?: { placeName?: string; lat?: number; lng?: number; situation?: string }) => Promise<SosDispatchRecord>;
  triggerLostAlert: (opts: { placeName: string; lat: number; lng: number; homeLabel?: string; distanceKm?: number }) => Promise<SosDispatchRecord>;
  triggerAutoThresholdAlert: (opts: {
    placeName: string;
    lat: number;
    lng: number;
    title: string;
    message: string;
    reasons: string[];
    severityScore: number;
    casualtyRiskScore: number;
  }) => Promise<void>;
  cancelActiveSos: () => Promise<void>;
  updateSosStatus: (sosId: string, status: SosDispatchRecord['status']) => Promise<void>;
  incomingEmergency: IncomingEmergencyAlert | null;
  triggerIncomingEmergencyAlert: (alert: Omit<IncomingEmergencyAlert, 'id' | 'issuedAt'>) => void;
  dismissIncomingEmergency: () => void;
  broadcastEmergencyToCitizens: (alert: Omit<IncomingEmergencyAlert, 'id' | 'issuedAt'>) => Promise<{ ok: boolean; error?: string; carrierNote?: string }>;
  sosPanelOpen: boolean;
  setSosPanelOpen: (open: boolean) => void;

  // Toasts
  toasts: ToastMessage[];
  pushToast: (title: string, tone?: ToastMessage['tone']) => void;
  dismissToast: (id: string) => void;
}

const PrithviContext = createContext<PrithviContextValue | null>(null);

export function PrithviProvider({ children }: { children: React.ReactNode }) {
  const [activeRoute, setActiveRoute] = useState<RouteId>('command-centre');
  const [selectedRegionId, setSelectedRegionId] = useState<string>('all');
  const [hazardFilter, setHazardFilter] = useState<HazardCategory | 'All'>('All');
  const [globalSearch, setGlobalSearch] = useState<string>('');
  const [dateRange, setDateRange] = useState<'24h' | '7d' | '30d' | 'All'>('24h');
  const [twinTimeHour, setTwinTimeHour] = useState<number>(10);

  const [portalMode, setPortalMode] = useState<'login' | 'citizen' | 'command_centre'>(() => {
    if (typeof window !== 'undefined') {
      const p = new URLSearchParams(window.location.search).get('portal');
      if (p === 'command_centre' || p === 'citizen') return p;
      try {
        const saved = localStorage.getItem('prithvi_portal_mode');
        if (saved === 'command_centre' || saved === 'citizen') return saved;
      } catch {
        // Ignore storage read error
      }
    }
    return 'login';
  });
  const [accountProfile, setAccountProfile] = useState<AccountProfile | null>(() => {
    if (typeof window !== 'undefined') {
      try {
        const raw = localStorage.getItem('prithvi_account_profile');
        if (raw) return JSON.parse(raw) as AccountProfile;
      } catch {
        // Ignore storage read error
      }
    }
    return null;
  });
  const [aiAssistantOpen, setAiAssistantOpen] = useState(false);
  const [preferredLanguage, setPreferredLanguage] = useState<'en-IN' | 'or-IN' | 'hi-IN' | 'bn-IN' | 'te-IN'>('en-IN');

  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [userRole, setUserRole] = useState<UserRole>('disaster_authority');
  const [dbStatus, setDbStatus] = useState<'connected' | 'offline' | 'unauthenticated'>('unauthenticated');
  const [authModalOpen, setAuthModalOpen] = useState(false);

  const [regions] = useState<GeoRegion[]>(DEMO_REGIONS);
  const [hazards] = useState<HazardEvent[]>(INITIAL_HAZARDS);
  const [hospitals, setHospitals] = useState<Hospital[]>(INITIAL_HOSPITALS);
  const [shelters] = useState<Shelter[]>(INITIAL_SHELTERS);
  const [sensors, setSensors] = useState<SensorNode[]>(INITIAL_SENSORS);
  const [roadEdges, setRoadEdges] = useState<RoadEdge[]>(INITIAL_ROAD_EDGES);
  const [citizenReports, setCitizenReports] = useState<CitizenReport[]>(INITIAL_CITIZEN_REPORTS);
  const [services, setServices] = useState<ServiceHealthItem[]>(INITIAL_SERVICES);
  const [recoveryTasks, setRecoveryTasks] = useState<RecoveryTask[]>(INITIAL_RECOVERY_TASKS);
  const [alerts, setAlerts] = useState<AlertRecord[]>(INITIAL_ALERTS);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>(INITIAL_AUDIT_LOGS);
  const [timeline, setTimeline] = useState<IncidentTimelineItem[]>(INITIAL_TIMELINE);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const [familyContacts, setFamilyContacts] = useState<FamilyContact[]>(() => {
    if (typeof window === 'undefined') return [];
    try {
      const raw = localStorage.getItem(FAMILY_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as unknown;
        if (Array.isArray(parsed)) return parsed as FamilyContact[];
      }
    } catch {
      // Ignore storage error
    }
    return [];
  });
  const [sosRecords, setSosRecords] = useState<SosDispatchRecord[]>([]);
  const [activeSosId, setActiveSosId] = useState<string | null>(null);
  const [lastAutoDispatch, setLastAutoDispatch] = useState<AutoDispatchChannel[]>([]);
  const [incomingEmergency, setIncomingEmergency] = useState<IncomingEmergencyAlert | null>(null);
  const [homeLocation, setHomeLocation] = useState<SavedHomeLocation | null>(() => {
    if (typeof window === 'undefined') return null;
    try {
      const raw = localStorage.getItem(HOME_LOCATION_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<SavedHomeLocation>;
        if (typeof parsed.label === 'string' && Number.isFinite(parsed.lat) && Number.isFinite(parsed.lng)) {
          return { label: parsed.label, lat: Number(parsed.lat), lng: Number(parsed.lng) };
        }
      }
    } catch {
      // Ignore storage error
    }
    return null;
  });
  const [lostModeOpen, setLostModeOpen] = useState<boolean>(false);
  const [sosPanelOpen, setSosPanelOpen] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      return new URLSearchParams(window.location.search).get('sos') === '1';
    }
    return false;
  });

  const activeSos = useMemo(
    () => (activeSosId ? sosRecords.find((s) => s.id === activeSosId && s.status !== 'Cancelled' && s.status !== 'Resolved') || null : null),
    [activeSosId, sosRecords]
  );

  const pushToast = useCallback((title: string, tone: ToastMessage['tone'] = 'info') => {
    const id = `t_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { id, title, tone }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const addAuditLog = useCallback(
    (action: string, target: string, outcome: AuditLogEntry['outcome'], details: string) => {
      const entry: AuditLogEntry = {
        id: `au-${Date.now()}`,
        timestamp: new Date().toISOString(),
        actorRole: userRole,
        actorLabel: user?.displayName || `Demo (${userRole.replace(/_/g, ' ')})`,
        action,
        target,
        outcome,
        details,
      };
      setAuditLogs((prev) => [entry, ...prev].slice(0, 60));
      if (auth.currentUser && auth.currentUser.emailVerified) {
        appendAuditEvent(userRole, action, target, outcome, details).catch(() => {
          /* Logged safely in firestoreService */
        });
      }
    },
    [user, userRole]
  );

  const addTimelineEvent = useCallback((stage: string, title: string, detail: string, module: string) => {
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    setTimeline((prev) => [
      { id: `tl-${Date.now()}`, time: `${hh}:${mm}`, stage, title, detail, module, provenance: 'SIMULATED' },
      ...prev,
    ]);
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (u) => {
      setUser(u);
      setAuthReady(true);
      if (u) {
        const status = await testFirestoreConnection();
        setDbStatus(status);
        try {
          const role = await ensureUserProfile(u.displayName || 'PRITHVI User');
          setUserRole(role);
          const remoteReports = await loadMyReports();
          if (remoteReports.length > 0) {
            setCitizenReports((prev) => {
              const ids = new Set(prev.map((r) => r.id));
              const merged = [...prev];
              for (const rr of remoteReports) {
                if (rr.id && !ids.has(rr.id)) {
                  merged.unshift(rr as CitizenReport);
                }
              }
              return merged;
            });
          }
        } catch {
          // Graceful fallback keeps demo state usable
        }
      } else {
        setDbStatus('unauthenticated');
      }
    });
    return unsub;
  }, []);

  const signInWithGoogle = useCallback(async (): Promise<{ ok: boolean; error?: string; user?: User }> => {
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      setUser(cred.user);
      setAuthModalOpen(false);
      pushToast(`Signed in as ${cred.user.displayName || cred.user.email}.`, 'success');
      return { ok: true, user: cred.user };
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      let friendly = err instanceof Error ? err.message : 'Google sign-in failed. Please try again.';
      if (code === 'auth/popup-blocked') {
        friendly = 'Your browser blocked the Google sign-in popup. Allow popups for this site, or create an account below.';
      } else if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        friendly = 'Google sign-in was closed before finishing. Try again or create an account below.';
      } else if (code === 'auth/unauthorized-domain') {
        const host = typeof window !== 'undefined' ? window.location.hostname : 'this domain';
        friendly = `Google sign-in is not authorized for "${host}" yet. Add "${host}" in Firebase Console → Authentication → Settings → Authorized domains, or create an account below.`;
      } else if (code === 'auth/operation-not-supported-in-this-environment') {
        friendly = 'Google popup sign-in is blocked in this embedded preview. Create an account below to enter.';
      } else if (code === 'auth/network-request-failed') {
        friendly = 'Network error during Google sign-in. Check your connection or create an account below.';
      }
      pushToast(friendly, 'error');
      return { ok: false, error: friendly };
    }
  }, [pushToast]);

  const signOutUser = useCallback(async () => {
    await signOut(auth);
    setDbStatus('unauthenticated');
    pushToast('Signed out. Viewing local demonstration workspace.', 'info');
  }, [pushToast]);

  const enterPortal = useCallback(
    (mode: 'citizen' | 'command_centre') => {
      // Strictly restrict Command Centre access from Citizen User sessions
      if (mode === 'command_centre' && portalMode === 'citizen' && userRole === 'citizen') {
        pushToast('Command Centre is restricted to authorized personnel only. Sign out and use Command Centre login.', 'error');
        return;
      }
      setPortalMode(mode);
      try {
        localStorage.setItem('prithvi_portal_mode', mode);
      } catch {
        // Ignore storage error
      }
      if (mode === 'citizen') {
        pushToast('Switched to PRITHVI Citizen Safety Portal.', 'success');
      } else {
        setUserRole((prev) => (prev === 'citizen' ? 'disaster_authority' : prev));
        setActiveRoute('command-centre');
        pushToast('Welcome to the PRITHVI Command Centre.', 'success');
      }
    },
    [portalMode, userRole, pushToast]
  );

  const logoutToLogin = useCallback(() => {
    setAiAssistantOpen(false);
    setPortalMode('login');
    try {
      localStorage.removeItem('prithvi_portal_mode');
    } catch {
      // Ignore storage error
    }
  }, []);

  const saveAccountProfile = useCallback(
    (profile: Omit<AccountProfile, 'createdAt'>, role?: UserRole) => {
      const full: AccountProfile = {
        ...profile,
        createdAt: new Date().toISOString(),
      };
      setAccountProfile(full);
      try {
        localStorage.setItem('prithvi_account_profile', JSON.stringify(full));
        localStorage.setItem('prithvi_portal_mode', profile.portal);
      } catch {
        // Ignore quota errors
      }
      if (profile.portal === 'citizen') {
        setUserRole('citizen');
      } else {
        setUserRole(role || 'disaster_authority');
      }
      setPortalMode(profile.portal);
      if (profile.portal === 'command_centre') {
        setActiveRoute('command-centre');
      }
      pushToast(`Welcome, ${profile.fullName}. Profile saved locally.`, 'success');
    },
    [pushToast]
  );

  const signOutAccount = useCallback(async () => {
    setAiAssistantOpen(false);
    setAccountProfile(null);
    try {
      localStorage.removeItem('prithvi_account_profile');
      localStorage.removeItem('prithvi_portal_mode');
    } catch {
      // Ignore storage error
    }
    if (auth.currentUser) {
      await signOut(auth).catch(() => {});
    }
    setUser(null);
    setDbStatus('unauthenticated');
    setPortalMode('login');
    pushToast('Signed out successfully.', 'info');
  }, [pushToast]);

  const setPreviewRole = useCallback(
    (role: UserRole) => {
      setUserRole(role);
      pushToast(`Workspace permission preview switched to ${role.replace(/_/g, ' ')}.`, 'info');
    },
    [pushToast]
  );

  const toggleRoadClosed = useCallback(
    (edgeId: string) => {
      setRoadEdges((prev) =>
        prev.map((e) => (e.id === edgeId ? { ...e, closed: !e.closed } : e))
      );
      addAuditLog('TOGGLE_ROAD_CLOSURE', edgeId, 'Success', 'Simulated road edge closure updated in routing graph.');
      addTimelineEvent('Propagate', 'Road status updated in routing graph', `Edge ${edgeId} toggled`, 'Routing');
    },
    [addAuditLog, addTimelineEvent]
  );

  const updateRoadFloodDepth = useCallback((edgeId: string, depthCm: number) => {
    setRoadEdges((prev) =>
      prev.map((e) => (e.id === edgeId ? { ...e, floodDepthCm: Math.max(0, Math.min(120, depthCm)) } : e))
    );
  }, []);

  const resetRoadConditions = useCallback(() => {
    setRoadEdges(INITIAL_ROAD_EDGES);
    pushToast('Road network restored to baseline demonstration state.', 'info');
  }, [pushToast]);

  const submitCitizenReport: PrithviContextValue['submitCitizenReport'] = useCallback(
    async (input) => {
      const nearbyActive = hazards.some((h) => h.status === 'Active' && h.category === 'Flood');
      const check = evaluateCitizenReport(input, citizenReports, nearbyActive);
      if (!check.valid) {
        return { ok: false, errors: check.validationErrors };
      }

      const id = `REP-${Math.floor(2100 + Math.random() * 7800)}`;
      const nowIso = new Date().toISOString();
      const report: CitizenReport = {
        id,
        category: input.category,
        description: input.description.trim(),
        locality: input.locality.trim(),
        coordinates: input.coordinates,
        observedAt: nowIso,
        submittedAt: nowIso,
        severity: input.severity,
        anonymous: input.anonymous,
        hasPhoto: input.hasPhoto,
        consentGiven: input.consentGiven,
        status: 'Submitted',
        evidenceConfidence: check.evidenceConfidence,
        responsePriority: check.responsePriority,
        duplicateClusterId: check.duplicateClusterId,
        corroboratingCount: check.corroboratingCount,
        verificationNotes: check.urgentEscalation
          ? 'Urgent life-safety report routed directly to reviewer queue (confidence tracked separately).'
          : check.corroboratingCount > 0
            ? `Clustered near ${check.corroboratingCount} existing ${input.category.toLowerCase()} report(s).`
            : 'Initial automated checks passed; pending human verification.',
        authorUid: auth.currentUser?.uid,
        provenance: auth.currentUser ? 'OBSERVED' : 'SIMULATED',
      };

      setCitizenReports((prev) => [report, ...prev]);
      addTimelineEvent(
        'Citizen',
        `${report.category} report submitted (${report.id})`,
        `${report.locality} · Confidence ${(report.evidenceConfidence * 100).toFixed(0)}% · Priority ${(report.responsePriority * 100).toFixed(0)}%`,
        'Citizen Intel'
      );
      addAuditLog('SUBMIT_REPORT', report.id, 'Success', `Category: ${report.category}, Locality: ${report.locality}`);

      if (auth.currentUser?.emailVerified) {
        try {
          await persistCitizenReport(report);
        } catch {
          pushToast('Report added locally; Firestore sync requires verified session.', 'warning');
        }
      }
      pushToast(`Report ${report.id} submitted to verification queue.`, 'success');
      return { ok: true, report };
    },
    [hazards, citizenReports, addTimelineEvent, addAuditLog, pushToast]
  );

  const advanceReportStatus = useCallback(
    async (reportId: string, nextStatus: ReportStatus, note: string) => {
      setCitizenReports((prev) =>
        prev.map((r) => (r.id === reportId ? { ...r, status: nextStatus, verificationNotes: note } : r))
      );
      addAuditLog('VERIFY_REPORT', reportId, 'Success', `Status updated to ${nextStatus}`);
      addTimelineEvent('Verify', `Report ${reportId} → ${nextStatus}`, note, 'Verification');
      if (auth.currentUser?.emailVerified) {
        try {
          await updateCitizenReportStatus(reportId, nextStatus, note);
        } catch {
          // Permissions or demo mode fallback
        }
      }
      pushToast(`Report ${reportId} marked "${nextStatus}".`, 'success');
    },
    [addAuditLog, addTimelineEvent, pushToast]
  );

  const updateHospitalBeds = useCallback(
    (hospitalId: string, availableBeds: number, icuAvailable: number) => {
      setHospitals((prev) =>
        prev.map((h) => {
          if (h.id !== hospitalId) return h;
          const beds = Math.max(0, Math.min(h.totalBeds, availableBeds));
          const icu = Math.max(0, Math.min(h.icuTotal, icuAvailable));
          const occRatio = (h.totalBeds - beds) / h.totalBeds;
          return {
            ...h,
            availableBeds: beds,
            icuAvailable: icu,
            status: occRatio > 0.85 ? 'High Load' : 'Operational',
            updatedAt: new Date().toISOString(),
          };
        })
      );
      addAuditLog('UPDATE_HOSPITAL_CAP', hospitalId, 'Success', `Beds=${availableBeds}, ICU=${icuAvailable}`);
      pushToast('Hospital capacity updated (demonstration record).', 'success');
    },
    [addAuditLog, pushToast]
  );

  const approveRecoveryTask = useCallback(
    async (taskId: string, status: RecoveryTask['approvalStatus']) => {
      let updatedTask: RecoveryTask | undefined;
      setRecoveryTasks((prev) =>
        prev.map((t) => {
          if (t.id !== taskId) return t;
          const progress = status === 'Completed' ? 100 : status === 'In Progress' ? Math.max(t.restorationProgress, 45) : t.restorationProgress;
          updatedTask = {
            ...t,
            approvalStatus: status,
            restorationProgress: progress,
            approvedBy: user?.displayName || `Authorized Reviewer (${userRole})`,
          };
          return updatedTask;
        })
      );
      addAuditLog('RECOVERY_APPROVAL', taskId, 'Success', `Human approval set to ${status}`);
      addTimelineEvent('Recover', `Recovery task ${taskId} → ${status}`, 'Human authorization logged', 'Recovery');
      if (updatedTask && auth.currentUser?.emailVerified) {
        try {
          await persistRecoveryUpdate(updatedTask);
        } catch {
          // Local demo fallback
        }
      }
      pushToast(`Recovery task updated to "${status}".`, 'success');
    },
    [user, userRole, addAuditLog, addTimelineEvent, pushToast]
  );

  const injectServiceFault = useCallback(
    (serviceId: string) => {
      setServices((prev) =>
        prev.map((s) =>
          s.id === serviceId
            ? {
                ...s,
                state: 'FAULT DETECTED',
                faultsDetected: s.faultsDetected + 1,
                downtimeSec: s.downtimeSec + 14,
                lastAction: 'Simulated timeout / dropped heartbeat injected for testing.',
              }
            : s
        )
      );
      setSensors((prev) =>
        serviceId === 'srv-mqtt' ? prev.map((sn) => (sn.id === 'sn-04' ? { ...sn, status: 'fault' } : sn)) : prev
      );
      addAuditLog('INJECT_FAULT', serviceId, 'Escalated', 'Fault injection test triggered.');
      addTimelineEvent('Fault', `Fault detected on ${serviceId}`, 'Self-healing state machine alerted', 'Self-Healing');
      pushToast('Simulated fault injected. Run recovery to test state machine.', 'warning');
    },
    [addAuditLog, addTimelineEvent, pushToast]
  );

  const triggerServiceRecovery = useCallback(
    (serviceId: string) => {
      setServices((prev) =>
        prev.map((s) =>
          s.id === serviceId
            ? {
                ...s,
                state: 'RECOVERY ATTEMPT',
                recoveryAttempts: s.recoveryAttempts + 1,
                lastAction: 'Executing capped backoff retry, integrity checksum, and queue replay...',
              }
            : s
        )
      );
      setTimeout(() => {
        setServices((prev) =>
          prev.map((s) => {
            if (s.id !== serviceId) return s;
            const total = Math.max(1, s.recoveryAttempts);
            const rate = Math.min(100, Math.round((total / (total + 0.05)) * 100));
            return {
              ...s,
              state: 'VERIFIED RECOVERY',
              recoverySuccessRate: rate,
              lastHeartbeat: new Date().toISOString(),
              lastAction: 'Heartbeat restored; deduplicated buffer replayed and verified.',
            };
          })
        );
        setSensors((prev) =>
          serviceId === 'srv-mqtt' ? prev.map((sn) => (sn.id === 'sn-04' ? { ...sn, status: 'online' } : sn)) : prev
        );
        addAuditLog('SELF_HEAL_RECOVER', serviceId, 'Success', 'Automated recovery verified.');
        pushToast('Service recovery verified and queue replayed.', 'success');

        setTimeout(() => {
          setServices((prev) =>
            prev.map((s) => (s.id === serviceId && s.state === 'VERIFIED RECOVERY' ? { ...s, state: 'NORMAL' } : s))
          );
        }, 2200);
      }, 900);
    },
    [addAuditLog, pushToast]
  );

  const approveOrAckAlert = useCallback(
    async (alertId: string, status: AlertRecord['status']) => {
      setAlerts((prev) =>
        prev.map((a) =>
          a.id === alertId
            ? { ...a, status, approvedBy: status === 'Active' ? user?.displayName || 'Authorized Officer' : a.approvedBy }
            : a
        )
      );
      addAuditLog('ALERT_STATE', alertId, 'Success', `Alert moved to ${status}`);
      pushToast(`Alert ${alertId} set to ${status}.`, 'success');
    },
    [user, addAuditLog, pushToast]
  );

  const createAlert = useCallback(
    async (alertInput: Omit<AlertRecord, 'id' | 'createdAt' | 'provenance'>) => {
      const record: AlertRecord = {
        ...alertInput,
        id: `al-${Date.now().toString().slice(-4)}`,
        createdAt: new Date().toISOString(),
        provenance: 'SIMULATED',
      };
      setAlerts((prev) => [record, ...prev]);
      addAuditLog('CREATE_ALERT', record.id, 'Success', `Created ${record.severity} alert for ${record.regionName}`);
      if (auth.currentUser?.emailVerified) {
        try {
          await persistAlert(record);
        } catch {
          // Demo mode fallback
        }
      }
      pushToast(`Alert "${record.title}" queued (${record.status}).`, 'success');
    },
    [addAuditLog, pushToast]
  );

  const ingestSensorReading = useCallback(
    (deviceId: string, value: number, sequenceNumber: number) => {
      setSensors((prev) =>
        prev.map((sn) =>
          sn.deviceId === deviceId
            ? {
                ...sn,
                lastReading: Number(value.toFixed(1)),
                sequenceNumber,
                status: 'online',
                lastSeen: new Date().toISOString(),
              }
            : sn
        )
      );
      addAuditLog('SENSOR_INGEST', deviceId, 'Success', `Packet #${sequenceNumber}: ${value.toFixed(1)} recorded via /api/sensors/readings.`);
      addTimelineEvent('Observe', `Sensor packet received (${deviceId})`, `Seq #${sequenceNumber} · Reading ${value.toFixed(1)}`, 'ESP32 Fleet');
    },
    [addAuditLog, addTimelineEvent]
  );

  // Live SSE sync for SOS dispatches & Government emergency broadcasts across open windows
  useEffect(() => {
    if (typeof window === 'undefined' || typeof EventSource === 'undefined') return;
    let closed = false;
    let es: EventSource | null = null;
    try {
      es = new EventSource('/api/emergency/stream');

      es.addEventListener('snapshot', (ev) => {
        if (closed) return;
        try {
          const data = JSON.parse((ev as MessageEvent).data) as { sosRecords?: SosDispatchRecord[] };
          if (Array.isArray(data.sosRecords) && data.sosRecords.length > 0) {
            setSosRecords((prev) => {
              const map = new Map(prev.map((r) => [r.id, r]));
              for (const r of data.sosRecords || []) {
                map.set(r.id, r);
              }
              return Array.from(map.values()).sort(
                (a, b) => Date.parse(b.triggeredAt) - Date.parse(a.triggeredAt)
              );
            });
          }
        } catch {
          // Ignore malformed event
        }
      });

      es.addEventListener('sos_alert', (ev) => {
        if (closed) return;
        try {
          const data = JSON.parse((ev as MessageEvent).data) as { record?: SosDispatchRecord };
          if (!data.record) return;
          const rec = data.record;
          setSosRecords((prev) => [rec, ...prev.filter((r) => r.id !== rec.id)].slice(0, 80));
          showPriorityBrowserNotification(
            `SOS EMERGENCY — ${rec.placeName}`,
            `${rec.citizenName}: ${rec.situation}. Gov command & emergency services notified.`,
            `sos-${rec.id}`
          );
        } catch {
          // Ignore malformed event
        }
      });

      es.addEventListener('sos_update', (ev) => {
        if (closed) return;
        try {
          const data = JSON.parse((ev as MessageEvent).data) as { record?: SosDispatchRecord };
          if (!data.record) return;
          const rec = data.record;
          setSosRecords((prev) => prev.map((r) => (r.id === rec.id ? rec : r)));
        } catch {
          // Ignore malformed event
        }
      });

      es.addEventListener('emergency_broadcast', (ev) => {
        if (closed) return;
        try {
          const data = JSON.parse((ev as MessageEvent).data) as { alert?: IncomingEmergencyAlert };
          if (!data.alert) return;
          setIncomingEmergency(data.alert);
          showPriorityBrowserNotification(
            `${data.alert.severity.toUpperCase()} ALERT — ${data.alert.placeName}`,
            data.alert.title,
            data.alert.id
          );
        } catch {
          // Ignore malformed event
        }
      });

      es.onerror = () => {
        // Browser EventSource auto-reconnects gracefully; suppress noisy errors
      };
    } catch {
      // Ignore if SSE unavailable
    }

    return () => {
      closed = true;
      es?.close();
    };
  }, []);

  const addFamilyContact = useCallback(
    (contact: FamilyContact) => {
      setFamilyContacts((prev) => {
        const next = [contact, ...prev].slice(0, 6);
        try {
          localStorage.setItem(FAMILY_STORAGE_KEY, JSON.stringify(next));
        } catch {
          // Ignore storage error
        }
        return next;
      });
      pushToast(`Added ${contact.name} to emergency contacts.`, 'success');
    },
    [pushToast]
  );

  const removeFamilyContact = useCallback(
    (id: string) => {
      setFamilyContacts((prev) => {
        const next = prev.filter((c) => c.id !== id);
        try {
          localStorage.setItem(FAMILY_STORAGE_KEY, JSON.stringify(next));
        } catch {
          // Ignore storage error
        }
        return next;
      });
      pushToast('Removed emergency contact.', 'info');
    },
    [pushToast]
  );

  const triggerOneStepSos: PrithviContextValue['triggerOneStepSos'] = useCallback(
    async (opts) => {
      const record = buildSosRecord({
        citizenName: accountProfile?.fullName || user?.displayName || 'Citizen User',
        citizenPhone: accountProfile?.contact || '',
        placeName: opts?.placeName || accountProfile?.locality || 'Detected Location',
        lat: opts?.lat ?? 20.464,
        lng: opts?.lng ?? 85.88,
        situation: opts?.situation || 'Immediate Emergency SOS',
        familyContacts,
      });

      setSosRecords((prev) => [record, ...prev.filter((r) => r.id !== record.id)].slice(0, 80));
      setActiveSosId(record.id);
      setSosPanelOpen(true);

      // Personal One-Tap SOS is strictly separated from the community Citizen Report verification queue.
      const sosAlert: AlertRecord = {
        id: `al-${record.id}`,
        title: `LIVE SOS — ${record.citizenName} (${record.placeName})`,
        regionName: record.placeName,
        hazardCategory: 'Extreme Weather',
        severity: 'Critical',
        message: `${record.situation} at ${record.lat.toFixed(4)}°N, ${record.lng.toFixed(4)}°E. Government Command Centre, Police, Ambulance & family alert opened.`,
        thresholdRule: 'One-Step Citizen SOS Switch',
        status: 'Active',
        requiresApproval: false,
        createdAt: record.triggeredAt,
        provenance: 'OBSERVED',
      };
      setAlerts((prev) => [sosAlert, ...prev.filter((a) => a.id !== sosAlert.id)]);

      addTimelineEvent(
        'SOS',
        `Emergency SOS triggered (${record.id})`,
        `${record.citizenName} · ${record.placeName} · Gov, Police, Hospital & Family notified`,
        'SOS Dispatch'
      );
      addAuditLog(
        'SOS_TRIGGERED',
        record.id,
        'Escalated',
        `${record.citizenName} at ${record.placeName} (${record.lat}, ${record.lng})`
      );

      showPriorityBrowserNotification(
        `SOS ACTIVE — ${record.placeName}`,
        `Government Command Centre notified. Tap 112 / 108 / 100 or family call links now.`,
        record.id
      );

      // Simultaneous auto-call + notification sequence (family member first, else 100/112)
      const channels = buildAutoDispatchTargets({ source: 'one_step_sos', familyContacts });
      setLastAutoDispatch(channels);
      const primaryNumber = familyContacts[0]?.phone || '112';
      triggerBestEffortDial(primaryNumber);

      try {
        await Promise.allSettled([
          fetch('/api/emergency/sos', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(record),
          }),
          fetch('/api/emergency/auto-dispatch', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              recordId: record.id,
              source: 'one_step_sos',
              citizenName: record.citizenName,
              placeName: record.placeName,
              lat: record.lat,
              lng: record.lng,
              familyContacts,
              situation: record.situation,
            }),
          }),
        ]);
      } catch {
        // Keep local dispatch active even when network is offline
      }

      pushToast(`Auto-call & live alert dispatched to Gov, Police, Ambulance${familyContacts.length ? ` & ${familyContacts.length} family contact(s)` : ''}.`, 'error');
      return record;
    },
    [accountProfile, user, familyContacts, addTimelineEvent, addAuditLog, pushToast]
  );

  const cancelActiveSos = useCallback(async () => {
    const id = activeSosId;
    if (!id) return;
    setSosRecords((prev) =>
      prev.map((r) => (r.id === id ? { ...r, status: 'Cancelled', updatedAt: new Date().toISOString() } : r))
    );
    setActiveSosId(null);
    addAuditLog('SOS_CANCELLED', id, 'Success', 'Citizen marked themselves safe.');
    pushToast('SOS stood down. Marked as safe.', 'success');
    try {
      await fetch(`/api/emergency/sos/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'Cancelled' }),
      });
    } catch {
      // Ignore offline error
    }
  }, [activeSosId, addAuditLog, pushToast]);

  const updateSosStatus = useCallback(
    async (sosId: string, status: SosDispatchRecord['status']) => {
      setSosRecords((prev) =>
        prev.map((r) => (r.id === sosId ? { ...r, status, updatedAt: new Date().toISOString() } : r))
      );
      if (activeSosId === sosId && (status === 'Resolved' || status === 'Cancelled')) {
        setActiveSosId(null);
      }
      addAuditLog('SOS_STATUS_UPDATE', sosId, 'Success', `Authority updated SOS to ${status}`);
      addTimelineEvent('Dispatch', `SOS ${sosId} → ${status}`, 'Updated by Command Centre', 'SOS Dispatch');
      pushToast(`SOS ${sosId} marked ${status}.`, 'success');
      try {
        await fetch(`/api/emergency/sos/${encodeURIComponent(sosId)}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status }),
        });
      } catch {
        // Ignore offline error
      }
    },
    [activeSosId, addAuditLog, addTimelineEvent, pushToast]
  );

  const triggerIncomingEmergencyAlert = useCallback(
    (alertInput: Omit<IncomingEmergencyAlert, 'id' | 'issuedAt'>) => {
      const alert: IncomingEmergencyAlert = {
        ...alertInput,
        id: `EMG-${Date.now().toString().slice(-6)}`,
        issuedAt: new Date().toISOString(),
      };
      setIncomingEmergency(alert);
      showPriorityBrowserNotification(
        `${alert.severity.toUpperCase()} ALERT — ${alert.placeName}`,
        alert.title,
        alert.id
      );
    },
    []
  );

  const dismissIncomingEmergency = useCallback(() => {
    setIncomingEmergency(null);
  }, []);

  const saveHomeLocation = useCallback(
    (home: SavedHomeLocation) => {
      setHomeLocation(home);
      try {
        localStorage.setItem(HOME_LOCATION_STORAGE_KEY, JSON.stringify(home));
      } catch {
        // Ignore storage error
      }
      pushToast(`Home location saved: ${home.label}`, 'success');
    },
    [pushToast]
  );

  const triggerLostAlert: PrithviContextValue['triggerLostAlert'] = useCallback(
    async (opts) => {
      const nearestFamily = familyContacts[0];
      const situationText = `I AM LOST: User requested Police, Gov Command & nearest family help${
        opts.homeLabel ? ` with route home to ${opts.homeLabel}` : ''
      }${opts.distanceKm ? ` (~${opts.distanceKm.toFixed(1)} km away)` : ''}.`;

      const record = buildSosRecord({
        citizenName: accountProfile?.fullName || user?.displayName || 'Citizen User',
        citizenPhone: accountProfile?.contact || '',
        placeName: opts.placeName || accountProfile?.locality || 'Detected Location',
        lat: opts.lat,
        lng: opts.lng,
        situation: situationText,
        familyContacts,
        source: 'i_am_lost',
      });

      setSosRecords((prev) => [record, ...prev.filter((r) => r.id !== record.id)].slice(0, 80));

      const lostAlert: AlertRecord = {
        id: `al-${record.id}`,
        title: `I AM LOST — ${record.citizenName} (${record.placeName})`,
        regionName: record.placeName,
        hazardCategory: 'Extreme Weather',
        severity: 'Warning',
        message: `${situationText} GPS: ${record.lat.toFixed(4)}°N, ${record.lng.toFixed(4)}°E.${
          nearestFamily ? ` Nearest family notified: ${nearestFamily.name} (${nearestFamily.phone}).` : ''
        }`,
        thresholdRule: 'Citizen I Am Lost Assistance',
        status: 'Active',
        requiresApproval: false,
        createdAt: record.triggeredAt,
        provenance: 'OBSERVED',
      };
      setAlerts((prev) => [lostAlert, ...prev.filter((a) => a.id !== lostAlert.id)]);

      addTimelineEvent(
        'I Am Lost',
        `Lost-person assistance triggered (${record.id})`,
        `${record.citizenName} · ${record.placeName} · Police, Gov & nearest family alerted`,
        'SOS Dispatch'
      );
      addAuditLog('I_AM_LOST_ALERT', record.id, 'Escalated', situationText);

      showPriorityBrowserNotification(
        `I AM LOST — ${record.placeName}`,
        `Police (100/112), Gov Command & ${nearestFamily ? nearestFamily.name : 'contacts'} notified.`,
        record.id
      );

      // Simultaneous auto-call & notification to Police, Gov Command & nearest family member
      const channels = buildAutoDispatchTargets({ source: 'i_am_lost', familyContacts });
      setLastAutoDispatch(channels);
      triggerBestEffortDial(nearestFamily?.phone || '100');

      try {
        await Promise.allSettled([
          fetch('/api/emergency/sos', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(record),
          }),
          fetch('/api/emergency/auto-dispatch', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              recordId: record.id,
              source: 'i_am_lost',
              citizenName: record.citizenName,
              placeName: record.placeName,
              lat: record.lat,
              lng: record.lng,
              familyContacts,
              situation: situationText,
            }),
          }),
        ]);
      } catch {
        // Offline safe
      }

      pushToast(
        `Auto-call & alert sent to Police, Gov Command${nearestFamily ? ` & ${nearestFamily.name}` : ''}.`,
        'warning'
      );
      return record;
    },
    [accountProfile, user, familyContacts, addTimelineEvent, addAuditLog, pushToast]
  );

  const triggerAutoThresholdAlert: PrithviContextValue['triggerAutoThresholdAlert'] = useCallback(
    async (opts) => {
      const cmdRecord = buildSosRecord({
        citizenName: 'Automated Threshold Engine',
        placeName: opts.placeName,
        lat: opts.lat,
        lng: opts.lng,
        situation: `AUTO THRESHOLD BREACH (Severity ${opts.severityScore}/100, Casualty Risk ${opts.casualtyRiskScore}/100): ${opts.reasons.join('; ')}`,
        familyContacts: [],
        source: 'auto_threshold',
      });

      setSosRecords((prev) => [cmdRecord, ...prev.filter((r) => r.id !== cmdRecord.id)].slice(0, 80));

      const alertItem: AlertRecord = {
        id: `al-${cmdRecord.id}`,
        title: `AUTO DUAL ALERT — ${opts.title}`,
        regionName: opts.placeName,
        hazardCategory: 'Extreme Weather',
        severity: 'Critical',
        message: `${opts.message} Triggered automatically (Severity ${opts.severityScore}/100, Casualty Risk ${opts.casualtyRiskScore}/100).`,
        thresholdRule: `Severity >= 78 & Casualty Risk >= 72`,
        status: 'Active',
        requiresApproval: false,
        createdAt: cmdRecord.triggeredAt,
        provenance: 'OBSERVED',
      };
      setAlerts((prev) => [alertItem, ...prev.filter((a) => a.id !== alertItem.id)]);

      const incomingPayload: Omit<IncomingEmergencyAlert, 'id' | 'issuedAt'> = {
        title: `AUTO ALERT: ${opts.title}`,
        message: `${opts.message} (Severity ${opts.severityScore}/100 · Casualty Risk ${opts.casualtyRiskScore}/100)`,
        placeName: opts.placeName,
        severity: 'Critical',
        issuedBy: 'PRITHVI Auto Threshold Engine',
        helpline: '112 / 108 / 1070',
        lat: opts.lat,
        lng: opts.lng,
        hazardType: 'Severe Hazard',
        sendSms: true,
        placeCall: true,
        source: 'auto_threshold',
        actionSteps: [
          'Automatic dual alert sent to BOTH Government Command Centre and Citizen User.',
          'Move to higher ground or a sturdy shelter immediately.',
          'Call 112 / 108 or flip One-Step SOS if anyone is trapped or injured.',
        ],
        simulateCall: true,
      };

      triggerIncomingEmergencyAlert(incomingPayload);
      addTimelineEvent(
        'Auto Threshold',
        `Dual emergency alert fired (${opts.placeName})`,
        `Severity ${opts.severityScore}/100 · Casualty Risk ${opts.casualtyRiskScore}/100`,
        'Threshold Engine'
      );
      addAuditLog('AUTO_THRESHOLD_BREACH', cmdRecord.id, 'Escalated', opts.reasons.join('; '));

      try {
        await Promise.allSettled([
          fetch('/api/emergency/sos', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(cmdRecord),
          }),
          fetch('/api/emergency/broadcast', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(incomingPayload),
          }),
        ]);
      } catch {
        // Offline safe
      }
      pushToast(`Auto threshold breached! Alert & call sent to BOTH Command Centre and Citizens.`, 'error');
    },
    [addAuditLog, addTimelineEvent, pushToast, triggerIncomingEmergencyAlert]
  );

  const broadcastEmergencyToCitizens: PrithviContextValue['broadcastEmergencyToCitizens'] = useCallback(
    async (alertInput) => {
      try {
        const res = await fetch('/api/emergency/broadcast', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ...alertInput,
            source: alertInput.source || 'manual_command_override',
          }),
        });
        if (!res.ok) {
          const err = (await res.json().catch(() => ({}))) as { error?: string };
          return { ok: false, error: err.error || 'Unable to broadcast alert.' };
        }
        const data = (await res.json()) as {
          alert: IncomingEmergencyAlert;
          delivery?: { carrierGatewayNote?: string };
        };
        setIncomingEmergency(data.alert);
        addAuditLog(
          'EMERGENCY_BROADCAST',
          data.alert.id,
          'Escalated',
          `Manual Command override to ${data.alert.placeName} (SMS=${String(alertInput.sendSms !== false)}, Call=${String(alertInput.placeCall !== false)})`
        );
        pushToast(`Command alert & call pushed to ${data.alert.placeName}.`, 'warning');
        return { ok: true, carrierNote: data.delivery?.carrierGatewayNote };
      } catch {
        // Offline fallback still demonstrates locally
        triggerIncomingEmergencyAlert(alertInput);
        pushToast('Broadcast displayed locally (server offline).', 'warning');
        return { ok: true };
      }
    },
    [addAuditLog, pushToast, triggerIncomingEmergencyAlert]
  );

  const contextValue = useMemo(
    () => ({
      activeRoute,
      setActiveRoute,
      selectedRegionId,
      setSelectedRegionId,
      hazardFilter,
      setHazardFilter,
      globalSearch,
      setGlobalSearch,
      dateRange,
      setDateRange,
      twinTimeHour,
      setTwinTimeHour,
      portalMode,
      enterPortal,
      logoutToLogin,
      signOutAccount,
      accountProfile,
      saveAccountProfile,
      aiAssistantOpen,
      setAiAssistantOpen,
      preferredLanguage,
      setPreferredLanguage,
      user,
      authReady,
      userRole,
      setPreviewRole,
      signInWithGoogle,
      signOutUser,
      dbStatus,
      authModalOpen,
      setAuthModalOpen,
      regions,
      hazards,
      hospitals,
      shelters,
      sensors,
      roadEdges,
      citizenReports,
      services,
      recoveryTasks,
      alerts,
      auditLogs,
      timeline,
      toggleRoadClosed,
      updateRoadFloodDepth,
      resetRoadConditions,
      submitCitizenReport,
      advanceReportStatus,
      updateHospitalBeds,
      approveRecoveryTask,
      injectServiceFault,
      triggerServiceRecovery,
      approveOrAckAlert,
      createAlert,
      addAuditLog,
      addTimelineEvent,
      ingestSensorReading,
      familyContacts,
      addFamilyContact,
      removeFamilyContact,
      homeLocation,
      saveHomeLocation,
      lostModeOpen,
      setLostModeOpen,
      sosRecords,
      activeSos,
      lastAutoDispatch,
      triggerOneStepSos,
      triggerLostAlert,
      triggerAutoThresholdAlert,
      cancelActiveSos,
      updateSosStatus,
      incomingEmergency,
      triggerIncomingEmergencyAlert,
      dismissIncomingEmergency,
      broadcastEmergencyToCitizens,
      sosPanelOpen,
      setSosPanelOpen,
      toasts,
      pushToast,
      dismissToast,
    }),
    [
      activeRoute,
      selectedRegionId,
      hazardFilter,
      globalSearch,
      dateRange,
      twinTimeHour,
      portalMode,
      enterPortal,
      logoutToLogin,
      signOutAccount,
      accountProfile,
      saveAccountProfile,
      aiAssistantOpen,
      preferredLanguage,
      user,
      authReady,
      userRole,
      setPreviewRole,
      signInWithGoogle,
      signOutUser,
      dbStatus,
      authModalOpen,
      regions,
      hazards,
      hospitals,
      shelters,
      sensors,
      roadEdges,
      citizenReports,
      services,
      recoveryTasks,
      alerts,
      auditLogs,
      timeline,
      toggleRoadClosed,
      updateRoadFloodDepth,
      resetRoadConditions,
      submitCitizenReport,
      advanceReportStatus,
      updateHospitalBeds,
      approveRecoveryTask,
      injectServiceFault,
      triggerServiceRecovery,
      approveOrAckAlert,
      createAlert,
      addAuditLog,
      addTimelineEvent,
      ingestSensorReading,
      familyContacts,
      addFamilyContact,
      removeFamilyContact,
      homeLocation,
      saveHomeLocation,
      lostModeOpen,
      sosRecords,
      activeSos,
      lastAutoDispatch,
      triggerOneStepSos,
      triggerLostAlert,
      triggerAutoThresholdAlert,
      cancelActiveSos,
      updateSosStatus,
      incomingEmergency,
      triggerIncomingEmergencyAlert,
      dismissIncomingEmergency,
      broadcastEmergencyToCitizens,
      sosPanelOpen,
      toasts,
      pushToast,
      dismissToast,
    ]
  );

  return (
    <PrithviContext.Provider value={contextValue}>
      {children}
    </PrithviContext.Provider>
  );
}

export function usePrithvi() {
  const ctx = useContext(PrithviContext);
  if (!ctx) throw new Error('usePrithvi must be used inside PrithviProvider');
  return ctx;
}
