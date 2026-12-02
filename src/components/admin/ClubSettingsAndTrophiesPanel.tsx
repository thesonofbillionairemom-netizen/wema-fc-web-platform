import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Award,
  CheckCircle2,
  History,
  RefreshCw,
  RotateCcw,
  Settings,
  ShieldCheck,
  Sparkles,
  Upload,
} from 'lucide-react';
import {
  CLUB_IDENTITY,
  ClubSettingsRecord,
  ConfirmationStatus,
  INITIAL_2026_TROPHIES,
  MediaAsset,
  MediaVersionRecord,
  OFFICIAL_SECOND_TROPHY_MEDIA,
  PublicationStatus,
  TrophyRecord,
} from '@/src/types/club';
import { saveClubSettings } from '@/src/services/clubSettingsService';
import { saveTrophyRecord, seedInitial2026Trophies } from '@/src/services/contentService';
import {
  authorizeStorageAction,
  ensureOfficialLogoRegistered,
  ensureOfficialSecondTrophyRegistered,
  fetchMediaVersions,
  isValidMediaUrl,
  replaceMediaAssetImage,
  restoreMediaVersion,
  startMediaFileUpload,
  UploadController,
} from '@/src/services/mediaService';
import {
  DirectImageUploadField,
  MultiImageUploadGalleryField,
} from '@/src/components/admin/ImageUploadField';

import { ApprovalPoliciesConfig, requiresApprovalForCategory } from '@/src/types/rbac';

interface ClubSettingsAndTrophiesPanelProps {
  actorUid: string;
  actorEmail: string;
  isSuperAdmin?: boolean;
  canPublish: boolean;
  canManageBranding?: boolean;
  canManageTrophies?: boolean;
  approvalPolicies?: ApprovalPoliciesConfig;
  settings: ClubSettingsRecord;
  trophies: TrophyRecord[];
  mediaList: MediaAsset[];
  onRefresh: () => Promise<void>;
}

