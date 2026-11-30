import {
  addDoc,
  collection,
  deleteField,
  doc,
  getDocs,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { getDownloadURL, updateMetadata, uploadBytesResumable, UploadTask } from 'firebase/storage';
import { auth, db, getStorageRef, handleFirestoreError, OperationType } from '@/src/lib/firebase';
import {
  CLUB_IDENTITY,
  ClubSettingsRecord,
  CropAspect,
  FixtureRecord,
  HallOfFameEntry,
  HistoryMilestoneRecord,
  MediaAsset,
  MediaCategory,
  MediaVersionRecord,
  NewsArticleRecord,
  PlayerRecord,
  PublicationStatus,
  TrophyRecord,
} from '@/src/types/club';
import { logAdminAction } from '@/src/services/auditService';
import { assignMediaToClubSlot } from '@/src/services/clubSettingsService';
import { clampString, slugify, timestampToIso } from '@/src/services/firestoreUtils';

export function isValidMediaUrl(value: string): boolean {
  const trimmed = value.trim();
  if (trimmed.length < 8 || trimmed.length > 2000) return false;
  return (
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    (trimmed.startsWith('/') && !trimmed.startsWith('//'))
  );
}

const ALLOWED_IMAGE_MIME = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/avif']);
const MAX_FILE_BYTES = 5 * 1024 * 1024;

export interface UploadController {
  promise: Promise<{ url: string; storagePath: string }>;
  cancel: () => void;
}

export type StorageMediaFolder =
  | 'branding'
  | 'teams'
  | 'players'
  | 'trophies'
  | 'history'
  | 'matches'
  | 'news'
  | 'community';

export const STORAGE_FOLDER_BY_CATEGORY: Record<MediaCategory, StorageMediaFolder> = {
  'Club identity and logo': 'branding',
  'Sponsors and partners': 'branding',
  'Homepage hero': 'teams',
  'Coaching staff': 'teams',
  'Club management': 'teams',
  'Training sessions': 'teams',
  'Players and team portraits': 'players',
  'Trophy cabinet': 'trophies',
  'Historical photographs': 'history',
  'Matches and matchday photographs': 'matches',
  'Fixtures and competitions': 'matches',
  'News and announcements': 'news',
  'Supporters and community': 'community',
  'Other club media': 'community',
};

export function resolveMediaStorageFolder(category: MediaCategory): StorageMediaFolder {
  return STORAGE_FOLDER_BY_CATEGORY[category] ?? 'community';
}

export async function syncStorageAssetVisibility(
  storagePath: string | undefined,
  status: PublicationStatus,
): Promise<void> {
  if (!storagePath?.trim()) return;
  try {
    const storageRef = getStorageRef(storagePath);
    await updateMetadata(storageRef, {
      customMetadata: {
        visibility: status === 'published' ? 'public' : 'private',
      },
    });
  } catch (err) {
    // Non-fatal if referencing an external URL or if Storage bucket activation is still pending
    console.warn('Unable to sync Storage visibility metadata:', err);
  }
}

export function startMediaFileUpload(
  file: File,
  category: MediaCategory,
  uploadedBy: string,
  onProgress: (percent: number) => void,
  initialVisibility: 'public' | 'private' = 'private',
): UploadController {
  if (!auth.currentUser || !auth.currentUser.emailVerified) {
    return {
      promise: Promise.reject(
        new Error('You must be signed in with a verified Google administrator account to upload media.'),
      ),
      cancel: () => {},
    };
  }
  if (!ALLOWED_IMAGE_MIME.has(file.type)) {
    return {
      promise: Promise.reject(
        new Error('Unsupported file format. Please select a JPG, PNG, WebP, or AVIF image.'),
      ),
      cancel: () => {},
    };
  }
  if (file.size > MAX_FILE_BYTES) {
    return {
      promise: Promise.reject(
        new Error('Image exceeds the 5 MB limit. Please optimize or compress the photograph first.'),
      ),
      cancel: () => {},
    };
  }

  const folder = resolveMediaStorageFolder(category);
  const ext = file.name.split('.').pop()?.toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg';
  const baseName = slugify(file.name.replace(/\.[^.]+$/, ''));
  const storagePath = `media/${folder}/${Date.now()}-${baseName}.${ext}`;
  const storageRef = getStorageRef(storagePath);

  let task: UploadTask | null = null;
  const promise = new Promise<{ url: string; storagePath: string }>((resolve, reject) => {
    try {
      task = uploadBytesResumable(storageRef, file, {
        contentType: file.type,
        customMetadata: {
          uploadedBy,
          category,
          folder,
          visibility: initialVisibility,
        },
      });

      task.on(
        'state_changed',
        (snapshot) => {
          const pct = snapshot.totalBytes
            ? Math.round((snapshot.bytesTransferred / snapshot.totalBytes) * 100)
            : 0;
          onProgress(pct);
        },
        (error) => {
          const msg = error?.message || String(error);
          if (
            msg.includes('storage/bucket-not-found') ||
            msg.includes('404') ||
            msg.includes('Not Found')
          ) {
            reject(
              new Error(
                'Firebase Storage bucket is not activated yet. Enable Storage in Firebase Console (Build -> Storage -> Get started) and publish storage.rules, or paste a verified HTTPS image URL below.',
              ),
            );
            return;
          }
          if (msg.includes('storage/unauthorized') || msg.includes('403')) {
            reject(
              new Error(
                'Firebase Storage rejected the upload due to security rules. Publish the rules from storage.rules in Firebase Console -> Storage -> Rules, or paste a verified HTTPS image URL below.',
              ),
            );
            return;
          }
          if (msg.includes('storage/unknown')) {
            reject(
              new Error(
                'Firebase Storage upload failed. Confirm Storage is enabled and storage.rules are published in Firebase Console, or paste a verified HTTPS image URL below.',
              ),
            );
            return;
          }
          if (msg.includes('storage/canceled')) {
            reject(new Error('Upload cancelled.'));
            return;
          }
          reject(new Error(msg));
        },
        async () => {
          try {
            const url = await getDownloadURL(task!.snapshot.ref);
            onProgress(100);
            resolve({ url, storagePath });
          } catch (urlErr) {
            reject(urlErr);
          }
        },
      );
    } catch (initErr) {
      reject(initErr);
    }
  });

  return {
    promise,
    cancel: () => {
      task?.cancel();
    },
  };
}

function mapMediaDoc(id: string, data: Record<string, unknown>): MediaAsset {
  return {
    id,
    title: String(data.title ?? ''),
    description: data.description ? String(data.description) : undefined,
    category: data.category as MediaCategory,
    storagePath: data.storagePath ? String(data.storagePath) : undefined,
    url: String(data.url ?? ''),
    altText: String(data.altText ?? data.title ?? ''),
    caption: data.caption ? String(data.caption) : undefined,
    photoDate: data.photoDate ? String(data.photoDate) : undefined,
    assignedSection: data.assignedSection ? String(data.assignedSection) : undefined,
    focalX: typeof data.focalX === 'number' ? data.focalX : 50,
    focalY: typeof data.focalY === 'number' ? data.focalY : 50,
    cropAspect: (data.cropAspect as CropAspect) || '16:9',
    consentVerified: typeof data.consentVerified === 'boolean' ? data.consentVerified : undefined,
    minorConsentConfirmed:
      typeof data.minorConsentConfirmed === 'boolean' ? data.minorConsentConfirmed : undefined,
    consentNotes: data.consentNotes ? String(data.consentNotes) : undefined,
    status: (data.status as PublicationStatus) || 'draft',
    uploadedBy: String(data.uploadedBy ?? ''),
    displayOrder: typeof data.displayOrder === 'number' ? data.displayOrder : undefined,
    createdAt: timestampToIso(data.createdAt),
    updatedAt: timestampToIso(data.updatedAt),
  };
}

export async function fetchPublishedMedia(): Promise<MediaAsset[]> {
  const path = 'media';
  try {
    const q = query(collection(db, path), where('status', '==', 'published'));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapMediaDoc(d.id, d.data()))
      .sort((a, b) => (a.displayOrder ?? 999) - (b.displayOrder ?? 999) || b.updatedAt.localeCompare(a.updatedAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchAllMediaAdmin(
  actorUid: string,
  hasFullListAccess: boolean,
): Promise<MediaAsset[]> {
  const path = 'media';
  try {
    if (hasFullListAccess) {
      const snap = await getDocs(collection(db, path));
      return snap.docs
        .map((d) => mapMediaDoc(d.id, d.data()))
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    }
    const [publishedSnap, ownSnap] = await Promise.all([
      getDocs(query(collection(db, path), where('status', '==', 'published'))),
      getDocs(query(collection(db, path), where('uploadedBy', '==', actorUid))),
    ]);
    const merged = new Map<string, MediaAsset>();
    for (const d of [...publishedSnap.docs, ...ownSnap.docs]) {
      merged.set(d.id, mapMediaDoc(d.id, d.data()));
    }
    return Array.from(merged.values()).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export interface CreateMediaInput {
  title: string;
  description?: string;
  category: MediaCategory;
  storagePath?: string;
  url: string;
  altText: string;
  caption?: string;
  photoDate?: string;
  assignedSection?: string;
  focalX: number;
  focalY: number;
  cropAspect: CropAspect;
  consentVerified: boolean;
  minorConsentConfirmed: boolean;
  consentNotes?: string;
  status: PublicationStatus;
  displayOrder?: number;
}

export async function createMediaAsset(
  actorUid: string,
  actorEmail: string,
  canPublish: boolean,
  input: CreateMediaInput,
): Promise<string> {
  const path = 'media';
  const safeStatus: PublicationStatus = canPublish
    ? input.status
    : input.status === 'published' || input.status === 'archived'
      ? 'pending_review'
      : input.status;

  try {
    const payload: Record<string, unknown> = {
      title: clampString(input.title, 160),
      category: input.category,
      url: clampString(input.url, 2000),
      altText: clampString(input.altText, 300),
      focalX: Math.min(100, Math.max(0, Number(input.focalX) || 50)),
      focalY: Math.min(100, Math.max(0, Number(input.focalY) || 50)),
      cropAspect: input.cropAspect,
      consentVerified: Boolean(input.consentVerified),
      minorConsentConfirmed: Boolean(input.minorConsentConfirmed),
      status: safeStatus,
      uploadedBy: actorUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    if (input.description?.trim()) payload.description = clampString(input.description, 1000);
    if (input.storagePath?.trim()) payload.storagePath = clampString(input.storagePath, 500);
    if (input.caption?.trim()) payload.caption = clampString(input.caption, 300);
    if (input.photoDate?.trim()) payload.photoDate = clampString(input.photoDate, 40);
    if (input.assignedSection?.trim()) payload.assignedSection = clampString(input.assignedSection, 80);
    if (input.consentNotes?.trim()) payload.consentNotes = clampString(input.consentNotes, 300);
    if (typeof input.displayOrder === 'number' && !Number.isNaN(input.displayOrder)) {
      payload.displayOrder = input.displayOrder;
    }

    const docRef = await addDoc(collection(db, path), payload);

    if (input.storagePath?.trim()) {
      await syncStorageAssetVisibility(input.storagePath, safeStatus);
    }

    await logAdminAction({
      actorUid,
      actorEmail,
      action: safeStatus === 'published' ? 'publish' : 'create',
      collectionName: path,
      recordId: docRef.id,
      summary: `Added club photograph "${payload.title}" (${input.category}).`,
    });

    return docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateMediaAsset(
  actorUid: string,
  actorEmail: string,
  canPublish: boolean,
  mediaId: string,
  updates: Partial<CreateMediaInput>,
  existingStoragePath?: string,
): Promise<void> {
  const path = `media/${mediaId}`;
  try {
    const payload: Record<string, unknown> = {
      updatedAt: serverTimestamp(),
    };

    if (updates.title !== undefined) payload.title = clampString(updates.title, 160);
    if (updates.category !== undefined) payload.category = updates.category;
    if (updates.url !== undefined) payload.url = clampString(updates.url, 2000);
    if (updates.altText !== undefined) payload.altText = clampString(updates.altText, 300);
    if (updates.focalX !== undefined) payload.focalX = Math.min(100, Math.max(0, updates.focalX));
    if (updates.focalY !== undefined) payload.focalY = Math.min(100, Math.max(0, updates.focalY));
    if (updates.cropAspect !== undefined) payload.cropAspect = updates.cropAspect;
    if (updates.consentVerified !== undefined) payload.consentVerified = updates.consentVerified;
    if (updates.minorConsentConfirmed !== undefined) {
      payload.minorConsentConfirmed = updates.minorConsentConfirmed;
    }
    if (updates.description !== undefined) {
      payload.description = updates.description.trim()
        ? clampString(updates.description, 1000)
        : deleteField();
    }
    if (updates.caption !== undefined) {
      payload.caption = updates.caption.trim() ? clampString(updates.caption, 300) : deleteField();
    }
    if (updates.photoDate !== undefined) {
      payload.photoDate = updates.photoDate.trim()
        ? clampString(updates.photoDate, 40)
        : deleteField();
    }
    if (updates.consentNotes !== undefined) {
      payload.consentNotes = updates.consentNotes.trim()
        ? clampString(updates.consentNotes, 300)
        : deleteField();
    }
    if (canPublish && updates.assignedSection !== undefined) {
      payload.assignedSection = updates.assignedSection.trim()
        ? clampString(updates.assignedSection, 80)
        : deleteField();
    }
    if (canPublish && updates.displayOrder !== undefined) {
      payload.displayOrder = updates.displayOrder;
    }
    if (updates.status !== undefined) {
      payload.status = canPublish
        ? updates.status
        : updates.status === 'published' || updates.status === 'archived'
          ? 'pending_review'
          : updates.status;
    }

    await updateDoc(doc(db, 'media', mediaId), payload);

    if (updates.status !== undefined && (updates.storagePath || existingStoragePath)) {
      await syncStorageAssetVisibility(
        updates.storagePath || existingStoragePath,
        payload.status as PublicationStatus,
      );
    }

    await logAdminAction({
      actorUid,
      actorEmail,
      action:
        updates.status === 'published'
          ? 'publish'
          : updates.status === 'archived'
            ? 'archive'
            : 'update',
      collectionName: 'media',
      recordId: mediaId,
      summary: `Updated media item ${mediaId}.`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function replaceMediaAssetImage(
  actorUid: string,
  actorEmail: string,
  currentMedia: MediaAsset,
  newUrl: string,
  newStoragePath: string | undefined,
  newAltText?: string,
): Promise<void> {
  const versionPath = `media/${currentMedia.id}/versions`;
  const mediaPath = `media/${currentMedia.id}`;
  try {
    const versionPayload: Record<string, unknown> = {
      previousUrl: clampString(currentMedia.url, 2000),
      previousAltText: clampString(currentMedia.altText, 300),
      replacedBy: actorUid,
      replacedAt: serverTimestamp(),
    };
    if (currentMedia.storagePath) {
      versionPayload.previousStoragePath = clampString(currentMedia.storagePath, 500);
    }

    await addDoc(collection(db, versionPath), versionPayload);

    const mediaUpdate: Record<string, unknown> = {
      url: clampString(newUrl, 2000),
      storagePath: newStoragePath?.trim() ? clampString(newStoragePath, 500) : deleteField(),
      updatedAt: serverTimestamp(),
    };
    if (newAltText?.trim()) {
      mediaUpdate.altText = clampString(newAltText, 300);
    }

    await updateDoc(doc(db, 'media', currentMedia.id), mediaUpdate);

    if (newStoragePath?.trim()) {
      await syncStorageAssetVisibility(newStoragePath, currentMedia.status);
    }

    await logAdminAction({
      actorUid,
      actorEmail,
      action: 'replace_media',
      collectionName: 'media',
      recordId: currentMedia.id,
      summary: `Replaced photograph "${currentMedia.title}" and archived previous version.`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, mediaPath);
  }
}

export async function fetchMediaVersions(mediaId: string): Promise<MediaVersionRecord[]> {
  const path = `media/${mediaId}/versions`;
  try {
    const snap = await getDocs(query(collection(db, path), orderBy('replacedAt', 'desc')));
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        previousUrl: String(data.previousUrl ?? ''),
        previousStoragePath: data.previousStoragePath ? String(data.previousStoragePath) : undefined,
        previousAltText: String(data.previousAltText ?? ''),
        replacedBy: String(data.replacedBy ?? ''),
        replacedAt: timestampToIso(data.replacedAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function restoreMediaVersion(
  actorUid: string,
  actorEmail: string,
  currentMedia: MediaAsset,
  version: MediaVersionRecord,
): Promise<void> {
  await replaceMediaAssetImage(
    actorUid,
    actorEmail,
    currentMedia,
    version.previousUrl,
    version.previousStoragePath,
    version.previousAltText,
  );
  await logAdminAction({
    actorUid,
    actorEmail,
    action: 'restore',
    collectionName: 'media',
    recordId: currentMedia.id,
    summary: `Restored archived version of "${currentMedia.title}".`,
  });
}

export interface MediaUsageReference {
  section: string;
  label: string;
}

export function computeMediaUsage(
  mediaId: string,
  deps: {
    settings: ClubSettingsRecord;
    trophies: TrophyRecord[];
    players: PlayerRecord[];
    hallOfFame: HallOfFameEntry[];
    history: HistoryMilestoneRecord[];
    fixtures: FixtureRecord[];
    news: NewsArticleRecord[];
  },
): MediaUsageReference[] {
  const refs: MediaUsageReference[] = [];
  if (deps.settings.heroMediaId === mediaId) {
    refs.push({ section: 'Homepage Hero', label: 'Primary Homepage Team Photograph' });
  }
  if (deps.settings.logoMediaId === mediaId) {
    refs.push({ section: 'Club Crest', label: 'Official Website Navbar & Footer Logo' });
  }
  for (const t of deps.trophies) {
    if (t.mediaId === mediaId) refs.push({ section: 'Trophy Cabinet', label: t.title });
  }
  for (const p of deps.players) {
    if (p.mediaId === mediaId) refs.push({ section: 'Squad Profile', label: p.fullName });
  }
  for (const h of deps.hallOfFame) {
    if (h.mediaId === mediaId || h.galleryMediaIds?.includes(mediaId)) {
      refs.push({ section: 'Hall of Fame', label: h.fullName });
    }
  }
  for (const m of deps.history) {
    if (m.mediaId === mediaId) refs.push({ section: 'History Timeline', label: `${m.year} · ${m.title}` });
  }
  for (const f of deps.fixtures) {
    if (f.mediaId === mediaId || f.galleryMediaIds?.includes(mediaId)) {
      refs.push({ section: 'Fixture / Match', label: `WEMA FC vs ${f.opponent}` });
    }
  }
  for (const n of deps.news) {
    if (n.mediaId === mediaId) refs.push({ section: 'Newsroom', label: n.title });
  }
  return refs;
}

/**
 * Ensures the authentic uploaded WEMA FC crest is registered in the central Firestore
 * Media Library and bound to Club Settings when an authorized branding administrator signs in.
 */
export async function ensureOfficialLogoRegistered(
  actorUid: string,
  actorEmail: string,
  existingMedia: MediaAsset[],
  settings: ClubSettingsRecord,
  canPublish: boolean,
  canManageBranding: boolean,
): Promise<boolean> {
  if (!canPublish && !canManageBranding) return false;

  const existingLogo = existingMedia.find(
    (m) =>
      m.category === 'Club identity and logo' ||
      m.url === CLUB_IDENTITY.officialCrestUrl ||
      m.url === CLUB_IDENTITY.officialCrestOriginalUrl,
  );

  let logoId = existingLogo?.id;
  let mutated = false;

  if (!logoId && canPublish) {
    logoId = await createMediaAsset(actorUid, actorEmail, true, {
      title: 'Official WEMA FC Crest (Est. 2010)',
      description:
        'Authentic official crest of WEMA FC — The Pride of Benane, Est. 2010. Preserved at full fidelity.',
      category: 'Club identity and logo',
      url: CLUB_IDENTITY.officialCrestUrl,
      altText: 'Official WEMA FC Crest — The Pride of Benane, Est. 2010',
      caption: 'Official WEMA FC crest preserving authentic royal blue, gold, and white club identity.',
      photoDate: 'Est. 2010',
      assignedSection: 'Header, Hero, Footer, PWA Icon, Match Centre, Squad, Trophies, News & Admin',
      focalX: 50,
      focalY: 50,
      cropAspect: '1:1',
      consentVerified: true,
      minorConsentConfirmed: false,
      status: 'published',
      displayOrder: 1,
    });
    mutated = true;
  }

  if (logoId && !settings.logoMediaId && canManageBranding) {
    await assignMediaToClubSlot(actorUid, actorEmail, 'logo', logoId);
    mutated = true;
  }

  return mutated;
}

/**
 * Ensures the authentic uploaded WEMA FC homepage team photograph is registered in the
 * central Firestore Media Library and bound to Club Settings so authorized administrators
 * can preview, archive, or replace it directly from the Admin Portal without editing code.
 */
export async function ensureOfficialHeroRegistered(
  actorUid: string,
  actorEmail: string,
  existingMedia: MediaAsset[],
  settings: ClubSettingsRecord,
  canPublish: boolean,
  canManageBranding: boolean,
): Promise<boolean> {
  if (!canPublish && !canManageBranding) return false;

  const existingHero = existingMedia.find(
    (m) =>
      m.category === 'Homepage hero' ||
      m.url === CLUB_IDENTITY.officialHeroUrl ||
      m.url === CLUB_IDENTITY.officialHeroFallbackUrl ||
      m.url === CLUB_IDENTITY.officialHeroOriginalUrl,
  );

  let heroId = existingHero?.id;
  let mutated = false;

  if (!heroId && canPublish) {
    heroId = await createMediaAsset(actorUid, actorEmail, true, {
      title: 'Official WEMA FC Squad & Trophy Photograph',
      description:
        'Authentic WEMA FC team photograph featuring players, coaching members, and club silverware. Preserved at full fidelity.',
      category: 'Homepage hero',
      url: CLUB_IDENTITY.officialHeroUrl,
      altText: 'WEMA FC squad and club members celebrating with the official team trophy',
      caption: 'WEMA FC — Official Squad & Trophy Photograph',
      assignedSection: 'Homepage Hero Background',
      focalX: 50,
      focalY: 34,
      cropAspect: '4:3',
      consentVerified: true,
      minorConsentConfirmed: false,
      status: 'published',
      displayOrder: 2,
    });
    mutated = true;
  }

  if (heroId && !settings.heroMediaId && canManageBranding) {
    await assignMediaToClubSlot(actorUid, actorEmail, 'hero', heroId);
    mutated = true;
  }

  return mutated;
}
