import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  Award,
  Bell,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  Crown,
  Database,
  Eye,
  HardDrive,
  History,
  Image as ImageIcon,
  Inbox,
  KeyRound,
  Layout,
  LayoutDashboard,
  LogIn,
  LogOut,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  Users,
} from 'lucide-react';
import { ClubCrest } from '@/src/components/common/ClubCrest';
import { PageMeta } from '@/src/components/common/PageMeta';
import { AdminRoleProfile, useAuth } from '@/src/contexts/AuthContext';
import { useClubBranding } from '@/src/contexts/ClubBrandingContext';
import {
  StorageDiagnosticResult,
  testConnection,
  testStorageConnection,
} from '@/src/lib/firebase';
import {
  AuditLogRecord,
  CalendarEventRecord,
  ClubSettingsRecord,
  CoachStaffRecord,
  ContactSubmissionRecord,
  FixtureRecord,
  HallOfFameEntry,
  HistoryMilestoneRecord,
  INITIAL_2026_TROPHIES,
  LineupRecord,
  MediaAsset,
  NewsArticleRecord,
  PlayerRecord,
  SeasonArchiveRecord,
  TrophyRecord,
} from '@/src/types/club';
import {
  AdminInvitationRecord,
  ChangeRequestRecord,
  CustomRoleRecord,
  PERMISSION_DEFINITIONS,
  ROLE_DISPLAY_LABELS,
  SecurityEventRecord,
} from '@/src/types/rbac';
import { fetchAuditLogs } from '@/src/services/auditService';
import { DEFAULT_CLUB_SETTINGS, fetchClubSettings } from '@/src/services/clubSettingsService';
import {
  ensureOfficialHeroRegistered,
  ensureOfficialLogoRegistered,
  ensureOfficialSecondTrophyRegistered,
  fetchAllMediaAdmin,
} from '@/src/services/mediaService';
import {
  fetchAdminCoaches,
  fetchAdminFixtures,
  fetchAdminHallOfFame,
  fetchAdminHistoryMilestones,
  fetchAdminLineups,
  fetchAdminNews,
  fetchAdminPlayers,
  fetchAdminSeasonArchives,
  fetchAdminTrophies,
  fetchContactSubmissionsAdmin,
} from '@/src/services/contentService';
import { fetchAdminCalendarEvents } from '@/src/services/calendarService';
import { computeActiveReminders, getTodayDateKeyEAT } from '@/src/utils/calendarUtils';
import {
  fetchAllAdminInvitations,
  fetchAllAdminRoles,
  fetchChangeRequests,
  fetchCustomRoles,
  fetchInviteById,
  fetchSecurityEvents,
} from '@/src/services/rbacService';
import { MediaManagerPanel } from '@/src/components/admin/MediaManagerPanel';
import { ClubSettingsAndTrophiesPanel } from '@/src/components/admin/ClubSettingsAndTrophiesPanel';
import { SquadAndLineupsPanel } from '@/src/components/admin/SquadAndLineupsPanel';
import { HeritageAndMatchesPanel } from '@/src/components/admin/HeritageAndMatchesPanel';
import { CalendarManagerPanel } from '@/src/components/admin/CalendarManagerPanel';
import { GovernanceAndInboxPanel } from '@/src/components/admin/GovernanceAndInboxPanel';
import { InterfaceEditorPanel } from '@/src/components/admin/InterfaceEditorPanel';
import { ApprovalsPanel } from '@/src/components/admin/ApprovalsPanel';
import { OwnerAndAdminManagementPanel } from '@/src/components/admin/OwnerAndAdminManagementPanel';
import { SecurityAndBackupsPanel } from '@/src/components/admin/SecurityAndBackupsPanel';

type AdminTab =
  | 'overview'
  | 'calendar'
  | 'media'
  | 'identity'
  | 'squad'
  | 'heritage'
  | 'interface'
  | 'approvals'
  | 'admins'
  | 'security'
  | 'governance';

