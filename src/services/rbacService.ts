import {
  addDoc,
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from '@/src/lib/firebase';
import {
  AccountStatus,
  AdminInvitationRecord,
  AdminRoleProfile,
  AdminRoleType,
  ChangeRequestRecord,
  ChangeRequestTargetType,
  createDefaultPermissions,
  CustomRoleRecord,
  normalizePermissionMap,
  PermissionMap,
  PlatformOwnershipRecord,
  SecurityEventRecord,
  SecurityEventType,
  SecuritySeverity,
} from '@/src/types/rbac';
import { PublicationStatus } from '@/src/types/club';
import { logAdminAction } from '@/src/services/auditService';
import { clampString, timestampToIso } from '@/src/services/firestoreUtils';

function generateInviteToken(): string {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export interface ServerOwnerSetupState {
  setupCodeConfigured: boolean;
  serverClaimRecorded: boolean;
}

export async function fetchServerOwnerSetupState(): Promise<ServerOwnerSetupState> {
  try {
    const res = await fetch('/api/owner/setup-state');
    if (!res.ok) {
      return { setupCodeConfigured: false, serverClaimRecorded: false };
    }
    return (await res.json()) as ServerOwnerSetupState;
  } catch {
    return { setupCodeConfigured: false, serverClaimRecorded: false };
  }
}

export async function verifyRecentOwnerReauth(user: User): Promise<{
  verified: boolean;
  reauthRequired?: boolean;
  ageSeconds?: number;
  error?: string;
}> {
  try {
    const token = await user.getIdToken();
    const res = await fetch('/api/owner/verify-reauth', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
    });
    const data = (await res.json()) as {
      verified?: boolean;
      reauthRequired?: boolean;
      ageSeconds?: number;
      error?: string;
    };
    return {
      verified: Boolean(res.ok && data.verified),
      reauthRequired: data.reauthRequired,
      ageSeconds: data.ageSeconds,
      error: data.error,
    };
  } catch (err) {
    return {
      verified: false,
      error: err instanceof Error ? err.message : 'Unable to reach server verification endpoint.',
    };
  }
}

export const DESIGNATED_OWNER_EMAIL = 'thesonofbillionairemom@gmail.com';

export type PlatformOwnershipStatus = 'unclaimed' | 'claimed' | 'restricted';

export interface PlatformOwnershipState {
  status: PlatformOwnershipStatus;
  record: PlatformOwnershipRecord | null;
  error?: string;
}

export async function fetchPlatformOwnershipState(): Promise<PlatformOwnershipState> {
  const path = 'platformOwnership/owner';
  try {
    const snap = await getDoc(doc(db, 'platformOwnership', 'owner'));
    if (!snap.exists()) {
      return { status: 'unclaimed', record: null };
    }
    const data = snap.data();
    return {
      status: 'claimed',
      record: {
        ownerUid: String(data.ownerUid ?? ''),
        ownerEmail: String(data.ownerEmail ?? ''),
        ownerDisplayName: String(data.ownerDisplayName ?? 'Platform Owner'),
        immutableLock: Boolean(data.immutableLock),
        recoveryStrategy: data.recoveryStrategy ? String(data.recoveryStrategy) : undefined,
        establishedAt: timestampToIso(data.establishedAt),
      },
    };
  } catch (error) {
    const raw = error instanceof Error ? error.message : String(error);
    if (raw.includes('permission-denied') || raw.includes('Missing or insufficient permissions')) {
      return {
        status: 'restricted',
        record: null,
        error:
          'Platform ownership has already been established and is restricted to authorized administrators.',
      };
    }
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function fetchPlatformOwnership(): Promise<PlatformOwnershipRecord | null> {
  const state = await fetchPlatformOwnershipState();
  return state.record;
}

export async function claimPlatformOwnershipAtomic(
  user: User,
  setupCode: string,
  syncExistingOwner = false,
): Promise<void> {
  if (!user.email || !user.emailVerified) {
    throw new Error('Verified Google email address is required before establishing ownership.');
  }
  if (user.email.trim().toLowerCase() !== DESIGNATED_OWNER_EMAIL) {
    throw new Error(
      'Permanent platform ownership is restricted to the designated WEMA FC owner account.',
    );
  }

  const token = await user.getIdToken();
  const authRes = await fetch('/api/owner/authorize-claim', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      setupCode,
    }),
  });

  const authJson = (await authRes.json()) as { authorized?: boolean; error?: string };
  if (!authRes.ok || !authJson.authorized) {
    throw new Error(authJson.error || 'Server authorization for owner setup failed.');
  }

  const ownerRef = doc(db, 'platformOwnership', 'owner');
  const roleRef = doc(db, 'adminRoles', user.uid);
  const existingRoleSnap = await getDoc(roleRef);
  const displayName = clampString(user.displayName || 'WEMA FC Platform Owner', 120);
  const fullPerms = createDefaultPermissions('super_admin');

  const batch = writeBatch(db);
  batch.set(ownerRef, {
    ownerUid: user.uid,
    ownerEmail: clampString(user.email, 200),
    ownerDisplayName: displayName,
    immutableLock: true,
    recoveryStrategy:
      'Primary verified Google account with Google 2-Step Verification and server OWNER_SETUP_CODE protection.',
    establishedAt: serverTimestamp(),
  });

  if (!existingRoleSnap.exists()) {
    batch.set(roleRef, {
      uid: user.uid,
      email: clampString(user.email, 200),
      displayName,
      role: 'super_admin',
      accountStatus: 'active',
      active: true,
      permissions: fullPerms,
      createdBy: user.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } else {
    batch.update(roleRef, {
      displayName,
      accountStatus: 'active',
      permissions: fullPerms,
      updatedAt: serverTimestamp(),
    });
  }

  const auditRef = doc(collection(db, 'auditLogs'));
  batch.set(auditRef, {
    actorUid: user.uid,
    actorEmail: clampString(user.email, 200),
    actorRole: 'super_admin',
    action: 'role_change',
    collectionName: 'platformOwnership',
    recordId: 'owner',
    summary: 'Established immutable WEMA FC Super Administrator & Platform Owner lock.',
    newValue: `ownerUid=${user.uid}`,
    timestamp: serverTimestamp(),
  });

  const secRef = doc(collection(db, 'securityEvents'));
  batch.set(secRef, {
    actorUid: user.uid,
    actorEmail: clampString(user.email, 200),
    eventType: 'owner_initialized',
    severity: 'critical',
    details: syncExistingOwner
      ? 'Locked existing Super Administrator account into permanent /platformOwnership/owner anchor.'
      : 'Completed initial Platform Owner setup and locked permanent super_admin authority.',
    timestamp: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'platformOwnership/owner');
  }
}

export async function logSecurityEvent(params: {
  actorUid: string;
  actorEmail: string;
  eventType: SecurityEventType;
  severity: SecuritySeverity;
  details: string;
}): Promise<void> {
  try {
    await addDoc(collection(db, 'securityEvents'), {
      actorUid: params.actorUid,
      actorEmail: clampString(params.actorEmail, 200),
      eventType: params.eventType,
      severity: params.severity,
      details: clampString(params.details, 500),
      timestamp: serverTimestamp(),
    });
  } catch (err) {
    console.error('Security event log error:', err);
  }
}

export async function fetchSecurityEvents(maxItems = 100): Promise<SecurityEventRecord[]> {
  const path = 'securityEvents';
  try {
    const q = query(collection(db, path), orderBy('timestamp', 'desc'), limit(maxItems));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        actorUid: String(data.actorUid ?? ''),
        actorEmail: String(data.actorEmail ?? ''),
        eventType: data.eventType as SecurityEventType,
        severity: (data.severity as SecuritySeverity) || 'info',
        details: String(data.details ?? ''),
        timestamp: timestampToIso(data.timestamp),
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

function mapAdminRole(id: string, data: Record<string, unknown>): AdminRoleProfile {
  const role = (data.role as AdminRoleType) || 'content_editor';
  const active = Boolean(data.active);
  const accountStatus: AccountStatus =
    (data.accountStatus as AccountStatus) || (active ? 'active' : 'suspended');
  const rawPerms =
    data.permissions && typeof data.permissions === 'object'
      ? (data.permissions as Record<string, boolean>)
      : null;

  // Legacy active club_admin / super_admin compatibility if created before permissions map
  const permissions =
    rawPerms !== null
      ? normalizePermissionMap(rawPerms, true)
      : role === 'super_admin' || role === 'club_admin'
        ? createDefaultPermissions(role)
        : createDefaultPermissions('content_editor');

  return {
    uid: String(data.uid ?? id),
    email: String(data.email ?? ''),
    displayName: String(data.displayName ?? ''),
    role,
    customRoleId: data.customRoleId ? String(data.customRoleId) : undefined,
    customRoleName: data.customRoleName ? String(data.customRoleName) : undefined,
    accountStatus,
    active,
    permissions,
    invitedBy: data.invitedBy ? String(data.invitedBy) : undefined,
    inviteId: data.inviteId ? String(data.inviteId) : undefined,
    acceptedAt: data.acceptedAt ? timestampToIso(data.acceptedAt) : undefined,
    lastLoginAt: data.lastLoginAt ? timestampToIso(data.lastLoginAt) : undefined,
    createdBy: data.createdBy ? String(data.createdBy) : undefined,
    createdAt: data.createdAt ? timestampToIso(data.createdAt) : undefined,
    updatedAt: data.updatedAt ? timestampToIso(data.updatedAt) : undefined,
  };
}

export async function recordAdminLastLogin(uid: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'adminRoles', uid), {
      lastLoginAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Non-fatal if profile is not yet initialized or rules block offline write
  }
}

export async function fetchAllAdminRoles(): Promise<AdminRoleProfile[]> {
  const path = 'adminRoles';
  try {
    const snap = await getDocs(collection(db, path));
    return snap.docs
      .map((d) => mapAdminRole(d.id, d.data()))
      .sort((a, b) => {
        if (a.role === 'super_admin') return -1;
        if (b.role === 'super_admin') return 1;
        return a.email.localeCompare(b.email);
      });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function updateAdminPermissionsAndRole(params: {
  actorUid: string;
  actorEmail: string;
  actorRole: string;
  target: AdminRoleProfile;
  role: Exclude<AdminRoleType, 'super_admin'>;
  customRoleId?: string;
  customRoleName?: string;
  permissions: PermissionMap;
  displayName?: string;
}): Promise<void> {
  if (params.target.role === 'super_admin') {
    throw new Error('The permanent Super Administrator role and permissions cannot be modified.');
  }

  const path = `adminRoles/${params.target.uid}`;
  const ref = doc(db, 'adminRoles', params.target.uid);
  const cleanPerms = normalizePermissionMap(params.permissions, true);

  try {
    await updateDoc(ref, {
      displayName: clampString(params.displayName || params.target.displayName, 120),
      role: params.role,
      customRoleId:
        params.role === 'custom' && params.customRoleId
          ? clampString(params.customRoleId, 128)
          : deleteField(),
      customRoleName:
        params.role === 'custom' && params.customRoleName
          ? clampString(params.customRoleName, 80)
          : deleteField(),
      permissions: cleanPerms,
      updatedAt: serverTimestamp(),
    });

    const enabledList = Object.entries(cleanPerms)
      .filter(([, enabled]) => enabled)
      .map(([k]) => k)
      .join(', ');

    await logAdminAction({
      actorUid: params.actorUid,
      actorEmail: params.actorEmail,
      actorRole: params.actorRole,
      action: 'role_change',
      collectionName: 'adminRoles',
      recordId: params.target.uid,
      summary: `Updated role (${params.role}${params.customRoleName ? `: ${params.customRoleName}` : ''}) and permissions for ${params.target.email}.`,
      previousValue: `role=${params.target.role}`,
      newValue: `role=${params.role}; permissions=[${enabledList || 'none'}]`,
    });

    await logSecurityEvent({
      actorUid: params.actorUid,
      actorEmail: params.actorEmail,
      eventType: 'permission_matrix_updated',
      severity: 'info',
      details: `Updated role (${params.role}) and permission matrix for ${params.target.email}.`,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function setAdminAccountStatus(params: {
  actorUid: string;
  actorEmail: string;
  actorRole: string;
  target: AdminRoleProfile;
  nextStatus: AccountStatus;
}): Promise<void> {
  if (params.target.role === 'super_admin') {
    throw new Error('The permanent Super Administrator account cannot be suspended or revoked.');
  }

  const path = `adminRoles/${params.target.uid}`;
  const active = params.nextStatus === 'active';

  try {
    await updateDoc(doc(db, 'adminRoles', params.target.uid), {
      accountStatus: params.nextStatus,
      active,
      updatedAt: serverTimestamp(),
    });

    const auditAction =
      params.nextStatus === 'suspended'
        ? 'admin_suspended'
        : params.nextStatus === 'revoked'
          ? 'admin_revoked'
          : 'admin_reactivated';

    const secEvent: SecurityEventType =
      params.nextStatus === 'suspended'
        ? 'admin_suspended'
        : params.nextStatus === 'revoked'
          ? 'admin_revoked'
          : 'admin_reactivated';

    await logAdminAction({
      actorUid: params.actorUid,
      actorEmail: params.actorEmail,
      actorRole: params.actorRole,
      action: auditAction,
      collectionName: 'adminRoles',
      recordId: params.target.uid,
      summary: `Changed administrator status for ${params.target.email} from ${params.target.accountStatus} to ${params.nextStatus}.`,
      previousValue: params.target.accountStatus,
      newValue: params.nextStatus,
    });

    await logSecurityEvent({
      actorUid: params.actorUid,
      actorEmail: params.actorEmail,
      eventType: secEvent,
      severity: params.nextStatus === 'revoked' ? 'warning' : 'info',
      details: `Set ${params.target.email} account status to ${params.nextStatus}.`,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

function mapInvitation(id: string, data: Record<string, unknown>): AdminInvitationRecord {
  return {
    id,
    invitedEmail: String(data.invitedEmail ?? ''),
    invitedEmailLower: String(data.invitedEmailLower ?? ''),
    displayName: String(data.displayName ?? ''),
    role: (data.role as Exclude<AdminRoleType, 'super_admin'>) || 'content_editor',
    customRoleId: data.customRoleId ? String(data.customRoleId) : undefined,
    customRoleName: data.customRoleName ? String(data.customRoleName) : undefined,
    permissions: normalizePermissionMap(
      (data.permissions as Record<string, boolean> | undefined) || {},
      true,
    ),
    inviteToken: String(data.inviteToken ?? ''),
    notes: data.notes ? String(data.notes) : undefined,
    status: (data.status as AdminInvitationRecord['status']) || 'pending',
    invitedByUid: String(data.invitedByUid ?? ''),
    invitedByEmail: String(data.invitedByEmail ?? ''),
    acceptedByUid: data.acceptedByUid ? String(data.acceptedByUid) : undefined,
    createdAt: timestampToIso(data.createdAt),
    updatedAt: timestampToIso(data.updatedAt),
  };
}

export async function fetchAllAdminInvitations(): Promise<AdminInvitationRecord[]> {
  const path = 'adminInvitations';
  try {
    const snap = await getDocs(query(collection(db, path), orderBy('createdAt', 'desc')));
    return snap.docs.map((d) => mapInvitation(d.id, d.data()));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function fetchMyPendingInvitations(email: string): Promise<AdminInvitationRecord[]> {
  const path = 'adminInvitations';
  try {
    const emailLower = email.trim().toLowerCase();
    const q = query(collection(db, path), where('invitedEmailLower', '==', emailLower));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapInvitation(d.id, d.data()))
      .filter((inv) => inv.status === 'pending');
  } catch {
    return [];
  }
}

export async function fetchInviteById(inviteId: string): Promise<AdminInvitationRecord | null> {
  try {
    const snap = await getDoc(doc(db, 'adminInvitations', inviteId));
    if (!snap.exists()) return null;
    return mapInvitation(snap.id, snap.data());
  } catch {
    return null;
  }
}

export async function createAdminInvitation(params: {
  actorUid: string;
  actorEmail: string;
  actorRole: string;
  invitedEmail: string;
  displayName: string;
  role: Exclude<AdminRoleType, 'super_admin'>;
  customRoleId?: string;
  customRoleName?: string;
  permissions: PermissionMap;
  notes?: string;
}): Promise<{ id: string; inviteToken: string }> {
  const path = 'adminInvitations';
  const cleanEmail = clampString(params.invitedEmail, 200);
  const inviteToken = generateInviteToken();
  const payload: Record<string, unknown> = {
    invitedEmail: cleanEmail,
    invitedEmailLower: cleanEmail.toLowerCase(),
    displayName: clampString(params.displayName, 120),
    role: params.role,
    permissions: normalizePermissionMap(params.permissions, true),
    inviteToken,
    status: 'pending',
    invitedByUid: params.actorUid,
    invitedByEmail: clampString(params.actorEmail, 200),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (params.role === 'custom' && params.customRoleId?.trim()) {
    payload.customRoleId = clampString(params.customRoleId, 128);
  }
  if (params.role === 'custom' && params.customRoleName?.trim()) {
    payload.customRoleName = clampString(params.customRoleName, 80);
  }
  if (params.notes?.trim()) {
    payload.notes = clampString(params.notes, 300);
  }

  try {
    const created = await addDoc(collection(db, path), payload);
    await logAdminAction({
      actorUid: params.actorUid,
      actorEmail: params.actorEmail,
      actorRole: params.actorRole,
      action: 'invite_created',
      collectionName: path,
      recordId: created.id,
      summary: `Invited ${cleanEmail} as ${params.role}${params.customRoleName ? ` (${params.customRoleName})` : ''}.`,
      newValue: `email=${cleanEmail}; role=${params.role}`,
    });

    await logSecurityEvent({
      actorUid: params.actorUid,
      actorEmail: params.actorEmail,
      eventType: 'invite_issued',
      severity: 'info',
      details: `Issued administrator invitation for ${cleanEmail} (${params.role}).`,
    });

    return { id: created.id, inviteToken };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function revokeAdminInvitation(params: {
  actorUid: string;
  actorEmail: string;
  actorRole: string;
  invite: AdminInvitationRecord;
}): Promise<void> {
  const path = `adminInvitations/${params.invite.id}`;
  try {
    await updateDoc(doc(db, 'adminInvitations', params.invite.id), {
      status: 'revoked',
      updatedAt: serverTimestamp(),
    });
    await logAdminAction({
      actorUid: params.actorUid,
      actorEmail: params.actorEmail,
      actorRole: params.actorRole,
      action: 'invite_revoked',
      collectionName: 'adminInvitations',
      recordId: params.invite.id,
      summary: `Revoked pending invitation for ${params.invite.invitedEmail}.`,
    });
    await logSecurityEvent({
      actorUid: params.actorUid,
      actorEmail: params.actorEmail,
      eventType: 'invite_revoked',
      severity: 'info',
      details: `Revoked pending admin invite for ${params.invite.invitedEmail}.`,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function acceptAdminInvitation(
  user: User,
  invite: AdminInvitationRecord,
): Promise<void> {
  if (!user.email || !user.emailVerified) {
    throw new Error('Your Google email must be verified before accepting an invitation.');
  }
  if (user.email.trim().toLowerCase() !== invite.invitedEmailLower) {
    throw new Error(
      `This invitation was issued to ${invite.invitedEmail}. Please sign in with that Google account.`,
    );
  }
  if (invite.status !== 'pending') {
    throw new Error(`This invitation is already ${invite.status}.`);
  }

  const roleRef = doc(db, 'adminRoles', user.uid);
  const inviteRef = doc(db, 'adminInvitations', invite.id);
  const existingRoleSnap = await getDoc(roleRef);
  const resolvedName = clampString(user.displayName || invite.displayName, 120);
  const exactPerms = normalizePermissionMap(invite.permissions, true);

  const batch = writeBatch(db);
  batch.update(inviteRef, {
    status: 'accepted',
    acceptedByUid: user.uid,
    updatedAt: serverTimestamp(),
  });

  if (!existingRoleSnap.exists()) {
    const rolePayload: Record<string, unknown> = {
      uid: user.uid,
      email: clampString(user.email, 200),
      displayName: resolvedName,
      role: invite.role,
      accountStatus: 'active',
      active: true,
      permissions: exactPerms,
      invitedBy: invite.invitedByUid,
      inviteId: invite.id,
      acceptedAt: serverTimestamp(),
      createdBy: invite.invitedByUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (invite.role === 'custom' && invite.customRoleId) {
      rolePayload.customRoleId = invite.customRoleId;
    }
    if (invite.role === 'custom' && invite.customRoleName) {
      rolePayload.customRoleName = invite.customRoleName;
    }
    batch.set(roleRef, rolePayload);
  } else {
    batch.update(roleRef, {
      displayName: resolvedName,
      role: invite.role,
      customRoleId:
        invite.role === 'custom' && invite.customRoleId ? invite.customRoleId : deleteField(),
      customRoleName:
        invite.role === 'custom' && invite.customRoleName ? invite.customRoleName : deleteField(),
      accountStatus: 'active',
      active: true,
      permissions: exactPerms,
      invitedBy: invite.invitedByUid,
      inviteId: invite.id,
      acceptedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  const auditRef = doc(collection(db, 'auditLogs'));
  batch.set(auditRef, {
    actorUid: user.uid,
    actorEmail: clampString(user.email, 200),
    actorRole: invite.role,
    action: 'invite_accepted',
    collectionName: 'adminInvitations',
    recordId: invite.id,
    summary: `${user.email} accepted delegated administrator invitation (${invite.role}).`,
    timestamp: serverTimestamp(),
  });

  const secRef = doc(collection(db, 'securityEvents'));
  batch.set(secRef, {
    actorUid: user.uid,
    actorEmail: clampString(user.email, 200),
    eventType: 'invite_accepted',
    severity: 'info',
    details: `${user.email} accepted invite ${invite.id} as ${invite.role}.`,
    timestamp: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `adminInvitations/${invite.id}`);
  }
}

export async function fetchCustomRoles(): Promise<CustomRoleRecord[]> {
  const path = 'customRoles';
  try {
    const snap = await getDocs(collection(db, path));
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          name: String(data.name ?? ''),
          description: data.description ? String(data.description) : undefined,
          permissions: normalizePermissionMap(
            (data.permissions as Record<string, boolean> | undefined) || {},
            true,
          ),
          createdBy: String(data.createdBy ?? ''),
          createdAt: timestampToIso(data.createdAt),
          updatedAt: timestampToIso(data.updatedAt),
        };
      })
      .sort((a, b) => a.name.localeCompare(b.name));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function saveCustomRole(params: {
  actorUid: string;
  actorEmail: string;
  id?: string;
  name: string;
  description?: string;
  permissions: PermissionMap;
}): Promise<string> {
  const cleanPerms = normalizePermissionMap(params.permissions, true);
  if (params.id) {
    const path = `customRoles/${params.id}`;
    try {
      await updateDoc(doc(db, 'customRoles', params.id), {
        name: clampString(params.name, 80),
        description: params.description?.trim()
          ? clampString(params.description, 300)
          : deleteField(),
        permissions: cleanPerms,
        updatedAt: serverTimestamp(),
      });
      await logAdminAction({
        actorUid: params.actorUid,
        actorEmail: params.actorEmail,
        actorRole: 'super_admin',
        action: 'custom_role_change',
        collectionName: 'customRoles',
        recordId: params.id,
        summary: `Updated custom role template "${params.name}".`,
      });
      return params.id;
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  }

  const path = 'customRoles';
  try {
    const payload: Record<string, unknown> = {
      name: clampString(params.name, 80),
      permissions: cleanPerms,
      createdBy: params.actorUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (params.description?.trim()) {
      payload.description = clampString(params.description, 300);
    }
    const created = await addDoc(collection(db, path), payload);
    await logAdminAction({
      actorUid: params.actorUid,
      actorEmail: params.actorEmail,
      actorRole: 'super_admin',
      action: 'custom_role_change',
      collectionName: path,
      recordId: created.id,
      summary: `Created custom role template "${params.name}".`,
    });
    return created.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function deleteCustomRole(
  actorUid: string,
  actorEmail: string,
  roleId: string,
  roleName: string,
): Promise<void> {
  const path = `customRoles/${roleId}`;
  try {
    await deleteDoc(doc(db, 'customRoles', roleId));
    await logAdminAction({
      actorUid,
      actorEmail,
      actorRole: 'super_admin',
      action: 'custom_role_change',
      collectionName: 'customRoles',
      recordId: roleId,
      summary: `Removed custom role template "${roleName}".`,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

function mapChangeRequest(id: string, data: Record<string, unknown>): ChangeRequestRecord {
  return {
    id,
    targetType: (data.targetType as ChangeRequestTargetType) || 'homepage_design',
    targetCollection: String(data.targetCollection ?? ''),
    targetRecordId: String(data.targetRecordId ?? ''),
    title: String(data.title ?? ''),
    summary: String(data.summary ?? ''),
    previousSnapshot: data.previousSnapshot ? String(data.previousSnapshot) : undefined,
    proposedSnapshot: data.proposedSnapshot ? String(data.proposedSnapshot) : undefined,
    status: (data.status as ChangeRequestRecord['status']) || 'pending_review',
    requestedByUid: String(data.requestedByUid ?? ''),
    requestedByEmail: String(data.requestedByEmail ?? ''),
    reviewedByUid: data.reviewedByUid ? String(data.reviewedByUid) : undefined,
    reviewedByEmail: data.reviewedByEmail ? String(data.reviewedByEmail) : undefined,
    reviewNotes: data.reviewNotes ? String(data.reviewNotes) : undefined,
    createdAt: timestampToIso(data.createdAt),
    updatedAt: timestampToIso(data.updatedAt),
  };
}

export async function createChangeRequest(params: {
  actorUid: string;
  actorEmail: string;
  actorRole: string;
  targetType: ChangeRequestTargetType;
  targetCollection: string;
  targetRecordId: string;
  title: string;
  summary: string;
  previousSnapshot?: string;
  proposedSnapshot?: string;
}): Promise<string> {
  const path = 'changeRequests';
  try {
    const payload: Record<string, unknown> = {
      targetType: params.targetType,
      targetCollection: clampString(params.targetCollection, 64),
      targetRecordId: clampString(params.targetRecordId, 128),
      title: clampString(params.title, 160),
      summary: clampString(params.summary, 500),
      status: 'pending_review',
      requestedByUid: params.actorUid,
      requestedByEmail: clampString(params.actorEmail, 200),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (params.previousSnapshot?.trim()) {
      payload.previousSnapshot = clampString(params.previousSnapshot, 12000);
    }
    if (params.proposedSnapshot?.trim()) {
      payload.proposedSnapshot = clampString(params.proposedSnapshot, 12000);
    }
    const created = await addDoc(collection(db, path), payload);
    await logAdminAction({
      actorUid: params.actorUid,
      actorEmail: params.actorEmail,
      actorRole: params.actorRole,
      action: 'create',
      collectionName: path,
      recordId: created.id,
      summary: `Submitted change request "${params.title}" for approval.`,
      approvalStatus: 'pending_review',
    });
    return created.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function fetchChangeRequests(
  actorUid: string,
  canApprove: boolean,
): Promise<ChangeRequestRecord[]> {
  const path = 'changeRequests';
  try {
    const q = canApprove
      ? query(collection(db, path), orderBy('updatedAt', 'desc'), limit(100))
      : query(collection(db, path), where('requestedByUid', '==', actorUid));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapChangeRequest(d.id, d.data()))
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function reviewChangeRequest(params: {
  actorUid: string;
  actorEmail: string;
  actorRole: string;
  request: ChangeRequestRecord;
  decision: 'under_review' | 'approved' | 'published' | 'rejected' | 'draft';
  reviewNotes?: string;
}): Promise<void> {
  const path = `changeRequests/${params.request.id}`;
  try {
    await updateDoc(doc(db, 'changeRequests', params.request.id), {
      status: params.decision,
      reviewedByUid: params.actorUid,
      reviewedByEmail: clampString(params.actorEmail, 200),
      reviewNotes: params.reviewNotes?.trim()
        ? clampString(params.reviewNotes, 500)
        : deleteField(),
      updatedAt: serverTimestamp(),
    });

    await logAdminAction({
      actorUid: params.actorUid,
      actorEmail: params.actorEmail,
      actorRole: params.actorRole,
      action: 'approval_decision',
      collectionName: 'changeRequests',
      recordId: params.request.id,
      summary: `Marked change request "${params.request.title}" as ${params.decision}.`,
      previousValue: params.request.status,
      newValue: params.decision,
      approvalStatus: params.decision,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function updateRecordPublicationStatus(params: {
  actorUid: string;
  actorEmail: string;
  actorRole: string;
  collectionName:
    | 'trophies'
    | 'media'
    | 'players'
    | 'coaches'
    | 'seasonArchives'
    | 'hallOfFame'
    | 'historyMilestones'
    | 'lineups'
    | 'fixtures'
    | 'news'
    | 'calendarEvents';
  recordId: string;
  recordTitle: string;
  previousStatus: PublicationStatus;
  nextStatus: PublicationStatus;
  reviewNotes?: string;
}): Promise<void> {
  const path = `${params.collectionName}/${params.recordId}`;
  try {
    const payload: Record<string, unknown> = {
      status: params.nextStatus,
      updatedAt: serverTimestamp(),
    };
    if (params.reviewNotes !== undefined) {
      payload.reviewNotes = params.reviewNotes.trim()
        ? clampString(params.reviewNotes, 500)
        : deleteField();
    } else if (params.nextStatus === 'published' || params.nextStatus === 'approved') {
      payload.reviewNotes = deleteField();
    }

    await updateDoc(doc(db, params.collectionName, params.recordId), payload);

    await logAdminAction({
      actorUid: params.actorUid,
      actorEmail: params.actorEmail,
      actorRole: params.actorRole,
      action:
        params.nextStatus === 'published'
          ? 'publish'
          : params.nextStatus === 'archived'
            ? 'archive'
            : params.previousStatus === 'archived'
              ? 'restore'
              : 'approval_decision',
      collectionName: params.collectionName,
      recordId: params.recordId,
      summary: `${params.collectionName}: "${params.recordTitle}" moved from ${params.previousStatus} to ${params.nextStatus}${params.reviewNotes?.trim() ? ` (${params.reviewNotes.trim()})` : ''}.`,
      previousValue: params.previousStatus,
      newValue: params.nextStatus,
      approvalStatus: params.nextStatus,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}
