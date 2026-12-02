import { useMemo, useState } from 'react';
import {
  Activity,
  Check,
  CheckCircle2,
  Copy,
  KeyRound,
  Lock,
  MailPlus,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserMinus,
  UserX,
  X,
} from 'lucide-react';
import { AuditLogRecord } from '@/src/types/club';
import {
  AdminInvitationRecord,
  AdminRoleProfile,
  AdminRoleType,
  createDefaultPermissions,
  CustomRoleRecord,
  PERMISSION_DEFINITIONS,
  PermissionKey,
  PermissionMap,
  PlatformOwnershipRecord,
  PRESET_CUSTOM_ROLES,
  ROLE_DISPLAY_LABELS,
} from '@/src/types/rbac';
import {
  createAdminInvitation,
  deleteCustomRole,
  revokeAdminInvitation,
  saveCustomRole,
  setAdminAccountStatus,
  updateAdminPermissionsAndRole,
} from '@/src/services/rbacService';
import { CLUB_TIMEZONE } from '@/src/utils/matchTime';

interface OwnerAndAdminManagementPanelProps {
  actorUid: string;
  actorEmail: string;
  actorRole: string;
  isSuperAdmin: boolean;
  ownership: PlatformOwnershipRecord | null;
  needsOwnershipSync: boolean;
  lastReauthVerifiedAt: number | null;
  roles: AdminRoleProfile[];
  invitations: AdminInvitationRecord[];
  customRoles: CustomRoleRecord[];
  auditLogs: AuditLogRecord[];
  onLockExistingOwnership: () => Promise<void>;
  onEnsureReauth: () => Promise<boolean>;
  onForceReauthPopup: () => Promise<boolean>;
  onRefresh: () => Promise<void>;
}

const PERMISSION_CATEGORIES = [
  'Core',
  'Design & Branding',
  'Football & Heritage',
  'Governance & Security',
] as const;

