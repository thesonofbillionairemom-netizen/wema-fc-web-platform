import {
  addDoc,
  collection,
  deleteField,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '@/src/lib/firebase';
import {
  CoachStaffRecord,
  ConfirmationStatus,
  ContactCategory,
  ContactStatus,
  ContactSubmissionRecord,
  FixtureRecord,
  FormationCode,
  HallOfFameEntry,
  HistoryMilestoneRecord,
  INITIAL_2010_HISTORY_MILESTONE,
  INITIAL_2026_TROPHIES,
  LineupRecord,
  LineupSlot,
  LineupType,
  MatchStatus,
  NewsArticleRecord,
  NewsCategory,
  PlayerPosition,
  PlayerRecord,
  PublicationStatus,
  SeasonArchiveRecord,
  SquadStatus,
  TrophyRecord,
} from '@/src/types/club';
import { logAdminAction } from '@/src/services/auditService';
import { clampString, slugify, timestampToIso } from '@/src/services/firestoreUtils';

function sanitizeStatusForRole(status: PublicationStatus, canPublish: boolean): PublicationStatus {
  if (canPublish) return status;
  if (status === 'published' || status === 'approved' || status === 'archived') {
    return 'pending_review';
  }
  return status;
}

async function fetchPublishedCollection<T>(
  collectionName: string,
  mapper: (id: string, data: Record<string, unknown>) => T,
): Promise<T[]> {
  try {
    const q = query(collection(db, collectionName), where('status', '==', 'published'));
    const snap = await getDocs(q);
    return snap.docs.map((d) => mapper(d.id, d.data()));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, collectionName);
  }
}

async function fetchAdminCollection<T>(
  collectionName: string,
  actorUid: string,
  hasFullListAccess: boolean,
  mapper: (id: string, data: Record<string, unknown>) => T,
): Promise<T[]> {
  try {
    if (hasFullListAccess) {
      const snap = await getDocs(collection(db, collectionName));
      return snap.docs.map((d) => mapper(d.id, d.data()));
    }
    const [publishedSnap, ownSnap] = await Promise.all([
      getDocs(query(collection(db, collectionName), where('status', '==', 'published'))),
      getDocs(query(collection(db, collectionName), where('authorId', '==', actorUid))),
    ]);
    const map = new Map<string, T>();
    for (const d of [...publishedSnap.docs, ...ownSnap.docs]) {
      map.set(d.id, mapper(d.id, d.data()));
    }
    return Array.from(map.values());
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, collectionName);
  }
}

/* ===========================
 * TROPHIES
 * =========================== */
function mapTrophy(id: string, data: Record<string, unknown>): TrophyRecord {
  return {
    id,
    title: String(data.title ?? ''),
    competitionName: String(data.competitionName ?? ''),
    seasonYear: String(data.seasonYear ?? '2026'),
    achievement: String(data.achievement ?? ''),
    description: String(data.description ?? ''),
    historicalContext: String(data.historicalContext ?? ''),
    confirmationStatus: (data.confirmationStatus as ConfirmationStatus) || 'awaiting_confirmation',
    reviewNotes: data.reviewNotes ? String(data.reviewNotes) : undefined,
    status: (data.status as PublicationStatus) || 'draft',
    mediaId: data.mediaId ? String(data.mediaId) : undefined,
    authorId: data.authorId ? String(data.authorId) : undefined,
    createdAt: data.createdAt ? timestampToIso(data.createdAt) : undefined,
    updatedAt: data.updatedAt ? timestampToIso(data.updatedAt) : undefined,
  };
}

export async function fetchPublishedTrophies(): Promise<TrophyRecord[]> {
  const list = await fetchPublishedCollection('trophies', mapTrophy);
  return list.sort((a, b) => b.seasonYear.localeCompare(a.seasonYear) || a.id.localeCompare(b.id));
}

export async function fetchAdminTrophies(
  actorUid: string,
  isSuperAdmin: boolean,
): Promise<TrophyRecord[]> {
  const list = await fetchAdminCollection('trophies', actorUid, isSuperAdmin, mapTrophy);
  return list.sort((a, b) => b.seasonYear.localeCompare(a.seasonYear) || a.id.localeCompare(b.id));
}

export async function seedInitial2026Trophies(
  actorUid: string,
  actorEmail: string,
): Promise<void> {
  for (const trophy of INITIAL_2026_TROPHIES) {
    const ref = doc(db, 'trophies', trophy.id);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        title: trophy.title,
        competitionName: trophy.competitionName,
        seasonYear: trophy.seasonYear,
        achievement: trophy.achievement,
        description: trophy.description,
        historicalContext: trophy.historicalContext,
        confirmationStatus: trophy.confirmationStatus,
        status: trophy.status,
        authorId: actorUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await logAdminAction({
        actorUid,
        actorEmail,
        action: 'create',
        collectionName: 'trophies',
        recordId: trophy.id,
        summary: `Initialized editable 2026 trophy record (${trophy.id}).`,
      });
    }
  }
}

