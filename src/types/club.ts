import type {
  AnnouncementBannerConfig,
  ApprovalPoliciesConfig,
  CalendarSettingsConfig,
  GalleryLayoutMode,
  HomepageSectionConfig,
} from '@/src/types/rbac';

export const CLUB_IDENTITY = {
  officialName: 'WEMA FC',
  platformIdentity: 'WEMA FC — Official Club Portal',
  browserTitleSuffix: 'WEMA FC | Official Club Website',
  secondaryIdentity: 'THE PRIDE OF BENANE · A LEGACY IN MOTION.',
  primaryTagline: 'HONOURING OUR PAST. CELEBRATING OUR PRESENT. BUILDING OUR FUTURE.',
  establishedYear: 2010,
  location: 'Benane Town, Garissa County, Kenya',
  officialCrestUrl: '/wema-fc-crest-transparent.png',
  officialCrestOriginalUrl: '/assets/aistudio/WEMA_FC_Crest_with_EST_2010_25855b53.png',
  officialHeroUrl: '/wema-fc-hero-1920.webp',
  officialHeroFallbackUrl: '/wema-fc-hero-1920.jpg',
  officialHeroOriginalUrl: '/assets/aistudio/WhatsApp_Image_2026-11-28_at_12.50.56_ff333d8e.jpeg',
  officialSecondTrophyUrl: '/assets/aistudio/WhatsApp_Image_2026-11-24_at_19.46.44_571de0c5.jpeg',
} as const;

export type PublicationStatus =
  | 'draft'
  | 'pending_review'
  | 'under_review'
  | 'approved'
  | 'published'
  | 'rejected'
  | 'archived';

export type MatchStatus = 'scheduled' | 'completed' | 'postponed' | 'cancelled';

export type ConfirmationStatus = 'verified' | 'awaiting_confirmation';

export const MEDIA_CATEGORIES = [
  'Homepage hero',
  'Club identity and logo',
  'Players and team portraits',
  'Coaching staff',
  'Club management',
  'Trophy cabinet',
  'Historical photographs',
  'Matches and matchday photographs',
  'Training sessions',
  'Fixtures and competitions',
  'News and announcements',
  'Supporters and community',
  'Sponsors and partners',
  'Other club media',
] as const;

export type MediaCategory = (typeof MEDIA_CATEGORIES)[number];

export type CropAspect = '16:9' | '4:3' | '1:1' | '3:4';

export interface MediaAsset {
  id: string;
  title: string;
  description?: string;
  category: MediaCategory;
  storagePath?: string;
  url: string;
  altText: string;
  caption?: string;
  photoDate?: string;
  seasonYear?: string;
  competitionName?: string;
  mediaKind?: 'photo' | 'video';
  assignedSection?: string;
  focalX: number;
  focalY: number;
  cropAspect: CropAspect;
  consentVerified?: boolean;
  minorConsentConfirmed?: boolean;
  consentNotes?: string;
  reviewNotes?: string;
  status: PublicationStatus;
  uploadedBy: string;
  displayOrder?: number;
  createdAt: string;
  updatedAt: string;
}

export interface MediaVersionRecord {
  id: string;
  previousUrl: string;
  previousStoragePath?: string;
  previousAltText: string;
  replacedBy: string;
  replacedAt: string;
}

export interface ClubSettingsRecord {
  id: string;
  officialName: string;
  primaryTagline: string;
  secondaryIdentity: string;
  location: string;
  establishedYear: number;
  heroMediaId?: string;
  logoMediaId?: string;
  altLogoMediaIds?: string[];
  heroDescription?: string;
  heroPrimaryCtaLabel?: string;
  heroSecondaryCtaLabel?: string;
  galleryLayout?: GalleryLayoutMode;
  featuredTrophiesLimit?: number;
  featuredPlayersLimit?: number;
  announcementBanner?: AnnouncementBannerConfig;
  homepageSections?: HomepageSectionConfig[];
  navigationLabels?: Record<string, string>;
  approvalPolicies?: ApprovalPoliciesConfig;
  calendarSettings?: CalendarSettingsConfig;
  updatedBy?: string;
  updatedAt?: string;
}

export interface TrophyRecord {
  id: string;
  title: string;
  competitionName: string;
  seasonYear: string;
  achievement: string;
  description: string;
  historicalContext: string;
  confirmationStatus: ConfirmationStatus;
  reviewNotes?: string;
  status: PublicationStatus;
  mediaId?: string;
  authorId?: string;
  createdAt?: string;
  updatedAt?: string;
}

export type PlayerPosition = 'Goalkeeper' | 'Defender' | 'Midfielder' | 'Forward';