export function OwnerAndAdminManagementPanel({
  actorUid,
  actorEmail,
  actorRole,
  isSuperAdmin,
  ownership,
  needsOwnershipSync,
  lastReauthVerifiedAt,
  roles,
  invitations,
  customRoles,
  auditLogs,
  onLockExistingOwnership,
  onEnsureReauth,
  onForceReauthPopup,
  onRefresh,
}: OwnerAndAdminManagementPanelProps) {
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Invite form state
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteName, setInviteName] = useState('');
  const [inviteRole, setInviteRole] = useState<Exclude<AdminRoleType, 'super_admin'>>('content_editor');
  const [inviteCustomRoleId, setInviteCustomRoleId] = useState('');
  const [inviteCustomRoleName, setInviteCustomRoleName] = useState('');
  const [inviteNotes, setInviteNotes] = useState('');
  const [invitePerms, setInvitePerms] = useState<PermissionMap>(() =>
    createDefaultPermissions('content_editor'),
  );
  const [lastCreatedInviteLink, setLastCreatedInviteLink] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Admin editor drawer state
  const [editingAdmin, setEditingAdmin] = useState<AdminRoleProfile | null>(null);
  const [editDisplayName, setEditDisplayName] = useState('');
  const [editRole, setEditRole] = useState<Exclude<AdminRoleType, 'super_admin'>>('content_editor');
  const [editCustomRoleId, setEditCustomRoleId] = useState('');
  const [editCustomRoleName, setEditCustomRoleName] = useState('');
  const [editPerms, setEditPerms] = useState<PermissionMap>(() =>
    createDefaultPermissions('content_editor'),
  );

  // Revoke inline confirmation
  const [confirmRevokeUid, setConfirmRevokeUid] = useState<string | null>(null);

  // Per-admin activity modal
  const [activityTarget, setActivityTarget] = useState<AdminRoleProfile | null>(null);

  // Custom role template builder
  const [editingCustomRoleId, setEditingCustomRoleId] = useState<string | null>(null);
  const [customRoleName, setCustomRoleName] = useState('');
  const [customRoleDesc, setCustomRoleDesc] = useState('');
  const [customRolePerms, setCustomRolePerms] = useState<PermissionMap>(() =>
    createDefaultPermissions('custom'),
  );

  const requireVerifiedOwnerSession = async (): Promise<boolean> => {
    if (!isSuperAdmin) return true;
    const ok = await onEnsureReauth();
    if (ok) return true;
    setErrorMsg(
      'Your Google verification window (>10 mins) expired. Complete the Google popup check to authorize sensitive owner changes.',
    );
    const popupOk = await onForceReauthPopup();
    if (popupOk) {
      setErrorMsg(null);
      return true;
    }
    return false;
  };

  const handleInviteRoleSelect = (nextRole: Exclude<AdminRoleType, 'super_admin'>) => {
    setInviteRole(nextRole);
    if (nextRole !== 'custom') {
      setInviteCustomRoleId('');
      setInviteCustomRoleName('');
      const defaults = createDefaultPermissions(nextRole);
      if (!isSuperAdmin) defaults.manageAdmins = false;
      setInvitePerms(defaults);
    } else {
      setInvitePerms(createDefaultPermissions('custom'));
    }
  };

  const applyCustomTemplateToInvite = (tpl: { id: string; name: string; permissions: PermissionMap }) => {
    setInviteRole('custom');
    setInviteCustomRoleId(tpl.id);
    setInviteCustomRoleName(tpl.name);
    const next = { ...tpl.permissions };
    if (!isSuperAdmin) next.manageAdmins = false;
    setInvitePerms(next);
  };

  const handleCreateInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setErrorMsg(null);
    setBusy(true);
    try {
      if (!(await requireVerifiedOwnerSession())) return;
      const perms = { ...invitePerms };
      if (!isSuperAdmin) perms.manageAdmins = false;
      const res = await createAdminInvitation({
        actorUid,
        actorEmail,
        actorRole,
        invitedEmail: inviteEmail.trim(),
        displayName: inviteName.trim(),
        role: inviteRole,
        customRoleId: inviteCustomRoleId || undefined,
        customRoleName: inviteCustomRoleName || undefined,
        permissions: perms,
        notes: inviteNotes.trim() || undefined,
      });
      const link = `${window.location.origin}/admin?invite=${res.id}`;
      setLastCreatedInviteLink(link);
      setFeedback(
        `Invitation issued for ${inviteEmail.trim()}. Share the secure invitation link below so they can sign in with Google and accept.`,
      );
      setInviteEmail('');
      setInviteName('');
      setInviteNotes('');
      await onRefresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to send administrator invitation.');
    } finally {
      setBusy(false);
    }
  };

  const handleCopyInviteLink = async (inviteId: string) => {
    const url = `${window.location.origin}/admin?invite=${inviteId}`;
    await navigator.clipboard.writeText(url);
    setCopiedId(inviteId);
    window.setTimeout(() => setCopiedId(null), 2500);
  };

  const handleOpenEditAdmin = (admin: AdminRoleProfile) => {
    if (admin.role === 'super_admin') return;
    setEditingAdmin(admin);
    setEditDisplayName(admin.displayName);
    setEditRole(admin.role === 'custom' || admin.role === 'club_admin' ? admin.role : 'content_editor');
    setEditCustomRoleId(admin.customRoleId || '');
    setEditCustomRoleName(admin.customRoleName || '');
    setEditPerms({ ...admin.permissions });
  };

  const handleSaveEditedAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingAdmin) return;
    setBusy(true);
    setFeedback(null);
    setErrorMsg(null);
    try {
      if (!(await requireVerifiedOwnerSession())) return;
      const cleanPerms = { ...editPerms };
      if (!isSuperAdmin) cleanPerms.manageAdmins = false;
      await updateAdminPermissionsAndRole({
        actorUid,
        actorEmail,
        actorRole,
        target: editingAdmin,
        role: editRole,
        customRoleId: editRole === 'custom' ? editCustomRoleId || undefined : undefined,
        customRoleName: editRole === 'custom' ? editCustomRoleName || undefined : undefined,
        permissions: cleanPerms,
        displayName: editDisplayName.trim(),
      });
      setFeedback(`Updated role and granular permissions for ${editingAdmin.email}.`);
      setEditingAdmin(null);
      await onRefresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to update administrator.');
    } finally {
      setBusy(false);
    }
  };

  const handleStatusChange = async (
    target: AdminRoleProfile,
    nextStatus: 'active' | 'suspended' | 'revoked',
  ) => {
    setBusy(true);
    setFeedback(null);
    setErrorMsg(null);
    try {
      if (!(await requireVerifiedOwnerSession())) return;
      await setAdminAccountStatus({
        actorUid,
        actorEmail,
        actorRole,
        target,
        nextStatus,
      });
      setConfirmRevokeUid(null);
      setFeedback(`Updated ${target.email} status to "${nextStatus}". Access enforced immediately.`);
      await onRefresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to change administrator status.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveCustomRole = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSuperAdmin) return;
    setBusy(true);
    setFeedback(null);
    setErrorMsg(null);
    try {
      if (!(await requireVerifiedOwnerSession())) return;
      await saveCustomRole({
        actorUid,
        actorEmail,
        id: editingCustomRoleId || undefined,
        name: customRoleName.trim(),
        description: customRoleDesc.trim() || undefined,
        permissions: customRolePerms,
      });
      setFeedback(`Saved custom role template "${customRoleName.trim()}".`);
      setEditingCustomRoleId(null);
      setCustomRoleName('');
      setCustomRoleDesc('');
      setCustomRolePerms(createDefaultPermissions('custom'));
      await onRefresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save custom role template.');
    } finally {
      setBusy(false);
    }
  };

  const targetActivityLogs = useMemo(() => {
    if (!activityTarget) return [];
    return auditLogs.filter((l) => l.actorUid === activityTarget.uid).slice(0, 40);
  }, [activityTarget, auditLogs]);

  const countEnabledPerms = (perms: PermissionMap) =>
    Object.values(perms).filter(Boolean).length;

  const formatTimestampEAT = (iso?: string, emptyLabel = 'Not recorded'): string => {
    if (!iso) return emptyLabel;
    const ms = Date.parse(iso);
    if (!Number.isFinite(ms)) return emptyLabel;
    return `${new Intl.DateTimeFormat('en-KE', {
      timeZone: CLUB_TIMEZONE,
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(ms))} EAT`;
  };

  if (!isSuperAdmin) {
    return (
      <div className="rounded-xl border border-amber-300 bg-amber-50 p-6 font-sans text-sm text-amber-950">
        <div className="flex items-start gap-3">
          <Lock className="mt-0.5 h-5 w-5 shrink-0 text-amber-800" aria-hidden="true" />
          <div>
            <h2 className="type-card-title uppercase text-[#0B162C]">
              Permanent Platform Owner Authority Required
            </h2>
            <p className="mt-1 leading-relaxed text-slate-700">
              Appointing, inviting, suspending, reactivating, revoking, or modifying club
              administrators and role permissions is reserved exclusively for the permanent WEMA FC
              Platform Owner.
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {feedback && (
        <div
          role="status"
          className="flex items-start justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 font-sans text-sm text-emerald-900"
        >
          <span>{feedback}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            aria-label="Dismiss message"
            className="shrink-0 opacity-70 hover:opacity-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-4 font-sans text-sm text-red-900"
        >
          {errorMsg}
        </div>
      )}

      {/* 1. Permanent Website Ownership & Security Verification */}
      <div className="rounded-xl border border-[#C89B3C]/45 bg-[#0B162C] p-6 text-white sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#1E3256] pb-5">
          <div className="flex items-start gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-[#132240] text-[#C89B3C]">
              <Lock className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <p className="font-sans text-xs font-semibold tracking-wider text-[#C89B3C] uppercase">
                Permanent Platform Authority
              </p>
              <h2 className="type-card-title uppercase text-white">
                WEMA FC Super Administrator &amp; Ownership Anchor
              </h2>
              <p className="mt-1 max-w-2xl font-sans text-xs leading-relaxed text-slate-300 sm:text-sm">
                {ownership
                  ? `Locked permanently to ${ownership.ownerDisplayName} (${ownership.ownerEmail}). Non-removable, non-demotable, and non-transferable via dashboard controls.`
                  : 'Ownership record not yet anchored to /platformOwnership/owner.'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {needsOwnershipSync && isSuperAdmin && (
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  setErrorMsg(null);
                  try {
                    await onLockExistingOwnership();
                    setFeedback('Permanent platform ownership anchor locked into Firestore.');
                    await onRefresh();
                  } catch (err) {
                    setErrorMsg(
                      err instanceof Error ? err.message : 'Failed to lock ownership anchor.',
                    );
                  } finally {
                    setBusy(false);
                  }
                }}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#C89B3C] px-4 py-2 font-sans text-xs font-bold text-[#0B162C] hover:bg-[#B0862E]"
              >
                <Lock className="h-4 w-4" aria-hidden="true" />
                <span>Lock Permanent Ownership Now</span>
              </button>
            )}

            {isSuperAdmin && (
              <button
                type="button"
                onClick={() => void onForceReauthPopup()}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-[#C89B3C]/50 bg-[#132240] px-4 py-2 font-sans text-xs font-semibold text-white hover:border-[#C89B3C]"
              >
                <KeyRound className="h-4 w-4 text-[#C89B3C]" aria-hidden="true" />
                <span>
                  {lastReauthVerifiedAt
                    ? 'Google Session Re-Verified (<10m)'
                    : 'Verify Google Identity (Reauth)'}
                </span>
              </button>
            )}
          </div>
        </div>

        <div className="mt-5 grid gap-4 sm:grid-cols-3">
          <div className="rounded-lg border border-[#1E3256] bg-[#132240]/80 p-4">
            <p className="font-sans text-xs font-semibold text-[#C89B3C] uppercase">
              Account Protection &amp; 2FA
            </p>
            <p className="mt-1.5 font-sans text-xs leading-relaxed text-slate-300">
              Your permanent ownership relies on your verified Google account. Enable Google 2-Step
              Verification (Authenticator / Security Key) on your Google Account for maximum
              protection.
            </p>
          </div>
          <div className="rounded-lg border border-[#1E3256] bg-[#132240]/80 p-4">
            <p className="font-sans text-xs font-semibold text-[#C89B3C] uppercase">
              Zero Hardcoded Credentials
            </p>
            <p className="mt-1.5 font-sans text-xs leading-relaxed text-slate-300">
              No email addresses or passwords are hardcoded in client or rule files. Ownership is
              enforced via <code className="text-white">/platformOwnership/owner</code> and server
              token checks.
            </p>
          </div>
          <div className="rounded-lg border border-[#1E3256] bg-[#132240]/80 p-4">
            <p className="font-sans text-xs font-semibold text-[#C89B3C] uppercase">
              Owner Recovery Procedure
            </p>
            <p className="mt-1.5 font-sans text-xs leading-relaxed text-slate-300">
              Keep Google backup codes offline and configure <code className="text-white">OWNER_SETUP_CODE</code>{' '}
              in environment secrets. Emergency UID updates require direct Firebase Console access.
            </p>
          </div>
        </div>
      </div>

      {/* 2. Invite Delegated Administrator */}
      <form
        onSubmit={handleCreateInvite}
        className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8"
      >
        <div className="flex items-center gap-3 border-b border-slate-200 pb-4">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#0B162C] text-[#C89B3C]">
            <MailPlus className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <p className="font-sans text-xs font-semibold tracking-wider text-[#9A7220] uppercase">
              Secure Delegation &amp; Email Onboarding
            </p>
            <h2 className="type-card-title uppercase text-[#0B162C]">
              Invite WEMA FC Administrator
            </h2>
          </div>
        </div>

        <div className="mt-5 grid gap-4 sm:grid-cols-3">
          <div>
            <label className="block font-sans text-xs font-semibold text-slate-700">
              Invitee Google Email *
            </label>
            <input
              type="email"
              required
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              placeholder="official@example.com"
              className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 px-3 py-2 font-sans text-sm"
            />
          </div>
          <div>
            <label className="block font-sans text-xs font-semibold text-slate-700">
              Full Name / Official Title *
            </label>
            <input
              type="text"
              required
              value={inviteName}
              onChange={(e) => setInviteName(e.target.value)}
              placeholder="e.g. Hassan Ali — Team Secretary"
              className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 px-3 py-2 font-sans text-sm"
            />
          </div>
          <div>
            <label className="block font-sans text-xs font-semibold text-slate-700">
              Base Role Tier *
            </label>
            <select
              value={inviteRole}
              onChange={(e) =>
                handleInviteRoleSelect(e.target.value as Exclude<AdminRoleType, 'super_admin'>)
              }
              className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-sans text-sm"
            >
              <option value="club_admin">Club Administrator (Senior Official)</option>
              <option value="content_editor">Content Editor (Submitter)</option>
              <option value="custom">Custom Permission Role</option>
            </select>
          </div>
        </div>

        {inviteRole === 'custom' && (
          <div className="mt-4 rounded-lg border border-slate-200 bg-[#F8FAFC] p-4">
            <p className="font-sans text-xs font-semibold text-[#0B162C] uppercase">
              Apply Custom Role Template or Preset
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              {customRoles.map((cr) => (
                <button
                  key={cr.id}
                  type="button"
                  onClick={() => applyCustomTemplateToInvite(cr)}
                  className={`min-h-[38px] rounded-md border px-3 py-1 font-sans text-xs font-semibold ${
                    inviteCustomRoleName === cr.name
                      ? 'border-[#0B162C] bg-[#0B162C] text-white'
                      : 'border-slate-300 bg-white text-[#0B162C]'
                  }`}
                >
                  {cr.name}
                </button>
              ))}
              {PRESET_CUSTOM_ROLES.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => applyCustomTemplateToInvite(preset)}
                  className={`min-h-[38px] rounded-md border px-3 py-1 font-sans text-xs font-semibold ${
                    inviteCustomRoleName === preset.name
                      ? 'border-[#0B162C] bg-[#0B162C] text-white'
                      : 'border-[#C89B3C]/50 bg-white text-[#0B162C]'
                  }`}
                >
                  Preset: {preset.name}
                </button>
              ))}
            </div>
            <input
              type="text"
              value={inviteCustomRoleName}
              onChange={(e) => setInviteCustomRoleName(e.target.value)}
              placeholder="Custom role label (e.g. Matchday Media Coordinator)"
              className="mt-3 min-h-[40px] w-full max-w-md rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-sans text-xs"
            />
          </div>
        )}

        {/* Granular 21-Permission Checklist */}
        <div className="mt-5 space-y-4 rounded-xl border border-slate-200 bg-[#F8FAFC] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-sans text-xs font-semibold text-[#0B162C] uppercase">
              Granular Permissions Matrix ({countEnabledPerms(invitePerms)} /{' '}
              {PERMISSION_DEFINITIONS.length} Enabled · Default-Deny)
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setInvitePerms(createDefaultPermissions('custom'))}
                className="rounded border border-slate-300 bg-white px-2.5 py-1 font-sans text-xs font-semibold text-slate-700"
              >
                Dashboard Only (Minimal)
              </button>
              <button
                type="button"
                onClick={() => {
                  const all = createDefaultPermissions('club_admin');
                  if (!isSuperAdmin) all.manageAdmins = false;
                  setInvitePerms(all);
                }}
                className="rounded border border-slate-300 bg-white px-2.5 py-1 font-sans text-xs font-semibold text-slate-700"
              >
                Club Admin Defaults
              </button>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {PERMISSION_CATEGORIES.map((category) => (
              <div key={category} className="rounded-lg border border-slate-200 bg-white p-3.5">
                <p className="font-sans text-xs font-bold text-[#9A7220] uppercase">{category}</p>
                <div className="mt-2.5 space-y-2">
                  {PERMISSION_DEFINITIONS.filter((p) => p.category === category).map((perm) => {
                    const lockedManageAdmins = perm.key === 'manageAdmins' && !isSuperAdmin;
                    return (
                      <label
                        key={perm.key}
                        className={`flex items-start gap-2.5 font-sans text-xs ${
                          lockedManageAdmins ? 'opacity-50' : 'cursor-pointer'
                        }`}
                      >
                        <input
                          type="checkbox"
                          disabled={lockedManageAdmins}
                          checked={invitePerms[perm.key]}
                          onChange={(e) =>
                            setInvitePerms((prev) => ({ ...prev, [perm.key]: e.target.checked }))
                          }
                          className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#0B162C]"
                        />
                        <span>
                          <strong className="text-[#0B162C]">{perm.label}</strong>
                          <span className="block text-slate-500">{perm.description}</span>
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-4">
          <label className="block font-sans text-xs font-semibold text-slate-700">
            Internal Assignment Note (Optional)
          </label>
          <input
            type="text"
            value={inviteNotes}
            onChange={(e) => setInviteNotes(e.target.value)}
            placeholder="e.g. Responsible for 2026 matchday photos and player roster updates"
            className="mt-1 min-h-[42px] w-full rounded-lg border border-slate-300 px-3 py-2 font-sans text-sm"
          />
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-4">
          <button
            type="submit"
            disabled={busy}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#0B162C] px-5 py-2.5 font-sans text-sm font-semibold text-white hover:bg-[#132240] disabled:opacity-60"
          >
            <CheckCircle2 className="h-4 w-4 text-[#C89B3C]" aria-hidden="true" />
            <span>{busy ? 'Creating Invitation...' : 'Create Administrator Invitation'}</span>
          </button>

          {lastCreatedInviteLink && (
            <div className="flex flex-wrap items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 font-sans text-xs text-emerald-900">
              <span className="max-w-xs truncate font-mono">{lastCreatedInviteLink}</span>
              <button
                type="button"
                onClick={async () => {
                  await navigator.clipboard.writeText(lastCreatedInviteLink);
                  setCopiedId('latest');
                }}
                className="inline-flex items-center gap-1 rounded bg-white px-2 py-1 font-semibold text-[#0B162C]"
              >
                <Copy className="h-3.5 w-3.5" />
                <span>{copiedId === 'latest' ? 'Copied' : 'Copy Link'}</span>
              </button>
            </div>
          )}
        </div>
      </form>

      {/* 3. Active & Managed Administrators */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
        <div className="flex items-center gap-3 border-b border-slate-200 pb-4">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#0B162C] text-[#C89B3C]">
            <ShieldCheck className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <p className="font-sans text-xs font-semibold tracking-wider text-[#9A7220] uppercase">
              Role-Based Access Control Directory
            </p>
            <h2 className="type-card-title uppercase text-[#0B162C]">
              Club Administrators ({roles.length})
            </h2>
          </div>
        </div>

        <div className="mt-5 space-y-3">
          {roles.map((admin) => {
            const isPermanent = admin.role === 'super_admin';
            const enabledCount = isPermanent
              ? PERMISSION_DEFINITIONS.length
              : countEnabledPerms(admin.permissions);
            const inviterMatch = admin.invitedBy
              ? roles.find((r) => r.uid === admin.invitedBy)?.email || admin.invitedBy
              : null;
            return (
              <div
                key={admin.uid}
                className={`rounded-xl border p-4 ${
                  isPermanent
                    ? 'border-[#C89B3C]/60 bg-[#0B162C]/5'
                    : admin.accountStatus !== 'active'
                      ? 'border-red-200 bg-red-50/40'
                      : 'border-slate-200 bg-[#F8FAFC]'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-sans text-sm font-bold text-[#0B162C]">
                        {admin.displayName}
                      </p>
                      <span className="font-sans text-xs font-semibold text-[#9A7220] uppercase">
                        · {admin.customRoleName || ROLE_DISPLAY_LABELS[admin.role]}
                      </span>
                      <span
                        className={`font-sans text-xs font-bold uppercase ${
                          admin.accountStatus === 'active'
                            ? 'text-emerald-700'
                            : admin.accountStatus === 'suspended'
                              ? 'text-amber-700'
                              : 'text-red-700'
                        }`}
                      >
                        · {admin.accountStatus}
                      </span>
                    </div>
                    <p className="font-sans text-xs text-slate-600">{admin.email}</p>
                    <p className="font-sans text-xs text-slate-500">
                      Permissions: {enabledCount} / {PERMISSION_DEFINITIONS.length} enabled
                      {isPermanent ? ' · Protected Owner Account' : ''}
                    </p>
                    <div className="flex flex-wrap gap-x-4 gap-y-1 pt-1 font-sans text-[11px] text-slate-500">
                      <span>
                        <strong>Last Login:</strong>{' '}
                        {formatTimestampEAT(admin.lastLoginAt, 'No login recorded yet')}
                      </span>
                      {admin.acceptedAt && (
                        <span>
                          <strong>Accepted:</strong> {formatTimestampEAT(admin.acceptedAt)}
                        </span>
                      )}
                      {inviterMatch && (
                        <span>
                          <strong>Invited By:</strong> {inviterMatch}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setActivityTarget(admin)}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-sans text-xs font-semibold text-[#0B162C] hover:border-[#0B162C]"
                    >
                      <Activity className="h-3.5 w-3.5 text-[#9A7220]" aria-hidden="true" />
                      <span>Activity</span>
                    </button>

                    {!isPermanent && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleOpenEditAdmin(admin)}
                          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-sans text-xs font-semibold text-[#0B162C] hover:border-[#0B162C]"
                        >
                          <span>Edit Permissions</span>
                        </button>

                        {admin.accountStatus === 'active' ? (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleStatusChange(admin, 'suspended')}
                            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-amber-300 bg-white px-3 py-1.5 font-sans text-xs font-semibold text-amber-800 hover:bg-amber-50"
                          >
                            <UserMinus className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Suspend</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleStatusChange(admin, 'active')}
                            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-emerald-300 bg-white px-3 py-1.5 font-sans text-xs font-semibold text-emerald-800 hover:bg-emerald-50"
                          >
                            <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Reactivate</span>
                          </button>
                        )}

                        {admin.accountStatus !== 'revoked' &&
                          (confirmRevokeUid === admin.uid ? (
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => void handleStatusChange(admin, 'revoked')}
                                className="min-h-[38px] rounded-lg bg-red-700 px-3 py-1.5 font-sans text-xs font-semibold text-white hover:bg-red-800"
                              >
                                Confirm Revoke
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmRevokeUid(null)}
                                className="min-h-[38px] rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-sans text-xs font-semibold text-slate-700"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmRevokeUid(admin.uid)}
                              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3 py-1.5 font-sans text-xs font-semibold text-red-700 hover:bg-red-50"
                            >
                              <UserX className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Revoke</span>
                            </button>
                          ))}
                      </>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Inline Edit Admin Permissions Drawer */}
        {editingAdmin && (
          <form
            onSubmit={handleSaveEditedAdmin}
            className="mt-6 space-y-4 rounded-xl border-2 border-[#0B162C] bg-white p-5"
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div>
                <p className="font-sans text-xs font-semibold text-[#9A7220] uppercase">
                  Editing Administrator Permissions
                </p>
                <h3 className="type-card-title uppercase text-[#0B162C]">
                  {editingAdmin.email}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setEditingAdmin(null)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label className="block font-sans text-xs font-semibold text-slate-700">
                  Display Name
                </label>
                <input
                  type="text"
                  required
                  value={editDisplayName}
                  onChange={(e) => setEditDisplayName(e.target.value)}
                  className="mt-1 min-h-[42px] w-full rounded-lg border border-slate-300 px-3 py-1.5 font-sans text-sm"
                />
              </div>
              <div>
                <label className="block font-sans text-xs font-semibold text-slate-700">
                  Role Tier
                </label>
                <select
                  value={editRole}
                  onChange={(e) => {
                    const next = e.target.value as Exclude<AdminRoleType, 'super_admin'>;
                    setEditRole(next);
                    if (next !== 'custom') {
                      setEditCustomRoleId('');
                      setEditCustomRoleName('');
                      const defaults = createDefaultPermissions(next);
                      if (!isSuperAdmin) defaults.manageAdmins = false;
                      setEditPerms(defaults);
                    }
                  }}
                  className="mt-1 min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-sans text-sm"
                >
                  <option value="club_admin">Club Administrator</option>
                  <option value="content_editor">Content Editor</option>
                  <option value="custom">Custom Role</option>
                </select>
              </div>
              {editRole === 'custom' && (
                <div>
                  <label className="block font-sans text-xs font-semibold text-slate-700">
                    Custom Role Label
                  </label>
                  <input
                    type="text"
                    value={editCustomRoleName}
                    onChange={(e) => setEditCustomRoleName(e.target.value)}
                    placeholder="e.g. Media Administrator"
                    className="mt-1 min-h-[42px] w-full rounded-lg border border-slate-300 px-3 py-1.5 font-sans text-sm"
                  />
                </div>
              )}
            </div>

            {editRole === 'custom' && (
              <div className="rounded-lg border border-slate-200 bg-[#F8FAFC] p-3">
                <p className="font-sans text-[11px] font-semibold text-slate-600 uppercase">
                  Apply Specialized Role Preset
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {PRESET_CUSTOM_ROLES.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => {
                        setEditCustomRoleId(preset.id);
                        setEditCustomRoleName(preset.name);
                        setEditPerms({ ...preset.permissions });
                      }}
                      className={`min-h-[34px] rounded-md border px-2.5 py-1 font-sans text-xs font-semibold ${
                        editCustomRoleName === preset.name
                          ? 'border-[#0B162C] bg-[#0B162C] text-white'
                          : 'border-[#C89B3C]/50 bg-white text-[#0B162C]'
                      }`}
                    >
                      {preset.name}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="grid gap-3 md:grid-cols-2">
              {PERMISSION_CATEGORIES.map((category) => (
                <div key={category} className="rounded-lg border border-slate-200 bg-[#F8FAFC] p-3">
                  <p className="font-sans text-xs font-bold text-[#9A7220] uppercase">{category}</p>
                  <div className="mt-2 space-y-1.5">
                    {PERMISSION_DEFINITIONS.filter((p) => p.category === category).map((perm) => {
                      const locked = perm.key === 'manageAdmins' && !isSuperAdmin;
                      return (
                        <label key={perm.key} className="flex items-center gap-2 font-sans text-xs">
                          <input
                            type="checkbox"
                            disabled={locked}
                            checked={editPerms[perm.key]}
                            onChange={(e) =>
                              setEditPerms((prev) => ({ ...prev, [perm.key]: e.target.checked }))
                            }
                            className="h-4 w-4 rounded border-slate-300 text-[#0B162C]"
                          />
                          <span className="font-medium text-[#0B162C]">{perm.label}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>

            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setEditingAdmin(null)}
                className="min-h-[42px] rounded-lg border border-slate-300 px-4 py-2 font-sans text-sm font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#0B162C] px-5 py-2 font-sans text-sm font-semibold text-white"
              >
                <Check className="h-4 w-4 text-[#C89B3C]" />
                <span>Save Role &amp; Permissions</span>
              </button>
            </div>
          </form>
        )}
      </div>

      {/* 4. Invitations Tracker */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
        <h3 className="type-card-title uppercase text-[#0B162C]">
          Administrator Invitations ({invitations.length})
        </h3>
        {invitations.length === 0 ? (
          <p className="mt-3 font-sans text-sm text-slate-600">
            No administrator invitations issued yet.
          </p>
        ) : (
          <div className="mt-4 space-y-2.5">
            {invitations.map((inv) => (
              <div
                key={inv.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-[#F8FAFC] p-3.5"
              >
                <div>
                  <p className="font-sans text-sm font-semibold text-[#0B162C]">
                    {inv.displayName} ({inv.invitedEmail})
                  </p>
                  <p className="font-sans text-xs text-slate-600">
                    {inv.customRoleName || ROLE_DISPLAY_LABELS[inv.role]} ·{' '}
                    {countEnabledPerms(inv.permissions)} permissions · Status:{' '}
                    <strong className="uppercase">{inv.status}</strong>
                  </p>
                </div>

                {inv.status === 'pending' && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleCopyInviteLink(inv.id)}
                      className="inline-flex min-h-[36px] items-center gap-1 rounded-md border border-slate-300 bg-white px-3 py-1 font-sans text-xs font-semibold text-[#0B162C]"
                    >
                      <Copy className="h-3.5 w-3.5" />
                      <span>{copiedId === inv.id ? 'Copied' : 'Copy Invite Link'}</span>
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={async () => {
                        setBusy(true);
                        try {
                          if (!(await requireVerifiedOwnerSession())) return;
                          await revokeAdminInvitation({
                            actorUid,
                            actorEmail,
                            actorRole,
                            invite: inv,
                          });
                          setFeedback(`Revoked invitation for ${inv.invitedEmail}.`);
                          await onRefresh();
                        } finally {
                          setBusy(false);
                        }
                      }}
                      className="min-h-[36px] rounded-md border border-red-200 bg-white px-3 py-1 font-sans text-xs font-semibold text-red-700 hover:bg-red-50"
                    >
                      Revoke
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 5. Custom Role Templates (Super Admin Only) */}
      {isSuperAdmin && (
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
            <div>
              <p className="font-sans text-xs font-semibold tracking-wider text-[#9A7220] uppercase">
                Reusable Role Blueprints
              </p>
              <h3 className="type-card-title uppercase text-[#0B162C]">
                Custom Permission Role Templates ({customRoles.length})
              </h3>
            </div>
            <div className="flex flex-wrap gap-2">
              {PRESET_CUSTOM_ROLES.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    setEditingCustomRoleId(null);
                    setCustomRoleName(preset.name);
                    setCustomRoleDesc(preset.description);
                    setCustomRolePerms({ ...preset.permissions });
                  }}
                  className="min-h-[36px] rounded-md border border-[#C89B3C]/60 bg-[#C89B3C]/10 px-2.5 py-1 font-sans text-xs font-semibold text-[#0B162C]"
                >
                  Load {preset.name}
                </button>
              ))}
            </div>
          </div>

          <form onSubmit={handleSaveCustomRole} className="mt-5 space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block font-sans text-xs font-semibold text-slate-700">
                  Role Template Name *
                </label>
                <input
                  type="text"
                  required
                  value={customRoleName}
                  onChange={(e) => setCustomRoleName(e.target.value)}
                  placeholder="e.g. Media Manager"
                  className="mt-1 min-h-[42px] w-full rounded-lg border border-slate-300 px-3 py-1.5 font-sans text-sm"
                />
              </div>
              <div>
                <label className="block font-sans text-xs font-semibold text-slate-700">
                  Description
                </label>
                <input
                  type="text"
                  value={customRoleDesc}
                  onChange={(e) => setCustomRoleDesc(e.target.value)}
                  placeholder="Scope of responsibilities"
                  className="mt-1 min-h-[42px] w-full rounded-lg border border-slate-300 px-3 py-1.5 font-sans text-sm"
                />
              </div>
            </div>

            <div className="grid gap-2 sm:grid-cols-3">
              {PERMISSION_DEFINITIONS.map((perm) => (
                <label
                  key={perm.key}
                  className="flex items-center gap-2 rounded-lg border border-slate-200 bg-[#F8FAFC] px-3 py-2 font-sans text-xs"
                >
                  <input
                    type="checkbox"
                    checked={customRolePerms[perm.key]}
                    onChange={(e) =>
                      setCustomRolePerms((prev) => ({ ...prev, [perm.key]: e.target.checked }))
                    }
                    className="h-4 w-4 rounded border-slate-300 text-[#0B162C]"
                  />
                  <span className="font-medium text-[#0B162C]">{perm.label}</span>
                </label>
              ))}
            </div>

            <button
              type="submit"
              disabled={busy}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#0B162C] px-4 py-2 font-sans text-sm font-semibold text-white"
            >
              <ShieldAlert className="h-4 w-4 text-[#C89B3C]" aria-hidden="true" />
              <span>
                {editingCustomRoleId ? 'Update Custom Role Template' : 'Save Custom Role Template'}
              </span>
            </button>
          </form>

          {customRoles.length > 0 && (
            <div className="mt-5 grid gap-3 border-t border-slate-200 pt-4 sm:grid-cols-2">
              {customRoles.map((cr) => (
                <div
                  key={cr.id}
                  className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 bg-[#F8FAFC] p-3"
                >
                  <div>
                    <p className="font-sans text-sm font-bold text-[#0B162C]">{cr.name}</p>
                    <p className="font-sans text-xs text-slate-600">
                      {countEnabledPerms(cr.permissions)} permissions enabled
                      {cr.description ? ` · ${cr.description}` : ''}
                    </p>
                  </div>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingCustomRoleId(cr.id);
                        setCustomRoleName(cr.name);
                        setCustomRoleDesc(cr.description || '');
                        setCustomRolePerms({ ...cr.permissions });
                      }}
                      className="rounded border border-slate-300 bg-white px-2.5 py-1 font-sans text-xs font-semibold text-[#0B162C]"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        setBusy(true);
                        try {
                          await deleteCustomRole(actorUid, actorEmail, cr.id, cr.name);
                          await onRefresh();
                        } finally {
                          setBusy(false);
                        }
                      }}
                      aria-label={`Delete ${cr.name}`}
                      className="rounded border border-red-200 bg-white p-1.5 text-red-700 hover:bg-red-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Per-Admin Activity Modal */}
      {activityTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B162C]/70 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-3 border-b border-slate-200 pb-3">
              <div>
                <p className="font-sans text-xs font-semibold text-[#9A7220] uppercase">
                  Administrator Activity Log
                </p>
                <h3 className="type-card-title uppercase text-[#0B162C]">
                  {activityTarget.displayName} ({activityTarget.email})
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActivityTarget(null)}
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {targetActivityLogs.length === 0 ? (
              <p className="py-8 text-center font-sans text-sm text-slate-600">
                No recorded actions by this administrator yet.
              </p>
            ) : (
              <div className="mt-4 space-y-2">
                {targetActivityLogs.map((log) => (
                  <div
                    key={log.id}
                    className="rounded-lg border border-slate-200 bg-[#F8FAFC] p-3 font-sans text-xs"
                  >
                    <div className="flex flex-wrap justify-between gap-2">
                      <span className="font-bold text-[#0B162C] uppercase">{log.action}</span>
                      <span className="text-slate-500">
                        {new Date(log.timestamp).toLocaleString()}
                      </span>
                    </div>
                    <p className="mt-1 text-slate-700">{log.summary}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
