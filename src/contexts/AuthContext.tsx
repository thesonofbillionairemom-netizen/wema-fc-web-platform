import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import {
  onAuthStateChanged,
  reauthenticateWithPopup,
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from '@/src/lib/firebase';
import {
  AdminInvitationRecord,
  AdminRoleProfile,
  AdminRoleType,
  createDefaultPermissions,
  normalizePermissionMap,
  PermissionKey,
  PermissionMap,
  PlatformOwnershipRecord,
} from '@/src/types/rbac';
import {
  acceptAdminInvitation,
  claimPlatformOwnershipAtomic,
  DESIGNATED_OWNER_EMAIL,
  fetchMyPendingInvitations,
  fetchPlatformOwnershipState,
  fetchServerOwnerSetupState,
  logSecurityEvent,
  PlatformOwnershipStatus,
  recordAdminLastLogin,
  ServerOwnerSetupState,
  verifyRecentOwnerReauth,
} from '@/src/services/rbacService';

export type { AdminRoleProfile, AdminRoleType } from '@/src/types/rbac';

interface AuthContextValue {
  user: User | null;
  adminProfile: AdminRoleProfile | null;
  ownership: PlatformOwnershipRecord | null;
  ownershipStatus: PlatformOwnershipStatus;
  serverSetupState: ServerOwnerSetupState;
  role: AdminRoleType | null;
  permissions: PermissionMap | null;
  isAuthorized: boolean;
  isOwner: boolean;
  isSuperAdmin: boolean;
  isSuspended: boolean;
  isRevoked: boolean;
  ownerSetupRequired: boolean;
  needsOwnershipSync: boolean;
  pendingInvitations: AdminInvitationRecord[];
  canPublish: boolean;
  canEditContent: boolean;
  canManageRoles: boolean;
  authReady: boolean;
  roleLoading: boolean;
  authError: string | null;
  lastReauthVerifiedAt: number | null;
  hasPermission: (key: PermissionKey) => boolean;
  signInWithGoogle: () => Promise<void>;
  signOutAdmin: () => Promise<void>;
  refreshRole: () => Promise<void>;
  claimInitialOwnership: (setupCode: string) => Promise<void>;
  lockExistingOwnership: () => Promise<void>;
  acceptInvitation: (invite: AdminInvitationRecord) => Promise<void>;
  ensureRecentOwnerReauth: () => Promise<boolean>;
  forceOwnerReauthPopup: () => Promise<boolean>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

function formatAuthError(error: unknown): string {
  const raw = error instanceof Error ? error.message : String(error);
  if (raw.includes('auth/popup-closed-by-user')) {
    return 'Google sign-in was cancelled before completing.';
  }
  if (raw.includes('auth/popup-blocked')) {
    return 'Sign-in popup was blocked by your browser. Please allow popups for this site and try again.';
  }
  if (raw.includes('auth/cancelled-popup-request')) {
    return 'Another sign-in popup is already open.';
  }
  return raw;
}

const CONTENT_EDIT_PERMS: PermissionKey[] = [
  'editHomepage',
  'changeAppearance',
  'manageBranding',
  'manageMedia',
  'managePlayers',
  'manageLegends',
  'manageLineups',
  'manageTrophies',
  'editHistory',
  'manageFixtures',
  'manageCalendar',
  'publishNews',
  'manageSponsors',
  'manageCommunity',
  'managePages',
  'approveChanges',
];

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [adminProfile, setAdminProfile] = useState<AdminRoleProfile | null>(null);
  const [inactiveProfile, setInactiveProfile] = useState<AdminRoleProfile | null>(null);
  const [ownership, setOwnership] = useState<PlatformOwnershipRecord | null>(null);
  const [ownershipStatus, setOwnershipStatus] = useState<PlatformOwnershipStatus>('restricted');
  const [serverSetupState, setServerSetupState] = useState<ServerOwnerSetupState>({
    setupCodeConfigured: false,
    serverClaimRecorded: false,
  });
  const [pendingInvitations, setPendingInvitations] = useState<AdminInvitationRecord[]>([]);
  const [authReady, setAuthReady] = useState(false);
  const [roleLoading, setRoleLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [lastReauthVerifiedAt, setLastReauthVerifiedAt] = useState<number | null>(null);
  const loggedSessionEventsRef = useRef<Set<string>>(new Set());

  const logEventOncePerSession = useCallback(
    (key: string, fn: () => Promise<void>) => {
      if (loggedSessionEventsRef.current.has(key)) return;
      loggedSessionEventsRef.current.add(key);
      void fn();
    },
    [],
  );

  const loadRoleForUser = useCallback(
    async (currentUser: User) => {
      if (!currentUser.emailVerified || !currentUser.email) {
        setAdminProfile(null);
        setInactiveProfile(null);
        setOwnership(null);
        setOwnershipStatus('restricted');
        setPendingInvitations([]);
        setAuthError('Your Google account email must be verified before accessing admin tools.');
        return;
      }

      setRoleLoading(true);
      const rolePath = `adminRoles/${currentUser.uid}`;
      const roleRef = doc(db, 'adminRoles', currentUser.uid);

      try {
        const [roleSnap, ownerState, setupState, invites] = await Promise.all([
          getDoc(roleRef),
          fetchPlatformOwnershipState(),
          fetchServerOwnerSetupState(),
          fetchMyPendingInvitations(currentUser.email),
        ]);

        const ownerDoc = ownerState.record;
        setOwnership(ownerDoc);
        setOwnershipStatus(ownerState.status);
        setServerSetupState(setupState);
        setPendingInvitations(invites);

        if (roleSnap.exists()) {
          const data = roleSnap.data();
          const role = (data.role as AdminRoleType) || 'content_editor';
          const active = data.active === true;
          const accountStatus =
            (data.accountStatus as AdminRoleProfile['accountStatus']) ||
            (active ? 'active' : 'suspended');
          const rawPerms =
            data.permissions && typeof data.permissions === 'object'
              ? (data.permissions as Record<string, boolean>)
              : null;

          const resolvedPerms =
            role === 'super_admin'
              ? createDefaultPermissions('super_admin')
              : rawPerms !== null
                ? normalizePermissionMap(rawPerms, true)
                : role === 'club_admin'
                  ? createDefaultPermissions('club_admin')
                  : createDefaultPermissions('content_editor');

          const parsedProfile: AdminRoleProfile = {
            uid: String(data.uid ?? currentUser.uid),
            email: String(data.email ?? currentUser.email),
            displayName: String(data.displayName ?? currentUser.displayName ?? 'WEMA FC Admin'),
            role,
            customRoleId: data.customRoleId ? String(data.customRoleId) : undefined,
            customRoleName: data.customRoleName ? String(data.customRoleName) : undefined,
            accountStatus,
            active,
            permissions: resolvedPerms,
            invitedBy: data.invitedBy ? String(data.invitedBy) : undefined,
            inviteId: data.inviteId ? String(data.inviteId) : undefined,
          };

          if (active && accountStatus === 'active') {
            setAdminProfile(parsedProfile);
            setInactiveProfile(null);
            logEventOncePerSession(`signin:${currentUser.uid}`, async () => {
              await recordAdminLastLogin(currentUser.uid);
              await logSecurityEvent({
                actorUid: currentUser.uid,
                actorEmail: currentUser.email!,
                eventType: 'admin_sign_in',
                severity: 'info',
                details: `Authenticated admin session started (${parsedProfile.role}).`,
              });
            });
          } else {
            setAdminProfile(null);
            setInactiveProfile(parsedProfile);
            setAuthError(
              accountStatus === 'revoked'
                ? 'This administrator account has been permanently revoked by WEMA FC leadership.'
                : 'This administrator account is currently suspended. Contact the Super Administrator.',
            );
            logEventOncePerSession(`blocked:${currentUser.uid}:${accountStatus}`, () =>
              logSecurityEvent({
                actorUid: currentUser.uid,
                actorEmail: currentUser.email!,
                eventType: 'unauthorized_access_attempt',
                severity: 'warning',
                details: `Blocked ${accountStatus} admin sign-in attempt.`,
              }),
            );
          }
        } else {
          setAdminProfile(null);
          setInactiveProfile(null);
          if (ownerState.status === 'restricted' && invites.length === 0) {
            setAuthError(
              ownerState.error ||
                'Platform ownership has already been established and is restricted to authorized administrators.',
            );
          }
          if (invites.length === 0 && (ownerDoc || ownerState.status === 'restricted')) {
            logEventOncePerSession(`unauth:${currentUser.uid}`, () =>
              logSecurityEvent({
                actorUid: currentUser.uid,
                actorEmail: currentUser.email!,
                eventType: 'unauthorized_access_attempt',
                severity: 'warning',
                details: 'Non-administrator Google account attempted to open /admin.',
              }),
            );
          }
        }
      } catch (err) {
        try {
          handleFirestoreError(err, OperationType.GET, rolePath);
        } catch (structuredErr) {
          setAuthError(
            structuredErr instanceof Error
              ? structuredErr.message
              : 'Unable to verify administrator role.',
          );
        }
        setAdminProfile(null);
        setInactiveProfile(null);
        setOwnershipStatus('restricted');
      } finally {
        setRoleLoading(false);
      }
    },
    [logEventOncePerSession],
  );

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      setAuthError(null);

      if (!currentUser) {
        setAdminProfile(null);
        setInactiveProfile(null);
        setOwnership(null);
        setOwnershipStatus('restricted');
        setPendingInvitations([]);
        setLastReauthVerifiedAt(null);
        setRoleLoading(false);
        fetchServerOwnerSetupState().then(setServerSetupState).catch(() => undefined);
        setAuthReady(true);
        return;
      }

      await loadRoleForUser(currentUser);
      setAuthReady(true);
    });

    return () => unsubscribe();
  }, [loadRoleForUser]);

  async function signInWithGoogle() {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setAuthError(formatAuthError(err));
    }
  }

  async function signOutAdmin() {
    setAuthError(null);
    await signOut(auth);
    setAdminProfile(null);
    setInactiveProfile(null);
    setOwnership(null);
    setOwnershipStatus('restricted');
    setPendingInvitations([]);
    setLastReauthVerifiedAt(null);
  }

  async function refreshRole() {
    if (!user) return;
    setAuthError(null);
    await loadRoleForUser(user);
  }

  async function claimInitialOwnership(setupCode: string) {
    if (!user) throw new Error('Sign in with Google first.');
    setAuthError(null);
    await claimPlatformOwnershipAtomic(user, setupCode, false);
    await loadRoleForUser(user);
  }

  async function lockExistingOwnership() {
    if (!user) throw new Error('Sign in with Google first.');
    setAuthError(null);
    await claimPlatformOwnershipAtomic(user, '', true);
    await loadRoleForUser(user);
  }

  async function acceptInvitation(invite: AdminInvitationRecord) {
    if (!user) throw new Error('Sign in with Google first.');
    setAuthError(null);
    await acceptAdminInvitation(user, invite);
    await loadRoleForUser(user);
  }

  async function forceOwnerReauthPopup(): Promise<boolean> {
    if (!auth.currentUser) return false;
    try {
      await reauthenticateWithPopup(auth.currentUser, googleProvider);
      const result = await verifyRecentOwnerReauth(auth.currentUser);
      if (result.verified) {
        setLastReauthVerifiedAt(Date.now());
        if (auth.currentUser.email) {
          await logSecurityEvent({
            actorUid: auth.currentUser.uid,
            actorEmail: auth.currentUser.email,
            eventType: 'reauthentication_verified',
            severity: 'info',
            details: 'Platform Owner completed fresh Google reauthentication check.',
          });
        }
        return true;
      }
      setAuthError(result.error || 'Recent Google verification check failed.');
      return false;
    } catch (err) {
      setAuthError(formatAuthError(err));
      return false;
    }
  }

  async function ensureRecentOwnerReauth(): Promise<boolean> {
    if (!auth.currentUser) return false;
    const result = await verifyRecentOwnerReauth(auth.currentUser);
    if (result.verified) {
      setLastReauthVerifiedAt(Date.now());
      return true;
    }
    return false;
  }

  const isSuspended = inactiveProfile?.accountStatus === 'suspended';
  const isRevoked = inactiveProfile?.accountStatus === 'revoked';

  const role =
    adminProfile && adminProfile.active && adminProfile.accountStatus === 'active'
      ? adminProfile.role
      : null;

  const isDesignatedOwner = Boolean(
    user?.emailVerified &&
      user.email &&
      user.email.trim().toLowerCase() === DESIGNATED_OWNER_EMAIL,
  );

  const isOwner = Boolean(
    user && ownership && ownership.ownerUid === user.uid && role === 'super_admin',
  );
  const isSuperAdmin = Boolean(isOwner || (!ownership && role === 'super_admin' && isDesignatedOwner));
  const needsOwnershipSync = Boolean(
    user && ownershipStatus === 'unclaimed' && !ownership && role === 'super_admin' && isDesignatedOwner,
  );
  const ownerSetupRequired = Boolean(
    ownershipStatus === 'unclaimed' &&
      !ownership &&
      !serverSetupState.serverClaimRecorded &&
      !adminProfile &&
      !inactiveProfile &&
      isDesignatedOwner,
  );

  const permissions = adminProfile?.permissions ?? null;

  const hasPermission = useCallback(
    (key: PermissionKey): boolean => {
      if (!adminProfile || !adminProfile.active || adminProfile.accountStatus !== 'active') {
        return false;
      }
      if (isSuperAdmin) return true;
      return adminProfile.permissions?.[key] === true;
    },
    [adminProfile, isSuperAdmin],
  );

  const isAuthorized = Boolean(role);
  const canPublish = isSuperAdmin || role === 'club_admin' || hasPermission('approveChanges');
  const canEditContent =
    isSuperAdmin || CONTENT_EDIT_PERMS.some((perm) => hasPermission(perm));
  const canManageRoles = isSuperAdmin;

  return (
    <AuthContext.Provider
      value={{
        user,
        adminProfile,
        ownership,
        ownershipStatus,
        serverSetupState,
        role,
        permissions,
        isAuthorized,
        isOwner,
        isSuperAdmin,
        isSuspended,
        isRevoked,
        ownerSetupRequired,
        needsOwnershipSync,
        pendingInvitations,
        canPublish,
        canEditContent,
        canManageRoles,
        authReady,
        roleLoading,
        authError,
        lastReauthVerifiedAt,
        hasPermission,
        signInWithGoogle,
        signOutAdmin,
        refreshRole,
        claimInitialOwnership,
        lockExistingOwnership,
        acceptInvitation,
        ensureRecentOwnerReauth,
        forceOwnerReauthPopup,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used inside an AuthProvider');
  }
  return context;
}
