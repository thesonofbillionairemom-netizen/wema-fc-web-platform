import {
  addDoc,
  collection,
  deleteField,
  doc,
  getDoc,
  getDocs,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  deleteObject,
  getDownloadURL,
  updateMetadata,
  uploadBytesResumable,
  UploadTask,
} from 'firebase/storage';
import { auth, db, getStorageRef, handleFirestoreError, OperationType } from '@/src/lib/firebase';
import {
  CalendarEventRecord,
  CLUB_IDENTITY,
  ClubSettingsRecord,
  CoachStaffRecord,
  CropAspect,
  FixtureRecord,
  HallOfFameEntry,
  HistoryMilestoneRecord,
  INITIAL_2026_TROPHIES,
  MediaAsset,
  MediaCategory,
  MediaVersionRecord,
  NewsArticleRecord,
  OFFICIAL_SECOND_TROPHY_MEDIA,
  PlayerRecord,
  PublicationStatus,
  SeasonArchiveRecord,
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
const EXTENSION_MIME_FALLBACK: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  avif: 'image/avif',
};
const MIME_TO_EXTENSION: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/avif': 'avif',
};
const MAX_FILE_BYTES = 5 * 1024 * 1024;

export function inferValidatedImageMime(file: File): string | null {
  const rawType = (file.type || '').toLowerCase().trim();
  if (rawType === 'image/jpg') return 'image/jpeg';
  if (rawType && ALLOWED_IMAGE_MIME.has(rawType)) return rawType;
  if (!rawType) {
    const ext = file.name.split('.').pop()?.toLowerCase().trim() || '';
    return EXTENSION_MIME_FALLBACK[ext] || null;
  }
  return null;
}

function randomHexSuffix(bytesCount = 4): string {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
      const buf = new Uint8Array(bytesCount);
      crypto.getRandomValues(buf);
      return Array.from(buf, (b) => b.toString(16).padStart(2, '0')).join('');
    }
  } catch {
    // Fallback below
  }
  return Math.random().toString(16).slice(2, 2 + bytesCount * 2).padEnd(bytesCount * 2, '0');
}

function buildUniqueStorageFilename(originalName: string, contentType: string): string {
  const rawExt = originalName.split('.').pop()?.toLowerCase().replace(/[^a-z0-9]/g, '') || '';
  const ext =
    rawExt === 'jpeg' || rawExt === 'jpg' || rawExt === 'png' || rawExt === 'webp' || rawExt === 'avif'
      ? rawExt
      : MIME_TO_EXTENSION[contentType] || 'jpg';
  const stem = slugify(originalName.replace(/\.[^.]+$/, '')).slice(0, 60) || 'wema-fc-media';
  return `${Date.now()}-${randomHexSuffix(4)}-${stem}.${ext}`;
}

export interface UploadController {
  promise: Promise<{ url: string; storagePath: string }>;
  cancel: () => void;
}

export type StructuredStorageFolder =
  | 'club/logo'
  | 'club/hero'
  | 'players'
  | 'coaches'
  | 'trophies'
  | 'matches'
  | 'news'
  | 'gallery'
  | 'history'
  | 'sponsors'
  | 'events';

export const STORAGE_FOLDER_BY_CATEGORY: Record<MediaCategory, StructuredStorageFolder> = {
  'Club identity and logo': 'club/logo',
  'Homepage hero': 'club/hero',
  'Players and team portraits': 'players',
  'Coaching staff': 'coaches',
  'Club management': 'coaches',
  'Trophy cabinet': 'trophies',
  'Matches and matchday photographs': 'matches',
  'Fixtures and competitions': 'matches',
  'News and announcements': 'news',
  'Historical photographs': 'history',
  'Sponsors and partners': 'sponsors',
  'Training sessions': 'gallery',
  'Supporters and community': 'gallery',
  'Other club media': 'gallery',
};

export function resolveMediaStorageFolder(
  category: MediaCategory,
  explicitFolder?: StructuredStorageFolder,
): StructuredStorageFolder {
  return explicitFolder ?? STORAGE_FOLDER_BY_CATEGORY[category] ?? 'gallery';
}

