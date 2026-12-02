import { collection, doc, getDoc, getDocs, query, serverTimestamp, updateDoc, where } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '@/src/lib/firebase';
import { PublicationStatus } from '@/src/types/club';
import { logAdminAction } from '@/src/services/auditService';
import { logSecurityEvent } from '@/src/services/rbacService';

export interface ArchivedRecordItem {
  collectionName:
    | 'media'
    | 'trophies'
    | 'players'
    | 'coaches'
    | 'seasonArchives'
    | 'hallOfFame'
    | 'historyMilestones'
    | 'lineups'
    | 'fixtures'
    | 'news'
    | 'calendarEvents';
  collectionLabel: string;
  id: string;
  title: string;
  updatedAt?: string;
}

const CONTENT_COLLECTIONS: {
  name: ArchivedRecordItem['collectionName'];
  label: string;
  titleField: string;
}[] = [
  { name: 'media', label: 'Club Media', titleField: 'title' },
  { name: 'trophies', label: 'Trophy Cabinet', titleField: 'title' },
  { name: 'players', label: 'Squad Directory', titleField: 'fullName' },
  { name: 'coaches', label: 'Coaches & Staff', titleField: 'fullName' },
  { name: 'seasonArchives', label: 'Season Archives (2010+)', titleField: 'seasonYear' },
  { name: 'hallOfFame', label: 'Hall of Fame', titleField: 'fullName' },
  { name: 'historyMilestones', label: 'History Milestones', titleField: 'title' },
  { name: 'lineups', label: 'Tactical Lineups', titleField: 'title' },
  { name: 'fixtures', label: 'Fixtures & Results', titleField: 'opponent' },
  { name: 'news', label: 'Newsroom', titleField: 'title' },
  { name: 'calendarEvents', label: 'Club Calendar', titleField: 'title' },
];

export async function exportClubArchiveBackup(actor: {
  uid: string;
  email: string;
  role: string;
}): Promise<{ recordCount: number; filename: string }> {
  const [
    ownershipSnap,
    settingsMainSnap,
    settingsDraftSnap,
    adminRolesSnap,
    customRolesSnap,
    trophiesSnap,
    mediaSnap,
    playersSnap,
    coachesSnap,
    seasonArchivesSnap,
    hallOfFameSnap,
    historySnap,
    lineupsSnap,
    fixturesSnap,
    newsSnap,
    calendarSnap,
    auditSnap,
  ] = await Promise.all([
    getDoc(doc(db, 'platformOwnership', 'owner')).catch(() => null),
    getDoc(doc(db, 'clubSettings', 'main')).catch(() => null),
    getDoc(doc(db, 'clubSettings', 'draft')).catch(() => null),
    getDocs(collection(db, 'adminRoles')).catch(() => null),
    getDocs(collection(db, 'customRoles')).catch(() => null),
    getDocs(collection(db, 'trophies')).catch(() => null),
    getDocs(collection(db, 'media')).catch(() => null),
    getDocs(collection(db, 'players')).catch(() => null),
    getDocs(collection(db, 'coaches')).catch(() => null),
    getDocs(collection(db, 'seasonArchives')).catch(() => null),
    getDocs(collection(db, 'hallOfFame')).catch(() => null),
    getDocs(collection(db, 'historyMilestones')).catch(() => null),
    getDocs(collection(db, 'lineups')).catch(() => null),
    getDocs(collection(db, 'fixtures')).catch(() => null),
    getDocs(collection(db, 'news')).catch(() => null),
    getDocs(collection(db, 'calendarEvents')).catch(() => null),
    getDocs(collection(db, 'auditLogs')).catch(() => null),
  ]);

  const mapDocs = (snap: { docs: Array<{ id: string; data: () => unknown }> } | null) =>
    snap
      ? snap.docs.map((d) => ({ id: d.id, ...(d.data() as Record<string, unknown>) }))
      : [];

  const collections = {
    platformOwnership: ownershipSnap?.exists() ? ownershipSnap.data() : null,
    clubSettingsMain: settingsMainSnap?.exists() ? settingsMainSnap.data() : null,
    clubSettingsDraft: settingsDraftSnap?.exists() ? settingsDraftSnap.data() : null,
    adminRoles: mapDocs(adminRolesSnap),
    customRoles: mapDocs(customRolesSnap),
    trophies: mapDocs(trophiesSnap),
    media: mapDocs(mediaSnap),
    players: mapDocs(playersSnap),
    coaches: mapDocs(coachesSnap),
    seasonArchives: mapDocs(seasonArchivesSnap),
    hallOfFame: mapDocs(hallOfFameSnap),
    historyMilestones: mapDocs(historySnap),
    lineups: mapDocs(lineupsSnap),
    fixtures: mapDocs(fixturesSnap),
    news: mapDocs(newsSnap),
    calendarEvents: mapDocs(calendarSnap),
    auditLogs: mapDocs(auditSnap),
  };

  const recordCount =
    collections.adminRoles.length +
    collections.customRoles.length +
    collections.trophies.length +
    collections.media.length +
    collections.players.length +
    collections.coaches.length +
    collections.seasonArchives.length +
    collections.hallOfFame.length +
    collections.historyMilestones.length +
    collections.lineups.length +
    collections.fixtures.length +
    collections.news.length +
    collections.calendarEvents.length +
    collections.auditLogs.length;

  const bundle = {
    club: 'WEMA FC — Official Club Portal',
    exportedAt: new Date().toISOString(),
    exportedBy: {
      uid: actor.uid,
      email: actor.email,
      role: actor.role,
    },
    recordCount,
    collections,
  };

  const dateStamp = new Date().toISOString().slice(0, 10);
  const filename = `wema-fc-backup-${dateStamp}.json`;
  const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);

  await logAdminAction({
    actorUid: actor.uid,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: 'data_export',
    collectionName: 'systemBackup',
    recordId: filename,
    summary: `Exported verified WEMA FC JSON backup (${recordCount} records).`,
  });

  await logSecurityEvent({
    actorUid: actor.uid,
    actorEmail: actor.email,
    eventType: 'backup_exported',
    severity: 'info',
    details: `Exported full club archive backup (${filename}, ${recordCount} records).`,
  });

  return { recordCount, filename };
}

