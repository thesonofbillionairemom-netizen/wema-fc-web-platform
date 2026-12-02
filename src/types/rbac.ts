export const PERMISSION_KEYS = [
  'viewDashboard',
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
  'viewAnalytics',
  'manageAdmins',
  'viewAuditLogs',
  'exportData',
  'restoreArchived',
  'approveChanges',
] as const;

export type PermissionKey = (typeof PERMISSION_KEYS)[number];

export type PermissionMap = Record<PermissionKey, boolean>;

export type AdminRoleType = 'super_admin' | 'club_admin' | 'content_editor' | 'custom';

export type AccountStatus = 'active' | 'suspended' | 'revoked';

export interface PermissionDefinition {
  key: PermissionKey;
  label: string;
  description: string;
  category: 'Core' | 'Design & Branding' | 'Football & Heritage' | 'Governance & Security';
  ownerRecommended?: boolean;
}

export const PERMISSION_DEFINITIONS: PermissionDefinition[] = [
  {
    key: 'viewDashboard',
    label: 'View Admin Dashboard',
    description: 'Sign in and view the protected WEMA FC administration workspace overview.',
    category: 'Core',
  },
  {
    key: 'viewAnalytics',
    label: 'View Club Analytics',
    description: 'Inspect content volume, publication metrics, and archive completeness counts.',
    category: 'Core',
  },
  {
    key: 'editHomepage',
    label: 'Edit Homepage Layout',
    description: 'Reorder homepage sections, toggle visibility, and save draft interface layouts.',
    category: 'Design & Branding',
  },
  {
    key: 'changeAppearance',
    label: 'Change Appearance & Preview',
    description: 'Customize announcement banners, gallery grid modes, and publish interface designs.',
    category: 'Design & Branding',
  },
  {
    key: 'manageBranding',
    label: 'Manage Official Branding',
    description: 'Update club name, tagline, location, official crest, and homepage hero slots.',
    category: 'Design & Branding',
  },
  {
    key: 'managePages',
    label: 'Manage Public Pages & Navigation',
    description: 'Customize public navigation labels and contribute page updates.',
    category: 'Design & Branding',
  },
  {
    key: 'manageMedia',
    label: 'Manage Club Photography & Media',
    description: 'Upload, frame, tag by season/competition, replace, and organize WEMA FC media.',
    category: 'Football & Heritage',
  },
  {
    key: 'managePlayers',
    label: 'Manage Squad, Players & Coaches',
    description: 'Create and edit current/former WEMA FC player profiles and coaching staff records.',
    category: 'Football & Heritage',
  },
  {
    key: 'manageLegends',
    label: 'Manage Hall of Fame & Legends',
    description: 'Create and update WEMA FC club legends and lifetime contributors.',
    category: 'Football & Heritage',
  },
  {
    key: 'manageLineups',
    label: 'Manage Tactical Lineups',
    description: 'Build and update current, historical, and matchday starting XI formations.',
    category: 'Football & Heritage',
  },
  {
    key: 'manageTrophies',
    label: 'Manage Trophy Cabinet',
    description: 'Edit 2026 trophy honours, historical silverware, and trophy celebrations.',
    category: 'Football & Heritage',
  },
  {
    key: 'editHistory',
    label: 'Edit Club History & Season Archives (2010+)',
    description: 'Add and verify historical milestones and season archives from 2010 onwards.',
    category: 'Football & Heritage',
  },
  {
    key: 'manageFixtures',
    label: 'Manage Fixtures & Results',
    description: 'Schedule matches, record verified scores, Man of the Match, and match reports.',
    category: 'Football & Heritage',
  },
  {
    key: 'manageCalendar',
    label: 'Manage Official Club Calendar (EAT)',
    description: 'Schedule matches, training, club meetings, anniversaries, and special events in Africa/Nairobi time.',
    category: 'Football & Heritage',
  },
  {
    key: 'publishNews',
    label: 'Publish Club Newsroom',
    description: 'Create, edit, feature, and publish official club news and announcements.',
    category: 'Football & Heritage',
  },
  {
    key: 'manageSponsors',
    label: 'Manage Sponsors & Partners',
    description: 'Manage confirmed WEMA FC sponsor and partner placements.',
    category: 'Football & Heritage',
  },
  {
    key: 'manageCommunity',
    label: 'Manage Community & Inbox',
    description: 'Review supporter enquiries, photo consent requests, and community content.',
    category: 'Football & Heritage',
  },
  {
    key: 'approveChanges',
    label: 'Approve, Request Corrections & Publish',
    description: 'Review submissions, request corrections, approve pending items, and publish live.',
    category: 'Governance & Security',
    ownerRecommended: true,
  },
  {
    key: 'manageAdmins',
    label: 'Manage Delegated Administrators',
    description: 'Invite team officials, modify non-owner permissions, and suspend/revoke access (Super Admin exclusive recommended).',
    category: 'Governance & Security',
    ownerRecommended: true,
  },
  {
    key: 'viewAuditLogs',
    label: 'View Full Audit Logs',
    description: 'Inspect club-wide administrative audit trails across all administrators.',
    category: 'Governance & Security',
    ownerRecommended: true,
  },
  {
    key: 'exportData',
    label: 'Export Backups & Archives',
    description: 'Generate and download verified full-club JSON data backups.',
    category: 'Governance & Security',
    ownerRecommended: true,
  },
  {
    key: 'restoreArchived',
    label: 'Restore Archived Records',
    description: 'Recover archived photographs, players, fixtures, events, trophies, and articles.',
    category: 'Governance & Security',
    ownerRecommended: true,
  },
];

