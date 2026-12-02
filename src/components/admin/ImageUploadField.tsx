import { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  FolderOpen,
  ImagePlus,
  RefreshCw,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { CropAspect, MediaAsset, MediaCategory } from '@/src/types/club';
import {
  deleteMediaAssetWithStorageCleanup,
  resolveMediaStorageFolder,
  StructuredStorageFolder,
  uploadAndCreateMediaAsset,
  uploadAndReplaceMediaAsset,
} from '@/src/services/mediaService';

const ACCEPT_IMAGE_TYPES =
  'image/jpeg,image/png,image/webp,image/avif,.jpg,.jpeg,.png,.webp,.avif';

interface DirectImageUploadFieldProps {
  label: string;
  helperText?: string;
  category: MediaCategory;
  targetFolder?: StructuredStorageFolder;
  value: string;
  onChange: (mediaId: string) => void;
  mediaList: MediaAsset[];
  actorUid: string;
  actorEmail: string;
  canPublish: boolean;
  onMediaLibraryUpdated: () => Promise<void>;
  defaultTitlePrefix?: string;
  assignedSection?: string;
  isLogoOrSponsor?: boolean;
  cropAspect?: CropAspect;
  disabled?: boolean;
  compact?: boolean;
}

export function DirectImageUploadField({
  label,
  helperText,
  category,
  targetFolder,
  value,
  onChange,
  mediaList,
  actorUid,
  actorEmail,
  canPublish,
  onMediaLibraryUpdated,
  defaultTitlePrefix,
  assignedSection,
  isLogoOrSponsor = false,
  cropAspect,
  disabled = false,
  compact = false,
}: DirectImageUploadFieldProps) {
  const inputId = useId();
  const replaceInputId = useId();
  const cancelRef = useRef<(() => void) | null>(null);
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadPercent, setUploadPercent] = useState(0);
  const [uploadMode, setUploadMode] = useState<'new' | 'replace'>('new');
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [pendingMode, setPendingMode] = useState<'new' | 'replace'>('new');
  const [localPreviewUrl, setLocalPreviewUrl] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [showLibraryPicker, setShowLibraryPicker] = useState(false);
  const [libraryFilter, setLibraryFilter] = useState<'matching' | 'all'>('matching');

  useEffect(() => {
    return () => {
      if (localPreviewUrl) {
        URL.revokeObjectURL(localPreviewUrl);
      }
    };
  }, [localPreviewUrl]);

  const activeMedia = useMemo(
    () => mediaList.filter((m) => m.status !== 'archived'),
    [mediaList],
  );

  const selectedMedia = useMemo(
    () => activeMedia.find((m) => m.id === value) || mediaList.find((m) => m.id === value) || null,
    [activeMedia, mediaList, value],
  );

  const libraryChoices = useMemo(() => {
    const filtered =
      libraryFilter === 'matching'
        ? activeMedia.filter((m) => m.category === category)
        : activeMedia;
    return filtered.length > 0 ? filtered : activeMedia;
  }, [activeMedia, category, libraryFilter]);

  const handleSelectFile = (file: File, mode: 'new' | 'replace') => {
    if (disabled || uploading) return;
    setErrorMsg(null);
    setStatusMsg(null);
    setPendingFile(file);
    setPendingMode(mode);
  };

  const folderLabel = resolveMediaStorageFolder(category, targetFolder);

  const handleFileUpload = async (file: File, mode: 'new' | 'replace') => {
    if (disabled || uploading) return;
    setErrorMsg(null);
    setStatusMsg(null);
    setConfirmRemove(false);
    setUploadMode(mode);

    const preview = URL.createObjectURL(file);
    setLocalPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return preview;
    });

    setUploading(true);
    setUploadPercent(4);

    try {
      if (mode === 'replace' && selectedMedia) {
        await uploadAndReplaceMediaAsset({
          file,
          actorUid,
          actorEmail,
          currentMedia: selectedMedia,
          targetFolder,
          onProgress: (pct) => setUploadPercent(pct),
          onCancelReady: (fn) => {
            cancelRef.current = fn;
          },
        });
        await onMediaLibraryUpdated();
        setPendingFile(null);
        setStatusMsg('Image replaced and previous version archived.');
      } else {
        const cleanTitle = defaultTitlePrefix
          ? `${defaultTitlePrefix} — ${file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ')}`
          : undefined;

        const created = await uploadAndCreateMediaAsset({
          file,
          actorUid,
          actorEmail,
          canPublish,
          category,
          targetFolder,
          title: cleanTitle,
          assignedSection,
          cropAspect,
          onProgress: (pct) => setUploadPercent(pct),
          onCancelReady: (fn) => {
            cancelRef.current = fn;
          },
        });
        onChange(created.id);
        setPendingFile(null);
        await onMediaLibraryUpdated();
        setStatusMsg(
          created.status === 'published'
            ? 'Image uploaded to Firebase Storage and linked.'
            : 'Image uploaded and queued for administrator review.',
        );
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to upload image.');
    } finally {
      cancelRef.current = null;
      setUploading(false);
      setUploadPercent(0);
      setLocalPreviewUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return null;
      });
    }
  };

  const handleCancelUpload = () => {
    cancelRef.current?.();
  };

  const handleRemoveConfirmed = async (deleteStorageObject: boolean) => {
    if (!selectedMedia) {
      onChange('');
      setConfirmRemove(false);
      return;
    }

    setRemoving(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const targetMedia = selectedMedia;
      onChange('');
      if (deleteStorageObject) {
        await deleteMediaAssetWithStorageCleanup({
          media: targetMedia,
          actorUid,
          actorEmail,
          canPublish,
          deleteFromStorage: true,
        });
        await onMediaLibraryUpdated();
        setStatusMsg('Image unlinked and deleted from Firebase Storage.');
      } else {
        setStatusMsg('Image unlinked from this field (kept in Club Media Library).');
      }
      setConfirmRemove(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to remove image.');
    } finally {
      setRemoving(false);
    }
  };

  const canDeleteSelectedFile = Boolean(
    selectedMedia?.storagePath && (canPublish || selectedMedia.status !== 'published'),
  );

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label htmlFor={inputId} className="block font-sans text-xs font-semibold text-slate-700">
          {label}
        </label>
      </div>

      {helperText && (
        <p className="font-sans text-[11px] leading-relaxed text-slate-500">{helperText}</p>
      )}

      {/* Active Upload Progress State */}
      {uploading && (
        <div className="rounded-xl border border-[#C89B3C]/60 bg-[#0B162C] p-3.5 text-white">
          <div className="flex items-center gap-3">
            {localPreviewUrl && (
              <img
                src={localPreviewUrl}
                alt="Uploading preview"
                className="h-14 w-14 shrink-0 rounded-lg border border-white/15 bg-white/5 object-cover"
              />
            )}
            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="flex items-center justify-between gap-2 font-sans text-xs font-semibold">
                <span>
                  {uploadMode === 'replace' ? 'Replacing image...' : 'Uploading image...'}
                </span>
                <span className="text-[#C89B3C] tabular-nums">{uploadPercent}%</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-white/15">
                <div
                  className="h-full rounded-full bg-[#C89B3C] transition-all duration-150"
                  style={{ width: `${Math.max(6, uploadPercent)}%` }}
                />
              </div>
            </div>
            <button
              type="button"
              onClick={handleCancelUpload}
              className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-white/25 px-2.5 py-1.5 font-sans text-xs font-semibold text-white hover:bg-white/10"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Cancel</span>
            </button>
          </div>
        </div>
      )}

      {pendingFile && !uploading && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#C89B3C]/50 bg-amber-50 p-3">
          <div className="min-w-0">
            <p className="font-sans text-xs font-semibold text-[#0B162C]">Photograph selected</p>
            <p className="truncate font-sans text-[11px] text-slate-600">{pendingFile.name}</p>
          </div>
          <div className="flex gap-2">
            <button type="button" disabled={disabled} onClick={() => void handleFileUpload(pendingFile, pendingMode)} className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#0B162C] px-4 py-2 font-sans text-xs font-semibold text-white disabled:opacity-50">
              <Upload className="h-3.5 w-3.5 text-[#C89B3C]" aria-hidden="true" /> Upload
            </button>
            <button type="button" disabled={disabled} onClick={() => setPendingFile(null)} className="min-h-[42px] rounded-lg border border-slate-300 bg-white px-3 py-2 font-sans text-xs font-semibold text-slate-700 disabled:opacity-50">Cancel</button>
          </div>
        </div>
      )}

      {/* Linked Image Preview & Quick Actions */}
      {!uploading && selectedMedia ? (
        <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-3.5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div
              className={`relative shrink-0 overflow-hidden rounded-lg border border-slate-200 ${
                compact ? 'h-16 w-16' : 'h-24 w-full sm:h-24 sm:w-32'
              } ${isLogoOrSponsor ? 'bg-[#0B162C] p-2' : 'bg-slate-900'}`}
            >
              <img
                src={selectedMedia.url}
                alt={selectedMedia.altText || selectedMedia.title}
                className={`h-full w-full ${isLogoOrSponsor ? 'object-contain' : 'object-cover'}`}
                style={
                  isLogoOrSponsor
                    ? undefined
                    : { objectPosition: `${selectedMedia.focalX}% ${selectedMedia.focalY}%` }
                }
              />
            </div>

            <div className="min-w-0 flex-1 space-y-2">
              <div>
                <p className="truncate font-sans text-xs font-bold text-[#0B162C] sm:text-sm">
                  {selectedMedia.title || 'Uploaded Club Image'}
                </p>
                <p className="mt-0.5 font-sans text-[11px] text-slate-600">
                  {selectedMedia.category} ·{' '}
                  {selectedMedia.status === 'published'
                    ? 'Published'
                    : selectedMedia.status === 'pending_review'
                      ? 'Pending Review'
                      : 'Draft'}
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                <label
                  htmlFor={replaceInputId}
                  className={`inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-lg bg-[#0B162C] px-3.5 py-2 font-sans text-xs font-semibold text-white transition-colors hover:bg-[#132240] ${
                    disabled ? 'pointer-events-none opacity-50' : ''
                  }`}
                >
                  <RefreshCw className="h-3.5 w-3.5 text-[#C89B3C]" aria-hidden="true" />
                  <span>Replace Image</span>
                  <input
                    id={replaceInputId}
                    type="file"
                    accept={ACCEPT_IMAGE_TYPES}
                    disabled={disabled}
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      e.target.value = '';
                      if (file) handleSelectFile(file, 'replace');
                    }}
                    className="sr-only"
                  />
                </label>

                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => setShowLibraryPicker((prev) => !prev)}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 font-sans text-xs font-semibold text-[#0B162C] hover:border-[#0B162C] disabled:opacity-50"
                >
                  <FolderOpen className="h-3.5 w-3.5 text-[#9A7220]" aria-hidden="true" />
                  <span>{showLibraryPicker ? 'Hide Library' : 'Choose Existing'}</span>
                </button>

                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => setConfirmRemove(true)}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3 py-2 font-sans text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Remove</span>
                </button>
              </div>
            </div>
          </div>

          {confirmRemove && (
            <div className="mt-3 space-y-2.5 rounded-lg border border-red-200 bg-red-50 p-3">
              <p className="font-sans text-xs font-semibold text-red-900">
                Confirm how you want to remove "{selectedMedia.title}":
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={removing}
                  onClick={() => void handleRemoveConfirmed(false)}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-sans text-xs font-semibold text-[#0B162C] hover:border-[#0B162C]"
                >
                  Unlink Only (Keep in Media Library)
                </button>
                {canDeleteSelectedFile && (
                  <button
                    type="button"
                    disabled={removing}
                    onClick={() => void handleRemoveConfirmed(true)}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-red-700 px-3 py-1.5 font-sans text-xs font-semibold text-white hover:bg-red-800"
                  >
                    {removing ? 'Deleting...' : 'Unlink & Delete File from Storage'}
                  </button>
                )}
                <button
                  type="button"
                  disabled={removing}
                  onClick={() => setConfirmRemove(false)}
                  className="inline-flex min-h-[40px] items-center rounded-lg px-2.5 py-1.5 font-sans text-xs font-semibold text-slate-600 hover:text-slate-900"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </div>
      ) : !uploading ? (
        /* Empty Upload Dropzone (No manual URL fields) */
        <div
          onDragOver={(e) => {
            e.preventDefault();
            if (!disabled) setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            const file = e.dataTransfer.files?.[0];
            if (file) handleSelectFile(file, 'new');
          }}
          className={`rounded-xl border-2 border-dashed p-4 transition-colors ${
            dragging
              ? 'border-[#C89B3C] bg-amber-50/70'
              : 'border-slate-300 bg-[#F8FAFC] hover:border-[#0B162C]/50'
          }`}
        >
          <div className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#0B162C] text-[#C89B3C]">
                <ImagePlus className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <p className="font-sans text-xs font-semibold text-[#0B162C] sm:text-sm">
                  Upload from phone, tablet, or computer
                </p>
                <p className="mt-0.5 font-sans text-[11px] text-slate-500">
                  Drag and drop or select JPG, PNG, WebP, or AVIF (max 5 MB).
                </p>
              </div>
            </div>

            <div className="flex w-full flex-wrap gap-2 sm:w-auto">
              <label
                htmlFor={inputId}
                className={`inline-flex min-h-[44px] flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-[#0B162C] px-4 py-2 font-sans text-xs font-semibold text-white transition-colors hover:bg-[#132240] sm:flex-none ${
                  disabled ? 'pointer-events-none opacity-50' : ''
                }`}
              >
                <Upload className="h-3.5 w-3.5 text-[#C89B3C]" aria-hidden="true" />
                <span>Upload Image</span>
                <input
                  id={inputId}
                  type="file"
                  accept={ACCEPT_IMAGE_TYPES}
                  disabled={disabled}
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    e.target.value = '';
                    if (file) handleSelectFile(file, 'new');
                  }}
                  className="sr-only"
                />
              </label>

              {activeMedia.length > 0 && (
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => setShowLibraryPicker((prev) => !prev)}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 font-sans text-xs font-semibold text-[#0B162C] hover:border-[#0B162C]"
                >
                  <FolderOpen className="h-3.5 w-3.5 text-[#9A7220]" aria-hidden="true" />
                  <span>{showLibraryPicker ? 'Close Library' : 'Choose Existing'}</span>
                </button>
              )}
            </div>
          </div>
        </div>
      ) : null}

      {/* Visual Existing Media Library Selector */}
      {showLibraryPicker && activeMedia.length > 0 && (
        <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-sans text-xs font-bold text-[#0B162C]">
              Select Existing Club Image
            </p>
            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={() => setLibraryFilter('matching')}
                className={`rounded-md px-2.5 py-1 font-sans text-[11px] font-semibold ${
                  libraryFilter === 'matching'
                    ? 'bg-[#0B162C] text-white'
                    : 'border border-slate-200 text-slate-600'
                }`}
              >
                {category}
              </button>
              <button
                type="button"
                onClick={() => setLibraryFilter('all')}
                className={`rounded-md px-2.5 py-1 font-sans text-[11px] font-semibold ${
                  libraryFilter === 'all'
                    ? 'bg-[#0B162C] text-white'
                    : 'border border-slate-200 text-slate-600'
                }`}
              >
                All ({activeMedia.length})
              </button>
            </div>
          </div>

          <div className="grid max-h-56 grid-cols-2 gap-2 overflow-y-auto sm:grid-cols-4">
            {libraryChoices.map((item) => {
              const isSelected = item.id === value;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onChange(item.id);
                    setShowLibraryPicker(false);
                    setStatusMsg(`Linked "${item.title}" from Club Media Library.`);
                  }}
                  className={`group overflow-hidden rounded-lg border text-left transition-colors ${
                    isSelected
                      ? 'border-[#C89B3C] bg-amber-50/50 ring-2 ring-[#C89B3C]/40'
                      : 'border-slate-200 bg-[#F8FAFC] hover:border-[#0B162C]'
                  }`}
                >
                  <div
                    className={`aspect-4/3 w-full overflow-hidden ${
                      isLogoOrSponsor ? 'bg-[#0B162C] p-1.5' : 'bg-slate-900'
                    }`}
                  >
                    <img
                      src={item.url}
                      alt={item.altText || item.title}
                      loading="lazy"
                      className={`h-full w-full ${isLogoOrSponsor ? 'object-contain' : 'object-cover'}`}
                    />
                  </div>
                  <p className="truncate px-2 py-1.5 font-sans text-[11px] font-semibold text-[#0B162C]">
                    {item.title}
                  </p>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {statusMsg && (
        <div
          role="status"
          className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-2.5 font-sans text-xs text-emerald-900"
        >
          <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{statusMsg}</span>
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-2.5 font-sans text-xs text-red-800"
        >
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{errorMsg}</span>
        </div>
      )}
    </div>
  );
}

interface MultiImageUploadGalleryFieldProps {
  label: string;
  helperText?: string;
  category: MediaCategory;
  targetFolder?: StructuredStorageFolder;
  values: string[];
  onChange: (mediaIds: string[]) => void;
  mediaList: MediaAsset[];
  actorUid: string;
  actorEmail: string;
  canPublish: boolean;
  onMediaLibraryUpdated: () => Promise<void>;
  defaultTitlePrefix?: string;
  assignedSection?: string;
  isLogoOrSponsor?: boolean;
  maxItems?: number;
  disabled?: boolean;
}

interface BatchUploadProgress {
  key: string;
  name: string;
  previewUrl: string;
  percent: number;
  error?: string;
}

export function MultiImageUploadGalleryField({
  label,
  helperText,
  category,
  targetFolder,
  values,
  onChange,
  mediaList,
  actorUid,
  actorEmail,
  canPublish,
  onMediaLibraryUpdated,
  defaultTitlePrefix,
  assignedSection,
  isLogoOrSponsor = false,
  maxItems = 12,
  disabled = false,
}: MultiImageUploadGalleryFieldProps) {
  const inputId = useId();
  const [dragging, setDragging] = useState(false);
  const [batchItems, setBatchItems] = useState<BatchUploadProgress[]>([]);
  const [pendingFiles, setPendingFiles] = useState<File[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [confirmRemoveId, setConfirmRemoveId] = useState<string | null>(null);
  const [showLibraryPicker, setShowLibraryPicker] = useState(false);

  const activeMedia = useMemo(
    () => mediaList.filter((m) => m.status !== 'archived'),
    [mediaList],
  );

  const linkedMedia = useMemo(
    () =>
      values
        .map((id) => activeMedia.find((m) => m.id === id) || mediaList.find((m) => m.id === id))
        .filter((item): item is MediaAsset => Boolean(item)),
    [activeMedia, mediaList, values],
  );

  const availableLibraryItems = useMemo(
    () =>
      activeMedia.filter(
        (m) => !values.includes(m.id) && (m.category === category || category === 'Other club media'),
      ),
    [activeMedia, category, values],
  );

  const remainingSlots = Math.max(0, maxItems - values.length);

  const handleBatchUpload = async (fileList: FileList | File[]) => {
    const files = Array.from(fileList).slice(0, remainingSlots);
    if (files.length === 0) {
      if (remainingSlots === 0) {
        setErrorMsg(`Maximum of ${maxItems} images reached for this section.`);
      }
      return;
    }

    setErrorMsg(null);
    setStatusMsg(null);

    const queue: BatchUploadProgress[] = files.map((file, idx) => ({
      key: `${Date.now()}-${idx}-${file.name}`,
      name: file.name,
      previewUrl: URL.createObjectURL(file),
      percent: 5,
    }));
    setBatchItems(queue);

    const nextIds = [...values];
    let uploadedCount = 0;
    const failedFiles: File[] = [];

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const itemKey = queue[i].key;
      try {
        const cleanTitle = defaultTitlePrefix
          ? `${defaultTitlePrefix} — ${file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ')}`
          : undefined;
        const created = await uploadAndCreateMediaAsset({
          file,
          actorUid,
          actorEmail,
          canPublish,
          category,
          targetFolder,
          title: cleanTitle,
          assignedSection,
          onProgress: (pct) => {
            setBatchItems((prev) =>
              prev.map((item) => (item.key === itemKey ? { ...item, percent: pct } : item)),
            );
          },
        });
        if (!nextIds.includes(created.id)) {
          nextIds.push(created.id);
        }
        uploadedCount += 1;
        setBatchItems((prev) =>
          prev.map((item) => (item.key === itemKey ? { ...item, percent: 100 } : item)),
        );
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Upload failed.';
        setBatchItems((prev) =>
          prev.map((item) => (item.key === itemKey ? { ...item, error: msg } : item)),
        );
        failedFiles.push(file);
        setErrorMsg(msg);
      }
    }

    queue.forEach((q) => URL.revokeObjectURL(q.previewUrl));
    setBatchItems([]);
    setPendingFiles(failedFiles);

    if (uploadedCount > 0) {
      onChange(nextIds);
      await onMediaLibraryUpdated();
      setStatusMsg(
        `Uploaded and linked ${uploadedCount} ${uploadedCount === 1 ? 'image' : 'images'}.`,
      );
    }
  };

  const handleRemoveItem = async (asset: MediaAsset, deleteFromStorage: boolean) => {
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      onChange(values.filter((id) => id !== asset.id));
      if (deleteFromStorage) {
        await deleteMediaAssetWithStorageCleanup({
          media: asset,
          actorUid,
          actorEmail,
          canPublish,
          deleteFromStorage: true,
        });
        await onMediaLibraryUpdated();
        setStatusMsg(`Removed "${asset.title}" and deleted file from Storage.`);
      } else {
        setStatusMsg(`Unlinked "${asset.title}" from this gallery.`);
      }
      setConfirmRemoveId(null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to remove image.');
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label htmlFor={inputId} className="block font-sans text-xs font-semibold text-slate-700">
          {label} ({values.length}/{maxItems})
        </label>
      </div>

      {helperText && (
        <p className="font-sans text-[11px] leading-relaxed text-slate-500">{helperText}</p>
      )}

      {/* Multi-file Dropzone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          if (!disabled && remainingSlots > 0) setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          if (e.dataTransfer.files?.length) {
            setPendingFiles(Array.from(e.dataTransfer.files).slice(0, remainingSlots));
            setErrorMsg(null);
            setStatusMsg(null);
          }
        }}
        className={`rounded-xl border-2 border-dashed p-4 transition-colors ${
          dragging
            ? 'border-[#C89B3C] bg-amber-50/70'
            : 'border-slate-300 bg-[#F8FAFC] hover:border-[#0B162C]/50'
        }`}
      >
        <div className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <p className="font-sans text-xs font-semibold text-[#0B162C]">
              Upload one or multiple images from your device
            </p>
            <p className="mt-0.5 font-sans text-[11px] text-slate-500">
              JPG, PNG, WebP, or AVIF · Max 5 MB each · Up to {remainingSlots} more slots.
            </p>
          </div>
          <div className="flex w-full flex-wrap gap-2 sm:w-auto">
            <label
              htmlFor={inputId}
              className={`inline-flex min-h-[44px] flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-[#0B162C] px-4 py-2 font-sans text-xs font-semibold text-white hover:bg-[#132240] sm:flex-none ${
                disabled || remainingSlots === 0 || batchItems.length > 0
                  ? 'pointer-events-none opacity-50'
                  : ''
              }`}
            >
              <Upload className="h-3.5 w-3.5 text-[#C89B3C]" aria-hidden="true" />
              <span>{batchItems.length > 0 ? 'Uploading...' : 'Select Photos'}</span>
              <input
                id={inputId}
                type="file"
                multiple
                accept={ACCEPT_IMAGE_TYPES}
                disabled={disabled || remainingSlots === 0 || batchItems.length > 0}
                onChange={(e) => {
                  const files = e.target.files;
                  if (files && files.length > 0) {
                    setPendingFiles(Array.from(files).slice(0, remainingSlots));
                    setErrorMsg(null);
                    setStatusMsg(null);
                  }
                  e.target.value = '';
                }}
                className="sr-only"
              />
            </label>

            {availableLibraryItems.length > 0 && remainingSlots > 0 && (
              <button
                type="button"
                onClick={() => setShowLibraryPicker((prev) => !prev)}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 font-sans text-xs font-semibold text-[#0B162C]"
              >
                <FolderOpen className="h-3.5 w-3.5 text-[#9A7220]" aria-hidden="true" />
                <span>{showLibraryPicker ? 'Hide Library' : 'Add Existing'}</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {pendingFiles.length > 0 && batchItems.length === 0 && (
        <div className="space-y-2 rounded-xl border border-[#C89B3C]/50 bg-amber-50 p-3">
          <div>
            <p className="font-sans text-xs font-semibold text-[#0B162C]">{pendingFiles.length} photograph{pendingFiles.length === 1 ? '' : 's'} selected</p>
            <p className="font-sans text-[11px] text-slate-600">Press Upload to add them to this gallery. Then press Save on the form.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={disabled} onClick={() => void handleBatchUpload(pendingFiles)} className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#0B162C] px-4 py-2 font-sans text-xs font-semibold text-white disabled:opacity-50">
              <Upload className="h-3.5 w-3.5 text-[#C89B3C]" aria-hidden="true" /> Upload photographs
            </button>
            <button type="button" disabled={disabled} onClick={() => setPendingFiles([])} className="min-h-[42px] rounded-lg border border-slate-300 bg-white px-3 py-2 font-sans text-xs font-semibold text-slate-700 disabled:opacity-50">Cancel</button>
          </div>
        </div>
      )}

      {/* Live Multi-Upload Progress Rows */}
      {batchItems.length > 0 && (
        <div className="space-y-2">
          {batchItems.map((item) => (
            <div
              key={item.key}
              className="flex items-center gap-3 rounded-lg border border-[#C89B3C]/50 bg-[#0B162C] p-2.5 text-white"
            >
              <img
                src={item.previewUrl}
                alt={item.name}
                className="h-10 w-10 shrink-0 rounded object-cover"
              />
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2 font-sans text-xs">
                  <span className="truncate">{item.name}</span>
                  <span className="text-[#C89B3C] tabular-nums">{item.percent}%</span>
                </div>
                <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-white/15">
                  <div
                    className="h-full rounded-full bg-[#C89B3C]"
                    style={{ width: `${Math.max(8, item.percent)}%` }}
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Existing Media Quick-Add Grid */}
      {showLibraryPicker && availableLibraryItems.length > 0 && (
        <div className="grid max-h-48 grid-cols-2 gap-2 overflow-y-auto rounded-xl border border-slate-200 bg-white p-3 sm:grid-cols-4">
          {availableLibraryItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                if (values.length < maxItems && !values.includes(item.id)) {
                  onChange([...values, item.id]);
                }
              }}
              className="overflow-hidden rounded-lg border border-slate-200 bg-[#F8FAFC] text-left hover:border-[#C89B3C]"
            >
              <div
                className={`aspect-4/3 w-full overflow-hidden ${
                  isLogoOrSponsor ? 'bg-[#0B162C] p-1.5' : 'bg-slate-900'
                }`}
              >
                <img
                  src={item.url}
                  alt={item.altText || item.title}
                  className={`h-full w-full ${isLogoOrSponsor ? 'object-contain' : 'object-cover'}`}
                />
              </div>
              <p className="truncate px-2 py-1 font-sans text-[11px] font-semibold text-[#0B162C]">
                + {item.title}
              </p>
            </button>
          ))}
        </div>
      )}

      {/* Linked Images Thumbnail Grid */}
      {linkedMedia.length > 0 && (
        <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {linkedMedia.map((asset) => {
            const canDelete = Boolean(
              asset.storagePath && (canPublish || asset.status !== 'published'),
            );
            return (
              <div
                key={asset.id}
                className="overflow-hidden rounded-lg border border-slate-200 bg-white"
              >
                <div
                  className={`aspect-4/3 w-full overflow-hidden ${
                    isLogoOrSponsor ? 'bg-[#0B162C] p-2' : 'bg-slate-900'
                  }`}
                >
                  <img
                    src={asset.url}
                    alt={asset.altText || asset.title}
                    className={`h-full w-full ${isLogoOrSponsor ? 'object-contain' : 'object-cover'}`}
                  />
                </div>
                <div className="space-y-2 p-2.5">
                  <p className="truncate font-sans text-xs font-semibold text-[#0B162C]">
                    {asset.title}
                  </p>
                  {confirmRemoveId === asset.id ? (
                    <div className="space-y-1.5">
                      <button
                        type="button"
                        onClick={() => void handleRemoveItem(asset, false)}
                        className="w-full rounded border border-slate-300 px-2 py-1 font-sans text-[11px] font-semibold text-[#0B162C]"
                      >
                        Unlink Only
                      </button>
                      {canDelete && (
                        <button
                          type="button"
                          onClick={() => void handleRemoveItem(asset, true)}
                          className="w-full rounded bg-red-700 px-2 py-1 font-sans text-[11px] font-semibold text-white"
                        >
                          Delete File
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setConfirmRemoveId(null)}
                        className="w-full font-sans text-[11px] font-semibold text-slate-500"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={disabled}
                      onClick={() => setConfirmRemoveId(asset.id)}
                      className="inline-flex min-h-[36px] w-full items-center justify-center gap-1 rounded border border-red-200 px-2 py-1 font-sans text-[11px] font-semibold text-red-700 hover:bg-red-50"
                    >
                      <Trash2 className="h-3 w-3" aria-hidden="true" />
                      <span>Remove</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {statusMsg && (
        <div
          role="status"
          className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-2.5 font-sans text-xs text-emerald-900"
        >
          <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{statusMsg}</span>
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-2.5 font-sans text-xs text-red-800"
        >
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{errorMsg}</span>
        </div>
      )}
    </div>
  );
}
