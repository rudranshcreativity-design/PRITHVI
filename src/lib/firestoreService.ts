import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  query,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from './firebase';
import type { AlertRecord, CitizenReport, RecoveryTask, ReportStatus, UserRole } from '../types/prithvi';

function sanitizeId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64) || `id_${Date.now()}`;
}

export async function ensureUserProfile(displayName: string): Promise<UserRole> {
  const user = auth.currentUser;
  if (!user) return 'citizen';
  const path = `users/${user.uid}`;
  try {
    const ref = doc(db, 'users', user.uid);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const data = snap.data();
      return (data.role as UserRole) || 'citizen';
    }
    const isBootstrapped = user.email === 'rudranshcreativity@gmail.com' && user.emailVerified;
    await setDoc(ref, {
      uid: user.uid,
      displayName: displayName.slice(0, 100) || 'PRITHVI User',
      role: 'citizen', // Never self-assign privileged role from client
      regionId: 'central-cuttack',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return isBootstrapped ? 'super_admin' : 'citizen';
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function persistCitizenReport(report: CitizenReport): Promise<void> {
  const user = auth.currentUser;
  if (!user) return;
  const id = sanitizeId(report.id);
  const path = `citizen_reports/${id}`;
  try {
    await setDoc(doc(db, 'citizen_reports', id), {
      id,
      authorUid: user.uid,
      category: report.category.slice(0, 48),
      description: report.description.slice(0, 600),
      locality: report.locality.slice(0, 120),
      lat: report.coordinates[0],
      lng: report.coordinates[1],
      severity: report.severity,
      anonymous: Boolean(report.anonymous),
      hasPhoto: Boolean(report.hasPhoto),
      consentGiven: true,
      status: 'Submitted',
      evidenceConfidence: report.evidenceConfidence,
      responsePriority: report.responsePriority,
      verificationNotes: report.verificationNotes.slice(0, 400),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateCitizenReportStatus(
  reportId: string,
  status: ReportStatus,
  verificationNotes: string
): Promise<void> {
  const user = auth.currentUser;
  if (!user) return;
  const id = sanitizeId(reportId);
  const path = `citizen_reports/${id}`;
  try {
    await updateDoc(doc(db, 'citizen_reports', id), {
      status,
      verificationNotes: verificationNotes.slice(0, 400),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function persistAlert(alert: AlertRecord): Promise<void> {
  const user = auth.currentUser;
  if (!user) return;
  const id = sanitizeId(alert.id);
  const path = `alerts/${id}`;
  try {
    await setDoc(doc(db, 'alerts', id), {
      id,
      title: alert.title.slice(0, 160),
      regionName: alert.regionName.slice(0, 120),
      hazardCategory: alert.hazardCategory.slice(0, 48),
      severity: alert.severity,
      message: alert.message.slice(0, 600),
      thresholdRule: alert.thresholdRule.slice(0, 200),
      status: alert.status,
      createdBy: user.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function persistRecoveryUpdate(task: RecoveryTask): Promise<void> {
  const user = auth.currentUser;
  if (!user) return;
  const id = sanitizeId(task.id);
  const path = `recovery_tasks/${id}`;
  try {
    await updateDoc(doc(db, 'recovery_tasks', id), {
      approvalStatus: task.approvalStatus,
      restorationProgress: task.restorationProgress,
      recommendedAction: task.recommendedAction.slice(0, 400),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function appendAuditEvent(
  actorRole: UserRole,
  action: string,
  target: string,
  outcome: 'Success' | 'Denied' | 'Escalated',
  details: string
): Promise<void> {
  const user = auth.currentUser;
  if (!user) return;
  const id = `au_${Date.now()}`;
  const path = `audit_logs/${id}`;
  try {
    await setDoc(doc(db, 'audit_logs', id), {
      id,
      actorUid: user.uid,
      actorRole: actorRole.slice(0, 48),
      action: action.slice(0, 64),
      target: target.slice(0, 120),
      outcome,
      details: details.slice(0, 400),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function loadMyReports(): Promise<Partial<CitizenReport>[]> {
  const user = auth.currentUser;
  if (!user) return [];
  const path = 'citizen_reports';
  try {
    const q = query(collection(db, path), where('authorUid', '==', user.uid), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: data.id,
        category: data.category,
        description: data.description,
        locality: data.locality,
        coordinates: [data.lat, data.lng] as [number, number],
        severity: data.severity,
        anonymous: data.anonymous,
        hasPhoto: data.hasPhoto,
        consentGiven: data.consentGiven,
        status: data.status,
        evidenceConfidence: data.evidenceConfidence,
        responsePriority: data.responsePriority,
        verificationNotes: data.verificationNotes || '',
        authorUid: data.authorUid,
        provenance: 'OBSERVED',
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}