export function createEmptyPermissions(defaultValue = false): PermissionMap {
  return PERMISSION_KEYS.reduce((acc, key) => {
    acc[key] = defaultValue;
    return acc;
  }, {} as PermissionMap);
}

export function normalizePermissionMap(
  input?: Partial<Record<string, boolean>> | null,
  fallbackAllFalse = true,
): PermissionMap {
  const base = createEmptyPermissions(!fallbackAllFalse);
  if (!input) return base;
  for (const key of PERMISSION_KEYS) {
    base[key] = input[key] === true;
  }
  return base;
}

export function createDefaultPermissions(role: AdminRoleType): PermissionMap {
  if (role === 'super_admin') {
    return createEmptyPermissions(true);
  }
  if (role === 'club_admin') {
    return {
      ...createEmptyPermissions(true),
      manageAdmins: false,
      exportData: false,
    };
  }
  if (role === 'content_editor') {
    return {
      ...createEmptyPermissions(false),
      viewDashboard: true,
      manageMedia: true,
      managePlayers: true,
      manageLegends: true,
      manageLineups: true,
      manageTrophies: true,
      editHistory: true,
      manageFixtures: true,
      manageCalendar: true,
      publishNews: false,
      managePages: true,
      manageCommunity: true,
    };
  }
  // Default custom role starts strictly minimal (default-deny)
  return {
    ...createEmptyPermissions(false),
    viewDashboard: true,
  };
}

export interface CustomRolePreset {
  id: string;
  name: string;
  description: string;
  permissions: PermissionMap;
}

export const PRESET_CUSTOM_ROLES: CustomRolePreset[] = [
  {
    id: 'preset-match-administrator',
    name: 'Match Administrator',
    description:
      'Manages match fixtures, scores, lineups, Man of the Match, matchday photography, tournaments, and match calendar events.',
    permissions: {
      ...createEmptyPermissions(false),
      viewDashboard: true,
      manageFixtures: true,
      manageLineups: true,
      manageCalendar: true,
      manageMedia: true,
      viewAnalytics: true,
    },
  },
  {
    id: 'preset-team-administrator',
    name: 'Team Administrator',
    description:
      'Manages current & former players, coaches & technical staff, squad registrations, training sessions, and team portraits.',
    permissions: {
      ...createEmptyPermissions(false),
      viewDashboard: true,
      managePlayers: true,
      manageLineups: true,
      manageCalendar: true,
      manageMedia: true,
      viewAnalytics: true,
    },
  },
  {
    id: 'preset-history-administrator',
    name: 'History Administrator',
    description:
      'Preserves WEMA FC history since 2010, season archives, trophy records, Hall of Fame, anniversaries, and archival photos.',
    permissions: {
      ...createEmptyPermissions(false),
      viewDashboard: true,
      editHistory: true,
      manageTrophies: true,
      manageLegends: true,
      manageCalendar: true,
      manageMedia: true,
      viewAnalytics: true,
    },
  },
  {
    id: 'preset-media-administrator',
    name: 'Media Administrator',
    description:
      'Manages photos, videos, season/competition galleries, promotional match posters, announcements, and media calendar dates.',
    permissions: {
      ...createEmptyPermissions(false),
      viewDashboard: true,
      manageMedia: true,
      publishNews: true,
      manageCalendar: true,
      manageCommunity: true,
      viewAnalytics: true,
    },
  },
  {
    id: 'preset-content-reviewer',
    name: 'Content Editor / Reviewer',
    description:
      'Reviews submitted content and calendar entries, requests corrections, approves or rejects submissions, and publishes approved records.',
    permissions: {
      ...createEmptyPermissions(false),
      viewDashboard: true,
      approveChanges: true,
      publishNews: true,
      managePages: true,
      editHistory: true,
      manageMedia: true,
      manageCalendar: true,
      viewAuditLogs: true,
      viewAnalytics: true,
    },
  },
];