export default function AdminPortalPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const inviteIdParam = searchParams.get('invite')?.trim() || '';

  const {
    user,
    adminProfile,
    ownership,
    ownershipStatus,
    serverSetupState,
    role,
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
    claimInitialOwnership,
    lockExistingOwnership,
    acceptInvitation,
    ensureRecentOwnerReauth,
    forceOwnerReauthPopup,
  } = useAuth();

  const { refreshBranding, isPreviewingDraft, exitDraftPreview } = useClubBranding();

  const [dbStatus, setDbStatus] = useState<'checking' | 'connected' | 'error'>('checking');
  const [dbError, setDbError] = useState<string | null>(null);
  const [storageDiag, setStorageDiag] = useState<StorageDiagnosticResult | null>(null);
  const [checkingStorage, setCheckingStorage] = useState(false);
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [loadingData, setLoadingData] = useState(false);
  const [dataError, setDataError] = useState<string | null>(null);

  // Initial owner claim / invite state
  const [setupCode, setSetupCode] = useState('');
  const [claimingOwner, setClaimingOwner] = useState(false);
  const [ownerClaimMsg, setOwnerClaimMsg] = useState<string | null>(null);
  const [linkedInvite, setLinkedInvite] = useState<AdminInvitationRecord | null>(null);
  const [inviteStatusMsg, setInviteStatusMsg] = useState<string | null>(null);
  const [acceptingInvite, setAcceptingInvite] = useState(false);

  // Loaded workspace datasets
  const [settings, setSettings] = useState<ClubSettingsRecord>(DEFAULT_CLUB_SETTINGS);
  const [draftSettings, setDraftSettings] = useState<ClubSettingsRecord>(DEFAULT_CLUB_SETTINGS);
  const [mediaList, setMediaList] = useState<MediaAsset[]>([]);
  const [trophies, setTrophies] = useState<TrophyRecord[]>([]);
  const [players, setPlayers] = useState<PlayerRecord[]>([]);
  const [coaches, setCoaches] = useState<CoachStaffRecord[]>([]);
  const [lineups, setLineups] = useState<LineupRecord[]>([]);
  const [hallOfFame, setHallOfFame] = useState<HallOfFameEntry[]>([]);
  const [history, setHistory] = useState<HistoryMilestoneRecord[]>([]);
  const [seasonArchives, setSeasonArchives] = useState<SeasonArchiveRecord[]>([]);
  const [fixtures, setFixtures] = useState<FixtureRecord[]>([]);
  const [news, setNews] = useState<NewsArticleRecord[]>([]);
  const [calendarEvents, setCalendarEvents] = useState<CalendarEventRecord[]>([]);
  const [submissions, setSubmissions] = useState<ContactSubmissionRecord[]>([]);
  const [roles, setRoles] = useState<AdminRoleProfile[]>([]);
  const [invitations, setInvitations] = useState<AdminInvitationRecord[]>([]);
  const [customRoles, setCustomRoles] = useState<CustomRoleRecord[]>([]);
  const [changeRequests, setChangeRequests] = useState<ChangeRequestRecord[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogRecord[]>([]);
  const [securityEvents, setSecurityEvents] = useState<SecurityEventRecord[]>([]);

  useEffect(() => {
    let active = true;
    testConnection().then((result) => {
      if (!active) return;
      if (result.ok) {
        setDbStatus('connected');
      } else {
        setDbStatus('error');
        setDbError(result.error || 'Firestore connection failed.');
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const runStorageCheck = useCallback(async () => {
    setCheckingStorage(true);
    try {
      const diag = await testStorageConnection();
      setStorageDiag(diag);
    } finally {
      setCheckingStorage(false);
    }
  }, []);

  useEffect(() => {
    if (!authReady) return;
    if (!user || !adminProfile) {
      setStorageDiag(null);
      return;
    }
    void runStorageCheck();
  }, [authReady, user, adminProfile, runStorageCheck]);

  useEffect(() => {
    let active = true;
    if (!inviteIdParam || !user) {
      setLinkedInvite(null);
      return;
    }
    fetchInviteById(inviteIdParam).then((inv) => {
      if (!active) return;
      setLinkedInvite(inv);
    });
    return () => {
      active = false;
    };
  }, [inviteIdParam, user]);

  const canApprove = isSuperAdmin || canPublish || hasPermission('approveChanges');
  const canViewAllAudit = isSuperAdmin || hasPermission('viewAuditLogs');
  const canManageInbox = isSuperAdmin || hasPermission('manageCommunity') || canApprove;
  const canAccessCalendar =
    isSuperAdmin ||
    canApprove ||
    hasPermission('manageCalendar') ||
    hasPermission('manageFixtures') ||
    hasPermission('managePlayers') ||
    hasPermission('editHistory') ||
    hasPermission('manageMedia') ||
    hasPermission('publishNews');
  const canAccessInterface =
    hasPermission('editHomepage') ||
    hasPermission('changeAppearance') ||
    hasPermission('manageBranding') ||
    hasPermission('managePages');

  const loadWorkspaceData = useCallback(async () => {
    if (!adminProfile) return;
    setLoadingData(true);
    setDataError(null);
    try {
      const uid = adminProfile.uid;
      const canRestore = hasPermission('restoreArchived');

      const [
        loadedMainSettings,
        loadedDraftSettings,
        loadedMedia,
        loadedTrophies,
        loadedPlayers,
        loadedCoaches,
        loadedLineups,
        loadedLegends,
        loadedHistory,
        loadedSeasonArchives,
        loadedFixtures,
        loadedNews,
        loadedCalendarEvents,
        loadedInbox,
        loadedRoles,
        loadedInvites,
        loadedCustomRoles,
        loadedChangeRequests,
        loadedLogs,
        loadedSecurityEvents,
      ] = await Promise.all([
        fetchClubSettings('main'),
        fetchClubSettings('draft'),
        fetchAllMediaAdmin(uid, canApprove || hasPermission('manageMedia') || canRestore),
        fetchAdminTrophies(uid, canApprove || hasPermission('manageTrophies') || canRestore),
        fetchAdminPlayers(uid, canApprove || hasPermission('managePlayers') || canRestore),
        fetchAdminCoaches(uid, canApprove || hasPermission('managePlayers') || canRestore),
        fetchAdminLineups(uid, canApprove || hasPermission('manageLineups') || canRestore),
        fetchAdminHallOfFame(uid, canApprove || hasPermission('manageLegends') || canRestore),
        fetchAdminHistoryMilestones(uid, canApprove || hasPermission('editHistory') || canRestore),
        fetchAdminSeasonArchives(uid, canApprove || hasPermission('editHistory') || canRestore),
        fetchAdminFixtures(uid, canApprove || hasPermission('manageFixtures') || canRestore),
        fetchAdminNews(
          uid,
          canApprove || hasPermission('publishNews') || hasPermission('managePages') || canRestore,
        ),
        fetchAdminCalendarEvents(),
        fetchContactSubmissionsAdmin(canManageInbox),
        canManageRoles ? fetchAllAdminRoles() : Promise.resolve([]),
        canManageRoles ? fetchAllAdminInvitations() : Promise.resolve([]),
        fetchCustomRoles().catch(() => []),
        canApprove || canEditContent
          ? fetchChangeRequests(uid, canApprove)
          : Promise.resolve([]),
        fetchAuditLogs(uid, canViewAllAudit),
        isSuperAdmin ? fetchSecurityEvents() : Promise.resolve([]),
      ]);

      let finalMainSettings = loadedMainSettings;
      let finalDraftSettings = loadedDraftSettings;
      let finalMedia = loadedMedia;
      let finalTrophies = loadedTrophies;

      const allowLogoRegistration =
        canApprove || hasPermission('manageBranding');
      const canManageTrophySync = canApprove || hasPermission('manageTrophies');
      if (allowLogoRegistration || canManageTrophySync) {
        const canManageBrandSlots = isSuperAdmin || hasPermission('manageBranding') || canApprove;
        const [logoRegistered, heroRegistered, trophyRegistered] = await Promise.all([
          allowLogoRegistration
            ? ensureOfficialLogoRegistered(
                uid,
                adminProfile.email,
                loadedMedia,
                loadedMainSettings,
                canApprove,
                canManageBrandSlots,
              ).catch(() => false)
            : Promise.resolve(false),
          allowLogoRegistration
            ? ensureOfficialHeroRegistered(
                uid,
                adminProfile.email,
                loadedMedia,
                loadedMainSettings,
                canApprove,
                canManageBrandSlots,
              ).catch(() => false)
            : Promise.resolve(false),
          canManageTrophySync
            ? ensureOfficialSecondTrophyRegistered(
                uid,
                adminProfile.email,
                loadedMedia,
                canApprove,
              ).catch(() => false)
            : Promise.resolve(false),
        ]);

        if (logoRegistered || heroRegistered || trophyRegistered) {
          const [refreshedMain, refreshedDraft, refreshedMedia, refreshedTrophies] =
            await Promise.all([
              fetchClubSettings('main'),
              fetchClubSettings('draft'),
              fetchAllMediaAdmin(uid, canApprove || hasPermission('manageMedia') || canRestore),
              trophyRegistered
                ? fetchAdminTrophies(uid, canApprove || hasPermission('manageTrophies') || canRestore)
                : Promise.resolve(loadedTrophies),
            ]);
          finalMainSettings = refreshedMain;
          finalDraftSettings = refreshedDraft;
          finalMedia = refreshedMedia;
          finalTrophies = refreshedTrophies;
        }
      }

      setSettings(finalMainSettings);
      setDraftSettings(finalDraftSettings);
      setMediaList(finalMedia);
      setTrophies(finalTrophies);
      setPlayers(loadedPlayers);
      setCoaches(loadedCoaches);
      setLineups(loadedLineups);
      setHallOfFame(loadedLegends);
      setHistory(loadedHistory);
      setSeasonArchives(loadedSeasonArchives);
      setFixtures(loadedFixtures);
      setNews(loadedNews);
      setCalendarEvents(loadedCalendarEvents);
      setSubmissions(loadedInbox);
      setRoles(loadedRoles);
      setInvitations(loadedInvites);
      setCustomRoles(loadedCustomRoles);
      setChangeRequests(loadedChangeRequests);
      setAuditLogs(loadedLogs);
      setSecurityEvents(loadedSecurityEvents);
      await refreshBranding();
    } catch (err) {
      setDataError(err instanceof Error ? err.message : 'Unable to load workspace records.');
    } finally {
      setLoadingData(false);
    }
  }, [
    adminProfile,
    canApprove,
    canEditContent,
    canManageInbox,
    canManageRoles,
    canViewAllAudit,
    hasPermission,
    isSuperAdmin,
    refreshBranding,
  ]);

  useEffect(() => {
    if (adminProfile) {
      void loadWorkspaceData();
    }
  }, [adminProfile, loadWorkspaceData]);

  const pendingApprovalsCount = useMemo(() => {
    const reqCount = changeRequests.filter(
      (r) => r.status === 'pending_review' || r.status === 'under_review',
    ).length;
    const contentCount = [
      ...mediaList,
      ...trophies,
      ...players,
      ...coaches,
      ...seasonArchives,
      ...calendarEvents,
      ...lineups,
      ...hallOfFame,
      ...history,
      ...fixtures,
      ...news,
    ].filter((item) => item.status === 'pending_review' || item.status === 'under_review').length;
    return reqCount + contentCount;
  }, [
    changeRequests,
    mediaList,
    trophies,
    players,
    coaches,
    seasonArchives,
    calendarEvents,
    lineups,
    hallOfFame,
    history,
    fixtures,
    news,
  ]);

  const todayKeyEAT = getTodayDateKeyEAT();
  const activeReminders = useMemo(
    () => computeActiveReminders(calendarEvents, fixtures, settings.calendarSettings),
    [calendarEvents, fixtures, settings.calendarSettings],
  );
  const latestMediaUploads = useMemo(
    () =>
      mediaList
        .filter((m) => m.status !== 'archived')
        .slice()
        .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''))
        .slice(0, 4),
    [mediaList],
  );

  const navTabs = useMemo(() => {
    const list: { id: AdminTab; label: string; Icon: typeof LayoutDashboard }[] = [
      { id: 'overview', label: 'Overview', Icon: LayoutDashboard },
    ];

    if (canAccessCalendar) {
      const activeCalendarCount = calendarEvents.filter(
        (e) => e.status !== 'archived' && !e.isCancelled,
      ).length;
      list.push({ id: 'calendar', label: `Calendar (${activeCalendarCount})`, Icon: Calendar });
    }
    if (hasPermission('manageMedia')) {
      list.push({ id: 'media', label: `Media (${mediaList.length})`, Icon: ImageIcon });
    }
    if (hasPermission('manageBranding') || hasPermission('manageTrophies')) {
      list.push({ id: 'identity', label: 'Identity & Trophies', Icon: Award });
    }
    if (hasPermission('managePlayers') || hasPermission('manageLineups')) {
      list.push({ id: 'squad', label: 'Squad & Lineups', Icon: Users });
    }
    if (
      hasPermission('editHistory') ||
      hasPermission('manageLegends') ||
      hasPermission('manageFixtures') ||
      hasPermission('publishNews') ||
      hasPermission('managePages')
    ) {
      list.push({ id: 'heritage', label: 'Heritage, Matches & News', Icon: History });
    }
    if (canAccessInterface) {
      list.push({ id: 'interface', label: 'Website Interface', Icon: Layout });
    }
    if (canApprove || canEditContent) {
      list.push({
        id: 'approvals',
        label: `Approvals${pendingApprovalsCount ? ` (${pendingApprovalsCount})` : ''}`,
        Icon: ClipboardCheck,
      });
    }
    if (canManageRoles) {
      list.push({ id: 'admins', label: 'Owner & Admins', Icon: Crown });
    }
    if (
      isSuperAdmin ||
      hasPermission('viewAuditLogs') ||
      hasPermission('exportData') ||
      hasPermission('restoreArchived')
    ) {
      list.push({ id: 'security', label: 'Security & Backups', Icon: ShieldCheck });
    }
    if (canManageInbox) {
      list.push({ id: 'governance', label: 'Inbox & Consent', Icon: Inbox });
    }

    return list;
  }, [
    canAccessCalendar,
    calendarEvents,
    hasPermission,
    mediaList.length,
    canAccessInterface,
    canApprove,
    canEditContent,
    pendingApprovalsCount,
    canManageRoles,
    isSuperAdmin,
    canManageInbox,
  ]);

  useEffect(() => {
    if (!navTabs.some((t) => t.id === activeTab)) {
      setActiveTab('overview');
    }
  }, [navTabs, activeTab]);

  const activePermissionSummary = useMemo(() => {
    if (!adminProfile) return [];
    return PERMISSION_DEFINITIONS.filter((def) => hasPermission(def.key));
  }, [adminProfile, hasPermission]);

  const actionableInvite = useMemo(() => {
    if (
      linkedInvite &&
      linkedInvite.status === 'pending' &&
      user?.email &&
      linkedInvite.invitedEmailLower === user.email.toLowerCase()
    ) {
      return linkedInvite;
    }
    return pendingInvitations[0] || null;
  }, [linkedInvite, pendingInvitations, user]);

  const handleClaimOwnership = async (e: React.FormEvent) => {
    e.preventDefault();
    setClaimingOwner(true);
    setOwnerClaimMsg(null);
    setDataError(null);
    try {
      await claimInitialOwnership(setupCode);
      setOwnerClaimMsg(
        'Permanent Super Administrator & Platform Ownership locked to your Google account.',
      );
      setSetupCode('');
    } catch (err) {
      setDataError(err instanceof Error ? err.message : 'Unable to establish platform ownership.');
    } finally {
      setClaimingOwner(false);
    }
  };

  const handleAcceptInvite = async (invite: AdminInvitationRecord) => {
    setAcceptingInvite(true);
    setInviteStatusMsg(null);
    setDataError(null);
    try {
      await acceptInvitation(invite);
      setInviteStatusMsg(`Invitation accepted. Welcome to WEMA FC Administration (${invite.role}).`);
      if (inviteIdParam) {
        searchParams.delete('invite');
        setSearchParams(searchParams, { replace: true });
      }
    } catch (err) {
      setDataError(err instanceof Error ? err.message : 'Unable to accept invitation.');
    } finally {
      setAcceptingInvite(false);
    }
  };

  const newRequestsCount = submissions.filter((s) => s.status === 'new').length;
  const roleLabel =
    adminProfile?.role === 'custom' && adminProfile.customRoleName
      ? `${adminProfile.customRoleName} (Custom Role)`
      : role
        ? ROLE_DISPLAY_LABELS[role]
        : '';

  return (
    <>
      <PageMeta
        title="Club Admin Portal"
        description="Protected WEMA FC administrator portal for official photography, squad profiles, trophies, interface layout, and role-based governance."
      />

      <section className="border-b border-[#1E3256] bg-[#0B162C] py-10 text-white sm:py-12">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <Link
            to="/"
            className="inline-flex min-h-[44px] items-center gap-2 font-sans text-xs font-semibold text-[#C89B3C] transition-colors hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back to Public Website</span>
          </Link>

          <div className="mt-3 flex items-center gap-4 sm:gap-5">
            <ClubCrest size={56} />
            <div>
              <p className="font-sans text-xs font-semibold tracking-wider text-[#C89B3C] uppercase">
                Permanent Ownership &amp; Role-Based Administration
              </p>
              <h1 className="type-page-title mt-1 uppercase tracking-tight text-white">
                WEMA FC Admin Portal
              </h1>
            </div>
          </div>
          <p className="mt-3 max-w-2xl font-sans text-sm leading-relaxed text-slate-300 sm:text-base">
            Secure club governance for authentic WEMA FC photography, squad registries, 2026
            trophies, website interface controls, delegated team officials, and audit telemetry.
          </p>
        </div>
      </section>

      <section className="bg-[#F8FAFC] py-8 sm:py-12">
        <div className="mx-auto max-w-6xl space-y-6 px-4 sm:px-6 lg:px-8">
          {/* Active Draft Preview Banner */}
          {isPreviewingDraft && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#C89B3C] bg-[#0B162C] p-4 text-white">
              <div className="flex items-center gap-2 font-sans text-xs font-semibold sm:text-sm">
                <Eye className="h-4 w-4 text-[#C89B3C]" aria-hidden="true" />
                <span>
                  Draft Preview Mode is enabled for your session. Open the public homepage to review
                  unpublished layout edits.
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                <Link
                  to="/?previewDraft=1"
                  className="rounded-lg bg-[#C89B3C] px-3 py-1.5 font-sans text-xs font-bold text-[#0B162C]"
                >
                  Open Live Draft Preview
                </Link>
                <button
                  type="button"
                  onClick={exitDraftPreview}
                  className="rounded-lg border border-white/30 px-3 py-1.5 font-sans text-xs font-semibold text-white"
                >
                  Exit Preview
                </button>
              </div>
            </div>
          )}

          {/* Firebase Connection Status (Firestore & Storage) */}
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#0B162C] text-[#C89B3C]">
                  <Database className="h-5 w-5" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="font-sans text-sm font-bold text-[#0B162C] uppercase">
                    Firebase Connection &amp; RBAC Security Status
                  </h2>
                  <p className="font-sans text-xs text-slate-600 sm:text-sm">
                    {dbStatus === 'checking' && 'Verifying live connection to Cloud Firestore...'}
                    {dbStatus === 'connected' &&
                      'Connected to Cloud Firestore with default-deny RBAC rules and permanent ownership protections.'}
                    {dbStatus === 'error' && `Firestore connection error: ${dbError}`}
                  </p>
                </div>
              </div>

              {adminProfile && (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void runStorageCheck()}
                    disabled={checkingStorage}
                    className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-slate-300 px-3 py-1.5 font-sans text-xs font-semibold text-[#0B162C] hover:border-[#0B162C]"
                  >
                    <HardDrive className="h-3.5 w-3.5 text-[#9A7220]" aria-hidden="true" />
                    <span>{checkingStorage ? 'Checking Storage...' : 'Verify Storage Bucket'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      void loadWorkspaceData();
                      void runStorageCheck();
                    }}
                    disabled={loadingData}
                    className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-slate-300 px-3 py-1.5 font-sans text-xs font-semibold text-[#0B162C] hover:border-[#0B162C]"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${loadingData ? 'animate-spin' : ''}`} />
                    <span>Refresh Workspace</span>
                  </button>
                </div>
              )}
            </div>

            {adminProfile && (
              <div
                className={`mt-4 flex items-start gap-3 rounded-lg border p-3.5 font-sans text-xs leading-relaxed ${
                  storageDiag?.status === 'ready'
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                    : storageDiag?.status === 'bucket_not_enabled' ||
                        storageDiag?.status === 'rules_blocked' ||
                        storageDiag?.status === 'error' ||
                        storageDiag?.status === 'not_configured'
                      ? 'border-amber-200 bg-amber-50 text-amber-900'
                      : 'border-slate-200 bg-[#F8FAFC] text-slate-700'
                }`}
              >
                <HardDrive className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <div>
                  <p className="font-semibold">
                    Firebase Storage Media Bucket:{' '}
                    {checkingStorage
                      ? 'Checking bucket readiness...'
                      : storageDiag?.status === 'ready'
                        ? 'Ready for Image Uploads'
                        : storageDiag?.status === 'bucket_not_enabled'
                          ? 'Activation Needed in Firebase Console'
                          : storageDiag?.status === 'rules_blocked'
                            ? 'Storage Rules Need Publishing'
                            : storageDiag?.message || 'Pending check'}
                  </p>
                  {storageDiag && !checkingStorage && (
                    <p className="mt-0.5">{storageDiag.message}</p>
                  )}
                  {storageDiag?.guidance && !checkingStorage && (
                    <p className="mt-1 font-medium">{storageDiag.guidance}</p>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Authentication & Ownership / Invitation Gate */}
          <div className="rounded-xl border border-slate-200 bg-white p-6">
            {!authReady || roleLoading ? (
              <p className="font-sans text-sm text-slate-600">
                Verifying Google identity and administrator permissions...
              </p>
            ) : !user ? (
              <div className="space-y-4">
                <div className="flex items-center gap-4">
                  <ClubCrest size={52} />
                  <div>
                    <div className="flex items-center gap-2 font-sans text-xs font-semibold text-[#9A7220]">
                      <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                      <span>Google Authentication Required</span>
                    </div>
                    <h2 className="type-card-title mt-0.5 uppercase text-[#0B162C]">
                      Administrator Sign-In
                    </h2>
                  </div>
                </div>
                <p className="max-w-xl font-sans text-sm leading-relaxed text-slate-600 sm:text-base">
                  {inviteIdParam
                    ? 'Sign in with the Google account matching your WEMA FC administrator invitation to review and activate your role.'
                    : 'Sign in with your authorized WEMA FC Google account. Ordinary visitors and unregistered Google accounts are never granted administrative permissions.'}
                </p>
                <button
                  type="button"
                  onClick={signInWithGoogle}
                  className="inline-flex min-h-[46px] items-center gap-2 rounded-lg bg-[#0B162C] px-5 py-2.5 font-sans text-sm font-semibold text-white transition-all duration-150 hover:bg-[#132240] active:scale-[0.98]"
                >
                  <LogIn className="h-4 w-4 text-[#C89B3C]" aria-hidden="true" />
                  <span>Sign in with Google</span>
                </button>
              </div>
            ) : adminProfile ? (
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <ClubCrest size={48} />
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 font-sans text-xs font-semibold text-emerald-700">
                      {isOwner ? (
                        <Crown className="h-4 w-4 text-[#C89B3C]" aria-hidden="true" />
                      ) : (
                        <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                      )}
                      <span>
                        Verified Session · {roleLabel}
                        {isOwner ? ' · Permanent Platform Owner' : ''}
                      </span>
                    </div>
                    <h2 className="type-card-title uppercase text-[#0B162C]">
                      Welcome, {adminProfile.displayName}
                    </h2>
                    <p className="font-sans text-xs text-slate-600">
                      {adminProfile.email} · {activePermissionSummary.length} active permissions
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={signOutAdmin}
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-slate-300 px-4 py-2 font-sans text-sm font-semibold text-[#0B162C] transition-colors hover:border-[#0B162C]"
                >
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Sign Out</span>
                </button>
              </div>
            ) : isSuspended || isRevoked ? (
              <div className="space-y-4">
                <div className="flex items-center gap-2 font-sans text-xs font-semibold text-red-700">
                  <ShieldAlert className="h-4 w-4" aria-hidden="true" />
                  <span>{isRevoked ? 'Access Permanently Revoked' : 'Account Suspended'}</span>
                </div>
                <h2 className="type-card-title uppercase text-[#0B162C]">
                  {isRevoked
                    ? 'Administrator Access Revoked'
                    : 'Administrator Account Temporarily Suspended'}
                </h2>
                <p className="font-sans text-sm leading-relaxed text-slate-600 sm:text-base">
                  Signed in as <strong>{user.email}</strong>.{' '}
                  {isRevoked
                    ? 'Your delegated administrator privileges have been revoked by WEMA FC leadership. You cannot access protected administration tools.'
                    : 'Your administrator access is currently suspended by WEMA FC leadership. Contact the Platform Owner if reactivation is required.'}
                </p>
                <button
                  type="button"
                  onClick={signOutAdmin}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-slate-300 px-4 py-2 font-sans text-sm font-semibold text-[#0B162C]"
                >
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Sign Out</span>
                </button>
              </div>
            ) : actionableInvite ? (
              <div className="space-y-4">
                <div className="flex items-center gap-2 font-sans text-xs font-semibold text-emerald-700">
                  <UserCheck className="h-4 w-4" aria-hidden="true" />
                  <span>Official Club Administrator Invitation Ready</span>
                </div>
                <h2 className="type-card-title uppercase text-[#0B162C]">
                  Accept Delegated Role: {actionableInvite.displayName}
                </h2>
                <p className="font-sans text-sm leading-relaxed text-slate-600">
                  You were invited by <strong>{actionableInvite.invitedByEmail}</strong> as{' '}
                  <strong>
                    {actionableInvite.role === 'custom' && actionableInvite.customRoleName
                      ? actionableInvite.customRoleName
                      : ROLE_DISPLAY_LABELS[actionableInvite.role]}
                  </strong>{' '}
                  for <strong>{actionableInvite.invitedEmail}</strong>.
                </p>
                {actionableInvite.notes && (
                  <p className="rounded-lg border border-slate-200 bg-[#F8FAFC] p-3 font-sans text-xs text-slate-700">
                    <strong>Notes:</strong> {actionableInvite.notes}
                  </p>
                )}
                <div className="flex flex-wrap gap-3">
                  <button
                    type="button"
                    disabled={acceptingInvite}
                    onClick={() => void handleAcceptInvite(actionableInvite)}
                    className="inline-flex min-h-[46px] items-center gap-2 rounded-lg bg-[#0B162C] px-5 py-2.5 font-sans text-sm font-semibold text-white hover:bg-[#132240] disabled:opacity-60"
                  >
                    <CheckCircle2 className="h-4 w-4 text-[#C89B3C]" aria-hidden="true" />
                    <span>
                      {acceptingInvite
                        ? 'Activating Administrator Role...'
                        : 'Accept Invitation & Enter Portal'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={signOutAdmin}
                    className="inline-flex min-h-[46px] items-center gap-2 rounded-lg border border-slate-300 px-4 py-2 font-sans text-sm font-semibold text-[#0B162C]"
                  >
                    <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Switch Account</span>
                  </button>
                </div>
              </div>
            ) : ownerSetupRequired ? (
              <form onSubmit={handleClaimOwnership} className="space-y-4">
                <div className="flex items-center gap-2 font-sans text-xs font-semibold text-[#9A7220]">
                  <Crown className="h-4 w-4" aria-hidden="true" />
                  <span>Controlled Initial Platform Owner Setup</span>
                </div>
                <h2 className="type-card-title uppercase text-[#0B162C]">
                  Claim Permanent WEMA FC Platform Ownership
                </h2>
                <p className="max-w-2xl font-sans text-sm leading-relaxed text-slate-600">
                  No permanent owner anchor exists yet in <code className="font-semibold">platformOwnership/owner</code>.
                  Completing this one-time setup permanently binds <strong>{user.email}</strong> as
                  the immutable <strong>Super Administrator / Platform Owner</strong>. No credentials
                  are hardcoded anywhere in source code.
                </p>
                {linkedInvite &&
                  user.email &&
                  linkedInvite.invitedEmailLower !== user.email.toLowerCase() && (
                    <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 font-sans text-xs text-amber-900">
                      Note: The invitation link in the URL was issued to{' '}
                      <strong>{linkedInvite.invitedEmail}</strong>, not <strong>{user.email}</strong>.
                    </div>
                  )}
                <div className="max-w-md space-y-2">
                  <label className="block font-sans text-xs font-semibold text-slate-700">
                    {serverSetupState.setupCodeConfigured
                      ? 'Server Owner Setup Code (OWNER_SETUP_CODE) *'
                      : 'Create Owner Bootstrap Passcode (min 8 characters) *'}
                  </label>
                  <div className="flex items-center gap-2">
                    <KeyRound className="h-4 w-4 shrink-0 text-[#9A7220]" aria-hidden="true" />
                    <input
                      type="password"
                      required
                      minLength={serverSetupState.setupCodeConfigured ? 1 : 8}
                      value={setupCode}
                      onChange={(e) => setSetupCode(e.target.value)}
                      placeholder={
                        serverSetupState.setupCodeConfigured
                          ? 'Enter configured OWNER_SETUP_CODE'
                          : 'Enter at least 8 characters to seal owner setup'
                      }
                      className="min-h-[44px] w-full rounded-lg border border-slate-300 px-3 py-2 font-sans text-sm"
                    />
                  </div>
                </div>
                <div className="flex flex-wrap gap-3">
                  <button
                    type="submit"
                    disabled={claimingOwner}
                    className="inline-flex min-h-[46px] items-center gap-2 rounded-lg bg-[#0B162C] px-5 py-2.5 font-sans text-sm font-semibold text-white hover:bg-[#132240] disabled:opacity-60"
                  >
                    <Crown className="h-4 w-4 text-[#C89B3C]" aria-hidden="true" />
                    <span>
                      {claimingOwner
                        ? 'Locking Platform Ownership...'
                        : 'Establish Permanent Super Admin Ownership'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={signOutAdmin}
                    className="inline-flex min-h-[46px] items-center gap-2 rounded-lg border border-slate-300 px-4 py-2 font-sans text-sm font-semibold text-[#0B162C]"
                  >
                    <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Sign Out</span>
                  </button>
                </div>
              </form>
            ) : (
              <div className="space-y-4">
                <div className="flex items-center gap-2 font-sans text-xs font-semibold text-amber-700">
                  <ShieldAlert className="h-4 w-4" aria-hidden="true" />
                  <span>Access Restricted</span>
                </div>
                <h2 className="type-card-title uppercase text-[#0B162C]">
                  {ownershipStatus === 'restricted'
                    ? 'Platform Ownership Already Established'
                    : 'Account Not Authorized for Administration'}
                </h2>
                <p className="font-sans text-sm leading-relaxed text-slate-600 sm:text-base">
                  Signed in as <strong>{user.email}</strong>.{' '}
                  {ownershipStatus === 'restricted'
                    ? 'WEMA FC platform ownership is already locked and cannot be claimed again. Only the verified Platform Owner or invited administrators may access this portal.'
                    : 'This Google account does not hold an active administrator role, matching pending invitation, or designated platform-owner authorization.'}
                </p>
                {linkedInvite &&
                  user.email &&
                  linkedInvite.invitedEmailLower !== user.email.toLowerCase() && (
                    <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 font-sans text-xs text-amber-900">
                      This invitation link is strictly bound to{' '}
                      <strong>{linkedInvite.invitedEmail}</strong>. Sign out and sign in with that
                      verified Google account to accept it.
                    </p>
                  )}
                <button
                  type="button"
                  onClick={signOutAdmin}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-slate-300 px-4 py-2 font-sans text-sm font-semibold text-[#0B162C] transition-colors hover:border-[#0B162C]"
                >
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Sign Out</span>
                </button>
              </div>
            )}

            {(ownerClaimMsg || inviteStatusMsg) && (
              <div
                role="status"
                className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 p-4 font-sans text-xs leading-relaxed text-emerald-900"
              >
                {ownerClaimMsg || inviteStatusMsg}
              </div>
            )}

            {(authError || dataError) && (
              <div
                role="alert"
                className="mt-4 rounded-lg border border-red-200 bg-red-50 p-4 font-sans text-xs leading-relaxed text-red-800"
              >
                {authError || dataError}
              </div>
            )}
          </div>

          {/* Existing Super Admin Legacy Lock Sync Reminder */}
          {adminProfile && needsOwnershipSync && (
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#C89B3C] bg-[#0B162C] p-5 text-white">
              <div>
                <p className="font-sans text-xs font-semibold text-[#C89B3C] uppercase">
                  One-Time Security Hardening Recommended
                </p>
                <p className="mt-1 font-sans text-sm text-slate-200">
                  Lock your verified Super Administrator account into{' '}
                  <code>/platformOwnership/owner</code> so permanent ownership is anchored immutably
                  in Firestore rules.
                </p>
              </div>
              <button
                type="button"
                onClick={() => void lockExistingOwnership()}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#C89B3C] px-4 py-2 font-sans text-xs font-bold text-[#0B162C]"
              >
                <Crown className="h-4 w-4" aria-hidden="true" />
                <span>Lock Permanent Ownership Now</span>
              </button>
            </div>
          )}

          {/* Authenticated Admin Workspace */}
          {adminProfile && (
            <div className="space-y-6">
              {/* Granular Permission-Filtered Tab Strip */}
              <div
                role="tablist"
                aria-label="Admin sections"
                className="flex flex-wrap gap-2 rounded-xl border border-slate-200 bg-white p-2"
              >
                {navTabs.map(({ id, label, Icon }) => (
                  <button
                    key={id}
                    role="tab"
                    aria-selected={activeTab === id}
                    type="button"
                    onClick={() => setActiveTab(id)}
                    className={`inline-flex min-h-[42px] items-center gap-2 rounded-lg px-3.5 py-2 font-sans text-xs font-semibold transition-colors sm:text-sm ${
                      activeTab === id
                        ? 'bg-[#0B162C] text-white'
                        : 'text-slate-700 hover:bg-[#F8FAFC] hover:text-[#0B162C]'
                    }`}
                  >
                    <Icon
                      className={`h-4 w-4 ${activeTab === id ? 'text-[#C89B3C]' : 'text-slate-500'}`}
                      aria-hidden="true"
                    />
                    <span>{label}</span>
                  </button>
                ))}
              </div>

              {activeTab === 'overview' && (
                <div className="space-y-6">
                  {/* In-Dashboard Event Reminders & Alerts (EAT) */}
                  {activeReminders.length > 0 && (
                    <div className="rounded-xl border border-[#C89B3C] bg-[#0B162C] p-5 text-white">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-2 font-sans text-xs font-bold text-[#C89B3C] uppercase">
                          <Bell className="h-4 w-4" aria-hidden="true" />
                          <span>
                            In-Dashboard Event Reminders ({activeReminders.length}) · Africa/Nairobi
                            (EAT)
                          </span>
                        </div>
                        {canAccessCalendar && (
                          <button
                            type="button"
                            onClick={() => setActiveTab('calendar')}
                            className="rounded-lg bg-[#C89B3C] px-3 py-1.5 font-sans text-xs font-bold text-[#0B162C]"
                          >
                            Open Official Club Calendar
                          </button>
                        )}
                      </div>
                      <div className="mt-3 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                        {activeReminders.slice(0, 6).map((alert) => {
                          const hrs = Math.floor(alert.minutesRemaining / 60);
                          const mins = alert.minutesRemaining % 60;
                          const countdownLabel =
                            hrs >= 24
                              ? `In ${Math.round(hrs / 24)}d ${hrs % 24}h`
                              : hrs > 0
                                ? `In ${hrs}h ${mins}m`
                                : `In ${mins}m`;
                          return (
                            <div
                              key={alert.id}
                              className="rounded-lg border border-white/15 bg-white/5 p-3 font-sans"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-[10px] font-bold text-[#C89B3C] uppercase">
                                  {alert.category}
                                </span>
                                <span className="rounded bg-[#C89B3C]/20 px-1.5 py-0.5 text-[10px] font-bold text-[#C89B3C]">
                                  {countdownLabel}
                                </span>
                              </div>
                              <p className="mt-1 text-xs font-bold text-white">{alert.title}</p>
                              <p className="mt-0.5 text-[11px] text-slate-300">
                                {alert.startLabel} · {alert.venue}
                              </p>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* All 11 Official Club Governance & Operational KPIs */}
                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    {[
                      {
                        label: 'Total Registered Players',
                        value: players.filter((p) => p.status !== 'archived').length,
                        sub: 'Active + Former Registry',
                        tab: 'squad' as AdminTab,
                        allowed: hasPermission('managePlayers') || hasPermission('manageLineups'),
                      },
                      {
                        label: 'Current Squad',
                        value: players.filter(
                          (p) => p.status !== 'archived' && p.squadStatus !== 'Alumni',
                        ).length,
                        sub: 'Senior, Youth & Active Roster',
                        tab: 'squad' as AdminTab,
                        allowed: hasPermission('managePlayers') || hasPermission('manageLineups'),
                      },
                      {
                        label: 'Former Players',
                        value: players.filter(
                          (p) => p.status !== 'archived' && p.squadStatus === 'Alumni',
                        ).length,
                        sub: 'Club Alumni Directory',
                        tab: 'squad' as AdminTab,
                        allowed: hasPermission('managePlayers') || hasPermission('manageLineups'),
                      },
                      {
                        label: 'Upcoming Matches',
                        value: fixtures.filter(
                          (f) => f.status !== 'archived' && f.matchState === 'scheduled',
                        ).length,
                        sub: 'Scheduled Fixtures',
                        tab: 'heritage' as AdminTab,
                        allowed: hasPermission('manageFixtures'),
                      },
                      {
                        label: 'Recent Results',
                        value: fixtures.filter(
                          (f) => f.status !== 'archived' && f.matchState === 'completed',
                        ).length,
                        sub: 'Completed Official Matches',
                        tab: 'heritage' as AdminTab,
                        allowed: hasPermission('manageFixtures'),
                      },
                      {
                        label: 'Total Trophies',
                        value: (trophies.length ? trophies : INITIAL_2026_TROPHIES).filter(
                          (t) => t.status !== 'archived',
                        ).length,
                        sub: 'Club Honours & 2026 Cabinet',
                        tab: 'identity' as AdminTab,
                        allowed: hasPermission('manageBranding') || hasPermission('manageTrophies'),
                      },
                      {
                        label: 'Upcoming Events',
                        value: calendarEvents.filter(
                          (e) =>
                            e.status !== 'archived' && !e.isCancelled && e.endDateKey >= todayKeyEAT,
                        ).length,
                        sub: 'Official Club Calendar (EAT)',
                        tab: 'calendar' as AdminTab,
                        allowed: canAccessCalendar,
                      },
                      {
                        label: 'Pending Approvals',
                        value: pendingApprovalsCount,
                        sub: 'Awaiting Review / Corrections',
                        tab: 'approvals' as AdminTab,
                        allowed: canApprove || canEditContent,
                      },
                      {
                        label: 'Active Administrators',
                        value: canManageRoles
                          ? roles.filter((r) => r.accountStatus === 'active').length
                          : 1,
                        sub: canManageRoles ? 'Verified Club Officials' : 'Current Verified Session',
                        tab: 'admins' as AdminTab,
                        allowed: canManageRoles,
                      },
                      {
                        label: 'Recent Admin Activity',
                        value: auditLogs.length,
                        sub: 'Logged Governance Events',
                        tab: 'security' as AdminTab,
                        allowed:
                          isSuperAdmin ||
                          hasPermission('viewAuditLogs') ||
                          hasPermission('exportData') ||
                          hasPermission('restoreArchived'),
                      },
                      {
                        label: 'Latest Media Uploads',
                        value: mediaList.filter((m) => m.status !== 'archived').length,
                        sub: `Unread Inbox: ${canManageInbox ? newRequestsCount : 0}`,
                        tab: 'media' as AdminTab,
                        allowed: hasPermission('manageMedia'),
                      },
                    ].map((stat) => (
                      <button
                        key={stat.label}
                        type="button"
                        disabled={!stat.allowed}
                        onClick={() => stat.allowed && setActiveTab(stat.tab)}
                        className="rounded-xl border border-slate-200 bg-white p-5 text-left transition-colors hover:border-[#C89B3C] disabled:cursor-default disabled:hover:border-slate-200"
                      >
                        <p className="font-sans text-xs font-semibold text-slate-500 uppercase">
                          {stat.label}
                        </p>
                        <p className="type-stat mt-2 text-3xl text-[#0B162C] tabular-nums">
                          {stat.value}
                        </p>
                        <p className="mt-1 font-sans text-[11px] text-slate-500">{stat.sub}</p>
                      </button>
                    ))}
                  </div>

                  {/* Recent Administrative Activity & Latest Media Uploads Feed */}
                  <div className="grid gap-6 lg:grid-cols-2">
                    <div className="rounded-xl border border-slate-200 bg-white p-5">
                      <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-3">
                        <h2 className="font-sans text-sm font-bold text-[#0B162C] uppercase">
                          Recent Administrative Activity
                        </h2>
                        {(isSuperAdmin || hasPermission('viewAuditLogs')) && (
                          <button
                            type="button"
                            onClick={() => setActiveTab('security')}
                            className="font-sans text-xs font-semibold text-[#9A7220] hover:underline"
                          >
                            View Full Audit Logs
                          </button>
                        )}
                      </div>
                      <div className="mt-3 space-y-2">
                        {auditLogs.slice(0, 5).map((log) => (
                          <div
                            key={log.id}
                            className="rounded-lg border border-slate-200 bg-[#F8FAFC] p-2.5 font-sans text-xs"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-bold text-[#0B162C] uppercase">
                                {log.action.replace('_', ' ')} · {log.collectionName}
                              </span>
                              <span className="text-[11px] text-slate-500">
                                {log.timestamp ? log.timestamp.slice(0, 16).replace('T', ' ') : ''}
                              </span>
                            </div>
                            <p className="mt-0.5 text-slate-600">{log.summary}</p>
                            <p className="mt-0.5 text-[11px] text-slate-500">By {log.actorEmail}</p>
                          </div>
                        ))}
                        {auditLogs.length === 0 && (
                          <p className="font-sans text-xs text-slate-500">
                            No administrative activity recorded yet.
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="rounded-xl border border-slate-200 bg-white p-5">
                      <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-3">
                        <h2 className="font-sans text-sm font-bold text-[#0B162C] uppercase">
                          Latest Media Uploads
                        </h2>
                        {hasPermission('manageMedia') && (
                          <button
                            type="button"
                            onClick={() => setActiveTab('media')}
                            className="font-sans text-xs font-semibold text-[#9A7220] hover:underline"
                          >
                            Open Media Manager
                          </button>
                        )}
                      </div>
                      <div className="mt-3 grid grid-cols-2 gap-3">
                        {latestMediaUploads.map((asset) => (
                          <div
                            key={asset.id}
                            className="overflow-hidden rounded-lg border border-slate-200 bg-[#F8FAFC]"
                          >
                            <img
                              src={asset.url}
                              alt={asset.altText || asset.title}
                              className="aspect-16/10 w-full object-cover"
                            />
                            <div className="p-2">
                              <p className="truncate font-sans text-xs font-bold text-[#0B162C]">
                                {asset.title}
                              </p>
                              <p className="truncate font-sans text-[10px] text-slate-500">
                                {asset.category} · {asset.status.replace('_', ' ')}
                              </p>
                            </div>
                          </div>
                        ))}
                        {latestMediaUploads.length === 0 && (
                          <p className="col-span-2 font-sans text-xs text-slate-500">
                            No uploaded photographs found in the Media Library yet.
                          </p>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Active Scoped Permissions Summary */}
                  <div className="rounded-xl border border-slate-200 bg-white p-6">
                    <h2 className="type-card-title uppercase text-[#0B162C]">
                      Your Active Role &amp; Permission Scope ({activePermissionSummary.length}/
                      {PERMISSION_DEFINITIONS.length})
                    </h2>
                    <p className="mt-2 max-w-3xl font-sans text-sm leading-relaxed text-slate-600">
                      Every administration module uses default-deny enforcement both in the UI and
                      in Cloud Firestore security rules. Only your explicitly enabled capabilities
                      below are unlocked.
                    </p>
                    {activePermissionSummary.length === 0 ? (
                      <p className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-3 font-sans text-xs text-amber-900">
                        Your account currently has zero granted capability permissions. Contact the
                        Super Administrator to enable specific club editing or governance permissions.
                      </p>
                    ) : (
                      <div className="mt-4 flex flex-wrap gap-2">
                        {activePermissionSummary.map((perm) => (
                          <span
                            key={perm.key}
                            className="rounded-md border border-slate-200 bg-[#F8FAFC] px-2.5 py-1 font-sans text-xs font-semibold text-[#0B162C]"
                          >
                            {perm.label}
                          </span>
                        ))}
                      </div>
                    )}

                    <div className="mt-5 flex flex-wrap gap-3">
                      {canAccessCalendar && (
                        <button
                          type="button"
                          onClick={() => setActiveTab('calendar')}
                          className="min-h-[44px] rounded-lg bg-[#0B162C] px-4 py-2 font-sans text-sm font-semibold text-white hover:bg-[#132240]"
                        >
                          Official Club Calendar
                        </button>
                      )}
                      {hasPermission('manageMedia') && (
                        <button
                          type="button"
                          onClick={() => setActiveTab('media')}
                          className="min-h-[44px] rounded-lg border border-slate-300 px-4 py-2 font-sans text-sm font-semibold text-[#0B162C] hover:border-[#0B162C]"
                        >
                          Upload Club Photographs
                        </button>
                      )}
                      {canAccessInterface && (
                        <button
                          type="button"
                          onClick={() => setActiveTab('interface')}
                          className="min-h-[44px] rounded-lg border border-slate-300 px-4 py-2 font-sans text-sm font-semibold text-[#0B162C] hover:border-[#0B162C]"
                        >
                          Website Interface Studio
                        </button>
                      )}
                      {canManageRoles && (
                        <button
                          type="button"
                          onClick={() => setActiveTab('admins')}
                          className="min-h-[44px] rounded-lg border border-[#C89B3C] bg-[#C89B3C]/10 px-4 py-2 font-sans text-sm font-semibold text-[#0B162C]"
                        >
                          Manage Delegated Admins
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'calendar' && canAccessCalendar && (
                <CalendarManagerPanel
                  actorUid={adminProfile.uid}
                  actorEmail={adminProfile.email}
                  actorRole={adminProfile.role}
                  isSuperAdmin={isSuperAdmin}
                  canPublish={canApprove}
                  hasPermission={hasPermission}
                  settings={settings}
                  calendarEvents={calendarEvents}
                  fixtures={fixtures}
                  mediaList={mediaList}
                  roles={roles}
                  onRefresh={loadWorkspaceData}
                />
              )}

              {activeTab === 'media' && hasPermission('manageMedia') && (
                <MediaManagerPanel
                  actorUid={adminProfile.uid}
                  actorEmail={adminProfile.email}
                  isSuperAdmin={isSuperAdmin}
                  canPublish={canApprove}
                  canAssignSlots={isSuperAdmin || hasPermission('manageBranding') || canApprove}
                  approvalPolicies={settings.approvalPolicies}
                  storageDiag={storageDiag}
                  mediaList={mediaList}
                  settings={settings}
                  trophies={trophies}
                  players={players}
                  coaches={coaches}
                  seasonArchives={seasonArchives}
                  calendarEvents={calendarEvents}
                  hallOfFame={hallOfFame}
                  history={history}
                  fixtures={fixtures}
                  news={news}
                  onRefresh={loadWorkspaceData}
                />
              )}

              {activeTab === 'identity' &&
                (hasPermission('manageBranding') || hasPermission('manageTrophies')) && (
                  <ClubSettingsAndTrophiesPanel
                    actorUid={adminProfile.uid}
                    actorEmail={adminProfile.email}
                    isSuperAdmin={isSuperAdmin}
                    canPublish={canApprove}
                    canManageBranding={isSuperAdmin || hasPermission('manageBranding') || canApprove}
                    canManageTrophies={hasPermission('manageTrophies')}
                    approvalPolicies={settings.approvalPolicies}
                    settings={settings}
                    trophies={trophies}
                    mediaList={mediaList}
                    onRefresh={loadWorkspaceData}
                  />
                )}

              {activeTab === 'squad' &&
                (hasPermission('managePlayers') || hasPermission('manageLineups')) && (
                  <SquadAndLineupsPanel
                    actorUid={adminProfile.uid}
                    actorEmail={adminProfile.email}
                    isSuperAdmin={isSuperAdmin}
                    canPublish={canApprove}
                    canManagePlayers={hasPermission('managePlayers')}
                    canManageLineups={hasPermission('manageLineups')}
                    approvalPolicies={settings.approvalPolicies}
                    players={players}
                    coaches={coaches}
                    lineups={lineups}
                    mediaList={mediaList}
                    onRefresh={loadWorkspaceData}
                  />
                )}

              {activeTab === 'heritage' &&
                (hasPermission('editHistory') ||
                  hasPermission('manageLegends') ||
                  hasPermission('manageFixtures') ||
                  hasPermission('publishNews') ||
                  hasPermission('managePages')) && (
                  <HeritageAndMatchesPanel
                    actorUid={adminProfile.uid}
                    actorEmail={adminProfile.email}
                    actorRole={adminProfile.role}
                    isSuperAdmin={isSuperAdmin}
                    canPublish={canApprove}
                    canEditHistory={hasPermission('editHistory')}
                    canManageLegends={hasPermission('manageLegends')}
                    canManageFixtures={hasPermission('manageFixtures')}
                    canPublishNews={hasPermission('publishNews')}
                    canManagePages={hasPermission('managePages')}
                    approvalPolicies={settings.approvalPolicies}
                    history={history}
                    seasonArchives={seasonArchives}
                    calendarEvents={calendarEvents}
                    hallOfFame={hallOfFame}
                    fixtures={fixtures}
                    lineups={lineups}
                    news={news}
                    mediaList={mediaList}
                    onRefresh={loadWorkspaceData}
                  />
                )}

              {activeTab === 'interface' && canAccessInterface && (
                <InterfaceEditorPanel
                  actorUid={adminProfile.uid}
                  actorEmail={adminProfile.email}
                  actorRole={adminProfile.role}
                  liveSettings={settings}
                  draftSettings={draftSettings}
                  mediaList={mediaList}
                  canEditHomepage={hasPermission('editHomepage')}
                  canChangeAppearance={hasPermission('changeAppearance')}
                  canManageBranding={hasPermission('manageBranding')}
                  canManagePages={hasPermission('managePages')}
                  canApprove={canApprove}
                  onRefresh={loadWorkspaceData}
                />
              )}

              {activeTab === 'approvals' && (canApprove || canEditContent) && (
                <ApprovalsPanel
                  actorUid={adminProfile.uid}
                  actorEmail={adminProfile.email}
                  actorRole={adminProfile.role}
                  isSuperAdmin={isSuperAdmin}
                  canApprove={canApprove}
                  settings={settings}
                  changeRequests={changeRequests}
                  mediaList={mediaList}
                  trophies={trophies}
                  players={players}
                  coaches={coaches}
                  seasonArchives={seasonArchives}
                  calendarEvents={calendarEvents}
                  hallOfFame={hallOfFame}
                  history={history}
                  lineups={lineups}
                  fixtures={fixtures}
                  news={news}
                  onRefresh={loadWorkspaceData}
                />
              )}

              {activeTab === 'admins' && canManageRoles && (
                <OwnerAndAdminManagementPanel
                  actorUid={adminProfile.uid}
                  actorEmail={adminProfile.email}
                  actorRole={adminProfile.role}
                  isSuperAdmin={isSuperAdmin}
                  ownership={ownership}
                  needsOwnershipSync={needsOwnershipSync}
                  lastReauthVerifiedAt={lastReauthVerifiedAt}
                  roles={roles}
                  invitations={invitations}
                  customRoles={customRoles}
                  auditLogs={auditLogs}
                  onLockExistingOwnership={lockExistingOwnership}
                  onEnsureReauth={ensureRecentOwnerReauth}
                  onForceReauthPopup={forceOwnerReauthPopup}
                  onRefresh={loadWorkspaceData}
                />
              )}

              {activeTab === 'security' &&
                (isSuperAdmin ||
                  hasPermission('viewAuditLogs') ||
                  hasPermission('exportData') ||
                  hasPermission('restoreArchived')) && (
                  <SecurityAndBackupsPanel
                    actorUid={adminProfile.uid}
                    actorEmail={adminProfile.email}
                    actorRole={adminProfile.role}
                    isSuperAdmin={isSuperAdmin}
                    canViewAllAuditLogs={canViewAllAudit}
                    canExportData={hasPermission('exportData')}
                    canRestoreArchived={hasPermission('restoreArchived')}
                    auditLogs={auditLogs}
                    securityEvents={securityEvents}
                    onRefresh={loadWorkspaceData}
                  />
                )}

              {activeTab === 'governance' && canManageInbox && (
                <GovernanceAndInboxPanel
                  actorUid={adminProfile.uid}
                  actorEmail={adminProfile.email}
                  canManageInbox={canManageInbox}
                  submissions={submissions}
                  onRefresh={loadWorkspaceData}
                />
              )}
            </div>
          )}
        </div>
      </section>
    </>
  );
}