export type SquadStatus =
  | 'Active'
  | 'Youth / Academy'
  | 'Injured'
  | 'Loan'
  | 'Alumni'
  | 'Awaiting Confirmation';

export interface PlayerRecord {
  id: string;
  fullName: string;
  position: PlayerPosition;
  squadNumber?: number;
  teamName: string;
  seasonYear: string;
  nationality?: string;
  squadStatus?: SquadStatus;
  biography?: string;
  careerHistory?: string;
  appearances?: number;
  goals?: number;
  assists?: number;
  cleanSheets?: number;
  confirmationStatus?: ConfirmationStatus;
  reviewNotes?: string;
  mediaId?: string;
  status: PublicationStatus;
  authorId?: string;
  createdAt?: string;
  updatedAt?: string;
}

export type CoachTenureStatus = 'Current' | 'Former' | 'Awaiting Confirmation';

export interface CoachStaffRecord {
  id: string;
  fullName: string;
  roleTitle: string;
  seasonYears: string;
  tenureStatus: CoachTenureStatus;
  biography?: string;
  achievements?: string;
  mediaId?: string;
  confirmationStatus: ConfirmationStatus;
  reviewNotes?: string;
  status: PublicationStatus;
  authorId?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface SeasonArchiveRecord {
  id: string;
  seasonYear: string;
  headCoach?: string;
  captain?: string;
  competitionsSummary?: string;
  finalStanding?: string;
  matchesPlayed?: number;
  wins?: number;
  draws?: number;
  losses?: number;
  goalsFor?: number;
  goalsAgainst?: number;
  highlightsSummary: string;
  notablePlayers?: string;
  mediaId?: string;
  galleryMediaIds?: string[];
  confirmationStatus: ConfirmationStatus;
  reviewNotes?: string;
  status: PublicationStatus;
  authorId?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface HallOfFameEntry {
  id: string;
  fullName: string;
  roleOrPosition: string;
  yearsAssociated: string;
  careerHighlights?: string;
  contributions?: string;
  biography?: string;
  mediaId?: string;
  galleryMediaIds?: string[];
  confirmationStatus: ConfirmationStatus;
  reviewNotes?: string;
  status: PublicationStatus;
  authorId?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface HistoryMilestoneRecord {
  id: string;
  year: string;
  dateLabel: string;
  title: string;
  story: string;
  achievementSummary?: string;
  mediaId?: string;
  confirmationStatus: ConfirmationStatus;
  reviewNotes?: string;
  displayOrder?: number;
  status: PublicationStatus;
  authorId?: string;
  createdAt?: string;
  updatedAt?: string;
}

export type FormationCode = '4-3-3' | '4-4-2' | '4-2-3-1';

export type LineupType = 'current' | 'historical' | 'legendary' | 'match';

export interface LineupSlot {
  slotKey: string;
  roleLabel: string;
  playerId?: string;
  playerName?: string;
  shirtNumber?: number;
  mediaId?: string;
  x: number;
  y: number;
}

export interface LineupRecord {
  id: string;
  title: string;
  lineupType: LineupType;
  formation: FormationCode;
  seasonYear: string;
  matchDate?: string;
  opponent?: string;
  notes?: string;
  slots: LineupSlot[];
  confirmationStatus: ConfirmationStatus;
  reviewNotes?: string;
  status: PublicationStatus;
  authorId?: string;
  createdAt?: string;
  updatedAt?: string;
}

export type MatchType = 'League' | 'Tournament' | 'Cup' | 'Friendly';

export interface FixtureRecord {
  id: string;
  competitionName: string;
  opponent: string;
  venue: string;
  isHome: boolean;
  matchDate: string;
  seasonYear?: string;
  matchState: MatchStatus;
  matchType?: MatchType;
  wemaScore?: number;
  opponentScore?: number;
  manOfTheMatch?: string;
  matchReport?: string;
  mediaId?: string;
  galleryMediaIds?: string[];
  lineupId?: string;
  linkedCalendarEventId?: string;
  reviewNotes?: string;
  status: PublicationStatus;
  authorId?: string;
  createdAt?: string;
  updatedAt?: string;
}

export type NewsCategory = 'Announcement' | 'Match Report' | 'Club Update' | 'Community Story';

export interface NewsArticleRecord {
  id: string;
  title: string;
  slug: string;
  category: NewsCategory;
  excerpt: string;
  body: string;
  authorName: string;
  featured: boolean;
  mediaId?: string;
  reviewNotes?: string;
  status: PublicationStatus;
  authorId?: string;
  createdAt?: string;
  updatedAt?: string;
}

export const CALENDAR_EVENT_CATEGORIES = [
  'Official football matches',
  'Upcoming fixtures',
  'Training sessions',
  'Friendly matches',
  'Tournaments and competitions',
  'Club meetings',
  'Annual general meetings',
  'Award ceremonies',
  'Trophy celebrations',
  'Player registration deadlines',
  'Community activities',
  'Club announcements',
  'Club anniversaries',
  'Other special events',
] as const;

export type CalendarEventCategory = (typeof CALENDAR_EVENT_CATEGORIES)[number];

export type CalendarVisibility = 'public' | 'internal';

export interface CalendarChangeHistoryEntry {
  changedAt: string;
  changedByUid: string;
  changedByEmail: string;
  changeType: 'created' | 'updated' | 'rescheduled' | 'cancelled' | 'status_changed';
  summary: string;
}

export interface CalendarEventRecord {
  id: string;
  title: string;
  category: CalendarEventCategory;
  description: string;
  startAt: string;
  endAt: string;
  startDateKey: string;
  endDateKey: string;
  allDay: boolean;
  multiDay: boolean;
  venue: string;
  opponent?: string;
  competitionName?: string;
  responsibleAdminUid?: string;
  responsibleAdminEmail?: string;
  responsibleAdminName?: string;
  mediaId?: string;
  linkedFixtureId?: string;
  visibility: CalendarVisibility;
  status: PublicationStatus;
  reminderMinutesBefore?: number;
  isCancelled?: boolean;
  cancellationReason?: string;
  reviewNotes?: string;
  changeHistory?: CalendarChangeHistoryEntry[];
  authorId: string;
  createdAt: string;
  updatedAt: string;
}

export type ContactCategory =
  | 'General Enquiry'
  | 'Partnership & Sponsorship'
  | 'Club History & Photos'
  | 'Photo Consent / Removal Request'
  | 'Fixtures & Trials';

export type ContactStatus = 'new' | 'reviewed' | 'resolved';

export interface ContactSubmissionRecord {
  id: string;
  senderName: string;
  senderEmail: string;
  category: ContactCategory;
  subject: string;
  message: string;
  status: ContactStatus;
  createdAt: string;
}

export type AuditAction =
  | 'create'
  | 'update'
  | 'publish'
  | 'unpublish'
  | 'archive'
  | 'restore'
  | 'replace_media'
  | 'role_change'
  | 'invite_created'
  | 'invite_accepted'
  | 'invite_revoked'
  | 'admin_suspended'
  | 'admin_reactivated'
  | 'admin_revoked'
  | 'custom_role_change'
  | 'approval_decision'
  | 'design_publish'
  | 'data_export'
  | 'calendar_create'
  | 'calendar_update'
  | 'calendar_reschedule'
  | 'calendar_cancel'
  | 'settings_update';

export interface AuditLogRecord {
  id: string;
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
  timestamp: string;
}

export interface FormationTemplateSlot {
  slotKey: string;
  roleLabel: string;
  x: number;
  y: number;
}

export const FORMATIONS: Record<FormationCode, FormationTemplateSlot[]> = {
  '4-3-3': [
    { slotKey: 'gk', roleLabel: 'GK', x: 50, y: 88 },
    { slotKey: 'lb', roleLabel: 'LB', x: 16, y: 69 },
    { slotKey: 'lcb', roleLabel: 'CB', x: 38, y: 72 },
    { slotKey: 'rcb', roleLabel: 'CB', x: 62, y: 72 },
    { slotKey: 'rb', roleLabel: 'RB', x: 84, y: 69 },
    { slotKey: 'lcm', roleLabel: 'CM', x: 26, y: 47 },
    { slotKey: 'cdm', roleLabel: 'CDM', x: 50, y: 53 },
    { slotKey: 'rcm', roleLabel: 'CM', x: 74, y: 47 },
    { slotKey: 'lw', roleLabel: 'LW', x: 20, y: 22 },
    { slotKey: 'st', roleLabel: 'ST', x: 50, y: 16 },
    { slotKey: 'rw', roleLabel: 'RW', x: 80, y: 22 },
  ],
  '4-4-2': [
    { slotKey: 'gk', roleLabel: 'GK', x: 50, y: 88 },
    { slotKey: 'lb', roleLabel: 'LB', x: 16, y: 69 },
    { slotKey: 'lcb', roleLabel: 'CB', x: 38, y: 72 },
    { slotKey: 'rcb', roleLabel: 'CB', x: 62, y: 72 },
    { slotKey: 'rb', roleLabel: 'RB', x: 84, y: 69 },
    { slotKey: 'lm', roleLabel: 'LM', x: 16, y: 45 },
    { slotKey: 'lcm', roleLabel: 'CM', x: 39, y: 49 },
    { slotKey: 'rcm', roleLabel: 'CM', x: 61, y: 49 },
    { slotKey: 'rm', roleLabel: 'RM', x: 84, y: 45 },
    { slotKey: 'lst', roleLabel: 'ST', x: 38, y: 19 },
    { slotKey: 'rst', roleLabel: 'ST', x: 62, y: 19 },
  ],
  '4-2-3-1': [
    { slotKey: 'gk', roleLabel: 'GK', x: 50, y: 88 },
    { slotKey: 'lb', roleLabel: 'LB', x: 16, y: 70 },
    { slotKey: 'lcb', roleLabel: 'CB', x: 38, y: 73 },
    { slotKey: 'rcb', roleLabel: 'CB', x: 62, y: 73 },
    { slotKey: 'rb', roleLabel: 'RB', x: 84, y: 70 },
    { slotKey: 'ldm', roleLabel: 'CDM', x: 36, y: 53 },
    { slotKey: 'rdm', roleLabel: 'CDM', x: 64, y: 53 },
    { slotKey: 'lam', roleLabel: 'LW', x: 20, y: 33 },
    { slotKey: 'cam', roleLabel: 'CAM', x: 50, y: 35 },
    { slotKey: 'ram', roleLabel: 'RW', x: 80, y: 33 },
    { slotKey: 'st', roleLabel: 'ST', x: 50, y: 15 },
  ],
};

export const OFFICIAL_SECOND_TROPHY_MEDIA: MediaAsset = {
  id: 'official-trophy-2026-november',
  title: 'November 2026 WEMA FC Trophy Photograph',
  description:
    'Gold trophy from November 2026 inscribed "Sponsored by Ward administrator Benane · Shukri Ibrahim Abdi · 2025/2026".',
  category: 'Trophy cabinet',
  url: CLUB_IDENTITY.officialSecondTrophyUrl,
  altText:
    'WEMA FC November 2026 gold trophy sponsored by Ward Administrator Benane Shukri Ibrahim Abdi (2025/2026)',
  caption:
    'November 2026 Trophy · Sponsored by Ward Administrator Benane (Shukri Ibrahim Abdi · 2025/2026)',
  photoDate: 'November 2026',
  seasonYear: '2026',
  mediaKind: 'photo',
  assignedSection: 'Trophy Cabinet — Second 2026 Placeholder (trophy-2026-02)',
  focalX: 50,
  focalY: 45,
  cropAspect: '3:4',
  consentVerified: true,
  minorConsentConfirmed: false,
  status: 'published',
  uploadedBy: 'club-archive',
  displayOrder: 3,
  createdAt: '2026-11-24T19:46:44.000Z',
  updatedAt: '2026-12-02T00:00:00.000Z',
};

export const INITIAL_2026_TROPHIES: TrophyRecord[] = [
  {
    id: 'trophy-2026-01',
    title: '2026 Club Honour — Record 1',
    competitionName: 'Official Competition Name Awaiting Confirmation',
    seasonYear: '2026',
    achievement: '2026 Trophy Achievement (Details Pending Verification)',
    description:
      'Verified 2026 WEMA FC trophy record. Official competition name, match details, and presentation notes can be updated by club administrators.',
    historicalContext:
      'Part of WEMA FC’s 2026 honours archive. Preserved as an editable record until official documentation is confirmed.',
    confirmationStatus: 'awaiting_confirmation',
    status: 'published',
  },
  {
    id: 'trophy-2026-02',
    title: 'November 2026 Trophy Honour — Record 2',
    competitionName: 'Sponsored by Ward Administrator Benane (Shukri Ibrahim Abdi) · 2025/2026',
    seasonYear: '2026',
    achievement: 'November 2026 Trophy Honour (Details Awaiting Confirmation)',
    description:
      'November 2026 WEMA FC trophy record featuring the official gold trophy inscribed "Sponsored by Ward administrator Benane · Shukri Ibrahim Abdi · 2025/2026". Match details and official competition notes can be updated by club administrators.',
    historicalContext:
      'Part of WEMA FC’s 2026 honours archive (November 2026). Preserved with its presentation photograph until full tournament documentation is confirmed.',
    confirmationStatus: 'awaiting_confirmation',
    status: 'published',
  },
];

export const INITIAL_2010_HISTORY_MILESTONE: HistoryMilestoneRecord = {
  id: 'milestone-2010-founding',
  year: '2010',
  dateLabel: '2010 · Club Establishment',
  title: 'Founding of WEMA FC in Benane Town',
  story:
    'WEMA FC was established in 2010 in Benane Town, Garissa County, Kenya, laying the foundation for a community-anchored football institution built on discipline, pride, and heritage. Founding contributor names and archival photographs can be attached and expanded by club administrators.',
  achievementSummary: 'Official Club Founding Year',
  confirmationStatus: 'verified',
  displayOrder: 1,
  status: 'published',
};