export async function saveTrophyRecord(
  actorUid: string,
  actorEmail: string,
  canPublish: boolean,
  input: Omit<TrophyRecord, 'id' | 'authorId' | 'createdAt' | 'updatedAt'> & { id?: string },
): Promise<string> {
  const safeStatus = sanitizeStatusForRole(input.status, canPublish);
  const seasonYear = clampString(input.seasonYear, 16).replace(/[^0-9-]/g, '') || '2026';

  if (input.id) {
    const path = `trophies/${input.id}`;
    const ref = doc(db, 'trophies', input.id);
    try {
      const existing = await getDoc(ref);
      if (!existing.exists()) {
        const createData: Record<string, unknown> = {
          title: clampString(input.title, 160),
          competitionName: clampString(input.competitionName, 160),
          seasonYear,
          achievement: clampString(input.achievement, 200),
          description: clampString(input.description, 2000),
          historicalContext: clampString(input.historicalContext, 2000),
          confirmationStatus: input.confirmationStatus,
          status: safeStatus,
          authorId: actorUid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        if (input.mediaId?.trim()) createData.mediaId = clampString(input.mediaId, 128);
        await setDoc(ref, createData);
      } else {
        const updateData: Record<string, unknown> = {
          title: clampString(input.title, 160),
          competitionName: clampString(input.competitionName, 160),
          seasonYear,
          achievement: clampString(input.achievement, 200),
          description: clampString(input.description, 2000),
          historicalContext: clampString(input.historicalContext, 2000),
          status: safeStatus,
          mediaId: input.mediaId?.trim() ? clampString(input.mediaId, 128) : deleteField(),
          updatedAt: serverTimestamp(),
        };
        if (canPublish) {
          updateData.confirmationStatus = input.confirmationStatus;
        }
        await updateDoc(ref, updateData);
      }
      await logAdminAction({
        actorUid,
        actorEmail,
        action: 'update',
        collectionName: 'trophies',
        recordId: input.id,
        summary: `Saved trophy record "${input.title}".`,
      });
      return input.id;
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  }

  try {
    const createData: Record<string, unknown> = {
      title: clampString(input.title, 160),
      competitionName: clampString(input.competitionName, 160),
      seasonYear,
      achievement: clampString(input.achievement, 200),
      description: clampString(input.description, 2000),
      historicalContext: clampString(input.historicalContext, 2000),
      confirmationStatus: input.confirmationStatus,
      status: safeStatus,
      authorId: actorUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (input.mediaId?.trim()) createData.mediaId = clampString(input.mediaId, 128);
    const created = await addDoc(collection(db, 'trophies'), createData);
    await logAdminAction({
      actorUid,
      actorEmail,
      action: safeStatus === 'published' ? 'publish' : 'create',
      collectionName: 'trophies',
      recordId: created.id,
      summary: `Created trophy record "${input.title}".`,
    });
    return created.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'trophies');
  }
}

/* ===========================
 * PLAYERS / SQUAD DIRECTORY
 * =========================== */
function mapPlayer(id: string, data: Record<string, unknown>): PlayerRecord {
  return {
    id,
    fullName: String(data.fullName ?? ''),
    position: (data.position as PlayerPosition) || 'Midfielder',
    squadNumber: typeof data.squadNumber === 'number' ? data.squadNumber : undefined,
    teamName: String(data.teamName ?? 'Senior First Team'),
    seasonYear: String(data.seasonYear ?? '2026'),
    nationality: data.nationality ? String(data.nationality) : undefined,
    squadStatus: (data.squadStatus as SquadStatus) || 'Active',
    biography: data.biography ? String(data.biography) : undefined,
    careerHistory: data.careerHistory ? String(data.careerHistory) : undefined,
    appearances: typeof data.appearances === 'number' ? data.appearances : undefined,
    goals: typeof data.goals === 'number' ? data.goals : undefined,
    assists: typeof data.assists === 'number' ? data.assists : undefined,
    cleanSheets: typeof data.cleanSheets === 'number' ? data.cleanSheets : undefined,
    confirmationStatus:
      (data.confirmationStatus as ConfirmationStatus) || 'awaiting_confirmation',
    reviewNotes: data.reviewNotes ? String(data.reviewNotes) : undefined,
    mediaId: data.mediaId ? String(data.mediaId) : undefined,
    status: (data.status as PublicationStatus) || 'draft',
    authorId: data.authorId ? String(data.authorId) : undefined,
    createdAt: data.createdAt ? timestampToIso(data.createdAt) : undefined,
    updatedAt: data.updatedAt ? timestampToIso(data.updatedAt) : undefined,
  };
}

export async function fetchPublishedPlayers(): Promise<PlayerRecord[]> {
  const list = await fetchPublishedCollection('players', mapPlayer);
  return list.sort(
    (a, b) => (a.squadNumber ?? 999) - (b.squadNumber ?? 999) || a.fullName.localeCompare(b.fullName),
  );
}

export async function fetchAdminPlayers(
  actorUid: string,
  isSuperAdmin: boolean,
): Promise<PlayerRecord[]> {
  const list = await fetchAdminCollection('players', actorUid, isSuperAdmin, mapPlayer);
  return list.sort(
    (a, b) => (a.squadNumber ?? 999) - (b.squadNumber ?? 999) || a.fullName.localeCompare(b.fullName),
  );
}

export async function savePlayerRecord(
  actorUid: string,
  actorEmail: string,
  canPublish: boolean,
  input: Omit<PlayerRecord, 'id' | 'authorId' | 'createdAt' | 'updatedAt'> & { id?: string },
): Promise<string> {
  const safeStatus = sanitizeStatusForRole(input.status, canPublish);
  const seasonYear = clampString(input.seasonYear, 16).replace(/[^0-9-]/g, '') || '2026';

  if (input.id) {
    const path = `players/${input.id}`;
    try {
      const updateData: Record<string, unknown> = {
        fullName: clampString(input.fullName, 120),
        position: input.position,
        teamName: clampString(input.teamName, 80),
        seasonYear,
        squadNumber:
          typeof input.squadNumber === 'number' && input.squadNumber >= 1 && input.squadNumber <= 99
            ? input.squadNumber
            : deleteField(),
        nationality: input.nationality?.trim()
          ? clampString(input.nationality, 80)
          : deleteField(),
        squadStatus: input.squadStatus || deleteField(),
        biography: input.biography?.trim() ? clampString(input.biography, 2000) : deleteField(),
        careerHistory: input.careerHistory?.trim()
          ? clampString(input.careerHistory, 2000)
          : deleteField(),
        appearances:
          typeof input.appearances === 'number' && input.appearances >= 0
            ? input.appearances
            : deleteField(),
        goals:
          typeof input.goals === 'number' && input.goals >= 0 ? input.goals : deleteField(),
        assists:
          typeof input.assists === 'number' && input.assists >= 0 ? input.assists : deleteField(),
        cleanSheets:
          typeof input.cleanSheets === 'number' && input.cleanSheets >= 0
            ? input.cleanSheets
            : deleteField(),
        mediaId: input.mediaId?.trim() ? clampString(input.mediaId, 128) : deleteField(),
        status: safeStatus,
        updatedAt: serverTimestamp(),
      };
      if (canPublish && input.confirmationStatus) {
        updateData.confirmationStatus = input.confirmationStatus;
      }
      await updateDoc(doc(db, 'players', input.id), updateData);
      await logAdminAction({
        actorUid,
        actorEmail,
        action:
          safeStatus === 'archived'
            ? 'archive'
            : safeStatus === 'published'
              ? 'publish'
              : 'update',
        collectionName: 'players',
        recordId: input.id,
        summary: `Updated player profile "${input.fullName}".`,
      });
      return input.id;
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  }

  try {
    const createData: Record<string, unknown> = {
      fullName: clampString(input.fullName, 120),
      position: input.position,
      teamName: clampString(input.teamName, 80),
      seasonYear,
      confirmationStatus: input.confirmationStatus || 'verified',
      status: safeStatus,
      authorId: actorUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (typeof input.squadNumber === 'number' && input.squadNumber >= 1 && input.squadNumber <= 99) {
      createData.squadNumber = input.squadNumber;
    }
    if (input.nationality?.trim()) createData.nationality = clampString(input.nationality, 80);
    if (input.squadStatus) createData.squadStatus = input.squadStatus;
    if (input.biography?.trim()) createData.biography = clampString(input.biography, 2000);
    if (input.careerHistory?.trim()) {
      createData.careerHistory = clampString(input.careerHistory, 2000);
    }
    if (typeof input.appearances === 'number' && input.appearances >= 0) {
      createData.appearances = input.appearances;
    }
    if (typeof input.goals === 'number' && input.goals >= 0) createData.goals = input.goals;
    if (typeof input.assists === 'number' && input.assists >= 0) createData.assists = input.assists;
    if (typeof input.cleanSheets === 'number' && input.cleanSheets >= 0) {
      createData.cleanSheets = input.cleanSheets;
    }
    if (input.mediaId?.trim()) createData.mediaId = clampString(input.mediaId, 128);

    const created = await addDoc(collection(db, 'players'), createData);
    await logAdminAction({
      actorUid,
      actorEmail,
      action: safeStatus === 'published' ? 'publish' : 'create',
      collectionName: 'players',
      recordId: created.id,
      summary: `Added player profile "${input.fullName}".`,
    });
    return created.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'players');
  }
}

/* ===========================
 * HALL OF FAME / LEGENDS
 * =========================== */
function mapLegend(id: string, data: Record<string, unknown>): HallOfFameEntry {
  return {
    id,
    fullName: String(data.fullName ?? ''),
    roleOrPosition: String(data.roleOrPosition ?? ''),
    yearsAssociated: String(data.yearsAssociated ?? ''),
    careerHighlights: data.careerHighlights ? String(data.careerHighlights) : undefined,
    contributions: data.contributions ? String(data.contributions) : undefined,
    biography: data.biography ? String(data.biography) : undefined,
    mediaId: data.mediaId ? String(data.mediaId) : undefined,
    galleryMediaIds: Array.isArray(data.galleryMediaIds)
      ? data.galleryMediaIds.map(String)
      : undefined,
    confirmationStatus: (data.confirmationStatus as ConfirmationStatus) || 'awaiting_confirmation',
    reviewNotes: data.reviewNotes ? String(data.reviewNotes) : undefined,
    status: (data.status as PublicationStatus) || 'draft',
    authorId: data.authorId ? String(data.authorId) : undefined,
    createdAt: data.createdAt ? timestampToIso(data.createdAt) : undefined,
    updatedAt: data.updatedAt ? timestampToIso(data.updatedAt) : undefined,
  };
}

export async function fetchPublishedHallOfFame(): Promise<HallOfFameEntry[]> {
  const list = await fetchPublishedCollection('hallOfFame', mapLegend);
  return list.sort((a, b) => a.fullName.localeCompare(b.fullName));
}

export async function fetchAdminHallOfFame(
  actorUid: string,
  isSuperAdmin: boolean,
): Promise<HallOfFameEntry[]> {
  const list = await fetchAdminCollection('hallOfFame', actorUid, isSuperAdmin, mapLegend);
  return list.sort((a, b) => a.fullName.localeCompare(b.fullName));
}

export async function saveHallOfFameEntry(
  actorUid: string,
  actorEmail: string,
  canPublish: boolean,
  input: Omit<HallOfFameEntry, 'id' | 'authorId' | 'createdAt' | 'updatedAt'> & { id?: string },
): Promise<string> {
  const safeStatus = sanitizeStatusForRole(input.status, canPublish);
  const galleryIds = (input.galleryMediaIds || []).filter(Boolean).slice(0, 8);

  if (input.id) {
    const path = `hallOfFame/${input.id}`;
    try {
      const updateData: Record<string, unknown> = {
        fullName: clampString(input.fullName, 120),
        roleOrPosition: clampString(input.roleOrPosition, 120),
        yearsAssociated: clampString(input.yearsAssociated, 60),
        careerHighlights: input.careerHighlights?.trim()
          ? clampString(input.careerHighlights, 2000)
          : deleteField(),
        contributions: input.contributions?.trim()
          ? clampString(input.contributions, 2000)
          : deleteField(),
        biography: input.biography?.trim() ? clampString(input.biography, 2000) : deleteField(),
        mediaId: input.mediaId?.trim() ? clampString(input.mediaId, 128) : deleteField(),
        galleryMediaIds: galleryIds.length > 0 ? galleryIds : deleteField(),
        status: safeStatus,
        updatedAt: serverTimestamp(),
      };
      if (canPublish) updateData.confirmationStatus = input.confirmationStatus;
      await updateDoc(doc(db, 'hallOfFame', input.id), updateData);
      await logAdminAction({
        actorUid,
        actorEmail,
        action: 'update',
        collectionName: 'hallOfFame',
        recordId: input.id,
        summary: `Updated Hall of Fame entry "${input.fullName}".`,
      });
      return input.id;
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  }

  try {
    const createData: Record<string, unknown> = {
      fullName: clampString(input.fullName, 120),
      roleOrPosition: clampString(input.roleOrPosition, 120),
      yearsAssociated: clampString(input.yearsAssociated, 60),
      confirmationStatus: input.confirmationStatus,
      status: safeStatus,
      authorId: actorUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (input.careerHighlights?.trim()) {
      createData.careerHighlights = clampString(input.careerHighlights, 2000);
    }
    if (input.contributions?.trim()) {
      createData.contributions = clampString(input.contributions, 2000);
    }
    if (input.biography?.trim()) createData.biography = clampString(input.biography, 2000);
    if (input.mediaId?.trim()) createData.mediaId = clampString(input.mediaId, 128);
    if (galleryIds.length > 0) createData.galleryMediaIds = galleryIds;

    const created = await addDoc(collection(db, 'hallOfFame'), createData);
    await logAdminAction({
      actorUid,
      actorEmail,
      action: safeStatus === 'published' ? 'publish' : 'create',
      collectionName: 'hallOfFame',
      recordId: created.id,
      summary: `Added Hall of Fame honouree "${input.fullName}".`,
    });
    return created.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'hallOfFame');
  }
}

/* ===========================
 * HISTORY MILESTONES (2010+)
 * =========================== */
function mapMilestone(id: string, data: Record<string, unknown>): HistoryMilestoneRecord {
  return {
    id,
    year: String(data.year ?? '2010'),
    dateLabel: String(data.dateLabel ?? ''),
    title: String(data.title ?? ''),
    story: String(data.story ?? ''),
    achievementSummary: data.achievementSummary ? String(data.achievementSummary) : undefined,
    mediaId: data.mediaId ? String(data.mediaId) : undefined,
    confirmationStatus: (data.confirmationStatus as ConfirmationStatus) || 'awaiting_confirmation',
    reviewNotes: data.reviewNotes ? String(data.reviewNotes) : undefined,
    displayOrder: typeof data.displayOrder === 'number' ? data.displayOrder : undefined,
    status: (data.status as PublicationStatus) || 'draft',
    authorId: data.authorId ? String(data.authorId) : undefined,
    createdAt: data.createdAt ? timestampToIso(data.createdAt) : undefined,
    updatedAt: data.updatedAt ? timestampToIso(data.updatedAt) : undefined,
  };
}

export async function fetchPublishedHistoryMilestones(): Promise<HistoryMilestoneRecord[]> {
  const list = await fetchPublishedCollection('historyMilestones', mapMilestone);
  const items = list.length > 0 ? list : [INITIAL_2010_HISTORY_MILESTONE];
  return items.sort(
    (a, b) => a.year.localeCompare(b.year) || (a.displayOrder ?? 99) - (b.displayOrder ?? 99),
  );
}

export async function fetchAdminHistoryMilestones(
  actorUid: string,
  isSuperAdmin: boolean,
): Promise<HistoryMilestoneRecord[]> {
  const list = await fetchAdminCollection('historyMilestones', actorUid, isSuperAdmin, mapMilestone);
  return list.sort(
    (a, b) => a.year.localeCompare(b.year) || (a.displayOrder ?? 99) - (b.displayOrder ?? 99),
  );
}

export async function seedFounding2010Milestone(
  actorUid: string,
  actorEmail: string,
): Promise<void> {
  const ref = doc(db, 'historyMilestones', INITIAL_2010_HISTORY_MILESTONE.id);
  const snap = await getDoc(ref);
  if (!snap.exists()) {
    await setDoc(ref, {
      year: INITIAL_2010_HISTORY_MILESTONE.year,
      dateLabel: INITIAL_2010_HISTORY_MILESTONE.dateLabel,
      title: INITIAL_2010_HISTORY_MILESTONE.title,
      story: INITIAL_2010_HISTORY_MILESTONE.story,
      achievementSummary: INITIAL_2010_HISTORY_MILESTONE.achievementSummary,
      confirmationStatus: INITIAL_2010_HISTORY_MILESTONE.confirmationStatus,
      displayOrder: INITIAL_2010_HISTORY_MILESTONE.displayOrder,
      status: INITIAL_2010_HISTORY_MILESTONE.status,
      authorId: actorUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await logAdminAction({
      actorUid,
      actorEmail,
      action: 'create',
      collectionName: 'historyMilestones',
      recordId: INITIAL_2010_HISTORY_MILESTONE.id,
      summary: 'Initialized WEMA FC 2010 founding history milestone.',
    });
  }
}

export async function saveHistoryMilestone(
  actorUid: string,
  actorEmail: string,
  canPublish: boolean,
  input: Omit<HistoryMilestoneRecord, 'id' | 'authorId' | 'createdAt' | 'updatedAt'> & {
    id?: string;
  },
): Promise<string> {
  const safeStatus = sanitizeStatusForRole(input.status, canPublish);
  const year = clampString(input.year, 16).replace(/[^0-9-]/g, '') || '2010';

  if (input.id) {
    const path = `historyMilestones/${input.id}`;
    const ref = doc(db, 'historyMilestones', input.id);
    try {
      const existing = await getDoc(ref);
      if (!existing.exists()) {
        const createData: Record<string, unknown> = {
          year,
          dateLabel: clampString(input.dateLabel, 60),
          title: clampString(input.title, 160),
          story: clampString(input.story, 4000),
          confirmationStatus: input.confirmationStatus,
          status: safeStatus,
          authorId: actorUid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        if (input.achievementSummary?.trim()) {
          createData.achievementSummary = clampString(input.achievementSummary, 300);
        }
        if (input.mediaId?.trim()) createData.mediaId = clampString(input.mediaId, 128);
        if (typeof input.displayOrder === 'number') createData.displayOrder = input.displayOrder;
        await setDoc(ref, createData);
      } else {
        const updateData: Record<string, unknown> = {
          year,
          dateLabel: clampString(input.dateLabel, 60),
          title: clampString(input.title, 160),
          story: clampString(input.story, 4000),
          achievementSummary: input.achievementSummary?.trim()
            ? clampString(input.achievementSummary, 300)
            : deleteField(),
          mediaId: input.mediaId?.trim() ? clampString(input.mediaId, 128) : deleteField(),
          displayOrder:
            typeof input.displayOrder === 'number' ? input.displayOrder : deleteField(),
          status: safeStatus,
          updatedAt: serverTimestamp(),
        };
        if (canPublish) updateData.confirmationStatus = input.confirmationStatus;
        await updateDoc(ref, updateData);
      }
      await logAdminAction({
        actorUid,
        actorEmail,
        action: 'update',
        collectionName: 'historyMilestones',
        recordId: input.id,
        summary: `Saved history milestone "${input.year} · ${input.title}".`,
      });
      return input.id;
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  }

  try {
    const createData: Record<string, unknown> = {
      year,
      dateLabel: clampString(input.dateLabel, 60),
      title: clampString(input.title, 160),
      story: clampString(input.story, 4000),
      confirmationStatus: input.confirmationStatus,
      status: safeStatus,
      authorId: actorUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (input.achievementSummary?.trim()) {
      createData.achievementSummary = clampString(input.achievementSummary, 300);
    }
    if (input.mediaId?.trim()) createData.mediaId = clampString(input.mediaId, 128);
    if (typeof input.displayOrder === 'number') createData.displayOrder = input.displayOrder;

    const created = await addDoc(collection(db, 'historyMilestones'), createData);
    await logAdminAction({
      actorUid,
      actorEmail,
      action: safeStatus === 'published' ? 'publish' : 'create',
      collectionName: 'historyMilestones',
      recordId: created.id,
      summary: `Added history milestone "${input.year} · ${input.title}".`,
    });
    return created.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'historyMilestones');
  }
}

/* ===========================
 * TACTICAL LINEUPS
 * =========================== */
function mapLineup(id: string, data: Record<string, unknown>): LineupRecord {
  return {
    id,
    title: String(data.title ?? ''),
    lineupType: (data.lineupType as LineupType) || 'current',
    formation: (data.formation as FormationCode) || '4-3-3',
    seasonYear: String(data.seasonYear ?? '2026'),
    matchDate: data.matchDate ? String(data.matchDate) : undefined,
    opponent: data.opponent ? String(data.opponent) : undefined,
    notes: data.notes ? String(data.notes) : undefined,
    slots: Array.isArray(data.slots) ? (data.slots as LineupSlot[]) : [],
    confirmationStatus: (data.confirmationStatus as ConfirmationStatus) || 'awaiting_confirmation',
    reviewNotes: data.reviewNotes ? String(data.reviewNotes) : undefined,
    status: (data.status as PublicationStatus) || 'draft',
    authorId: data.authorId ? String(data.authorId) : undefined,
    createdAt: data.createdAt ? timestampToIso(data.createdAt) : undefined,
    updatedAt: data.updatedAt ? timestampToIso(data.updatedAt) : undefined,
  };
}

export async function fetchPublishedLineups(): Promise<LineupRecord[]> {
  const list = await fetchPublishedCollection('lineups', mapLineup);
  return list.sort((a, b) => b.seasonYear.localeCompare(a.seasonYear));
}

export async function fetchAdminLineups(
  actorUid: string,
  isSuperAdmin: boolean,
): Promise<LineupRecord[]> {
  const list = await fetchAdminCollection('lineups', actorUid, isSuperAdmin, mapLineup);
  return list.sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
}

export async function saveLineupRecord(
  actorUid: string,
  actorEmail: string,
  canPublish: boolean,
  input: Omit<LineupRecord, 'id' | 'authorId' | 'createdAt' | 'updatedAt'> & { id?: string },
): Promise<string> {
  const safeStatus = sanitizeStatusForRole(input.status, canPublish);
  const seasonYear = clampString(input.seasonYear, 16).replace(/[^0-9-]/g, '') || '2026';
  const cleanSlots = input.slots.slice(0, 18).map((slot) => {
    const clean: LineupSlot = {
      slotKey: slot.slotKey,
      roleLabel: slot.roleLabel,
      x: slot.x,
      y: slot.y,
    };
    if (slot.playerId) clean.playerId = slot.playerId;
    if (slot.playerName?.trim()) clean.playerName = clampString(slot.playerName, 100);
    if (typeof slot.shirtNumber === 'number') clean.shirtNumber = slot.shirtNumber;
    if (slot.mediaId) clean.mediaId = slot.mediaId;
    return clean;
  });

  if (input.id) {
    const path = `lineups/${input.id}`;
    try {
      const updateData: Record<string, unknown> = {
        title: clampString(input.title, 160),
        lineupType: input.lineupType,
        formation: input.formation,
        seasonYear,
        matchDate: input.matchDate?.trim() ? clampString(input.matchDate, 40) : deleteField(),
        opponent: input.opponent?.trim() ? clampString(input.opponent, 120) : deleteField(),
        notes: input.notes?.trim() ? clampString(input.notes, 2000) : deleteField(),
        slots: cleanSlots,
        status: safeStatus,
        updatedAt: serverTimestamp(),
      };
      if (canPublish) updateData.confirmationStatus = input.confirmationStatus;
      await updateDoc(doc(db, 'lineups', input.id), updateData);
      await logAdminAction({
        actorUid,
        actorEmail,
        action: 'update',
        collectionName: 'lineups',
        recordId: input.id,
        summary: `Updated lineup "${input.title}" (${input.formation}).`,
      });
      return input.id;
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  }

  try {
    const createData: Record<string, unknown> = {
      title: clampString(input.title, 160),
      lineupType: input.lineupType,
      formation: input.formation,
      seasonYear,
      slots: cleanSlots,
      confirmationStatus: input.confirmationStatus,
      status: safeStatus,
      authorId: actorUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (input.matchDate?.trim()) createData.matchDate = clampString(input.matchDate, 40);
    if (input.opponent?.trim()) createData.opponent = clampString(input.opponent, 120);
    if (input.notes?.trim()) createData.notes = clampString(input.notes, 2000);

    const created = await addDoc(collection(db, 'lineups'), createData);
    await logAdminAction({
      actorUid,
      actorEmail,
      action: safeStatus === 'published' ? 'publish' : 'create',
      collectionName: 'lineups',
      recordId: created.id,
      summary: `Created tactical lineup "${input.title}" (${input.formation}).`,
    });
    return created.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'lineups');
  }
}

/* ===========================
 * FIXTURES & RESULTS
 * =========================== */
function mapFixture(id: string, data: Record<string, unknown>): FixtureRecord {
  return {
    id,
    competitionName: String(data.competitionName ?? ''),
    opponent: String(data.opponent ?? ''),
    venue: String(data.venue ?? ''),
    isHome: Boolean(data.isHome),
    matchDate: String(data.matchDate ?? ''),
    seasonYear: data.seasonYear ? String(data.seasonYear) : undefined,
    matchState: (data.matchState as MatchStatus) || 'scheduled',
    matchType: (data.matchType as FixtureRecord['matchType']) || undefined,
    wemaScore: typeof data.wemaScore === 'number' ? data.wemaScore : undefined,
    opponentScore: typeof data.opponentScore === 'number' ? data.opponentScore : undefined,
    manOfTheMatch: data.manOfTheMatch ? String(data.manOfTheMatch) : undefined,
    matchReport: data.matchReport ? String(data.matchReport) : undefined,
    mediaId: data.mediaId ? String(data.mediaId) : undefined,
    galleryMediaIds: Array.isArray(data.galleryMediaIds)
      ? data.galleryMediaIds.map(String)
      : undefined,
    lineupId: data.lineupId ? String(data.lineupId) : undefined,
    linkedCalendarEventId: data.linkedCalendarEventId
      ? String(data.linkedCalendarEventId)
      : undefined,
    reviewNotes: data.reviewNotes ? String(data.reviewNotes) : undefined,
    status: (data.status as PublicationStatus) || 'draft',
    authorId: data.authorId ? String(data.authorId) : undefined,
    createdAt: data.createdAt ? timestampToIso(data.createdAt) : undefined,
    updatedAt: data.updatedAt ? timestampToIso(data.updatedAt) : undefined,
  };
}

export async function fetchPublishedFixtures(): Promise<FixtureRecord[]> {
  const list = await fetchPublishedCollection('fixtures', mapFixture);
  return list.sort((a, b) => b.matchDate.localeCompare(a.matchDate));
}

export async function fetchAdminFixtures(
  actorUid: string,
  isSuperAdmin: boolean,
): Promise<FixtureRecord[]> {
  const list = await fetchAdminCollection('fixtures', actorUid, isSuperAdmin, mapFixture);
  return list.sort((a, b) => b.matchDate.localeCompare(a.matchDate));
}

export async function saveFixtureRecord(
  actorUid: string,
  actorEmail: string,
  canPublish: boolean,
  input: Omit<FixtureRecord, 'id' | 'authorId' | 'createdAt' | 'updatedAt'> & { id?: string },
): Promise<string> {
  const safeStatus = sanitizeStatusForRole(input.status, canPublish);
  const galleryIds = (input.galleryMediaIds || []).filter(Boolean).slice(0, 12);

  if (input.id) {
    const path = `fixtures/${input.id}`;
    try {
      const updateData: Record<string, unknown> = {
        competitionName: clampString(input.competitionName, 160),
        opponent: clampString(input.opponent, 120),
        venue: clampString(input.venue, 160),
        isHome: Boolean(input.isHome),
        matchDate: clampString(input.matchDate, 40),
        seasonYear: input.seasonYear?.trim() ? clampString(input.seasonYear, 16) : deleteField(),
        matchState: input.matchState,
        matchType: input.matchType || deleteField(),
        wemaScore:
          typeof input.wemaScore === 'number' && input.wemaScore >= 0
            ? input.wemaScore
            : deleteField(),
        opponentScore:
          typeof input.opponentScore === 'number' && input.opponentScore >= 0
            ? input.opponentScore
            : deleteField(),
        manOfTheMatch: input.manOfTheMatch?.trim()
          ? clampString(input.manOfTheMatch, 120)
          : deleteField(),
        matchReport: input.matchReport?.trim()
          ? clampString(input.matchReport, 4000)
          : deleteField(),
        mediaId: input.mediaId?.trim() ? clampString(input.mediaId, 128) : deleteField(),
        galleryMediaIds: galleryIds.length > 0 ? galleryIds : deleteField(),
        lineupId: input.lineupId?.trim() ? clampString(input.lineupId, 128) : deleteField(),
        linkedCalendarEventId: input.linkedCalendarEventId?.trim()
          ? clampString(input.linkedCalendarEventId, 128)
          : deleteField(),
        status: safeStatus,
        updatedAt: serverTimestamp(),
      };
      await updateDoc(doc(db, 'fixtures', input.id), updateData);
      await logAdminAction({
        actorUid,
        actorEmail,
        action: 'update',
        collectionName: 'fixtures',
        recordId: input.id,
        summary: `Updated fixture WEMA FC vs ${input.opponent}.`,
      });
      return input.id;
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  }

  try {
    const createData: Record<string, unknown> = {
      competitionName: clampString(input.competitionName, 160),
      opponent: clampString(input.opponent, 120),
      venue: clampString(input.venue, 160),
      isHome: Boolean(input.isHome),
      matchDate: clampString(input.matchDate, 40),
      matchState: input.matchState,
      status: safeStatus,
      authorId: actorUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (input.seasonYear?.trim()) createData.seasonYear = clampString(input.seasonYear, 16);
    if (input.matchType) createData.matchType = input.matchType;
    if (typeof input.wemaScore === 'number' && input.wemaScore >= 0) {
      createData.wemaScore = input.wemaScore;
    }
    if (typeof input.opponentScore === 'number' && input.opponentScore >= 0) {
      createData.opponentScore = input.opponentScore;
    }
    if (input.manOfTheMatch?.trim()) {
      createData.manOfTheMatch = clampString(input.manOfTheMatch, 120);
    }
    if (input.matchReport?.trim()) createData.matchReport = clampString(input.matchReport, 4000);
    if (input.mediaId?.trim()) createData.mediaId = clampString(input.mediaId, 128);
    if (galleryIds.length > 0) createData.galleryMediaIds = galleryIds;
    if (input.lineupId?.trim()) createData.lineupId = clampString(input.lineupId, 128);
    if (input.linkedCalendarEventId?.trim()) {
      createData.linkedCalendarEventId = clampString(input.linkedCalendarEventId, 128);
    }

    const created = await addDoc(collection(db, 'fixtures'), createData);
    await logAdminAction({
      actorUid,
      actorEmail,
      action: safeStatus === 'published' ? 'publish' : 'create',
      collectionName: 'fixtures',
      recordId: created.id,
      summary: `Created fixture WEMA FC vs ${input.opponent}.`,
    });
    return created.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'fixtures');
  }
}

/* ===========================
 * NEWSROOM
 * =========================== */
function mapNews(id: string, data: Record<string, unknown>): NewsArticleRecord {
  return {
    id,
    title: String(data.title ?? ''),
    slug: String(data.slug ?? id),
    category: (data.category as NewsCategory) || 'Announcement',
    excerpt: String(data.excerpt ?? ''),
    body: String(data.body ?? ''),
    authorName: String(data.authorName ?? 'WEMA FC Editorial'),
    featured: Boolean(data.featured),
    mediaId: data.mediaId ? String(data.mediaId) : undefined,
    reviewNotes: data.reviewNotes ? String(data.reviewNotes) : undefined,
    status: (data.status as PublicationStatus) || 'draft',
    authorId: data.authorId ? String(data.authorId) : undefined,
    createdAt: data.createdAt ? timestampToIso(data.createdAt) : undefined,
    updatedAt: data.updatedAt ? timestampToIso(data.updatedAt) : undefined,
  };
}

export async function fetchPublishedNews(): Promise<NewsArticleRecord[]> {
  const list = await fetchPublishedCollection('news', mapNews);
  return list.sort(
    (a, b) =>
      Number(b.featured) - Number(a.featured) ||
      (b.createdAt || '').localeCompare(a.createdAt || ''),
  );
}

export async function fetchAdminNews(
  actorUid: string,
  isSuperAdmin: boolean,
): Promise<NewsArticleRecord[]> {
  const list = await fetchAdminCollection('news', actorUid, isSuperAdmin, mapNews);
  return list.sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
}

export async function saveNewsArticle(
  actorUid: string,
  actorEmail: string,
  canPublish: boolean,
  input: Omit<NewsArticleRecord, 'id' | 'authorId' | 'createdAt' | 'updatedAt' | 'slug'> & {
    id?: string;
    slug?: string;
  },
): Promise<string> {
  const safeStatus = sanitizeStatusForRole(input.status, canPublish);
  const safeSlug = slugify(input.slug?.trim() || input.title);

  if (input.id) {
    const path = `news/${input.id}`;
    try {
      const updateData: Record<string, unknown> = {
        title: clampString(input.title, 180),
        slug: safeSlug,
        category: input.category,
        excerpt: clampString(input.excerpt, 400),
        body: clampString(input.body, 12000),
        authorName: clampString(input.authorName, 120),
        featured: Boolean(input.featured),
        mediaId: input.mediaId?.trim() ? clampString(input.mediaId, 128) : deleteField(),
        status: safeStatus,
        updatedAt: serverTimestamp(),
      };
      await updateDoc(doc(db, 'news', input.id), updateData);
      await logAdminAction({
        actorUid,
        actorEmail,
        action: 'update',
        collectionName: 'news',
        recordId: input.id,
        summary: `Updated news article "${input.title}".`,
      });
      return input.id;
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  }

  try {
    const createData: Record<string, unknown> = {
      title: clampString(input.title, 180),
      slug: safeSlug,
      category: input.category,
      excerpt: clampString(input.excerpt, 400),
      body: clampString(input.body, 12000),
      authorName: clampString(input.authorName, 120),
      featured: Boolean(input.featured),
      status: safeStatus,
      authorId: actorUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (input.mediaId?.trim()) createData.mediaId = clampString(input.mediaId, 128);

    const created = await addDoc(collection(db, 'news'), createData);
    await logAdminAction({
      actorUid,
      actorEmail,
      action: safeStatus === 'published' ? 'publish' : 'create',
      collectionName: 'news',
      recordId: created.id,
      summary: `Published news item "${input.title}".`,
    });
    return created.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'news');
  }
}

/* ===========================
 * CONTACT & PHOTO CONSENT SUBMISSIONS
 * =========================== */
export async function submitContactForm(input: {
  senderName: string;
  senderEmail: string;
  category: ContactCategory;
  subject: string;
  message: string;
}): Promise<string> {
  const path = 'contactSubmissions';
  try {
    const created = await addDoc(collection(db, path), {
      senderName: clampString(input.senderName, 120),
      senderEmail: clampString(input.senderEmail, 200),
      category: input.category,
      subject: clampString(input.subject, 160),
      message: clampString(input.message, 4000),
      status: 'new',
      createdAt: serverTimestamp(),
    });
    return created.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchContactSubmissionsAdmin(
  canViewInbox: boolean,
): Promise<ContactSubmissionRecord[]> {
  if (!canViewInbox) return [];
  const path = 'contactSubmissions';
  try {
    const snap = await getDocs(collection(db, path));
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          senderName: String(data.senderName ?? ''),
          senderEmail: String(data.senderEmail ?? ''),
          category: (data.category as ContactCategory) || 'General Enquiry',
          subject: String(data.subject ?? ''),
          message: String(data.message ?? ''),
          status: (data.status as ContactStatus) || 'new',
          createdAt: timestampToIso(data.createdAt),
        };
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function updateContactSubmissionStatus(
  actorUid: string,
  actorEmail: string,
  submissionId: string,
  status: ContactStatus,
): Promise<void> {
  const path = `contactSubmissions/${submissionId}`;
  try {
    await updateDoc(doc(db, 'contactSubmissions', submissionId), { status });
    await logAdminAction({
      actorUid,
      actorEmail,
      action: 'update',
      collectionName: 'contactSubmissions',
      recordId: submissionId,
      summary: `Marked contact submission ${submissionId} as ${status}.`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

/* ===========================
 * COACHES & TECHNICAL STAFF
 * =========================== */
function mapCoachStaff(id: string, data: Record<string, unknown>): CoachStaffRecord {
  return {
    id,
    fullName: String(data.fullName ?? ''),
    roleTitle: String(data.roleTitle ?? ''),
    seasonYears: String(data.seasonYears ?? '2026'),
    tenureStatus: (data.tenureStatus as CoachStaffRecord['tenureStatus']) || 'Current',
    biography: data.biography ? String(data.biography) : undefined,
    achievements: data.achievements ? String(data.achievements) : undefined,
    mediaId: data.mediaId ? String(data.mediaId) : undefined,
    confirmationStatus: (data.confirmationStatus as ConfirmationStatus) || 'verified',
    reviewNotes: data.reviewNotes ? String(data.reviewNotes) : undefined,
    status: (data.status as PublicationStatus) || 'draft',
    authorId: data.authorId ? String(data.authorId) : undefined,
    createdAt: data.createdAt ? timestampToIso(data.createdAt) : undefined,
    updatedAt: data.updatedAt ? timestampToIso(data.updatedAt) : undefined,
  };
}

export async function fetchPublishedCoaches(): Promise<CoachStaffRecord[]> {
  const list = await fetchPublishedCollection('coaches', mapCoachStaff);
  return list.sort((a, b) => a.fullName.localeCompare(b.fullName));
}

export async function fetchAdminCoaches(
  actorUid: string,
  hasFullAccess: boolean,
): Promise<CoachStaffRecord[]> {
  const list = await fetchAdminCollection('coaches', actorUid, hasFullAccess, mapCoachStaff);
  return list.sort((a, b) => a.fullName.localeCompare(b.fullName));
}

export async function saveCoachRecord(
  actorUid: string,
  actorEmail: string,
  canPublish: boolean,
  input: Omit<CoachStaffRecord, 'id' | 'authorId' | 'createdAt' | 'updatedAt'> & { id?: string },
): Promise<string> {
  const safeStatus = sanitizeStatusForRole(input.status, canPublish);

  if (input.id) {
    const path = `coaches/${input.id}`;
    try {
      const updateData: Record<string, unknown> = {
        fullName: clampString(input.fullName, 120),
        roleTitle: clampString(input.roleTitle, 120),
        seasonYears: clampString(input.seasonYears, 60),
        tenureStatus: input.tenureStatus,
        biography: input.biography?.trim() ? clampString(input.biography, 2000) : deleteField(),
        achievements: input.achievements?.trim()
          ? clampString(input.achievements, 2000)
          : deleteField(),
        mediaId: input.mediaId?.trim() ? clampString(input.mediaId, 128) : deleteField(),
        confirmationStatus: input.confirmationStatus,
        status: safeStatus,
        updatedAt: serverTimestamp(),
      };
      await updateDoc(doc(db, 'coaches', input.id), updateData);
      await logAdminAction({
        actorUid,
        actorEmail,
        action: safeStatus === 'published' ? 'publish' : 'update',
        collectionName: 'coaches',
        recordId: input.id,
        summary: `Updated coach/staff profile "${input.fullName}" (${input.roleTitle}).`,
      });
      return input.id;
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  }

  try {
    const createData: Record<string, unknown> = {
      fullName: clampString(input.fullName, 120),
      roleTitle: clampString(input.roleTitle, 120),
      seasonYears: clampString(input.seasonYears, 60),
      tenureStatus: input.tenureStatus,
      confirmationStatus: input.confirmationStatus || 'verified',
      status: safeStatus,
      authorId: actorUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (input.biography?.trim()) createData.biography = clampString(input.biography, 2000);
    if (input.achievements?.trim()) createData.achievements = clampString(input.achievements, 2000);
    if (input.mediaId?.trim()) createData.mediaId = clampString(input.mediaId, 128);

    const created = await addDoc(collection(db, 'coaches'), createData);
    await logAdminAction({
      actorUid,
      actorEmail,
      action: safeStatus === 'published' ? 'publish' : 'create',
      collectionName: 'coaches',
      recordId: created.id,
      summary: `Added coach/staff profile "${input.fullName}" (${input.roleTitle}).`,
    });
    return created.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'coaches');
  }
}

/* ===========================
 * SEASON ARCHIVES (2010+)
 * =========================== */
function mapSeasonArchive(id: string, data: Record<string, unknown>): SeasonArchiveRecord {
  return {
    id,
    seasonYear: String(data.seasonYear ?? '2010'),
    headCoach: data.headCoach ? String(data.headCoach) : undefined,
    captain: data.captain ? String(data.captain) : undefined,
    competitionsSummary: data.competitionsSummary ? String(data.competitionsSummary) : undefined,
    finalStanding: data.finalStanding ? String(data.finalStanding) : undefined,
    matchesPlayed: typeof data.matchesPlayed === 'number' ? data.matchesPlayed : undefined,
    wins: typeof data.wins === 'number' ? data.wins : undefined,
    draws: typeof data.draws === 'number' ? data.draws : undefined,
    losses: typeof data.losses === 'number' ? data.losses : undefined,
    goalsFor: typeof data.goalsFor === 'number' ? data.goalsFor : undefined,
    goalsAgainst: typeof data.goalsAgainst === 'number' ? data.goalsAgainst : undefined,
    highlightsSummary: String(data.highlightsSummary ?? ''),
    notablePlayers: data.notablePlayers ? String(data.notablePlayers) : undefined,
    mediaId: data.mediaId ? String(data.mediaId) : undefined,
    galleryMediaIds: Array.isArray(data.galleryMediaIds)
      ? data.galleryMediaIds.map(String)
      : undefined,
    confirmationStatus: (data.confirmationStatus as ConfirmationStatus) || 'awaiting_confirmation',
    reviewNotes: data.reviewNotes ? String(data.reviewNotes) : undefined,
    status: (data.status as PublicationStatus) || 'draft',
    authorId: data.authorId ? String(data.authorId) : undefined,
    createdAt: data.createdAt ? timestampToIso(data.createdAt) : undefined,
    updatedAt: data.updatedAt ? timestampToIso(data.updatedAt) : undefined,
  };
}

export async function fetchPublishedSeasonArchives(): Promise<SeasonArchiveRecord[]> {
  const list = await fetchPublishedCollection('seasonArchives', mapSeasonArchive);
  return list.sort((a, b) => b.seasonYear.localeCompare(a.seasonYear));
}

export async function fetchAdminSeasonArchives(
  actorUid: string,
  hasFullAccess: boolean,
): Promise<SeasonArchiveRecord[]> {
  const list = await fetchAdminCollection(
    'seasonArchives',
    actorUid,
    hasFullAccess,
    mapSeasonArchive,
  );
  return list.sort((a, b) => b.seasonYear.localeCompare(a.seasonYear));
}

export async function saveSeasonArchiveRecord(
  actorUid: string,
  actorEmail: string,
  canPublish: boolean,
  input: Omit<SeasonArchiveRecord, 'id' | 'authorId' | 'createdAt' | 'updatedAt'> & {
    id?: string;
  },
): Promise<string> {
  const safeStatus = sanitizeStatusForRole(input.status, canPublish);
  const seasonYear = clampString(input.seasonYear, 16).replace(/[^0-9-]/g, '') || '2010';
  const galleryIds = (input.galleryMediaIds || []).filter(Boolean).slice(0, 12);

  if (input.id) {
    const path = `seasonArchives/${input.id}`;
    try {
      const updateData: Record<string, unknown> = {
        seasonYear,
        headCoach: input.headCoach?.trim() ? clampString(input.headCoach, 120) : deleteField(),
        captain: input.captain?.trim() ? clampString(input.captain, 120) : deleteField(),
        competitionsSummary: input.competitionsSummary?.trim()
          ? clampString(input.competitionsSummary, 500)
          : deleteField(),
        finalStanding: input.finalStanding?.trim()
          ? clampString(input.finalStanding, 200)
          : deleteField(),
        matchesPlayed:
          typeof input.matchesPlayed === 'number' && input.matchesPlayed >= 0
            ? input.matchesPlayed
            : deleteField(),
        wins: typeof input.wins === 'number' && input.wins >= 0 ? input.wins : deleteField(),
        draws: typeof input.draws === 'number' && input.draws >= 0 ? input.draws : deleteField(),
        losses: typeof input.losses === 'number' && input.losses >= 0 ? input.losses : deleteField(),
        goalsFor:
          typeof input.goalsFor === 'number' && input.goalsFor >= 0 ? input.goalsFor : deleteField(),
        goalsAgainst:
          typeof input.goalsAgainst === 'number' && input.goalsAgainst >= 0
            ? input.goalsAgainst
            : deleteField(),
        highlightsSummary: clampString(input.highlightsSummary, 4000),
        notablePlayers: input.notablePlayers?.trim()
          ? clampString(input.notablePlayers, 1000)
          : deleteField(),
        mediaId: input.mediaId?.trim() ? clampString(input.mediaId, 128) : deleteField(),
        galleryMediaIds: galleryIds.length > 0 ? galleryIds : deleteField(),
        confirmationStatus: input.confirmationStatus,
        status: safeStatus,
        updatedAt: serverTimestamp(),
      };
      await updateDoc(doc(db, 'seasonArchives', input.id), updateData);
      await logAdminAction({
        actorUid,
        actorEmail,
        action: safeStatus === 'published' ? 'publish' : 'update',
        collectionName: 'seasonArchives',
        recordId: input.id,
        summary: `Updated season archive ${seasonYear}.`,
      });
      return input.id;
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  }

  try {
    const createData: Record<string, unknown> = {
      seasonYear,
      highlightsSummary: clampString(input.highlightsSummary, 4000),
      confirmationStatus: input.confirmationStatus || 'awaiting_confirmation',
      status: safeStatus,
      authorId: actorUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (input.headCoach?.trim()) createData.headCoach = clampString(input.headCoach, 120);
    if (input.captain?.trim()) createData.captain = clampString(input.captain, 120);
    if (input.competitionsSummary?.trim()) {
      createData.competitionsSummary = clampString(input.competitionsSummary, 500);
    }
    if (input.finalStanding?.trim()) {
      createData.finalStanding = clampString(input.finalStanding, 200);
    }
    if (typeof input.matchesPlayed === 'number' && input.matchesPlayed >= 0) {
      createData.matchesPlayed = input.matchesPlayed;
    }
    if (typeof input.wins === 'number' && input.wins >= 0) createData.wins = input.wins;
    if (typeof input.draws === 'number' && input.draws >= 0) createData.draws = input.draws;
    if (typeof input.losses === 'number' && input.losses >= 0) createData.losses = input.losses;
    if (typeof input.goalsFor === 'number' && input.goalsFor >= 0) {
      createData.goalsFor = input.goalsFor;
    }
    if (typeof input.goalsAgainst === 'number' && input.goalsAgainst >= 0) {
      createData.goalsAgainst = input.goalsAgainst;
    }
    if (input.notablePlayers?.trim()) {
      createData.notablePlayers = clampString(input.notablePlayers, 1000);
    }
    if (input.mediaId?.trim()) createData.mediaId = clampString(input.mediaId, 128);
    if (galleryIds.length > 0) createData.galleryMediaIds = galleryIds;

    const created = await addDoc(collection(db, 'seasonArchives'), createData);
    await logAdminAction({
      actorUid,
      actorEmail,
      action: safeStatus === 'published' ? 'publish' : 'create',
      collectionName: 'seasonArchives',
      recordId: created.id,
      summary: `Archived WEMA FC season ${seasonYear}.`,
    });
    return created.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'seasonArchives');
  }
}