export function ClubSettingsAndTrophiesPanel({
  actorUid,
  actorEmail,
  isSuperAdmin = false,
  canPublish,
  canManageBranding,
  canManageTrophies,
  approvalPolicies,
  settings,
  trophies,
  mediaList,
  onRefresh,
}: ClubSettingsAndTrophiesPanelProps) {
  const allowBranding = canManageBranding ?? canPublish;
  const allowTrophies = canManageTrophies ?? true;
  const canPublishTrophies = !requiresApprovalForCategory(
    approvalPolicies,
    'trophies',
    isSuperAdmin,
    canPublish,
  );
  // Club Settings Form
  const [officialName, setOfficialName] = useState(settings.officialName);
  const [primaryTagline, setPrimaryTagline] = useState(settings.primaryTagline);
  const [secondaryIdentity, setSecondaryIdentity] = useState(settings.secondaryIdentity);
  const [location, setLocation] = useState(settings.location);
  const [establishedYear, setEstablishedYear] = useState(settings.establishedYear);
  const [heroMediaId, setHeroMediaId] = useState(settings.heroMediaId || '');
  const [logoMediaId, setLogoMediaId] = useState(settings.logoMediaId || '');
  const [altLogoMediaIds, setAltLogoMediaIds] = useState<string[]>(settings.altLogoMediaIds || []);
  const [sponsorMediaIds, setSponsorMediaIds] = useState<string[]>(() =>
    mediaList
      .filter((m) => m.category === 'Sponsors and partners' && m.status !== 'archived')
      .map((m) => m.id),
  );

  // Trophy Form
  const [editingTrophyId, setEditingTrophyId] = useState<string | null>(null);
  const [editingTrophyNotes, setEditingTrophyNotes] = useState<string | undefined>(undefined);
  const [trophyTitle, setTrophyTitle] = useState('');
  const [competitionName, setCompetitionName] = useState('');
  const [seasonYear, setSeasonYear] = useState('2026');
  const [achievement, setAchievement] = useState('');
  const [description, setDescription] = useState('');
  const [historicalContext, setHistoricalContext] = useState('');
  const [trophyMediaId, setTrophyMediaId] = useState('');
  const [confirmationStatus, setConfirmationStatus] =
    useState<ConfirmationStatus>('awaiting_confirmation');
  const [trophyStatus, setTrophyStatus] = useState<PublicationStatus>(
    canPublishTrophies ? 'published' : 'pending_review',
  );

  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Official Logo Replacement & Archive State
  const [showLogoReplacer, setShowLogoReplacer] = useState(false);
  const [logoReplaceUrl, setLogoReplaceUrl] = useState('');
  const [logoReplaceStoragePath, setLogoReplaceStoragePath] = useState('');
  const [logoReplaceAlt, setLogoReplaceAlt] = useState('');
  const [logoLocalPreview, setLogoLocalPreview] = useState<string | null>(null);
  const [logoUploadPct, setLogoUploadPct] = useState<number | null>(null);
  const logoUploadCtrl = useRef<UploadController | null>(null);
  const [logoVersions, setLogoVersions] = useState<MediaVersionRecord[]>([]);
  const [loadingLogoVersions, setLoadingLogoVersions] = useState(false);

  const activeLogoAsset =
    mediaList.find((m) => m.id === (logoMediaId || settings.logoMediaId)) ||
    mediaList.find((m) => m.category === 'Club identity and logo') ||
    null;

  const activeLogoPreviewSrc = activeLogoAsset?.url || CLUB_IDENTITY.officialCrestUrl;

  const loadLogoArchive = useCallback(async (assetId: string) => {
    setLoadingLogoVersions(true);
    try {
      const list = await fetchMediaVersions(assetId);
      setLogoVersions(list);
    } catch {
      setLogoVersions([]);
    } finally {
      setLoadingLogoVersions(false);
    }
  }, []);

  useEffect(() => {
    setOfficialName(settings.officialName);
    setPrimaryTagline(settings.primaryTagline);
    setSecondaryIdentity(settings.secondaryIdentity);
    setLocation(settings.location);
    setEstablishedYear(settings.establishedYear);
    setHeroMediaId(settings.heroMediaId || '');
    setLogoMediaId(settings.logoMediaId || '');
    setAltLogoMediaIds(settings.altLogoMediaIds || []);
  }, [settings]);

  useEffect(() => {
    setSponsorMediaIds(
      mediaList
        .filter((m) => m.category === 'Sponsors and partners' && m.status !== 'archived')
        .map((m) => m.id),
    );
  }, [mediaList]);

  useEffect(() => {
    if (allowBranding && activeLogoAsset?.id) {
      void loadLogoArchive(activeLogoAsset.id);
    } else {
      setLogoVersions([]);
    }
  }, [allowBranding, activeLogoAsset?.id, loadLogoArchive]);

  const displayedTrophies = trophies.length > 0 ? trophies : INITIAL_2026_TROPHIES;

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!allowBranding) return;
    setSaving(true);
    setMessage(null);
    setErrorMsg(null);
    try {
      const { id: _id, updatedBy: _u, updatedAt: _t, ...existingExtended } = settings;
      await saveClubSettings(actorUid, actorEmail, {
        ...existingExtended,
        officialName,
        primaryTagline,
        secondaryIdentity,
        location,
        establishedYear,
        heroMediaId: heroMediaId || undefined,
        logoMediaId: logoMediaId || undefined,
        altLogoMediaIds,
      });
      setMessage('Club settings, hero image slot, and club logos saved.');
      await onRefresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save club settings.');
    } finally {
      setSaving(false);
    }
  };

  const handleSelectTrophy = (item: TrophyRecord) => {
    setEditingTrophyId(item.id);
    setEditingTrophyNotes(item.reviewNotes);
    setTrophyTitle(item.title);
    setCompetitionName(item.competitionName);
    setSeasonYear(item.seasonYear);
    setAchievement(item.achievement);
    setDescription(item.description);
    setHistoricalContext(item.historicalContext);
    setTrophyMediaId(item.mediaId || '');
    setConfirmationStatus(item.confirmationStatus);
    setTrophyStatus(item.status);
  };

  const resetTrophyForm = () => {
    setEditingTrophyId(null);
    setEditingTrophyNotes(undefined);
    setTrophyTitle('');
    setCompetitionName('');
    setSeasonYear('2026');
    setAchievement('');
    setDescription('');
    setHistoricalContext('');
    setTrophyMediaId('');
    setConfirmationStatus('awaiting_confirmation');
    setTrophyStatus(canPublishTrophies ? 'published' : 'pending_review');
  };

  const handleSaveTrophy = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    setErrorMsg(null);
    try {
      await saveTrophyRecord(actorUid, actorEmail, canPublishTrophies, {
        id: editingTrophyId || undefined,
        title: trophyTitle,
        competitionName,
        seasonYear,
        achievement,
        description,
        historicalContext,
        mediaId: trophyMediaId || undefined,
        confirmationStatus,
        status: trophyStatus,
      });
      setMessage(`Saved trophy record "${trophyTitle}".`);
      resetTrophyForm();
      await onRefresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save trophy record.');
    } finally {
      setSaving(false);
    }
  };

  const handleLogoFileUpload = async (file: File | undefined) => {
    if (!file || !allowBranding) return;
    setErrorMsg(null);
    setMessage(null);
    setLogoLocalPreview(URL.createObjectURL(file));
    setLogoUploadPct(0);

    try {
      await authorizeStorageAction('replace', 'club/logo');
      const ctrl = startMediaFileUpload(
        file,
        'Club identity and logo',
        actorUid,
        (pct) => setLogoUploadPct(pct),
        'public',
        'club/logo',
      );
      logoUploadCtrl.current = ctrl;
      const res = await ctrl.promise;
      setLogoReplaceUrl(res.url);
      setLogoReplaceStoragePath(res.storagePath);
      setMessage('Replacement logo uploaded. Review the light & dark previews below before publishing.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to upload replacement logo.');
    } finally {
      logoUploadCtrl.current = null;
      setLogoUploadPct(null);
    }
  };

  const handlePublishLogoReplacement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!allowBranding || !isValidMediaUrl(logoReplaceUrl)) return;
    setSaving(true);
    setErrorMsg(null);
    setMessage(null);

    try {
      let targetAsset = activeLogoAsset;
      if (!targetAsset) {
        await ensureOfficialLogoRegistered(
          actorUid,
          actorEmail,
          mediaList,
          settings,
          canPublish,
          allowBranding,
        );
        await onRefresh();
        setErrorMsg('Registered default crest in Media Library. Click Publish again to replace.');
        setSaving(false);
        return;
      }

      await replaceMediaAssetImage(
        actorUid,
        actorEmail,
        targetAsset,
        logoReplaceUrl.trim(),
        logoReplaceStoragePath || undefined,
        logoReplaceAlt.trim() || targetAsset.altText,
      );

      setMessage(
        'Published updated Official Club Logo across the website & PWA. Previous logo archived safely.',
      );
      setShowLogoReplacer(false);
      setLogoReplaceUrl('');
      setLogoReplaceStoragePath('');
      setLogoReplaceAlt('');
      setLogoLocalPreview(null);
      await onRefresh();
      await loadLogoArchive(targetAsset.id);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to publish replacement club logo.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-8">
      {message && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 font-sans text-sm text-emerald-900">
          {message}
        </div>
      )}
      {errorMsg && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 font-sans text-sm text-red-900">
          {errorMsg}
        </div>
      )}

      {allowBranding && (
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#0B162C] text-[#C89B3C]">
                <ShieldCheck className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <p className="font-sans text-xs font-semibold tracking-wider text-[#9A7220] uppercase">
                  Permanent Brand Identity · Authorized Administrators Only
                </p>
                <h2 className="type-card-title uppercase text-[#0B162C]">
                  Official WEMA FC Logo Management &amp; Version Archive
                </h2>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              {!activeLogoAsset && canPublish && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={async () => {
                    setSaving(true);
                    await ensureOfficialLogoRegistered(
                      actorUid,
                      actorEmail,
                      mediaList,
                      settings,
                      canPublish,
                      allowBranding,
                    );
                    await onRefresh();
                    setMessage('Registered Official WEMA FC Crest in the central Media Library.');
                    setSaving(false);
                  }}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#C89B3C] bg-[#C89B3C]/15 px-3.5 py-1.5 font-sans text-xs font-semibold text-[#0B162C]"
                >
                  <Sparkles className="h-3.5 w-3.5 text-[#9A7220]" aria-hidden="true" />
                  <span>Register Crest in Media Library</span>
                </button>
              )}

              {activeLogoAsset && canPublish && (
                <button
                  type="button"
                  onClick={() => {
                    setShowLogoReplacer((prev) => !prev);
                    setLogoReplaceAlt(activeLogoAsset.altText);
                  }}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#0B162C] px-4 py-1.5 font-sans text-xs font-semibold text-white hover:bg-[#132240]"
                >
                  <RefreshCw className="h-3.5 w-3.5 text-[#C89B3C]" aria-hidden="true" />
                  <span>{showLogoReplacer ? 'Close Logo Replacer' : 'Preview & Replace Club Logo'}</span>
                </button>
              )}
            </div>
          </div>

          {/* Active Crest Dual-Surface Fidelity Display */}
          <div className="mt-5 grid gap-4 md:grid-cols-3">
            <div className="flex flex-col items-center justify-center rounded-xl border border-slate-200 bg-white p-5">
              <img
                src={activeLogoPreviewSrc}
                alt="Official WEMA FC Crest on Light Background"
                referrerPolicy="no-referrer"
                className="h-24 w-24 object-contain"
              />
              <span className="mt-2 font-sans text-xs font-semibold text-slate-600">
                Light Surface Appearance (Header &amp; Cards)
              </span>
            </div>

            <div className="flex flex-col items-center justify-center rounded-xl border border-[#1E3256] bg-[#0B162C] p-5">
              <img
                src={activeLogoPreviewSrc}
                alt="Official WEMA FC Crest on Dark Background"
                referrerPolicy="no-referrer"
                className="h-24 w-24 object-contain"
              />
              <span className="mt-2 font-sans text-xs font-semibold text-slate-300">
                Dark Surface Appearance (Hero, Footer &amp; PWA)
              </span>
            </div>

            <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-[#F8FAFC] p-5 font-sans text-xs text-slate-600">
              <div className="space-y-1.5">
                <p className="font-bold text-[#0B162C] uppercase">Active Brand Asset Status</p>
                <p>
                  <strong>Media Library Record:</strong>{' '}
                  {activeLogoAsset ? activeLogoAsset.title : 'Built-in Official Crest Asset'}
                </p>
                <p>
                  <strong>PWA &amp; Favicon Sync:</strong> Active (192px, 512px, Maskable, Apple Touch
                  180px &amp; ICO)
                </p>
                <p>
                  <strong>Archived Versions:</strong> {logoVersions.length} prior version(s)
                  preserved
                </p>
              </div>
              {activeLogoAsset &&
                activeLogoAsset.url !== CLUB_IDENTITY.officialCrestUrl &&
                canPublish && (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={async () => {
                      setSaving(true);
                      await replaceMediaAssetImage(
                        actorUid,
                        actorEmail,
                        activeLogoAsset,
                        CLUB_IDENTITY.officialCrestUrl,
                        undefined,
                        'Official WEMA FC Crest — The Pride of Benane, Est. 2010',
                      );
                      setMessage('Restored original uploaded 2010 WEMA FC crest (previous archived).');
                      await onRefresh();
                      await loadLogoArchive(activeLogoAsset.id);
                      setSaving(false);
                    }}
                    className="mt-3 inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-semibold text-[#0B162C] hover:border-[#0B162C]"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Restore Uploaded 2010 Crest</span>
                  </button>
                )}
            </div>
          </div>

          {/* Pre-Publish Logo Replacement Drawer */}
          {showLogoReplacer && activeLogoAsset && (
            <form
              onSubmit={handlePublishLogoReplacement}
              className="mt-6 space-y-5 rounded-xl border border-[#C89B3C]/60 bg-[#F8FAFC] p-5"
            >
              <div>
                <p className="font-sans text-xs font-bold text-[#9A7220] uppercase">
                  Pre-Publish Replacement Preview
                </p>
                <p className="mt-1 font-sans text-xs text-slate-600">
                  Upload a transparent PNG, WebP, or JPG file from your device to inspect how the
                  replacement appears on both light and dark club surfaces before publishing across
                  the website and installed PWA.
                </p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="flex flex-col items-center justify-center rounded-lg border border-slate-300 bg-white p-4">
                  {logoReplaceUrl || logoLocalPreview ? (
                    <img
                      src={logoReplaceUrl || logoLocalPreview || ''}
                      alt="Proposed Logo on Light Surface"
                      referrerPolicy="no-referrer"
                      className="h-24 w-24 object-contain"
                    />
                  ) : (
                    <span className="font-sans text-xs text-slate-400">
                      Light Surface Preview Pending
                    </span>
                  )}
                  <span className="mt-2 font-sans text-[11px] font-semibold text-slate-500">
                    Proposed on Light Background
                  </span>
                </div>

                <div className="flex flex-col items-center justify-center rounded-lg border border-[#1E3256] bg-[#0B162C] p-4">
                  {logoReplaceUrl || logoLocalPreview ? (
                    <img
                      src={logoReplaceUrl || logoLocalPreview || ''}
                      alt="Proposed Logo on Dark Surface"
                      referrerPolicy="no-referrer"
                      className="h-24 w-24 object-contain"
                    />
                  ) : (
                    <span className="font-sans text-xs text-slate-400">
                      Dark Surface Preview Pending
                    </span>
                  )}
                  <span className="mt-2 font-sans text-[11px] font-semibold text-slate-300">
                    Proposed on Dark Background
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <label className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-lg bg-[#0B162C] px-4 py-2 font-sans text-xs font-semibold text-white hover:bg-[#132240]">
                  <Upload className="h-4 w-4 text-[#C89B3C]" aria-hidden="true" />
                  <span>Upload Replacement Crest File</span>
                  <input
                    type="file"
                    accept="image/png,image/webp,image/avif,image/jpeg,.png,.webp,.avif,.jpg,.jpeg"
                    className="sr-only"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      e.target.value = '';
                      void handleLogoFileUpload(file);
                    }}
                  />
                </label>
                {logoUploadPct !== null && (
                  <span className="font-sans text-xs font-semibold text-[#9A7220]">
                    Uploading to club/logo/... {logoUploadPct}%
                  </span>
                )}
              </div>

              <div>
                <label className="block font-sans text-xs font-semibold text-slate-700">
                  Updated Alt Description
                </label>
                <input
                  type="text"
                  value={logoReplaceAlt}
                  onChange={(e) => setLogoReplaceAlt(e.target.value)}
                  placeholder={activeLogoAsset.altText}
                  className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-sans text-sm"
                />
              </div>

              <div className="flex flex-wrap justify-end gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setShowLogoReplacer(false);
                    setLogoLocalPreview(null);
                  }}
                  className="min-h-[42px] rounded-lg border border-slate-300 bg-white px-4 py-2 font-sans text-xs font-semibold text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving || !isValidMediaUrl(logoReplaceUrl)}
                  className="min-h-[42px] rounded-lg bg-[#0B162C] px-5 py-2 font-sans text-xs font-semibold text-white hover:bg-[#132240] disabled:opacity-50"
                >
                  {saving
                    ? 'Publishing & Archiving...'
                    : 'Archive Current & Publish Replacement Logo'}
                </button>
              </div>
            </form>
          )}

          {/* Archived Previous Logos List */}
          {activeLogoAsset && (
            <div className="mt-5 rounded-xl border border-slate-200 bg-[#F8FAFC] p-4">
              <div className="flex items-center gap-2 font-sans text-xs font-bold text-[#0B162C] uppercase">
                <History className="h-4 w-4 text-[#9A7220]" aria-hidden="true" />
                <span>Archived Club Logo History ({logoVersions.length})</span>
              </div>
              {loadingLogoVersions ? (
                <p className="mt-2 font-sans text-xs text-slate-500">Loading archived versions...</p>
              ) : logoVersions.length === 0 ? (
                <p className="mt-2 font-sans text-xs text-slate-500">
                  No previous logos have been archived yet. Whenever an authorized administrator
                  publishes a replacement, the prior version is automatically preserved here for
                  one-click restoration.
                </p>
              ) : (
                <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {logoVersions.map((ver) => (
                    <div
                      key={ver.id}
                      className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white p-3"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <img
                          src={ver.previousUrl}
                          alt={ver.previousAltText}
                          referrerPolicy="no-referrer"
                          className="h-10 w-10 shrink-0 object-contain"
                        />
                        <div className="min-w-0 font-sans text-xs">
                          <p className="truncate font-semibold text-[#0B162C]">
                            Archived {new Date(ver.replacedAt).toLocaleDateString()}
                          </p>
                          <p className="truncate text-[11px] text-slate-500">
                            {ver.previousAltText || 'Previous Official Logo'}
                          </p>
                        </div>
                      </div>
                      {canPublish && (
                        <button
                          type="button"
                          disabled={saving}
                          onClick={async () => {
                            setSaving(true);
                            await restoreMediaVersion(actorUid, actorEmail, activeLogoAsset, ver);
                            setMessage('Restored archived club logo across the website.');
                            await onRefresh();
                            await loadLogoArchive(activeLogoAsset.id);
                            setSaving(false);
                          }}
                          className="shrink-0 rounded-md border border-[#0B162C]/30 px-2.5 py-1 font-sans text-xs font-semibold text-[#0B162C] hover:border-[#0B162C]"
                        >
                          Restore
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {allowBranding && (
        <form
          onSubmit={handleSaveSettings}
          className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8"
        >
          <div className="flex items-center gap-3 border-b border-slate-200 pb-4">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#0B162C] text-[#C89B3C]">
              <Settings className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <p className="font-sans text-xs font-semibold tracking-wider text-[#9A7220] uppercase">
                Club Identity &amp; Key Photo Slots
              </p>
              <h2 className="type-card-title uppercase text-[#0B162C]">
                Official Logo &amp; Homepage Hero Assignment
              </h2>
            </div>
          </div>

          <div className="mt-6 grid gap-5 sm:grid-cols-2">
            <div>
              <label className="block font-sans text-xs font-semibold text-slate-700">
                Official Club Name
              </label>
              <input
                type="text"
                required
                disabled={!allowBranding}
                value={officialName}
                onChange={(e) => setOfficialName(e.target.value)}
                className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 px-3 py-2 font-sans text-sm disabled:bg-slate-100"
              />
            </div>

            <div>
              <label className="block font-sans text-xs font-semibold text-slate-700">
                Location
              </label>
              <input
                type="text"
                required
                disabled={!allowBranding}
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 px-3 py-2 font-sans text-sm disabled:bg-slate-100"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block font-sans text-xs font-semibold text-slate-700">
                Primary Club Tagline
              </label>
              <input
                type="text"
                required
                disabled={!allowBranding}
                value={primaryTagline}
                onChange={(e) => setPrimaryTagline(e.target.value)}
                className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 px-3 py-2 font-sans text-sm disabled:bg-slate-100"
              />
            </div>

            <div>
              <label className="block font-sans text-xs font-semibold text-slate-700">
                Secondary Identity Line
              </label>
              <input
                type="text"
                required
                disabled={!allowBranding}
                value={secondaryIdentity}
                onChange={(e) => setSecondaryIdentity(e.target.value)}
                className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 px-3 py-2 font-sans text-sm disabled:bg-slate-100"
              />
            </div>

            <div>
              <label className="block font-sans text-xs font-semibold text-slate-700">
                Established Year
              </label>
              <input
                type="number"
                min={1900}
                max={2100}
                disabled={!allowBranding}
                value={establishedYear}
                onChange={(e) => setEstablishedYear(Number(e.target.value))}
                className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 px-3 py-2 font-sans text-sm disabled:bg-slate-100"
              />
            </div>

            <div className="sm:col-span-2">
              <DirectImageUploadField
                label="Homepage Hero Team Photograph"
                helperText="Displayed prominently behind/beside the homepage headline and About page."
                category="Homepage hero"
                targetFolder="club/hero"
                value={heroMediaId}
                onChange={setHeroMediaId}
                mediaList={mediaList}
                actorUid={actorUid}
                actorEmail={actorEmail}
                canPublish={canPublish}
                onMediaLibraryUpdated={onRefresh}
                defaultTitlePrefix="WEMA FC Homepage Hero"
                assignedSection="homepage-hero"
                cropAspect="16:9"
                disabled={!allowBranding}
              />
            </div>

            <div className="sm:col-span-2">
              <DirectImageUploadField
                label="Official Club Crest / Logo"
                helperText="Synced across Header, Hero, Footer, Match Centre, Squad, Trophies, News, Admin & PWA icons."
                category="Club identity and logo"
                targetFolder="club/logo"
                value={logoMediaId}
                onChange={setLogoMediaId}
                mediaList={mediaList}
                actorUid={actorUid}
                actorEmail={actorEmail}
                canPublish={canPublish}
                onMediaLibraryUpdated={onRefresh}
                defaultTitlePrefix="WEMA FC Official Crest"
                assignedSection="club-official-logo"
                cropAspect="1:1"
                isLogoOrSponsor
                disabled={!allowBranding}
              />
            </div>

            <div className="sm:col-span-2">
              <MultiImageUploadGalleryField
                label="Alternative Club Logos & Secondary Marks"
                helperText="Upload monochrome, commemorative, or horizontal club badge variations (up to 6)."
                category="Club identity and logo"
                targetFolder="club/logo"
                values={altLogoMediaIds}
                onChange={setAltLogoMediaIds}
                mediaList={mediaList}
                actorUid={actorUid}
                actorEmail={actorEmail}
                canPublish={canPublish}
                onMediaLibraryUpdated={onRefresh}
                defaultTitlePrefix="WEMA FC Alternative Mark"
                assignedSection="club-alt-logos"
                isLogoOrSponsor
                maxItems={6}
                disabled={!allowBranding}
              />
            </div>
          </div>

          <div className="mt-6 flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#0B162C] px-5 py-2.5 font-sans text-sm font-semibold text-white hover:bg-[#132240] disabled:opacity-60"
            >
              <CheckCircle2 className="h-4 w-4 text-[#C89B3C]" aria-hidden="true" />
              <span>Save Club Settings</span>
            </button>
          </div>
        </form>
      )}

      {/* Trophy Cabinet Management */}
      {allowTrophies && (
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#0B162C] text-[#C89B3C]">
              <Award className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <p className="font-sans text-xs font-semibold tracking-wider text-[#9A7220] uppercase">
                Trophy Cabinet CMS
              </p>
              <h2 className="type-card-title uppercase text-[#0B162C]">
                Honours &amp; Editable 2026 Trophy Records
              </h2>
            </div>
          </div>

          {trophies.length === 0 && (
            <button
              type="button"
              onClick={async () => {
                setSaving(true);
                await seedInitial2026Trophies(actorUid, actorEmail);
                await ensureOfficialSecondTrophyRegistered(
                  actorUid,
                  actorEmail,
                  mediaList,
                  canPublishTrophies,
                ).catch(() => false);
                setMessage('Initialized trophy-2026-01 and trophy-2026-02 in Firestore.');
                await onRefresh();
                setSaving(false);
              }}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-[#C89B3C] bg-[#C89B3C]/15 px-4 py-2 font-sans text-sm font-semibold text-[#0B162C] hover:bg-[#C89B3C]/30"
            >
              <Sparkles className="h-4 w-4 text-[#9A7220]" aria-hidden="true" />
              <span>Initialize 2026 Trophy Records in Database</span>
            </button>
          )}
        </div>

        {/* Trophy List */}
        <div className="mt-6 grid gap-4 md:grid-cols-2">
          {displayedTrophies.map((t) => {
            const linkedMedia =
              mediaList.find((m) => m.id === t.mediaId) ||
              (t.id === 'trophy-2026-02' && !t.mediaId ? OFFICIAL_SECOND_TROPHY_MEDIA : undefined);
            return (
              <div
                key={t.id}
                className="flex flex-col justify-between rounded-xl border border-slate-200 bg-[#F8FAFC] p-4"
              >
                <div className="flex gap-4">
                  {linkedMedia?.url && (
                    <img
                      src={linkedMedia.url}
                      alt={linkedMedia.altText}
                      referrerPolicy="no-referrer"
                      className="h-16 w-20 shrink-0 rounded-lg bg-[#0B162C] object-contain"
                    />
                  )}
                  <div className="min-w-0">
                    <p className="font-sans text-xs font-semibold text-[#9A7220]">
                      {t.seasonYear} · {t.confirmationStatus} · {t.status}
                    </p>
                    <h3 className="type-card-title truncate uppercase text-[#0B162C]">{t.title}</h3>
                    <p className="truncate font-sans text-xs text-slate-600">{t.competitionName}</p>
                  </div>
                </div>
                <div className="mt-3 flex justify-end">
                  <button
                    type="button"
                    onClick={() => handleSelectTrophy(t)}
                    className="min-h-[38px] rounded-md border border-slate-300 bg-white px-3 py-1 font-sans text-xs font-semibold text-[#0B162C] hover:border-[#0B162C]"
                  >
                    Edit &amp; Attach Trophy Photo
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Add / Edit Trophy Form */}
        <form onSubmit={handleSaveTrophy} className="mt-8 space-y-4 border-t border-slate-200 pt-6">
          <div className="flex items-center justify-between">
            <h3 className="type-card-title uppercase text-[#0B162C]">
              {editingTrophyId ? `Editing: ${editingTrophyId}` : 'Add New Trophy Record'}
            </h3>
            {editingTrophyId && (
              <button
                type="button"
                onClick={resetTrophyForm}
                className="font-sans text-xs font-semibold text-slate-600 underline"
              >
                Switch to Create New
              </button>
            )}
          </div>

          {editingTrophyNotes && (
            <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 font-sans text-xs text-amber-950">
              <strong>Reviewer Feedback:</strong> {editingTrophyNotes}
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block font-sans text-xs font-semibold text-slate-700">
                Trophy Display Title *
              </label>
              <input
                type="text"
                required
                value={trophyTitle}
                onChange={(e) => setTrophyTitle(e.target.value)}
                placeholder="e.g. 2026 Club Honour — Record 1"
                className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 px-3 py-2 font-sans text-sm"
              />
            </div>

            <div>
              <label className="block font-sans text-xs font-semibold text-slate-700">
                Competition Name *
              </label>
              <input
                type="text"
                required
                value={competitionName}
                onChange={(e) => setCompetitionName(e.target.value)}
                placeholder="Enter verified name or keep Awaiting Confirmation"
                className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 px-3 py-2 font-sans text-sm"
              />
            </div>

            <div>
              <label className="block font-sans text-xs font-semibold text-slate-700">
                Season Year (YYYY or YYYY-YY) *
              </label>
              <input
                type="text"
                required
                value={seasonYear}
                onChange={(e) => setSeasonYear(e.target.value)}
                className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 px-3 py-2 font-sans text-sm"
              />
            </div>

            <div>
              <label className="block font-sans text-xs font-semibold text-slate-700">
                Achievement *
              </label>
              <input
                type="text"
                required
                value={achievement}
                onChange={(e) => setAchievement(e.target.value)}
                placeholder="e.g. Champions / Winners"
                className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 px-3 py-2 font-sans text-sm"
              />
            </div>

            <DirectImageUploadField
              label="Trophy / Team Celebration Photograph"
              category="Trophy cabinet"
              targetFolder="trophies"
              value={trophyMediaId}
              onChange={setTrophyMediaId}
              mediaList={mediaList}
              actorUid={actorUid}
              actorEmail={actorEmail}
              canPublish={canPublishTrophies}
              onMediaLibraryUpdated={onRefresh}
              defaultTitlePrefix={trophyTitle || 'WEMA FC Trophy'}
              assignedSection="Trophy Cabinet"
            />

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-sans text-xs font-semibold text-slate-700">
                  Confirmation Status
                </label>
                <select
                  disabled={!canPublishTrophies}
                  value={confirmationStatus}
                  onChange={(e) => setConfirmationStatus(e.target.value as ConfirmationStatus)}
                  className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-sans text-sm disabled:bg-slate-100"
                >
                  <option value="awaiting_confirmation">Awaiting Confirmation</option>
                  <option value="verified">Verified</option>
                </select>
              </div>
              <div>
                <label className="block font-sans text-xs font-semibold text-slate-700">
                  Publish Status
                </label>
                <select
                  value={trophyStatus}
                  onChange={(e) => setTrophyStatus(e.target.value as PublicationStatus)}
                  className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-sans text-sm"
                >
                  <option value="draft">Draft</option>
                  <option value="pending_review">Pending Review</option>
                  {canPublishTrophies && <option value="published">Published</option>}
                  {canPublishTrophies && <option value="archived">Archived</option>}
                </select>
              </div>
            </div>
          </div>

          <div>
            <label className="block font-sans text-xs font-semibold text-slate-700">
              Description *
            </label>
            <textarea
              rows={2}
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-sans text-sm"
            />
          </div>

          <div>
            <label className="block font-sans text-xs font-semibold text-slate-700">
              Historical Context *
            </label>
            <textarea
              rows={2}
              required
              value={historicalContext}
              onChange={(e) => setHistoricalContext(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-sans text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#0B162C] px-5 py-2.5 font-sans text-sm font-semibold text-white hover:bg-[#132240] disabled:opacity-60"
          >
            <CheckCircle2 className="h-4 w-4 text-[#C89B3C]" aria-hidden="true" />
            <span>{editingTrophyId ? 'Update Trophy Record' : 'Create Trophy Record'}</span>
          </button>
        </form>
      </div>
      )}

      {/* Sponsors & Partners Direct Logo Upload */}
      {allowBranding && (
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
          <div className="border-b border-slate-200 pb-4">
            <p className="font-sans text-xs font-semibold tracking-wider text-[#9A7220] uppercase">
              Confirmed Partnerships
            </p>
            <h2 className="type-card-title mt-1 uppercase text-[#0B162C]">
              Sponsors &amp; Partners Logos
            </h2>
          </div>
          <div className="mt-5">
            <MultiImageUploadGalleryField
              label="Official Sponsor & Partner Logos"
              category="Sponsors and partners"
              targetFolder="sponsors"
              values={sponsorMediaIds}
              onChange={setSponsorMediaIds}
              mediaList={mediaList}
              actorUid={actorUid}
              actorEmail={actorEmail}
              canPublish={canPublish}
              onMediaLibraryUpdated={onRefresh}
              assignedSection="Sponsors & Partners Page"
              isLogoOrSponsor
              maxItems={12}
              helperText="Upload verified sponsor or partner logos directly into Firebase Storage (sponsors/). Published items appear automatically on the Sponsors & Partners page."
            />
          </div>
        </div>
      )}
    </div>
  );
}
