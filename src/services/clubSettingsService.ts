import {
  deleteField,
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '@/src/lib/firebase';
import { CLUB_IDENTITY, ClubSettingsRecord } from '@/src/types/club';
import {
  AnnouncementBannerConfig,
  ApprovalPoliciesConfig,
  CalendarSettingsConfig,
  DEFAULT_CALENDAR_SETTINGS,
  DEFAULT_HOMEPAGE_SECTIONS,
  GalleryLayoutMode,
  HomepageSectionConfig,
} from '@/src/types/rbac';
import { clampString, timestampToIso } from '@/src/services/firestoreUtils';
import { logAdminAction } from '@/src/services/auditService';

const MAIN_DOC_ID = 'main';
const DRAFT_DOC_ID = 'draft';

export const DEFAULT_CLUB_SETTINGS: ClubSettingsRecord = {
  id: MAIN_DOC_ID,
  officialName: CLUB_IDENTITY.officialName,
  primaryTagline: CLUB_IDENTITY.primaryTagline,
  secondaryIdentity: CLUB_IDENTITY.secondaryIdentity,
  location: CLUB_IDENTITY.location,
  establishedYear: CLUB_IDENTITY.establishedYear,
  heroDescription:
    'The permanent digital home of WEMA FC. From our founding in 2010 in Benane Town, Garissa County, this portal preserves our history, celebrates our community, and records every verified milestone.',
  heroPrimaryCtaLabel: 'View Fixtures',
  heroSecondaryCtaLabel: 'Match Highlights',
  galleryLayout: 'grid-3',
  featuredTrophiesLimit: 4,
  featuredPlayersLimit: 4,
  announcementBanner: {
    enabled: false,
    text: '',
    linkLabel: '',
    linkTo: '',
  },
  homepageSections: DEFAULT_HOMEPAGE_SECTIONS,
  navigationLabels: {},
  approvalPolicies: {
    requireApprovalForEditors: true,
    requireApprovalForHomepageDesign: false,
    requireApprovalForFixtures: true,
    requireApprovalForPlayers: true,
    requireApprovalForTrophies: true,
    requireApprovalForHistory: true,
    requireApprovalForNews: true,
    requireApprovalForMedia: true,
    requireApprovalForCalendar: true,
  },
  calendarSettings: DEFAULT_CALENDAR_SETTINGS,
};

function normalizeHomepageSections(raw: unknown): HomepageSectionConfig[] {
  if (!Array.isArray(raw) || raw.length === 0) {
    return DEFAULT_HOMEPAGE_SECTIONS;
  }
  const byId = new Map<string, HomepageSectionConfig>();
  for (const item of raw) {
    if (item && typeof item === 'object' && 'id' in item) {
      const rec = item as Partial<HomepageSectionConfig>;
      const fallback = DEFAULT_HOMEPAGE_SECTIONS.find((d) => d.id === rec.id);
      if (fallback) {
        byId.set(fallback.id, {
          id: fallback.id,
          label: fallback.label,
          visible: typeof rec.visible === 'boolean' ? rec.visible : fallback.visible,
          customTitle: rec.customTitle?.trim() || fallback.customTitle,
          customSubtitle: rec.customSubtitle?.trim() || fallback.customSubtitle,
        });
      }
    }
  }
  const ordered = Array.from(byId.values());
  for (const def of DEFAULT_HOMEPAGE_SECTIONS) {
    if (!byId.has(def.id)) ordered.push(def);
  }
  return ordered;
}

function mapClubSettingsDoc(id: string, data: Record<string, unknown>): ClubSettingsRecord {
  const bannerRaw =
    data.announcementBanner && typeof data.announcementBanner === 'object'
      ? (data.announcementBanner as Partial<AnnouncementBannerConfig>)
      : undefined;

  const policiesRaw =
    data.approvalPolicies && typeof data.approvalPolicies === 'object'
      ? (data.approvalPolicies as Partial<ApprovalPoliciesConfig>)
      : undefined;

  const calendarRaw =
    data.calendarSettings && typeof data.calendarSettings === 'object'
      ? (data.calendarSettings as Partial<CalendarSettingsConfig>)
      : undefined;

  const navRaw =
    data.navigationLabels && typeof data.navigationLabels === 'object'
      ? (data.navigationLabels as Record<string, unknown>)
      : undefined;

  const navLabels: Record<string, string> = {};
  if (navRaw) {
    for (const [k, v] of Object.entries(navRaw)) {
      if (typeof v === 'string' && v.trim()) {
        navLabels[k] = clampString(v, 40);
      }
    }
  }

  const baseRequireEditors = policiesRaw ? policiesRaw.requireApprovalForEditors !== false : true;

  return {
    id,
    officialName: String(data.officialName || DEFAULT_CLUB_SETTINGS.officialName),
    primaryTagline: String(data.primaryTagline || DEFAULT_CLUB_SETTINGS.primaryTagline),
    secondaryIdentity: String(data.secondaryIdentity || DEFAULT_CLUB_SETTINGS.secondaryIdentity),
    location: String(data.location || DEFAULT_CLUB_SETTINGS.location),
    establishedYear: Number(data.establishedYear || DEFAULT_CLUB_SETTINGS.establishedYear),
    heroMediaId: data.heroMediaId ? String(data.heroMediaId) : undefined,
    logoMediaId: data.logoMediaId ? String(data.logoMediaId) : undefined,
    altLogoMediaIds: Array.isArray(data.altLogoMediaIds)
      ? data.altLogoMediaIds.map(String).filter(Boolean).slice(0, 6)
      : undefined,
    heroDescription: data.heroDescription
      ? String(data.heroDescription)
      : DEFAULT_CLUB_SETTINGS.heroDescription,
    heroPrimaryCtaLabel:
      data.heroPrimaryCtaLabel && data.heroPrimaryCtaLabel !== 'Explore Club Heritage'
        ? String(data.heroPrimaryCtaLabel)
        : DEFAULT_CLUB_SETTINGS.heroPrimaryCtaLabel,
    heroSecondaryCtaLabel:
      data.heroSecondaryCtaLabel && data.heroSecondaryCtaLabel !== 'Trophy Cabinet'
        ? String(data.heroSecondaryCtaLabel)
        : DEFAULT_CLUB_SETTINGS.heroSecondaryCtaLabel,
    galleryLayout:
      data.galleryLayout === 'grid-2' ||
      data.galleryLayout === 'grid-3' ||
      data.galleryLayout === 'editorial'
        ? (data.galleryLayout as GalleryLayoutMode)
        : 'grid-3',
    featuredTrophiesLimit:
      typeof data.featuredTrophiesLimit === 'number' ? data.featuredTrophiesLimit : 4,
    featuredPlayersLimit:
      typeof data.featuredPlayersLimit === 'number' ? data.featuredPlayersLimit : 4,
    announcementBanner: bannerRaw
      ? {
          enabled: Boolean(bannerRaw.enabled),
          text: String(bannerRaw.text || ''),
          linkLabel: bannerRaw.linkLabel ? String(bannerRaw.linkLabel) : '',
          linkTo: bannerRaw.linkTo ? String(bannerRaw.linkTo) : '',
        }
      : DEFAULT_CLUB_SETTINGS.announcementBanner,
    homepageSections: normalizeHomepageSections(data.homepageSections),
    navigationLabels: navLabels,
    approvalPolicies: {
      requireApprovalForEditors: baseRequireEditors,
      requireApprovalForHomepageDesign: Boolean(policiesRaw?.requireApprovalForHomepageDesign),
      requireApprovalForFixtures:
        policiesRaw?.requireApprovalForFixtures !== undefined
          ? Boolean(policiesRaw.requireApprovalForFixtures)
          : baseRequireEditors,
      requireApprovalForPlayers:
        policiesRaw?.requireApprovalForPlayers !== undefined
          ? Boolean(policiesRaw.requireApprovalForPlayers)
          : baseRequireEditors,
      requireApprovalForTrophies:
        policiesRaw?.requireApprovalForTrophies !== undefined
          ? Boolean(policiesRaw.requireApprovalForTrophies)
          : baseRequireEditors,
      requireApprovalForHistory:
        policiesRaw?.requireApprovalForHistory !== undefined
          ? Boolean(policiesRaw.requireApprovalForHistory)
          : baseRequireEditors,
      requireApprovalForNews:
        policiesRaw?.requireApprovalForNews !== undefined
          ? Boolean(policiesRaw.requireApprovalForNews)
          : baseRequireEditors,
      requireApprovalForMedia:
        policiesRaw?.requireApprovalForMedia !== undefined
          ? Boolean(policiesRaw.requireApprovalForMedia)
          : baseRequireEditors,
      requireApprovalForCalendar:
        policiesRaw?.requireApprovalForCalendar !== undefined
          ? Boolean(policiesRaw.requireApprovalForCalendar)
          : baseRequireEditors,
    },
    calendarSettings: calendarRaw
      ? {
          matchReminderMinutes:
            typeof calendarRaw.matchReminderMinutes === 'number'
              ? calendarRaw.matchReminderMinutes
              : DEFAULT_CALENDAR_SETTINGS.matchReminderMinutes,
          trainingReminderMinutes:
            typeof calendarRaw.trainingReminderMinutes === 'number'
              ? calendarRaw.trainingReminderMinutes
              : DEFAULT_CALENDAR_SETTINGS.trainingReminderMinutes,
          meetingReminderMinutes:
            typeof calendarRaw.meetingReminderMinutes === 'number'
              ? calendarRaw.meetingReminderMinutes
              : DEFAULT_CALENDAR_SETTINGS.meetingReminderMinutes,
          tournamentReminderMinutes:
            typeof calendarRaw.tournamentReminderMinutes === 'number'
              ? calendarRaw.tournamentReminderMinutes
              : DEFAULT_CALENDAR_SETTINGS.tournamentReminderMinutes,
          specialEventReminderMinutes:
            typeof calendarRaw.specialEventReminderMinutes === 'number'
              ? calendarRaw.specialEventReminderMinutes
              : DEFAULT_CALENDAR_SETTINGS.specialEventReminderMinutes,
        }
      : DEFAULT_CALENDAR_SETTINGS,
    updatedBy: data.updatedBy ? String(data.updatedBy) : undefined,
    updatedAt: data.updatedAt ? timestampToIso(data.updatedAt) : undefined,
  };
}

export async function fetchClubSettings(target: 'main' | 'draft' = 'main'): Promise<ClubSettingsRecord> {
  const path = `clubSettings/${target}`;
  try {
    const snap = await getDoc(doc(db, 'clubSettings', target));
    if (!snap.exists()) {
      if (target === 'draft') {
        return fetchClubSettings('main');
      }
      return DEFAULT_CLUB_SETTINGS;
    }
    return mapClubSettingsDoc(snap.id, snap.data());
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export type ClubSettingsInput = Omit<ClubSettingsRecord, 'id' | 'updatedBy' | 'updatedAt'>;

function buildSettingsPayload(
  actorUid: string,
  input: ClubSettingsInput,
  isUpdate: boolean,
): Record<string, unknown> {
  const payload: Record<string, unknown> = {
    officialName: clampString(input.officialName, 80),
    primaryTagline: clampString(input.primaryTagline, 200),
    secondaryIdentity: clampString(input.secondaryIdentity, 120),
    location: clampString(input.location, 160),
    establishedYear: Math.min(2100, Math.max(1900, Number(input.establishedYear) || 2010)),
    updatedBy: actorUid,
    updatedAt: serverTimestamp(),
  };

  const assignOptionalString = (key: string, val: string | undefined, max: number) => {
    if (val?.trim()) {
      payload[key] = clampString(val, max);
    } else if (isUpdate) {
      payload[key] = deleteField();
    }
  };

  assignOptionalString('heroMediaId', input.heroMediaId, 128);
  assignOptionalString('logoMediaId', input.logoMediaId, 128);
  if (input.altLogoMediaIds && input.altLogoMediaIds.length > 0) {
    payload.altLogoMediaIds = input.altLogoMediaIds
      .map((id) => clampString(id, 128))
      .filter(Boolean)
      .slice(0, 6);
  } else if (isUpdate) {
    payload.altLogoMediaIds = deleteField();
  }
  assignOptionalString('heroDescription', input.heroDescription, 500);
  assignOptionalString('heroPrimaryCtaLabel', input.heroPrimaryCtaLabel, 60);
  assignOptionalString('heroSecondaryCtaLabel', input.heroSecondaryCtaLabel, 60);

  if (input.galleryLayout) {
    payload.galleryLayout = input.galleryLayout;
  }
  if (typeof input.featuredTrophiesLimit === 'number') {
    payload.featuredTrophiesLimit = Math.min(12, Math.max(1, input.featuredTrophiesLimit));
  }
  if (typeof input.featuredPlayersLimit === 'number') {
    payload.featuredPlayersLimit = Math.min(16, Math.max(1, input.featuredPlayersLimit));
  }
  if (input.announcementBanner) {
    payload.announcementBanner = {
      enabled: Boolean(input.announcementBanner.enabled),
      text: clampString(input.announcementBanner.text || '', 240),
      linkLabel: clampString(input.announcementBanner.linkLabel || '', 50),
      linkTo: clampString(input.announcementBanner.linkTo || '', 120),
    };
  }
  if (input.homepageSections && input.homepageSections.length > 0) {
    payload.homepageSections = input.homepageSections.slice(0, 15).map((sec) => ({
      id: sec.id,
      label: clampString(sec.label, 80),
      visible: Boolean(sec.visible),
      ...(sec.customTitle?.trim() ? { customTitle: clampString(sec.customTitle, 140) } : {}),
      ...(sec.customSubtitle?.trim() ? { customSubtitle: clampString(sec.customSubtitle, 400) } : {}),
    }));
  }
  if (input.navigationLabels) {
    const cleanNav: Record<string, string> = {};
    for (const [k, v] of Object.entries(input.navigationLabels)) {
      if (v?.trim()) cleanNav[clampString(k, 40)] = clampString(v, 40);
    }
    payload.navigationLabels = cleanNav;
  }
  if (input.approvalPolicies) {
    const p = input.approvalPolicies;
    payload.approvalPolicies = {
      requireApprovalForEditors: Boolean(p.requireApprovalForEditors),
      requireApprovalForHomepageDesign: Boolean(p.requireApprovalForHomepageDesign),
      requireApprovalForFixtures: p.requireApprovalForFixtures ?? Boolean(p.requireApprovalForEditors),
      requireApprovalForPlayers: p.requireApprovalForPlayers ?? Boolean(p.requireApprovalForEditors),
      requireApprovalForTrophies: p.requireApprovalForTrophies ?? Boolean(p.requireApprovalForEditors),
      requireApprovalForHistory: p.requireApprovalForHistory ?? Boolean(p.requireApprovalForEditors),
      requireApprovalForNews: p.requireApprovalForNews ?? Boolean(p.requireApprovalForEditors),
      requireApprovalForMedia: p.requireApprovalForMedia ?? Boolean(p.requireApprovalForEditors),
      requireApprovalForCalendar: p.requireApprovalForCalendar ?? Boolean(p.requireApprovalForEditors),
    };
  }
  if (input.calendarSettings) {
    const c = input.calendarSettings;
    const clampMins = (val: number | undefined, fallback: number) =>
      typeof val === 'number' && !Number.isNaN(val)
        ? Math.min(43200, Math.max(0, Math.round(val)))
        : fallback;
    payload.calendarSettings = {
      matchReminderMinutes: clampMins(
        c.matchReminderMinutes,
        DEFAULT_CALENDAR_SETTINGS.matchReminderMinutes,
      ),
      trainingReminderMinutes: clampMins(
        c.trainingReminderMinutes,
        DEFAULT_CALENDAR_SETTINGS.trainingReminderMinutes,
      ),
      meetingReminderMinutes: clampMins(
        c.meetingReminderMinutes,
        DEFAULT_CALENDAR_SETTINGS.meetingReminderMinutes,
      ),
      tournamentReminderMinutes: clampMins(
        c.tournamentReminderMinutes,
        DEFAULT_CALENDAR_SETTINGS.tournamentReminderMinutes,
      ),
      specialEventReminderMinutes: clampMins(
        c.specialEventReminderMinutes,
        DEFAULT_CALENDAR_SETTINGS.specialEventReminderMinutes,
      ),
    };
  }

  return payload;
}

export async function saveClubSettings(
  actorUid: string,
  actorEmail: string,
  input: ClubSettingsInput,
  options: { target?: 'main' | 'draft'; actorRole?: string; summary?: string } = {},
): Promise<void> {
  const targetDoc = options.target || MAIN_DOC_ID;
  const path = `clubSettings/${targetDoc}`;
  const ref = doc(db, 'clubSettings', targetDoc);

  try {
    const existing = await getDoc(ref);
    if (!existing.exists()) {
      await setDoc(ref, buildSettingsPayload(actorUid, input, false));
    } else {
      await updateDoc(ref, buildSettingsPayload(actorUid, input, true));
    }

    await logAdminAction({
      actorUid,
      actorEmail,
      actorRole: options.actorRole,
      action: targetDoc === 'main' ? 'design_publish' : 'update',
      collectionName: 'clubSettings',
      recordId: targetDoc,
      summary:
        options.summary ||
        (targetDoc === 'draft'
          ? 'Saved interface & homepage layout changes to Draft preview.'
          : 'Published official club branding & website interface settings live.'),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function publishDraftClubSettings(
  actorUid: string,
  actorEmail: string,
  actorRole: string,
): Promise<void> {
  const draft = await fetchClubSettings(DRAFT_DOC_ID);
  const { id: _id, updatedBy: _u, updatedAt: _t, ...input } = draft;
  await saveClubSettings(actorUid, actorEmail, input, {
    target: 'main',
    actorRole,
    summary: 'Published saved Draft interface layout to live public website.',
  });
}

export async function assignMediaToClubSlot(
  actorUid: string,
  actorEmail: string,
  slot: 'hero' | 'logo',
  mediaId: string | null,
): Promise<void> {
  const current = await fetchClubSettings('main');
  const { id: _id, updatedBy: _u, updatedAt: _t, ...rest } = current;
  await saveClubSettings(
    actorUid,
    actorEmail,
    {
      ...rest,
      heroMediaId: slot === 'hero' ? mediaId || undefined : current.heroMediaId,
      logoMediaId: slot === 'logo' ? mediaId || undefined : current.logoMediaId,
    },
    {
      target: 'main',
      summary: `Assigned ${slot === 'hero' ? 'Homepage Hero' : 'Official Club Crest'} media slot (${mediaId || 'cleared'}).`,
    },
  );
}