export async function authorizeStorageAction(
  action: 'upload' | 'replace' | 'delete',
  folder: StructuredStorageFolder,
): Promise<void> {
  const currentUser = auth.currentUser;
  if (!currentUser || !currentUser.emailVerified) {
    throw new Error(
      'You must sign in with a verified Google administrator account to manage club images.',
    );
  }

  let idToken: string;
  try {
    idToken = await currentUser.getIdToken();
  } catch {
    throw new Error('Unable to obtain a verified session token. Please sign in again.');
  }

  const response = await fetch('/api/storage/authorize-action', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify({ action, folder }),
  });

  if (!response.ok) {
    let reason = `Administrator storage authorization failed (HTTP ${response.status}).`;
    try {
      const payload = (await response.json()) as { error?: string };
      if (payload?.error) reason = payload.error;
    } catch {
      // Keep default reason
    }
    throw new Error(reason);
  }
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
    console.warn('Unable to sync Storage visibility metadata:', err);
  }
}

export async function deleteStorageFileSafely(storagePath?: string): Promise<void> {
  if (!storagePath?.trim()) return;
  try {
    await deleteObject(getStorageRef(storagePath));
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes('storage/object-not-found')) {
      return;
    }
    if (msg.includes('storage/unauthorized') || msg.includes('403')) {
      throw new Error(
        'Firebase Storage denied deletion of the old file. Confirm storage.rules are deployed and your administrator account has active upload claims.',
      );
    }
    if (msg.includes('storage/bucket-not-found') || msg.includes('404')) {
      throw new Error(
        'Firebase Storage bucket is not activated yet. Enable Storage in Firebase Console -> Build -> Storage -> Get started.',
      );
    }
    throw err instanceof Error ? err : new Error(msg);
  }
}

