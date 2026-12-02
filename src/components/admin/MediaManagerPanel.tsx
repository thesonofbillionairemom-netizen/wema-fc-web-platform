import { useMemo, useRef, useState } from 'react';
import {
  Archive,
  CheckCircle2,
  History,
  Image as ImageIcon,
  Layers,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  CalendarEventRecord,
  ClubSettingsRecord,
  CoachStaffRecord,
  CropAspect,
  FixtureRecord,
  HallOfFameEntry,
  HistoryMilestoneRecord,
  MEDIA_CATEGORIES,
  MediaAsset,
  MediaCategory,
  MediaVersionRecord,
  NewsArticleRecord,
  PlayerRecord,
  PublicationStatus,
  SeasonArchiveRecord,
  TrophyRecord,
} from '@/src/types/club';
import { ApprovalPoliciesConfig, requiresApprovalForCategory } from '@/src/types/rbac';
import {
  authorizeStorageAction,
  computeMediaUsage,
  createMediaAsset,
  deleteMediaAssetWithStorageCleanup,
  fetchMediaVersions,
  isValidMediaUrl,
  replaceMediaAssetImage,
  resolveMediaStorageFolder,
  restoreMediaVersion,
  startMediaFileUpload,
  updateMediaAsset,
  uploadAndCreateMediaAsset,
  UploadController,
} from '@/src/services/mediaService';
import { assignMediaToClubSlot } from '@/src/services/clubSettingsService';
import type { StorageDiagnosticResult } from '@/src/lib/firebase';

interface MediaManagerPanelProps {
  actorUid: string;
  actorEmail: string;
  isSuperAdmin?: boolean;
  canPublish: boolean;
  canAssignSlots?: boolean;
  approvalPolicies?: ApprovalPoliciesConfig;
  storageDiag?: StorageDiagnosticResult | null;
  mediaList: MediaAsset[];
  settings: ClubSettingsRecord;
  trophies: TrophyRecord[];
  players: PlayerRecord[];
  coaches?: CoachStaffRecord[];
  seasonArchives?: SeasonArchiveRecord[];
  calendarEvents?: CalendarEventRecord[];
  hallOfFame: HallOfFameEntry[];
  history: HistoryMilestoneRecord[];
  fixtures: FixtureRecord[];
  news: NewsArticleRecord[];
  onRefresh: () => Promise<void>;
}

const CROP_ASPECTS: CropAspect[] = ['16:9', '4:3', '1:1', '3:4'];