export const ROLE_DISPLAY_LABELS: Record<AdminRoleType, string> = {
  super_admin: 'Super Administrator / Platform Owner',
  club_admin: 'Club Administrator',
  content_editor: 'Content Editor',
  custom: 'Specialized / Custom Role',
};

export interface AdminRoleProfile {
  uid: string;
  email: string;
  displayName: string;
  role: AdminRoleType;
  customRoleId?: string;
  customRoleName?: string;
  accountStatus: AccountStatus;
  active: boolean;
  permissions: PermissionMap;
  invitedBy?: string;
  inviteId?: string;
  acceptedAt?: string;
  lastLoginAt?: string;
  createdBy?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface PlatformOwnershipRecord {
  ownerUid: string;
  ownerEmail: string;
  ownerDisplayName: string;
  immutableLock: boolean;
  recoveryStrategy?: string;
  establishedAt: string;
}

export interface CustomRoleRecord {
  id: string;
  name: string;
  description?: string;
  permissions: PermissionMap;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export type InviteStatus = 'pending' | 'accepted' | 'revoked';

export interface AdminInvitationRecord {
  id: string;
  invitedEmail: string;
  invitedEmailLower: string;
  displayName: string;
  role: Exclude<AdminRoleType, 'super_admin'>;
  customRoleId?: string;
  customRoleName?: string;
  permissions: PermissionMap;
  inviteToken: string;
  notes?: string;
  status: InviteStatus;
  invitedByUid: string;
  invitedByEmail: string;
  acceptedByUid?: string;
  createdAt: string;
  updatedAt: string;
}

export type SecurityEventType =
  | 'owner_initialized'
  | 'admin_sign_in'
  | 'unauthorized_access_attempt'
  | 'reauthentication_verified'
  | 'invite_issued'
  | 'invite_accepted'
  | 'invite_revoked'
  | 'admin_suspended'
  | 'admin_reactivated'
  | 'admin_revoked'
  | 'permission_matrix_updated'
  | 'backup_exported';

export type SecuritySeverity = 'info' | 'warning' | 'critical';

export interface SecurityEventRecord {
  id: string;
  actorUid: string;
  actorEmail: string;
  eventType: SecurityEventType;
  severity: SecuritySeverity;
  details: string;
  timestamp: string;
}

export type ChangeRequestTargetType =
  | 'homepage_design'
  | 'club_branding'
  | 'history'
  | 'trophy'
  | 'squad'
  | 'news'
  | 'media'
  | 'calendar_event'
  | 'season_archive';

export interface ChangeRequestRecord {
  id: string;
  targetType: ChangeRequestTargetType;
  targetCollection: string;
  targetRecordId: string;
  title: string;
  summary: string;
  previousSnapshot?: string;
  proposedSnapshot?: string;
  status:
    | 'draft'
    | 'pending_review'
    | 'under_review'
    | 'approved'
    | 'published'
    | 'rejected'
    | 'archived';
  requestedByUid: string;
  requestedByEmail: string;
  reviewedByUid?: string;
  reviewedByEmail?: string;
  reviewNotes?: string;
  createdAt: string;
  updatedAt: string;
}

export type HomepageSectionId =
  | 'hero'
  | 'identity'
  | 'trophies'
  | 'news'
  | 'matches'
  | 'calendar'
  | 'spotlight'
  | 'history'
  | 'media'
  | 'community'
  | 'sponsors'
  | 'install'
  | 'cta';

export interface HomepageSectionConfig {
  id: HomepageSectionId;
  label: string;
  visible: boolean;
  customTitle?: string;
  customSubtitle?: string;
}

export const DEFAULT_HOMEPAGE_SECTIONS: HomepageSectionConfig[] = [
  { id: 'hero', label: 'Hero Showcase', visible: true },
  {
    id: 'identity',
    label: 'Club Introduction (Rooted Since 2010)',
    visible: true,
    customTitle: 'Rooted in Benane Town Since 2010',
    customSubtitle:
      'WEMA FC stands for sporting discipline, community belonging, and long-term football development in Garissa County, Kenya.',
  },
  {
    id: 'trophies',
    label: 'Club Achievements & 2026 Trophies',
    visible: true,
    customTitle: 'Honours & 2026 Trophies',
    customSubtitle:
      'WEMA FC holds two trophies associated with its 2026 achievements. Their official names and verified competition details are maintained directly in our club archive.',
  },
  {
    id: 'news',
    label: 'Newsroom & Announcements',
    visible: true,
    customTitle: 'Latest Club Announcements',
    customSubtitle: 'Official statements, match reports, and community updates published by WEMA FC.',
  },
  {
    id: 'matches',
    label: 'Match Centre (Fixtures & Results)',
    visible: true,
    customTitle: 'Fixtures & Results',
    customSubtitle: 'Verified match schedules and official full-time results across all competitions.',
  },
  {
    id: 'calendar',
    label: 'Official Club Calendar (EAT)',
    visible: true,
    customTitle: 'Official Club Calendar',
    customSubtitle:
      'Upcoming matches, training sessions, community activities, and official club dates in East Africa Time (EAT).',
  },
  {
    id: 'spotlight',
    label: 'Team Spotlight (Squad)',
    visible: true,
    customTitle: 'Team Spotlight',
    customSubtitle: 'Meet the players and technical staff representing WEMA FC.',
  },
  {
    id: 'history',
    label: 'Our Journey in Motion (Since 2010)',
    visible: true,
    customTitle: 'Our Journey in Motion',
    customSubtitle: 'Preserving the founding milestones, seasons, and individuals who shaped WEMA FC.',
  },
  {
    id: 'media',
    label: 'Club Media Highlights',
    visible: true,
    customTitle: 'Club Media Highlights',
    customSubtitle: 'Matchday photographs, training sessions, trophy celebrations, and archival moments.',
  },
  {
    id: 'community',
    label: 'Supporters & Community',
    visible: true,
    customTitle: 'Heart of the Community',
    customSubtitle: 'Celebrating the supporters, families, and local initiatives that stand behind WEMA FC.',
  },
  {
    id: 'sponsors',
    label: 'Sponsors & Partners',
    visible: true,
    customTitle: 'Sponsors & Partners',
    customSubtitle: 'Organizations partnering with WEMA FC to support football and community growth.',
  },
  { id: 'install', label: 'Mobile App Install Banner', visible: true },
  {
    id: 'cta',
    label: 'Final Call-to-Action',
    visible: true,
    customTitle: 'Connect With WEMA FC',
    customSubtitle:
      'Whether you are a supporter, former player, local partner, or community member in Benane Town and beyond, we welcome your engagement and verified club history contributions.',
  },
];

export interface AnnouncementBannerConfig {
  enabled: boolean;
  text: string;
  linkLabel?: string;
  linkTo?: string;
}

export interface ApprovalPoliciesConfig {
  requireApprovalForEditors: boolean;
  requireApprovalForHomepageDesign: boolean;
  requireApprovalForFixtures?: boolean;
  requireApprovalForPlayers?: boolean;
  requireApprovalForTrophies?: boolean;
  requireApprovalForHistory?: boolean;
  requireApprovalForNews?: boolean;
  requireApprovalForMedia?: boolean;
  requireApprovalForCalendar?: boolean;
}

export interface CalendarSettingsConfig {
  matchReminderMinutes: number;
  trainingReminderMinutes: number;
  meetingReminderMinutes: number;
  tournamentReminderMinutes: number;
  specialEventReminderMinutes: number;
}

export const DEFAULT_CALENDAR_SETTINGS: CalendarSettingsConfig = {
  matchReminderMinutes: 180,
  trainingReminderMinutes: 60,
  meetingReminderMinutes: 120,
  tournamentReminderMinutes: 1440,
  specialEventReminderMinutes: 1440,
};

export type GalleryLayoutMode = 'grid-3' | 'grid-2' | 'editorial';

export type ApprovalContentCategory =
  | 'fixtures'
  | 'players'
  | 'trophies'
  | 'history'
  | 'news'
  | 'media'
  | 'calendar'
  | 'homepage';

export function requiresApprovalForCategory(
  policies: ApprovalPoliciesConfig | undefined,
  category: ApprovalContentCategory,
  isSuperAdmin: boolean,
  hasApproveChanges: boolean,
): boolean {
  if (isSuperAdmin) return false;
  if (hasApproveChanges) return false;
  const p = policies || {
    requireApprovalForEditors: true,
    requireApprovalForHomepageDesign: false,
  };
  switch (category) {
    case 'homepage':
      return Boolean(p.requireApprovalForHomepageDesign || p.requireApprovalForEditors);
    case 'fixtures':
      return p.requireApprovalForFixtures ?? p.requireApprovalForEditors;
    case 'players':
      return p.requireApprovalForPlayers ?? p.requireApprovalForEditors;
    case 'trophies':
      return p.requireApprovalForTrophies ?? p.requireApprovalForEditors;
    case 'history':
      return p.requireApprovalForHistory ?? p.requireApprovalForEditors;
    case 'news':
      return p.requireApprovalForNews ?? p.requireApprovalForEditors;
    case 'media':
      return p.requireApprovalForMedia ?? p.requireApprovalForEditors;
    case 'calendar':
      return p.requireApprovalForCalendar ?? p.requireApprovalForEditors;
    default:
      return p.requireApprovalForEditors;
  }
}
