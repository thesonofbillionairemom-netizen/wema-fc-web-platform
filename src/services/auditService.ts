import {
  addDoc,
  collection,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '@/src/lib/firebase';
import { AuditAction, AuditLogRecord } from '@/src/types/club';
import { clampString, timestampToIso } from '@/src/services/firestoreUtils';

export async function logAdminAction(params: {
  actorUid: string;
  actorEmail: string;
  actorRole?: string;
  action: AuditAction;
  collectionName: string;
  recordId: string;
  summary: string;
  previousValue?: string;
  newValue?: string;
  approvalStatus?: string;
}): Promise<void> {
  const path = 'auditLogs';
  try {
    const payload: Record<string, unknown> = {
      actorUid: params.actorUid,
      actorEmail: clampString(params.actorEmail, 200),
      action: params.action,
      collectionName: clampString(params.collectionName, 64),
      recordId: clampString(params.recordId, 128),
      summary: clampString(params.summary, 500),
      timestamp: serverTimestamp(),
    };

    if (params.actorRole?.trim()) {
      payload.actorRole = clampString(params.actorRole, 60);
    }
    if (params.previousValue?.trim()) {
      payload.previousValue = clampString(params.previousValue, 2000);
    }
    if (params.newValue?.trim()) {
      payload.newValue = clampString(params.newValue, 2000);
    }
    if (params.approvalStatus?.trim()) {
      payload.approvalStatus = clampString(params.approvalStatus, 40);
    }

    await addDoc(collection(db, path), payload);
  } catch (error) {
    // Surface structured diagnostics cleanly without blocking primary workflow if audit fails
    console.error('Audit log error:', error);
  }
}

export async function fetchAuditLogs(
  actorUid: string,
  canViewAllLogs: boolean,
  maxItems = 120,
): Promise<AuditLogRecord[]> {
  const path = 'auditLogs';
  const mapSnap = (docs: { id: string; data: () => Record<string, unknown> }[]): AuditLogRecord[] =>
    docs.map((docSnap) => {
      const data = docSnap.data();
      return {
        id: docSnap.id,
        actorUid: String(data.actorUid ?? ''),
        actorEmail: String(data.actorEmail ?? ''),
        actorRole: data.actorRole ? String(data.actorRole) : undefined,
        action: data.action as AuditAction,
        collectionName: String(data.collectionName ?? ''),
        recordId: String(data.recordId ?? ''),
        summary: String(data.summary ?? ''),
        previousValue: data.previousValue ? String(data.previousValue) : undefined,
        newValue: data.newValue ? String(data.newValue) : undefined,
        approvalStatus: data.approvalStatus ? String(data.approvalStatus) : undefined,
        timestamp: timestampToIso(data.timestamp),
      };
    });

  try {
    const colRef = collection(db, path);
    const q = canViewAllLogs
      ? query(colRef, orderBy('timestamp', 'desc'), limit(maxItems))
      : query(colRef, where('actorUid', '==', actorUid), orderBy('timestamp', 'desc'), limit(maxItems));

    const snap = await getDocs(q);
    return mapSnap(snap.docs);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (!canViewAllLogs && message.includes('failed-precondition')) {
      try {
        const fallbackQuery = query(
          collection(db, path),
          where('actorUid', '==', actorUid),
          limit(maxItems),
        );
        const fallbackSnap = await getDocs(fallbackQuery);
        return mapSnap(fallbackSnap.docs).sort((a, b) => b.timestamp.localeCompare(a.timestamp));
      } catch (fallbackError) {
        handleFirestoreError(fallbackError, OperationType.LIST, path);
      }
    }
    handleFirestoreError(error, OperationType.LIST, path);
  }
}