export async function fetchArchivedContentSummary(): Promise<ArchivedRecordItem[]> {
  const results: ArchivedRecordItem[] = [];

  await Promise.all(
    CONTENT_COLLECTIONS.map(async (cfg) => {
      try {
        const snap = await getDocs(
          query(collection(db, cfg.name), where('status', '==', 'archived')),
        );
        for (const d of snap.docs) {
          const data = d.data();
          const rawTitle = data[cfg.titleField];
          const title =
            cfg.name === 'fixtures'
              ? `WEMA FC vs ${String(rawTitle || d.id)}`
              : String(rawTitle || d.id);
          results.push({
            collectionName: cfg.name,
            collectionLabel: cfg.label,
            id: d.id,
            title,
          });
        }
      } catch {
        // Skip collections unreadable by current permissions
      }
    }),
  );

  return results.sort((a, b) => a.collectionLabel.localeCompare(b.collectionLabel) || a.title.localeCompare(b.title));
}

export async function restoreArchivedRecord(params: {
  actorUid: string;
  actorEmail: string;
  actorRole: string;
  collectionName: ArchivedRecordItem['collectionName'];
  recordId: string;
  title: string;
  targetStatus: Extract<PublicationStatus, 'draft' | 'published'>;
}): Promise<void> {
  const path = `${params.collectionName}/${params.recordId}`;
  try {
    await updateDoc(doc(db, params.collectionName, params.recordId), {
      status: params.targetStatus,
      updatedAt: serverTimestamp(),
    });
    await logAdminAction({
      actorUid: params.actorUid,
      actorEmail: params.actorEmail,
      actorRole: params.actorRole,
      action: 'restore',
      collectionName: params.collectionName,
      recordId: params.recordId,
      summary: `Restored archived ${params.collectionName} record "${params.title}" to ${params.targetStatus}.`,
      previousValue: 'archived',
      newValue: params.targetStatus,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}