export function MediaManagerPanel({
  actorUid,
  actorEmail,
  isSuperAdmin = false,
  canPublish,
  canAssignSlots,
  approvalPolicies,
  storageDiag,
  mediaList,
  settings,
  trophies,
  players,
  coaches = [],
  seasonArchives = [],
  calendarEvents = [],
  hallOfFame,
  history,
  fixtures,
  news,
  onRefresh,
}: MediaManagerPanelProps) {
  const canPublishMedia = !requiresApprovalForCategory(
    approvalPolicies,
    'media',
    isSuperAdmin,
    canPublish,
  );
  const allowAssignSlots = canAssignSlots ?? canPublishMedia;
  const [filterCategory, setFilterCategory] = useState<string>('All');
  const [filterStatus, setFilterStatus] = useState<string>('All');
  const [filterSeason, setFilterSeason] = useState<string>('All');
  const [filterCompetition, setFilterCompetition] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState('');

  // Form / Upload State
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<MediaCategory>('Homepage hero');
  const [url, setUrl] = useState('');
  const [storagePath, setStoragePath] = useState('');
  const [altText, setAltText] = useState('');
  const [caption, setCaption] = useState('');
  const [photoDate, setPhotoDate] = useState('');
  const [seasonYear, setSeasonYear] = useState('2026');
  const [competitionName, setCompetitionName] = useState('');
  const [mediaKind, setMediaKind] = useState<'photo' | 'video'>('photo');
  const [description, setDescription] = useState('');
  const [focalX, setFocalX] = useState(50);
  const [focalY, setFocalY] = useState(35);
  const [cropAspect, setCropAspect] = useState<CropAspect>('16:9');
  const [status, setStatus] = useState<PublicationStatus>(
    canPublishMedia ? 'published' : 'pending_review',
  );
  const [consentVerified, setConsentVerified] = useState(true);
  const [minorConsentConfirmed, setMinorConsentConfirmed] = useState(false);
  const [consentNotes, setConsentNotes] = useState('');

  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [pendingPhoto, setPendingPhoto] = useState<File | null>(null);
  const [pendingReplacementPhoto, setPendingReplacementPhoto] = useState<File | null>(null);
  const [pendingBatchFiles, setPendingBatchFiles] = useState<File[]>([]);
  const [localPreviewUrl, setLocalPreviewUrl] = useState<string | null>(null);
  const [draggingSingle, setDraggingSingle] = useState(false);
  const [draggingBatch, setDraggingBatch] = useState(false);
  const [batchUploading, setBatchUploading] = useState(false);
  const [batchCategory, setBatchCategory] = useState<MediaCategory>('Supporters and community');
  const [batchProgressText, setBatchProgressText] = useState<string | null>(null);
  const uploadCtrlRef = useRef<UploadController | null>(null);

  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Version / Replacement / Delete Modal State
  const [replacingMedia, setReplacingMedia] = useState<MediaAsset | null>(null);
  const [replacementUrl, setReplacementUrl] = useState('');
  const [replacementStoragePath, setReplacementStoragePath] = useState('');
  const [replacementAltText, setReplacementAltText] = useState('');
  const [replacementLocalPreview, setReplacementLocalPreview] = useState<string | null>(null);
  const [draggingReplace, setDraggingReplace] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [versionsForId, setVersionsForId] = useState<string | null>(null);
  const [versions, setVersions] = useState<MediaVersionRecord[]>([]);
  const [loadingVersions, setLoadingVersions] = useState(false);

  const resetForm = () => {
    setEditingId(null);
    setTitle('');
    setCategory('Homepage hero');
    setUrl('');
    setStoragePath('');
    setAltText('');
    setCaption('');
    setPhotoDate('');
    setSeasonYear('2026');
    setCompetitionName('');
    setMediaKind('photo');
    setDescription('');
    setFocalX(50);
    setFocalY(35);
    setCropAspect('16:9');
    setStatus(canPublishMedia ? 'published' : 'pending_review');
    setConsentVerified(true);
    setMinorConsentConfirmed(false);
    setConsentNotes('');
    setLocalPreviewUrl(null);
    setPendingPhoto(null);
    setPendingReplacementPhoto(null);
    setPendingBatchFiles([]);
    setUploadProgress(null);
  };

  const selectPhotoFile = (file: File | undefined, isReplacement = false) => {
    if (!file) return;
    setFeedback(null);
    const preview = URL.createObjectURL(file);
    if (isReplacement) {
      setPendingReplacementPhoto(file);
      setReplacementLocalPreview(preview);
    } else {
      setPendingPhoto(file);
      setLocalPreviewUrl(preview);
      if (!title.trim()) {
        setTitle(file.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' '));
      }
      if (!altText.trim()) {
        setAltText(`WEMA FC official photograph: ${file.name.replace(/\.[^.]+$/, '')}`);
      }
    }
  };

  const handleFileChange = async (file: File | undefined, isReplacement = false) => {
    if (!file) return;
    setFeedback(null);
    const targetCategory = isReplacement && replacingMedia ? replacingMedia.category : category;
    const targetFolder = resolveMediaStorageFolder(targetCategory);

    setUploadProgress(0);
    const initialVisibility =
      isReplacement && replacingMedia
        ? replacingMedia.status === 'published'
          ? 'public'
          : 'private'
        : canPublishMedia && status === 'published'
          ? 'public'
          : 'private';

    try {
      await authorizeStorageAction(isReplacement ? 'replace' : 'upload', targetFolder);
      const ctrl = startMediaFileUpload(
        file,
        targetCategory,
        actorUid,
        (pct) => setUploadProgress(pct),
        initialVisibility,
        targetFolder,
      );
      uploadCtrlRef.current = ctrl;
      const result = await ctrl.promise;
      if (isReplacement) {
        setReplacementUrl(result.url);
        setReplacementStoragePath(result.storagePath);
        setPendingReplacementPhoto(null);
      } else {
        setUrl(result.url);
        setStoragePath(result.storagePath);
        setPendingPhoto(null);
      }
      setFeedback({
        type: 'ok',
        text: 'Image uploaded to Firebase Storage. Review preview below and save or publish.',
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to upload image file.',
      });
    } finally {
      uploadCtrlRef.current = null;
      setUploadProgress(null);
    }
  };

  const handleBatchGalleryUpload = async (fileList: File[] | FileList | null) => {
    if (!fileList || fileList.length === 0 || batchUploading) return;
    const files = Array.from(fileList).slice(0, 15);
    setBatchUploading(true);
    setFeedback(null);
    let successCount = 0;

    try {
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        setBatchProgressText(`Uploading photo ${i + 1} of ${files.length}: ${file.name}`);
        await uploadAndCreateMediaAsset({
          file,
          actorUid,
          actorEmail,
          canPublish: canPublishMedia,
          category: batchCategory,
          assignedSection: 'Media Centre Gallery',
        });
        successCount += 1;
      }
      await onRefresh();
      setPendingBatchFiles([]);
      setFeedback({
        type: 'ok',
        text: `Uploaded ${successCount} gallery ${successCount === 1 ? 'image' : 'images'} to "${batchCategory}".`,
      });
    } catch (err) {
      if (successCount > 0) await onRefresh();
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Batch gallery upload interrupted.',
      });
    } finally {
      setBatchUploading(false);
      setBatchProgressText(null);
    }
  };

  const handleSaveMedia = async (event: React.FormEvent) => {
    event.preventDefault();
    setFeedback(null);

    if (!isValidMediaUrl(url)) {
      setFeedback({
        type: 'err',
        text: 'Please upload an image file from your device before saving.',
      });
      return;
    }
    if (title.trim().length < 2 || altText.trim().length < 2) {
      setFeedback({ type: 'err', text: 'Title and Alt Description must each be at least 2 characters.' });
      return;
    }

    setSaving(true);
    try {
      if (editingId) {
        await updateMediaAsset(
          actorUid,
          actorEmail,
          canPublishMedia,
          editingId,
          {
            title,
            category,
            url,
            altText,
            caption,
            photoDate,
            seasonYear,
            competitionName,
            mediaKind,
            description,
            focalX,
            focalY,
            cropAspect,
            consentVerified,
            minorConsentConfirmed,
            consentNotes,
            status,
          },
          storagePath || undefined,
        );
        setFeedback({ type: 'ok', text: `Updated "${title}" successfully.` });
      } else {
        await createMediaAsset(actorUid, actorEmail, canPublishMedia, {
          title,
          category,
          storagePath: storagePath || undefined,
          url,
          altText,
          caption,
          photoDate,
          seasonYear,
          competitionName,
          mediaKind,
          description,
          focalX,
          focalY,
          cropAspect,
          consentVerified,
          minorConsentConfirmed,
          consentNotes,
          status,
        });
        setFeedback({ type: 'ok', text: `Saved "${title}" to the WEMA FC Media Library.` });
      }
      resetForm();
      await onRefresh();
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Failed to save media.' });
    } finally {
      setSaving(false);
    }
  };

  const handleEditClick = (item: MediaAsset) => {
    setEditingId(item.id);
    setTitle(item.title);
    setCategory(item.category);
    setUrl(item.url);
    setStoragePath(item.storagePath || '');
    setAltText(item.altText);
    setCaption(item.caption || '');
    setPhotoDate(item.photoDate || '');
    setSeasonYear(item.seasonYear || '2026');
    setCompetitionName(item.competitionName || '');
    setMediaKind(item.mediaKind || 'photo');
    setDescription(item.description || '');
    setFocalX(item.focalX);
    setFocalY(item.focalY);
    setCropAspect(item.cropAspect);
    setStatus(item.status);
    setConsentVerified(item.consentVerified ?? true);
    setMinorConsentConfirmed(item.minorConsentConfirmed ?? false);
    setConsentNotes(item.consentNotes || '');
    setLocalPreviewUrl(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleReplaceSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!replacingMedia) return;
    if (!isValidMediaUrl(replacementUrl)) {
      setFeedback({
        type: 'err',
        text: 'Select and upload a replacement image file first before publishing.',
      });
      return;
    }
    setSaving(true);
    setFeedback(null);
    try {
      await replaceMediaAssetImage(
        actorUid,
        actorEmail,
        replacingMedia,
        replacementUrl,
        replacementStoragePath || undefined,
        replacementAltText || replacingMedia.altText,
      );
      setFeedback({
        type: 'ok',
        text: `Published replacement for "${replacingMedia.title}". Previous image archived in version history.`,
      });
      setReplacingMedia(null);
      setReplacementUrl('');
      setReplacementStoragePath('');
      setReplacementAltText('');
      setReplacementLocalPreview(null);
      await onRefresh();
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to replace photograph.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleLoadVersions = async (mediaId: string) => {
    if (versionsForId === mediaId) {
      setVersionsForId(null);
      return;
    }
    setVersionsForId(mediaId);
    setLoadingVersions(true);
    try {
      const list = await fetchMediaVersions(mediaId);
      setVersions(list);
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to load version history.',
      });
    } finally {
      setLoadingVersions(false);
    }
  };

  const handleAssignSlot = async (slot: 'hero' | 'logo', item: MediaAsset) => {
    setFeedback(null);
    try {
      await assignMediaToClubSlot(actorUid, actorEmail, slot, item.id);
      if (item.status !== 'published' && canPublishMedia) {
        await updateMediaAsset(actorUid, actorEmail, canPublishMedia, item.id, { status: 'published' });
      }
      setFeedback({
        type: 'ok',
        text:
          slot === 'hero'
            ? `"${item.title}" is now the active Homepage Hero photograph.`
            : `"${item.title}" is now the active Official Club Crest / Logo across the website.`,
      });
      await onRefresh();
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to assign club slot.',
      });
    }
  };

  const handleStatusChange = async (item: MediaAsset, nextStatus: PublicationStatus) => {
    try {
      await updateMediaAsset(
        actorUid,
        actorEmail,
        canPublishMedia,
        item.id,
        { status: nextStatus },
        item.storagePath,
      );
      setFeedback({ type: 'ok', text: `Updated "${item.title}" status to ${nextStatus}.` });
      await onRefresh();
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to update status.',
      });
    }
  };

  const handleDeleteImage = async (item: MediaAsset) => {
    setDeletingId(item.id);
    setFeedback(null);
    try {
      await deleteMediaAssetWithStorageCleanup({
        media: item,
        actorUid,
        actorEmail,
        canPublish: canPublishMedia,
        deleteFromStorage: true,
      });
      setConfirmDeleteId(null);
      setFeedback({
        type: 'ok',
        text: `Deleted image file and archived "${item.title}" safely.`,
      });
      await onRefresh();
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to delete image.',
      });
    } finally {
      setDeletingId(null);
    }
  };

  const seasonOptions = useMemo(() => {
    return Array.from(new Set(mediaList.map((m) => m.seasonYear).filter(Boolean) as string[])).sort(
      (a, b) => b.localeCompare(a),
    );
  }, [mediaList]);

  const competitionOptions = useMemo(() => {
    return Array.from(
      new Set(mediaList.map((m) => m.competitionName).filter(Boolean) as string[]),
    ).sort();
  }, [mediaList]);

  const filteredMedia = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return mediaList.filter((item) => {
      if (filterCategory !== 'All' && item.category !== filterCategory) return false;
      if (filterStatus !== 'All' && item.status !== filterStatus) return false;
      if (filterSeason !== 'All' && item.seasonYear !== filterSeason) return false;
      if (filterCompetition !== 'All' && item.competitionName !== filterCompetition) return false;
      if (q) {
        const hay =
          `${item.title} ${item.caption || ''} ${item.altText} ${item.category} ${item.seasonYear || ''} ${item.competitionName || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [mediaList, filterCategory, filterStatus, filterSeason, filterCompetition, searchQuery]);

  const previewSrc = url || localPreviewUrl;

  return (
    <div className="space-y-8">
      {feedback && (
        <div
          role="status"
          className={`flex items-start justify-between gap-3 rounded-xl border p-4 font-sans text-sm ${
            feedback.type === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
              : 'border-red-200 bg-red-50 text-red-900'
          }`}
        >
          <span>{feedback.text}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            aria-label="Dismiss message"
            className="shrink-0 text-current opacity-70 hover:opacity-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Upload & Interactive Framing Form */}
      <form
        onSubmit={handleSaveMedia}
        className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
          <div>
            <p className="font-sans text-xs font-semibold tracking-wider text-[#9A7220] uppercase">
              Central Media Governance
            </p>
            <h2 className="type-card-title mt-1 uppercase text-[#0B162C]">
              {editingId ? 'Edit Club Photograph & Framing' : 'Upload Official Club Photograph'}
            </h2>
          </div>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="min-h-[40px] rounded-lg border border-slate-300 px-3 py-1.5 font-sans text-sm font-semibold text-slate-700 hover:border-[#0B162C]"
            >
              Cancel Edit
            </button>
          )}
        </div>

        <div className="mt-6 grid gap-8 lg:grid-cols-12">
          {/* Left: Form Inputs */}
          <div className="space-y-4 lg:col-span-7">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block font-sans text-xs font-semibold text-slate-700">
                  Photograph Title *
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. WEMA FC Senior Squad 2026"
                  className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 px-3 py-2 font-sans text-sm focus:border-[#0B162C] focus:outline-none"
                />
              </div>

              <div>
                <label className="block font-sans text-xs font-semibold text-slate-700">
                  Category *
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as MediaCategory)}
                  className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-sans text-sm focus:border-[#0B162C] focus:outline-none"
                >
                  {MEDIA_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Direct Device Upload Dropzone (Zero Manual URLs) */}
            {!editingId && (
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDraggingSingle(true);
                }}
                onDragLeave={() => setDraggingSingle(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDraggingSingle(false);
                  selectPhotoFile(e.dataTransfer.files?.[0], false);
                }}
                className={`rounded-xl border-2 border-dashed p-4 transition-colors ${
                  draggingSingle
                    ? 'border-[#C89B3C] bg-amber-50/70'
                    : 'border-slate-300 bg-[#F8FAFC]'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="font-sans text-xs font-semibold text-[#0B162C]">
                      Upload Photograph from Phone, Tablet, or Computer *
                    </p>
                    <p className="mt-0.5 font-sans text-xs text-slate-500">
                      Drag &amp; drop or choose JPG, PNG, WebP, or AVIF (max 5 MB) · Folder:{' '}
                      {resolveMediaStorageFolder(category)}/
                    </p>
                  </div>

                  <label className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-lg bg-[#0B162C] px-4 py-2 font-sans text-sm font-semibold text-white hover:bg-[#132240]">
                    <Upload className="h-4 w-4 text-[#C89B3C]" aria-hidden="true" />
                    <span>{url ? 'Upload Different Photo' : 'Select Photo'}</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/avif,.jpg,.jpeg,.png,.webp,.avif"
                      className="sr-only"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        e.target.value = '';
                        selectPhotoFile(file, false);
                      }}
                    />
                  </label>
                </div>

                {storageDiag &&
                  (storageDiag.status === 'bucket_not_enabled' ||
                    storageDiag.status === 'rules_blocked' ||
                    storageDiag.status === 'not_configured') && (
                    <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-3 font-sans text-xs text-amber-900">
                      <p className="font-semibold">{storageDiag.message}</p>
                      {storageDiag.guidance && <p className="mt-0.5">{storageDiag.guidance}</p>}
                    </div>
                  )}

                {uploadProgress !== null && (
                  <div className="mt-3 space-y-2">
                    <div className="flex items-center justify-between font-sans text-xs text-slate-700">
                      <span>Uploading to Firebase Storage... {uploadProgress}%</span>
                      <button
                        type="button"
                        onClick={() => uploadCtrlRef.current?.cancel()}
                        className="font-semibold text-red-700 hover:underline"
                      >
                        Cancel Upload
                      </button>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-slate-200">
                      <div
                        className="h-full bg-[#C89B3C] transition-all duration-150"
                        style={{ width: `${uploadProgress}%` }}
                      />
                    </div>
                  </div>
                )}

                {url && uploadProgress === null && (
                  <div className="mt-3 flex items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 font-sans text-xs text-emerald-900">
                    <span className="truncate font-semibold">
                      Photograph uploaded. Review it, then save to the library.
                    </span>
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
                  </div>
                )}
              </div>
            )}

            <div>
              {pendingPhoto && uploadProgress === null && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-300 bg-amber-50 p-3">
                  <span className="min-w-0 truncate font-sans text-xs font-semibold text-slate-800">Selected: {pendingPhoto.name}</span>
                  <div className="flex gap-2">
                    <button type="button" onClick={() => void handleFileChange(pendingPhoto, false)} className="min-h-[40px] rounded-lg bg-[#0B162C] px-4 py-2 font-sans text-xs font-semibold text-white">Upload</button>
                    <button type="button" onClick={() => { setPendingPhoto(null); setLocalPreviewUrl(null); }} className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 py-2 font-sans text-xs font-semibold text-slate-700">Cancel</button>
                  </div>
                </div>
              )}
              <label className="block font-sans text-xs font-semibold text-slate-700">
                Accessible Alt Text *
              </label>
              <input
                type="text"
                required
                value={altText}
                onChange={(e) => setAltText(e.target.value)}
                placeholder="Describe who or what is depicted in this genuine club photograph"
                className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 px-3 py-2 font-sans text-sm focus:border-[#0B162C] focus:outline-none"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block font-sans text-xs font-semibold text-slate-700">
                  Public Caption
                </label>
                <input
                  type="text"
                  value={caption}
                  onChange={(e) => setCaption(e.target.value)}
                  placeholder="Optional caption shown beneath photo"
                  className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 px-3 py-2 font-sans text-sm focus:border-[#0B162C] focus:outline-none"
                />
              </div>

              <div>
                <label className="block font-sans text-xs font-semibold text-slate-700">
                  Photograph Date / Era
                </label>
                <input
                  type="text"
                  value={photoDate}
                  onChange={(e) => setPhotoDate(e.target.value)}
                  placeholder="e.g. 2010 or March 2026"
                  className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 px-3 py-2 font-sans text-sm focus:border-[#0B162C] focus:outline-none"
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label className="block font-sans text-xs font-semibold text-slate-700">
                  Season Year Tag
                </label>
                <input
                  type="text"
                  value={seasonYear}
                  onChange={(e) => setSeasonYear(e.target.value)}
                  placeholder="e.g. 2026 or 2010"
                  className="mt-1 min-h-[42px] w-full rounded-lg border border-slate-300 px-3 py-2 font-sans text-sm"
                />
              </div>
              <div>
                <label className="block font-sans text-xs font-semibold text-slate-700">
                  Competition / Event Tag
                </label>
                <input
                  type="text"
                  value={competitionName}
                  onChange={(e) => setCompetitionName(e.target.value)}
                  placeholder="e.g. County Cup, Friendly"
                  className="mt-1 min-h-[42px] w-full rounded-lg border border-slate-300 px-3 py-2 font-sans text-sm"
                />
              </div>
              <div>
                <label className="block font-sans text-xs font-semibold text-slate-700">
                  Media Format
                </label>
                <select
                  value={mediaKind}
                  onChange={(e) => setMediaKind(e.target.value === 'video' ? 'video' : 'photo')}
                  className="mt-1 min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-sans text-sm"
                >
                  <option value="photo">Photograph</option>
                  <option value="video">Video Highlight / Thumbnail</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block font-sans text-xs font-semibold text-slate-700">
                Archival Notes / Story
              </label>
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Optional verified context for matchday, historical photo, or trophy presentation"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-sans text-sm focus:border-[#0B162C] focus:outline-none"
              />
            </div>

            {/* Consent & Publication Controls */}
            <div className="grid gap-4 rounded-lg border border-slate-200 bg-[#F8FAFC] p-4 sm:grid-cols-2">
              <div className="space-y-2.5">
                <p className="font-sans text-xs font-semibold text-[#0B162C] uppercase">
                  Consent &amp; Minor Protection
                </p>
                <label className="flex items-start gap-2 font-sans text-xs text-slate-700">
                  <input
                    type="checkbox"
                    checked={consentVerified}
                    onChange={(e) => setConsentVerified(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#0B162C]"
                  />
                  <span>Subject / club permission verified for publication</span>
                </label>
                <label className="flex items-start gap-2 font-sans text-xs text-slate-700">
                  <input
                    type="checkbox"
                    checked={minorConsentConfirmed}
                    onChange={(e) => setMinorConsentConfirmed(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#0B162C]"
                  />
                  <span>Parent / guardian consent confirmed (if youth appear)</span>
                </label>
                <input
                  type="text"
                  value={consentNotes}
                  onChange={(e) => setConsentNotes(e.target.value)}
                  placeholder="Optional internal consent reference"
                  className="min-h-[38px] w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 font-sans text-xs"
                />
              </div>

              <div className="space-y-2.5">
                <label className="block font-sans text-xs font-semibold text-[#0B162C] uppercase">
                  Publication Status
                </label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as PublicationStatus)}
                  className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-sans text-sm"
                >
                  <option value="draft">Draft (Internal only)</option>
                  <option value="pending_review">Pending Review</option>
                  {canPublishMedia && <option value="published">Published (Live on Website)</option>}
                  {canPublishMedia && <option value="archived">Archived (Hidden / Taken Down)</option>}
                </select>
                {!canPublishMedia && (
                  <p className="font-sans text-xs text-amber-700">
                    Submissions require approval before publishing live per current club policy.
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Right: Live Focal Point & Crop Aspect Preview */}
          <div className="space-y-4 lg:col-span-5">
            <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-4">
              <p className="font-sans text-xs font-semibold text-[#0B162C] uppercase">
                Live Preview &amp; Focal Point Positioning
              </p>
              <p className="mt-1 font-sans text-xs text-slate-600">
                Click on the photograph or adjust sliders so players&apos; heads and trophies stay
                properly framed.
              </p>

              <div
                onClick={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  const x = Math.round(((e.clientX - rect.left) / rect.width) * 100);
                  const y = Math.round(((e.clientY - rect.top) / rect.height) * 100);
                  setFocalX(Math.min(100, Math.max(0, x)));
                  setFocalY(Math.min(100, Math.max(0, y)));
                }}
                className={`relative mt-3 w-full cursor-crosshair overflow-hidden rounded-lg border border-slate-300 bg-[#0B162C] ${
                  cropAspect === '16:9'
                    ? 'aspect-video'
                    : cropAspect === '4:3'
                      ? 'aspect-[4/3]'
                      : cropAspect === '1:1'
                        ? 'aspect-square'
                        : 'aspect-[3/4]'
                }`}
              >
                {previewSrc ? (
                  <>
                    <img
                      src={previewSrc}
                      alt={altText || 'Preview'}
                      referrerPolicy="no-referrer"
                      style={{ objectPosition: `${focalX}% ${focalY}%` }}
                      className={`h-full w-full ${
                        category === 'Club identity and logo' ? 'object-contain p-4' : 'object-cover'
                      }`}
                    />
                    <span
                      style={{ left: `${focalX}%`, top: `${focalY}%` }}
                      className="pointer-events-none absolute h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-[#C89B3C]/80 shadow"
                    />
                  </>
                ) : (
                  <div className="flex h-full flex-col items-center justify-center p-6 text-center text-slate-300">
                    <ImageIcon className="h-8 w-8 text-[#C89B3C]" aria-hidden="true" />
                    <p className="mt-2 font-sans text-xs">
                      Select or drop an image file to preview crop &amp; focal point.
                    </p>
                  </div>
                )}
              </div>

              <div className="mt-4 space-y-3">
                <div>
                  <label className="block font-sans text-xs font-semibold text-slate-700">
                    Crop Aspect Preset
                  </label>
                  <div className="mt-1.5 grid grid-cols-4 gap-2">
                    {CROP_ASPECTS.map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setCropAspect(preset)}
                        className={`min-h-[38px] rounded-md border font-sans text-xs font-semibold ${
                          cropAspect === preset
                            ? 'border-[#0B162C] bg-[#0B162C] text-white'
                            : 'border-slate-300 bg-white text-slate-700 hover:border-[#0B162C]'
                        }`}
                      >
                        {preset}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="flex justify-between font-sans text-xs text-slate-700">
                      <span>Horizontal (X)</span>
                      <span className="tabular-nums">{focalX}%</span>
                    </label>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={focalX}
                      onChange={(e) => setFocalX(Number(e.target.value))}
                      className="mt-1 w-full accent-[#0B162C]"
                    />
                  </div>
                  <div>
                    <label className="flex justify-between font-sans text-xs text-slate-700">
                      <span>Vertical (Y)</span>
                      <span className="tabular-nums">{focalY}%</span>
                    </label>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={focalY}
                      onChange={(e) => setFocalY(Number(e.target.value))}
                      className="mt-1 w-full accent-[#0B162C]"
                    />
                  </div>
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={saving || !isValidMediaUrl(url) || !!pendingPhoto}
              className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-lg bg-[#0B162C] px-6 py-3 font-sans text-sm font-semibold text-white transition-colors hover:bg-[#132240] disabled:opacity-60"
            >
              <CheckCircle2 className="h-4 w-4 text-[#C89B3C]" aria-hidden="true" />
              <span>
                {saving
                  ? 'Saving Photograph...'
                  : editingId
                    ? 'Save Metadata & Framing'
                    : 'Save Photograph to Library'}
              </span>
            </button>
          </div>
        </div>
      </form>

      {/* Batch Multi-Image Gallery Upload Section */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDraggingBatch(true);
        }}
        onDragLeave={() => setDraggingBatch(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDraggingBatch(false);
          setPendingBatchFiles(Array.from(e.dataTransfer.files).slice(0, 15));
        }}
        className={`rounded-xl border-2 border-dashed p-6 transition-colors ${
          draggingBatch ? 'border-[#C89B3C] bg-amber-50/70' : 'border-slate-300 bg-white'
        }`}
      >
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="font-sans text-xs font-semibold tracking-wider text-[#9A7220] uppercase">
              Bulk Media Centre Upload
            </p>
            <h3 className="type-card-title mt-1 uppercase text-[#0B162C]">
              Quick Batch Gallery Upload (Coaches, Supporters, Matches &amp; Sponsors)
            </h3>
            <p className="mt-1 font-sans text-xs text-slate-600">
              Select multiple photographs at once from your phone or computer to populate any
              gallery or club section without typing URLs.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <select
              value={batchCategory}
              onChange={(e) => setBatchCategory(e.target.value as MediaCategory)}
              className="min-h-[44px] rounded-lg border border-slate-300 bg-white px-3 py-2 font-sans text-sm"
            >
              {MEDIA_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>

            <label
              className={`inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-lg bg-[#0B162C] px-4 py-2 font-sans text-sm font-semibold text-white hover:bg-[#132240] ${
                batchUploading ? 'pointer-events-none opacity-60' : ''
              }`}
            >
              <Upload className="h-4 w-4 text-[#C89B3C]" aria-hidden="true" />
              <span>{batchUploading ? 'Uploading Batch...' : 'Upload Multiple Photos'}</span>
              <input
                type="file"
                multiple
                disabled={batchUploading}
                accept="image/jpeg,image/png,image/webp,image/avif,.jpg,.jpeg,.png,.webp,.avif"
                className="sr-only"
                onChange={(e) => {
                  setPendingBatchFiles(Array.from(e.target.files || []).slice(0, 15));
                  e.target.value = '';
                }}
              />
            </label>
          </div>
        </div>

        {pendingBatchFiles.length > 0 && !batchUploading && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-300 bg-amber-50 p-3">
            <span className="font-sans text-xs font-semibold text-slate-800">{pendingBatchFiles.length} photographs selected</span>
            <div className="flex gap-2">
              <button type="button" onClick={() => void handleBatchGalleryUpload(pendingBatchFiles)} className="min-h-[40px] rounded-lg bg-[#0B162C] px-4 py-2 font-sans text-xs font-semibold text-white">Upload Selected Photos</button>
              <button type="button" onClick={() => setPendingBatchFiles([])} className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 py-2 font-sans text-xs font-semibold text-slate-700">Cancel</button>
            </div>
          </div>
        )}

        {batchProgressText && (
          <p className="mt-3 rounded-lg border border-[#C89B3C]/40 bg-[#0B162C] px-3.5 py-2.5 font-sans text-xs font-semibold text-[#C89B3C]">
            {batchProgressText}
          </p>
        )}
      </div>

      {/* Replacement Modal With Pre-Publish Live Preview */}
      {replacingMedia && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B162C]/75 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleReplaceSubmit}
            className="max-h-[90dvh] w-full max-w-2xl space-y-4 overflow-y-auto rounded-xl border border-slate-200 bg-white p-6 shadow-xl"
          >
            <div className="flex items-start justify-between gap-3 border-b border-slate-200 pb-3">
              <div>
                <p className="font-sans text-xs font-semibold text-[#9A7220] uppercase">
                  Pre-Publish Replacement Preview &amp; Version Archive
                </p>
                <h3 className="type-card-title uppercase text-[#0B162C]">
                  {replacingMedia.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  setReplacingMedia(null);
                  setReplacementLocalPreview(null);
                }}
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="font-sans text-xs leading-relaxed text-slate-600">
              Preview your replacement carefully before publishing. Publishing archives the previous
              image inside this asset&apos;s version history so it can be restored anytime.
            </p>

            {/* Side-by-Side Current vs Proposed Live Preview */}
            <div className="grid gap-4 rounded-xl border border-slate-200 bg-[#F8FAFC] p-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <p className="font-sans text-[11px] font-bold tracking-wider text-slate-500 uppercase">
                  Current Published Asset
                </p>
                <div className="flex aspect-video items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-[#0B162C]">
                  <img
                    src={replacingMedia.url}
                    alt={replacingMedia.altText}
                    referrerPolicy="no-referrer"
                    className={`h-full w-full ${
                      replacingMedia.category === 'Club identity and logo'
                        ? 'object-contain p-3'
                        : 'object-cover'
                    }`}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <p className="font-sans text-[11px] font-bold tracking-wider text-[#9A7220] uppercase">
                  Proposed Replacement Preview
                </p>
                {replacementUrl || replacementLocalPreview ? (
                  replacingMedia.category === 'Club identity and logo' ? (
                    <div className="grid aspect-video grid-cols-2 gap-2">
                      <div className="flex flex-col items-center justify-center rounded-lg border border-slate-300 bg-white p-2">
                        <img
                          src={replacementUrl || replacementLocalPreview || ''}
                          alt="Light surface preview"
                          referrerPolicy="no-referrer"
                          className="h-16 w-16 object-contain"
                        />
                        <span className="mt-1 font-sans text-[10px] font-semibold text-slate-500">
                          Light Surface
                        </span>
                      </div>
                      <div className="flex flex-col items-center justify-center rounded-lg border border-[#1E3256] bg-[#0B162C] p-2">
                        <img
                          src={replacementUrl || replacementLocalPreview || ''}
                          alt="Dark surface preview"
                          referrerPolicy="no-referrer"
                          className="h-16 w-16 object-contain"
                        />
                        <span className="mt-1 font-sans text-[10px] font-semibold text-slate-300">
                          Dark Surface
                        </span>
                      </div>
                    </div>
                  ) : (
                    <div className="flex aspect-video items-center justify-center overflow-hidden rounded-lg border border-[#C89B3C] bg-[#0B162C]">
                      <img
                        src={replacementUrl || replacementLocalPreview || ''}
                        alt={replacementAltText || 'Replacement preview'}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover"
                      />
                    </div>
                  )
                ) : (
                  <div className="flex aspect-video items-center justify-center rounded-lg border border-dashed border-slate-300 bg-white px-4 text-center font-sans text-xs text-slate-500">
                    Upload a replacement image below to inspect before publishing.
                  </div>
                )}
              </div>
            </div>

            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDraggingReplace(true);
              }}
              onDragLeave={() => setDraggingReplace(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDraggingReplace(false);
                selectPhotoFile(e.dataTransfer.files?.[0], true);
              }}
              className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border-2 border-dashed p-4 transition-colors ${
                draggingReplace ? 'border-[#C89B3C] bg-amber-50/70' : 'border-slate-300 bg-[#F8FAFC]'
              }`}
            >
              <div>
                <p className="font-sans text-xs font-semibold text-[#0B162C]">
                  Upload Replacement Photograph (JPG, PNG, WebP, AVIF · Max 5 MB)
                </p>
                <p className="mt-0.5 font-sans text-[11px] text-slate-500">
                  Select a replacement photograph from your device. Upload it, review the preview, then publish.
                </p>
              </div>
              <label className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-lg bg-[#0B162C] px-4 py-2 font-sans text-sm font-semibold text-white hover:bg-[#132240]">
                <Upload className="h-4 w-4 text-[#C89B3C]" aria-hidden="true" />
                <span>Select Replacement Photo</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/avif,.jpg,.jpeg,.png,.webp,.avif"
                  className="sr-only"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    e.target.value = '';
                    selectPhotoFile(file, true);
                  }}
                />
              </label>
              {pendingReplacementPhoto && uploadProgress === null && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-300 bg-amber-50 p-3">
                  <span className="truncate font-sans text-xs font-semibold text-slate-800">Selected: {pendingReplacementPhoto.name}</span>
                  <button type="button" onClick={() => void handleFileChange(pendingReplacementPhoto, true)} className="min-h-[40px] rounded-lg bg-[#0B162C] px-4 py-2 font-sans text-xs font-semibold text-white">Upload Replacement</button>
                </div>
              )}
              {uploadProgress !== null && (
                <div className="w-full space-y-1.5">
                  <div className="flex items-center justify-between font-sans text-xs font-semibold text-[#9A7220]">
                    <span>Uploading replacement... {uploadProgress}%</span>
                    <button
                      type="button"
                      onClick={() => uploadCtrlRef.current?.cancel()}
                      className="text-red-700 hover:underline"
                    >
                      Cancel
                    </button>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-slate-200">
                    <div
                      className="h-full bg-[#C89B3C]"
                      style={{ width: `${uploadProgress}%` }}
                    />
                  </div>
                </div>
              )}
            </div>

            <div>
              <label className="block font-sans text-xs font-semibold text-slate-700">
                Updated Alt Text
              </label>
              <input
                type="text"
                value={replacementAltText}
                onChange={(e) => setReplacementAltText(e.target.value)}
                placeholder={replacingMedia.altText}
                className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 px-3 py-2 font-sans text-sm"
              />
            </div>

            <div className="flex justify-end gap-3 border-t border-slate-200 pt-3">
              <button
                type="button"
                onClick={() => {
                  setReplacingMedia(null);
                  setReplacementLocalPreview(null);
                }}
                className="min-h-[44px] rounded-lg border border-slate-300 px-4 py-2 font-sans text-sm font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving || !isValidMediaUrl(replacementUrl) || !!pendingReplacementPhoto}
                className="min-h-[44px] rounded-lg bg-[#0B162C] px-5 py-2 font-sans text-sm font-semibold text-white hover:bg-[#132240] disabled:opacity-50"
              >
                {saving ? 'Publishing Replacement...' : 'Archive Old & Publish Replacement'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Existing Media Library Grid */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
        <div className="flex flex-col gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="font-sans text-xs font-semibold tracking-wider text-[#9A7220] uppercase">
              Club Visual Archive ({filteredMedia.length} items)
            </p>
            <h2 className="type-card-title mt-1 uppercase text-[#0B162C]">
              Manage Uploaded Club Photographs
            </h2>
          </div>

          <div className="flex flex-wrap gap-2">
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search title or caption..."
              className="min-h-[40px] rounded-lg border border-slate-300 px-3 py-1.5 font-sans text-sm"
            />
            <select
              value={filterCategory}
              onChange={(e) => setFilterCategory(e.target.value)}
              className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-sans text-sm"
            >
              <option value="All">All Categories</option>
              {MEDIA_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <select
              value={filterSeason}
              onChange={(e) => setFilterSeason(e.target.value)}
              className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-sans text-sm"
            >
              <option value="All">All Seasons</option>
              {seasonOptions.map((s) => (
                <option key={s} value={s}>
                  Season {s}
                </option>
              ))}
            </select>
            <select
              value={filterCompetition}
              onChange={(e) => setFilterCompetition(e.target.value)}
              className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-sans text-sm"
            >
              <option value="All">All Competitions</option>
              {competitionOptions.map((comp) => (
                <option key={comp} value={comp}>
                  {comp}
                </option>
              ))}
            </select>
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-sans text-sm"
            >
              <option value="All">All Statuses</option>
              <option value="published">Published</option>
              <option value="pending_review">Pending Review</option>
              <option value="under_review">Under Review</option>
              <option value="draft">Draft</option>
              <option value="archived">Archived</option>
            </select>
          </div>
        </div>

        {filteredMedia.length === 0 ? (
          <p className="py-10 text-center font-sans text-sm text-slate-600">
            No club photographs match the current filter. Upload a photograph above to populate this
            category.
          </p>
        ) : (
          <div className="mt-6 grid gap-6 md:grid-cols-2">
            {filteredMedia.map((item) => {
              const usage = computeMediaUsage(item.id, {
                settings,
                trophies,
                players,
                coaches,
                seasonArchives,
                hallOfFame,
                history,
                fixtures,
                news,
                calendarEvents,
              });
              const isHero = settings.heroMediaId === item.id;
              const isLogo = settings.logoMediaId === item.id;

              return (
                <article
                  key={item.id}
                  className="flex flex-col justify-between overflow-hidden rounded-xl border border-slate-200 bg-[#F8FAFC]"
                >
                  <div>
                    <div className="relative aspect-[16/9] w-full overflow-hidden bg-[#0B162C]">
                      <img
                        src={item.url}
                        alt={item.altText}
                        referrerPolicy="no-referrer"
                        style={{ objectPosition: `${item.focalX}% ${item.focalY}%` }}
                        className={`h-full w-full ${
                          item.category === 'Club identity and logo'
                            ? 'object-contain p-4'
                            : 'object-cover'
                        }`}
                      />
                      <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
                        <span
                          className={`rounded-full px-2.5 py-0.5 font-sans text-xs font-semibold ${
                            item.status === 'published'
                              ? 'bg-emerald-600 text-white'
                              : item.status === 'archived'
                                ? 'bg-slate-700 text-slate-200'
                                : 'bg-amber-500 text-[#0B162C]'
                          }`}
                        >
                          {item.status}
                        </span>
                        {isHero && (
                          <span className="rounded-full bg-[#C89B3C] px-2.5 py-0.5 font-sans text-xs font-semibold text-[#0B162C]">
                            Active Hero
                          </span>
                        )}
                        {isLogo && (
                          <span className="rounded-full bg-[#C89B3C] px-2.5 py-0.5 font-sans text-xs font-semibold text-[#0B162C]">
                            Active Club Logo
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="space-y-2.5 p-4">
                      <div className="flex items-center justify-between gap-2 font-sans text-xs text-slate-500">
                        <span className="font-semibold text-[#9A7220]">{item.category}</span>
                        <span>{item.photoDate || 'No date'}</span>
                      </div>
                      <h3 className="type-card-title uppercase text-[#0B162C]">{item.title}</h3>
                      {item.caption && (
                        <p className="font-sans text-xs text-slate-600">{item.caption}</p>
                      )}
                      {(item.seasonYear || item.competitionName) && (
                        <p className="font-sans text-[11px] font-medium text-slate-500">
                          {item.seasonYear ? `Season ${item.seasonYear}` : ''}
                          {item.seasonYear && item.competitionName ? ' · ' : ''}
                          {item.competitionName || ''}
                        </p>
                      )}
                      {item.reviewNotes && (
                        <p className="rounded border border-amber-300 bg-amber-50 px-2.5 py-1.5 font-sans text-[11px] text-amber-950">
                          <strong>Reviewer Note:</strong> {item.reviewNotes}
                        </p>
                      )}

                      {/* Consent Badge */}
                      <div className="flex flex-wrap items-center gap-2 font-sans text-xs">
                        {item.consentVerified ? (
                          <span className="inline-flex items-center gap-1 text-emerald-700">
                            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Consent Verified</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-amber-700">
                            <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Consent Unconfirmed</span>
                          </span>
                        )}
                      </div>

                      {/* Where-Used Tracker */}
                      <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 font-sans text-xs text-slate-600">
                        <span className="inline-flex items-center gap-1 font-semibold text-[#0B162C]">
                          <Layers className="h-3.5 w-3.5 text-[#9A7220]" aria-hidden="true" />
                          Where Used ({usage.length}):
                        </span>{' '}
                        {usage.length === 0
                          ? 'Media Centre gallery only'
                          : usage.map((u) => `${u.section}: ${u.label}`).join(' · ')}
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2 border-t border-slate-200 bg-white p-4">
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => handleEditClick(item)}
                        className="min-h-[38px] rounded-md border border-slate-300 px-3 py-1 font-sans text-xs font-semibold text-[#0B162C] hover:border-[#0B162C]"
                      >
                        Edit / Frame
                      </button>

                      {(canPublishMedia || allowAssignSlots) && (
                        <>
                          {canPublishMedia &&
                            (item.category !== 'Club identity and logo' || allowAssignSlots) && (
                              <button
                                type="button"
                                onClick={() => {
                                  setReplacingMedia(item);
                                  setReplacementUrl('');
                                  setReplacementStoragePath('');
                                  setReplacementLocalPreview(null);
                                  setReplacementAltText(item.altText);
                                }}
                                className="inline-flex min-h-[38px] items-center gap-1 rounded-md border border-slate-300 px-3 py-1 font-sans text-xs font-semibold text-[#0B162C] hover:border-[#0B162C]"
                              >
                                <RefreshCw className="h-3 w-3" aria-hidden="true" />
                                <span>
                                  {item.category === 'Club identity and logo'
                                    ? 'Preview & Replace Logo'
                                    : 'Replace Image'}
                                </span>
                              </button>
                            )}

                          {allowAssignSlots && (
                            <>
                              <button
                                type="button"
                                onClick={() => void handleAssignSlot('hero', item)}
                                className="inline-flex min-h-[38px] items-center gap-1 rounded-md border border-[#C89B3C]/60 bg-[#C89B3C]/10 px-3 py-1 font-sans text-xs font-semibold text-[#0B162C] hover:bg-[#C89B3C]/25"
                              >
                                <Sparkles className="h-3 w-3 text-[#9A7220]" aria-hidden="true" />
                                <span>Set Homepage Hero</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => void handleAssignSlot('logo', item)}
                                className="min-h-[38px] rounded-md border border-[#0B162C]/30 px-3 py-1 font-sans text-xs font-semibold text-[#0B162C] hover:bg-slate-50"
                              >
                                Set Club Logo
                              </button>
                            </>
                          )}

                          {item.status !== 'archived' ? (
                            <button
                              type="button"
                              onClick={() => void handleStatusChange(item, 'archived')}
                              className="inline-flex min-h-[38px] items-center gap-1 rounded-md border border-slate-300 px-3 py-1 font-sans text-xs font-semibold text-slate-700 hover:border-[#0B162C]"
                            >
                              <Archive className="h-3 w-3" aria-hidden="true" />
                              <span>Archive</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => void handleStatusChange(item, 'published')}
                              className="inline-flex min-h-[38px] items-center gap-1 rounded-md border border-emerald-200 px-3 py-1 font-sans text-xs font-semibold text-emerald-700 hover:bg-emerald-50"
                            >
                              <RotateCcw className="h-3 w-3" aria-hidden="true" />
                              <span>Restore &amp; Publish</span>
                            </button>
                          )}

                          {item.storagePath && (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(item.id)}
                              className="inline-flex min-h-[38px] items-center gap-1 rounded-md border border-red-200 px-3 py-1 font-sans text-xs font-semibold text-red-700 hover:bg-red-50"
                            >
                              <Trash2 className="h-3 w-3" aria-hidden="true" />
                              <span>Delete File</span>
                            </button>
                          )}
                        </>
                      )}

                      <button
                        type="button"
                        onClick={() => void handleLoadVersions(item.id)}
                        className="inline-flex min-h-[38px] items-center gap-1 rounded-md border border-slate-200 px-3 py-1 font-sans text-xs font-semibold text-slate-600 hover:text-[#0B162C]"
                      >
                        <History className="h-3 w-3" aria-hidden="true" />
                        <span>Versions</span>
                      </button>
                    </div>

                    {confirmDeleteId === item.id && (
                      <div className="space-y-2 rounded-lg border border-red-200 bg-red-50 p-3 font-sans text-xs">
                        <p className="font-semibold text-red-900">
                          Delete uploaded file from Firebase Storage and archive "{item.title}"?
                          {usage.length > 0 &&
                            ` Currently linked in ${usage.length} section(s): ${usage.map((u) => u.section).join(', ')}.`}
                        </p>
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            disabled={deletingId === item.id}
                            onClick={() => void handleDeleteImage(item)}
                            className="min-h-[36px] rounded bg-red-700 px-3 py-1 font-semibold text-white hover:bg-red-800"
                          >
                            {deletingId === item.id ? 'Deleting...' : 'Confirm Delete'}
                          </button>
                          <button
                            type="button"
                            disabled={deletingId === item.id}
                            onClick={() => setConfirmDeleteId(null)}
                            className="min-h-[36px] rounded border border-slate-300 bg-white px-3 py-1 font-semibold text-slate-700"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    )}

                    {versionsForId === item.id && (
                      <div className="mt-2 rounded-lg border border-slate-200 bg-[#F8FAFC] p-3 font-sans text-xs">
                        {loadingVersions ? (
                          <p className="text-slate-500">Loading image version history...</p>
                        ) : versions.length === 0 ? (
                          <p className="text-slate-500">
                            No prior image versions recorded yet for this item.
                          </p>
                        ) : (
                          <ul className="space-y-2">
                            {versions.map((ver) => (
                              <li
                                key={ver.id}
                                className="flex items-center justify-between gap-2 border-b border-slate-200 pb-2 last:border-b-0 last:pb-0"
                              >
                                <div className="flex items-center gap-2 min-w-0">
                                  <img
                                    src={ver.previousUrl}
                                    alt={ver.previousAltText}
                                    referrerPolicy="no-referrer"
                                    className="h-8 w-10 rounded object-cover"
                                  />
                                  <span className="truncate text-slate-600">
                                    Archived {new Date(ver.replacedAt).toLocaleDateString()}
                                  </span>
                                </div>
                                {canPublish && (
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      await restoreMediaVersion(actorUid, actorEmail, item, ver);
                                      await onRefresh();
                                    }}
                                    className="shrink-0 font-semibold text-[#0B162C] underline"
                                  >
                                    Restore
                                  </button>
                                )}
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