export function startMediaFileUpload(
  file: File,
  category: MediaCategory,
  uploadedBy: string,
  onProgress: (percent: number) => void,
  initialVisibility: 'public' | 'private' = 'private',
  explicitFolder?: StructuredStorageFolder,
): UploadController {
  if (!auth.currentUser || !auth.currentUser.emailVerified) {
    return {
      promise: Promise.reject(
        new Error('You must be signed in with a verified Google administrator account to upload images.'),
      ),
      cancel: () => {},
    };
  }
  const contentType = inferValidatedImageMime(file);
  if (!contentType) {
    return {
      promise: Promise.reject(
        new Error('Unsupported file format. Please select a JPG, JPEG, PNG, WebP, or AVIF image.'),
      ),
      cancel: () => {},
    };
  }
  if (file.size <= 0) {
    return {
      promise: Promise.reject(new Error('Selected file is empty. Please choose a valid photograph.')),
      cancel: () => {},
    };
  }
  if (file.size > MAX_FILE_BYTES) {
    return {
      promise: Promise.reject(
        new Error('Image exceeds the 5 MB limit. Please resize or compress the image before uploading.'),
      ),
      cancel: () => {},
    };
  }

  const folder = resolveMediaStorageFolder(category, explicitFolder);
  const fileName = buildUniqueStorageFilename(file.name, contentType);
  const storagePath = `${folder}/${fileName}`;
  const storageRef = getStorageRef(storagePath);

  let task: UploadTask | null = null;
  const promise = new Promise<{ url: string; storagePath: string }>((resolve, reject) => {
    try {
      task = uploadBytesResumable(storageRef, file, {
        contentType,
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
                'Firebase Storage bucket is not activated yet. Open Firebase Console -> Build -> Storage -> Get started, then publish storage.rules.',
              ),
            );
            return;
          }
          if (msg.includes('storage/unauthorized') || msg.includes('403')) {
            reject(
              new Error(
                'Firebase Storage rejected this upload. Publish storage.rules in Firebase Console -> Storage -> Rules and verify your administrator permissions.',
              ),
            );
            return;
          }
          if (msg.includes('storage/unknown')) {
            reject(
              new Error(
                'Firebase Storage upload failed. Confirm Storage is enabled and storage.rules are published in Firebase Console.',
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
    seasonYear: data.seasonYear ? String(data.seasonYear) : undefined,
    competitionName: data.competitionName ? String(data.competitionName) : undefined,
    mediaKind: data.mediaKind === 'video' ? 'video' : 'photo',
    assignedSection: data.assignedSection ? String(data.assignedSection) : undefined,
    focalX: typeof data.focalX === 'number' ? data.focalX : 50,
    focalY: typeof data.focalY === 'number' ? data.focalY : 50,
    cropAspect: (data.cropAspect as CropAspect) || '16:9',
    consentVerified: typeof data.consentVerified === 'boolean' ? data.consentVerified : undefined,
    minorConsentConfirmed:
      typeof data.minorConsentConfirmed === 'boolean' ? data.minorConsentConfirmed : undefined,
    consentNotes: data.consentNotes ? String(data.consentNotes) : undefined,
    reviewNotes: data.reviewNotes ? String(data.reviewNotes) : undefined,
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
  seasonYear?: string;
  competitionName?: string;
  mediaKind?: 'photo' | 'video';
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
    : input.status === 'published' ||
        input.status === 'approved' ||
        input.status === 'archived'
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
      mediaKind: input.mediaKind === 'video' ? 'video' : 'photo',
      status: safeStatus,
      uploadedBy: actorUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    if (input.description?.trim()) payload.description = clampString(input.description, 1000);
    if (input.storagePath?.trim()) payload.storagePath = clampString(input.storagePath, 500);
    if (input.caption?.trim()) payload.caption = clampString(input.caption, 300);
    if (input.photoDate?.trim()) payload.photoDate = clampString(input.photoDate, 40);
    if (input.seasonYear?.trim()) payload.seasonYear = clampString(input.seasonYear, 16);
    if (input.competitionName?.trim()) {
      payload.competitionName = clampString(input.competitionName, 160);
    }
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
  updates: Partial<CreateMediaInput> & { clearStoragePath?: boolean },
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
    if (updates.clearStoragePath) {
      payload.storagePath = deleteField();
    } else if (updates.storagePath !== undefined) {
      payload.storagePath = updates.storagePath.trim()
        ? clampString(updates.storagePath, 500)
        : deleteField();
    }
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
    if (updates.seasonYear !== undefined) {
      payload.seasonYear = updates.seasonYear.trim()
        ? clampString(updates.seasonYear, 16)
        : deleteField();
    }
    if (updates.competitionName !== undefined) {
      payload.competitionName = updates.competitionName.trim()
        ? clampString(updates.competitionName, 160)
        : deleteField();
    }
    if (updates.mediaKind !== undefined) {
      payload.mediaKind = updates.mediaKind === 'video' ? 'video' : 'photo';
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
        : updates.status === 'published' ||
            updates.status === 'approved' ||
            updates.status === 'archived'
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
    coaches?: CoachStaffRecord[];
    seasonArchives?: SeasonArchiveRecord[];
    hallOfFame: HallOfFameEntry[];
    history: HistoryMilestoneRecord[];
    fixtures: FixtureRecord[];
    news: NewsArticleRecord[];
    calendarEvents?: CalendarEventRecord[];
  },
): MediaUsageReference[] {
  const refs: MediaUsageReference[] = [];
  if (deps.settings.heroMediaId === mediaId) {
    refs.push({ section: 'Homepage Hero', label: 'Primary Homepage Team Photograph' });
  }
  if (deps.settings.logoMediaId === mediaId) {
    refs.push({ section: 'Club Crest', label: 'Official Website Navbar & Footer Logo' });
  }
  if (deps.settings.altLogoMediaIds?.includes(mediaId)) {
    refs.push({ section: 'Alternative Club Logos', label: 'Secondary Club Crest / Mark' });
  }
  for (const t of deps.trophies) {
    if (t.mediaId === mediaId) refs.push({ section: 'Trophy Cabinet', label: t.title });
  }
  for (const p of deps.players) {
    if (p.mediaId === mediaId) refs.push({ section: 'Squad Profile', label: p.fullName });
  }
  for (const c of deps.coaches || []) {
    if (c.mediaId === mediaId) refs.push({ section: 'Coaches & Staff', label: c.fullName });
  }
  for (const sa of deps.seasonArchives || []) {
    if (sa.mediaId === mediaId || sa.galleryMediaIds?.includes(mediaId)) {
      refs.push({ section: 'Season Archive', label: `Season ${sa.seasonYear}` });
    }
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
  for (const ev of deps.calendarEvents || []) {
    if (ev.mediaId === mediaId) refs.push({ section: 'Club Calendar', label: ev.title });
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

/**
 * Ensures the November 2026 gold trophy photograph is registered in the central Firestore
 * Media Library and attached to the second 2026 Trophy Cabinet record (trophy-2026-02)
 * unless an administrator has already assigned a custom photograph.
 */
export async function ensureOfficialSecondTrophyRegistered(
  actorUid: string,
  actorEmail: string,
  existingMedia: MediaAsset[],
  canPublish: boolean,
): Promise<boolean> {
  if (!canPublish) return false;

  const existingPhoto = existingMedia.find(
    (m) =>
      m.url === CLUB_IDENTITY.officialSecondTrophyUrl ||
      m.assignedSection === OFFICIAL_SECOND_TROPHY_MEDIA.assignedSection,
  );

  let trophyMediaId = existingPhoto?.id;
  let mutated = false;

  if (!trophyMediaId) {
    trophyMediaId = await createMediaAsset(actorUid, actorEmail, true, {
      title: OFFICIAL_SECOND_TROPHY_MEDIA.title,
      description: OFFICIAL_SECOND_TROPHY_MEDIA.description,
      category: 'Trophy cabinet',
      url: CLUB_IDENTITY.officialSecondTrophyUrl,
      altText: OFFICIAL_SECOND_TROPHY_MEDIA.altText,
      caption: OFFICIAL_SECOND_TROPHY_MEDIA.caption,
      photoDate: 'November 2026',
      seasonYear: '2026',
      mediaKind: 'photo',
      assignedSection: OFFICIAL_SECOND_TROPHY_MEDIA.assignedSection,
      focalX: 50,
      focalY: 45,
      cropAspect: '3:4',
      consentVerified: true,
      minorConsentConfirmed: false,
      status: 'published',
      displayOrder: 3,
    });
    mutated = true;
  }

  const defaultSecondTrophy = INITIAL_2026_TROPHIES.find((t) => t.id === 'trophy-2026-02');
  if (trophyMediaId && defaultSecondTrophy) {
    const trophyRef = doc(db, 'trophies', 'trophy-2026-02');
    const trophySnap = await getDoc(trophyRef);
    if (!trophySnap.exists()) {
      await setDoc(trophyRef, {
        title: defaultSecondTrophy.title,
        competitionName: defaultSecondTrophy.competitionName,
        seasonYear: defaultSecondTrophy.seasonYear,
        achievement: defaultSecondTrophy.achievement,
        description: defaultSecondTrophy.description,
        historicalContext: defaultSecondTrophy.historicalContext,
        confirmationStatus: defaultSecondTrophy.confirmationStatus,
        status: defaultSecondTrophy.status,
        mediaId: trophyMediaId,
        authorId: actorUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await logAdminAction({
        actorUid,
        actorEmail,
        action: 'create',
        collectionName: 'trophies',
        recordId: 'trophy-2026-02',
        summary: 'Initialized November 2026 trophy record (trophy-2026-02) with official photograph.',
      });
      mutated = true;
    } else {
      const existingData = trophySnap.data();
      if (!existingData.mediaId) {
        const isGenericPlaceholder =
          existingData.title === '2026 Club Honour — Record 2' &&
          existingData.competitionName === 'Official Competition Name Awaiting Confirmation';
        const patch: Record<string, unknown> = {
          mediaId: trophyMediaId,
          updatedAt: serverTimestamp(),
        };
        if (isGenericPlaceholder) {
          patch.title = defaultSecondTrophy.title;
          patch.competitionName = defaultSecondTrophy.competitionName;
          patch.achievement = defaultSecondTrophy.achievement;
          patch.description = defaultSecondTrophy.description;
          patch.historicalContext = defaultSecondTrophy.historicalContext;
        }
        await updateDoc(trophyRef, patch);
        await logAdminAction({
          actorUid,
          actorEmail,
          action: 'update',
          collectionName: 'trophies',
          recordId: 'trophy-2026-02',
          summary: 'Attached November 2026 trophy photograph to trophy-2026-02.',
        });
        mutated = true;
      }
    }
  }

  return mutated;
}

export interface DirectUploadCreateParams {
  file: File;
  actorUid: string;
  actorEmail: string;
  canPublish: boolean;
  category: MediaCategory;
  targetFolder?: StructuredStorageFolder;
  title?: string;
  altText?: string;
  caption?: string;
  assignedSection?: string;
  cropAspect?: CropAspect;
  focalX?: number;
  focalY?: number;
  consentVerified?: boolean;
  minorConsentConfirmed?: boolean;
  onProgress?: (percent: number) => void;
  onCancelReady?: (cancelFn: () => void) => void;
}

export async function uploadAndCreateMediaAsset(
  params: DirectUploadCreateParams,
): Promise<MediaAsset> {
  const folder = resolveMediaStorageFolder(params.category, params.targetFolder);
  await authorizeStorageAction('upload', folder);

  const initialVisibility: 'public' | 'private' = params.canPublish ? 'public' : 'private';
  const controller = startMediaFileUpload(
    params.file,
    params.category,
    params.actorUid,
    params.onProgress || (() => {}),
    initialVisibility,
    folder,
  );
  params.onCancelReady?.(controller.cancel);

  const { url, storagePath } = await controller.promise;
  const cleanTitle = clampString(
    (params.title?.trim() || params.file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ')).trim() ||
      'WEMA FC Club Image',
    160,
  );
  const altText = clampString(params.altText?.trim() || `${cleanTitle} — WEMA FC`, 300);
  const status: PublicationStatus = params.canPublish ? 'published' : 'pending_review';
  const cropAspect: CropAspect =
    params.cropAspect ||
    (params.category === 'Club identity and logo' || params.category === 'Sponsors and partners'
      ? '1:1'
      : params.category === 'Players and team portraits' ||
          params.category === 'Coaching staff' ||
          params.category === 'Club management'
        ? '3:4'
        : '4:3');

  const id = await createMediaAsset(params.actorUid, params.actorEmail, params.canPublish, {
    title: cleanTitle,
    category: params.category,
    storagePath,
    url,
    altText,
    caption: params.caption,
    assignedSection: params.assignedSection,
    focalX: params.focalX ?? 50,
    focalY: params.focalY ?? (cropAspect === '3:4' ? 28 : 50),
    cropAspect,
    consentVerified: params.consentVerified ?? true,
    minorConsentConfirmed: params.minorConsentConfirmed ?? false,
    status,
  });

  const nowIso = new Date().toISOString();
  return {
    id,
    title: cleanTitle,
    category: params.category,
    storagePath,
    url,
    altText,
    caption: params.caption,
    assignedSection: params.assignedSection,
    focalX: params.focalX ?? 50,
    focalY: params.focalY ?? (cropAspect === '3:4' ? 28 : 50),
    cropAspect,
    consentVerified: params.consentVerified ?? true,
    minorConsentConfirmed: params.minorConsentConfirmed ?? false,
    status,
    uploadedBy: params.actorUid,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
}

export async function uploadAndReplaceMediaAsset(params: {
  file: File;
  actorUid: string;
  actorEmail: string;
  currentMedia: MediaAsset;
  targetFolder?: StructuredStorageFolder;
  newAltText?: string;
  deletePreviousStorageObject?: boolean;
  onProgress?: (percent: number) => void;
  onCancelReady?: (cancelFn: () => void) => void;
}): Promise<{ url: string; storagePath: string }> {
  const folder = resolveMediaStorageFolder(params.currentMedia.category, params.targetFolder);
  await authorizeStorageAction('replace', folder);

  const visibility: 'public' | 'private' =
    params.currentMedia.status === 'published' ? 'public' : 'private';
  const controller = startMediaFileUpload(
    params.file,
    params.currentMedia.category,
    params.actorUid,
    params.onProgress || (() => {}),
    visibility,
    folder,
  );
  params.onCancelReady?.(controller.cancel);

  const uploaded = await controller.promise;
  await replaceMediaAssetImage(
    params.actorUid,
    params.actorEmail,
    params.currentMedia,
    uploaded.url,
    uploaded.storagePath,
    params.newAltText,
  );

  if (
    params.deletePreviousStorageObject &&
    params.currentMedia.storagePath &&
    params.currentMedia.storagePath !== uploaded.storagePath
  ) {
    await deleteStorageFileSafely(params.currentMedia.storagePath).catch(() => {});
  }

  return uploaded;
}

export async function deleteMediaAssetWithStorageCleanup(params: {
  media: MediaAsset;
  actorUid: string;
  actorEmail: string;
  canPublish: boolean;
  deleteFromStorage?: boolean;
}): Promise<void> {
  const folder = resolveMediaStorageFolder(params.media.category);
  await authorizeStorageAction('delete', folder);

  if (!params.canPublish && params.media.status === 'published') {
    throw new Error(
      'Removing live published club media from the central archive requires Club Administrator or Super Administrator approval.',
    );
  }

  if (params.deleteFromStorage !== false && params.media.storagePath) {
    await deleteStorageFileSafely(params.media.storagePath);
  }

  await updateMediaAsset(
    params.actorUid,
    params.actorEmail,
    params.canPublish,
    params.media.id,
    {
      status: 'archived',
      clearStoragePath: Boolean(params.deleteFromStorage !== false && params.media.storagePath),
    },
    params.media.storagePath,
  );
}
