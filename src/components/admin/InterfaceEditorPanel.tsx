import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Eye,
  EyeOff,
  Layout,
  Save,
  Send,
  Sparkles,
} from 'lucide-react';
import { ClubSettingsRecord, MediaAsset } from '@/src/types/club';
import {
  DEFAULT_HOMEPAGE_SECTIONS,
  GalleryLayoutMode,
  HomepageSectionConfig,
} from '@/src/types/rbac';
import { PRIMARY_NAV_GROUPS } from '@/src/config/navigation';
import { saveClubSettings } from '@/src/services/clubSettingsService';
import { createChangeRequest } from '@/src/services/rbacService';
import { DirectImageUploadField } from '@/src/components/admin/ImageUploadField';
import { useClubBranding } from '@/src/contexts/ClubBrandingContext';

interface InterfaceEditorPanelProps {
  actorUid: string;
  actorEmail: string;
  actorRole: string;
  liveSettings: ClubSettingsRecord;
  draftSettings: ClubSettingsRecord;
  mediaList: MediaAsset[];
  canEditHomepage: boolean;
  canChangeAppearance: boolean;
  canManageBranding: boolean;
  canManagePages: boolean;
  canApprove: boolean;
  onRefresh: () => Promise<void>;
}

export function InterfaceEditorPanel({
  actorUid,
  actorEmail,
  actorRole,
  liveSettings,
  draftSettings,
  mediaList,
  canEditHomepage,
  canChangeAppearance,
  canManageBranding,
  canManagePages,
  canApprove,
  onRefresh,
}: InterfaceEditorPanelProps) {
  const navigate = useNavigate();
  const { enterDraftPreview } = useClubBranding();

  const [officialName, setOfficialName] = useState(draftSettings.officialName);
  const [primaryTagline, setPrimaryTagline] = useState(draftSettings.primaryTagline);
  const [secondaryIdentity, setSecondaryIdentity] = useState(draftSettings.secondaryIdentity);
  const [location, setLocation] = useState(draftSettings.location);
  const [establishedYear, setEstablishedYear] = useState(draftSettings.establishedYear);
  const [heroMediaId, setHeroMediaId] = useState(draftSettings.heroMediaId || '');
  const [logoMediaId, setLogoMediaId] = useState(draftSettings.logoMediaId || '');
  const [heroDescription, setHeroDescription] = useState(draftSettings.heroDescription || '');
  const [heroPrimaryCtaLabel, setHeroPrimaryCtaLabel] = useState(
    draftSettings.heroPrimaryCtaLabel || 'View Fixtures',
  );
  const [heroSecondaryCtaLabel, setHeroSecondaryCtaLabel] = useState(
    draftSettings.heroSecondaryCtaLabel || 'Match Highlights',
  );
  const [galleryLayout, setGalleryLayout] = useState<GalleryLayoutMode>(
    draftSettings.galleryLayout || 'grid-3',
  );
  const [featuredTrophiesLimit, setFeaturedTrophiesLimit] = useState(
    draftSettings.featuredTrophiesLimit || 4,
  );
  const [featuredPlayersLimit, setFeaturedPlayersLimit] = useState(
    draftSettings.featuredPlayersLimit || 4,
  );
  const [bannerEnabled, setBannerEnabled] = useState(
    Boolean(draftSettings.announcementBanner?.enabled),
  );
  const [bannerText, setBannerText] = useState(draftSettings.announcementBanner?.text || '');
  const [bannerLinkLabel, setBannerLinkLabel] = useState(
    draftSettings.announcementBanner?.linkLabel || '',
  );
  const [bannerLinkTo, setBannerLinkTo] = useState(
    draftSettings.announcementBanner?.linkTo || '/news',
  );
  const [sections, setSections] = useState<HomepageSectionConfig[]>(
    draftSettings.homepageSections?.length
      ? draftSettings.homepageSections
      : DEFAULT_HOMEPAGE_SECTIONS,
  );
  const [navLabels, setNavLabels] = useState<Record<string, string>>(
    draftSettings.navigationLabels || {},
  );
  const [requireApprovalForEditors, setRequireApprovalForEditors] = useState(
    draftSettings.approvalPolicies?.requireApprovalForEditors !== false,
  );
  const [requireApprovalForHomepageDesign, setRequireApprovalForHomepageDesign] = useState(
    Boolean(draftSettings.approvalPolicies?.requireApprovalForHomepageDesign),
  );

  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    setOfficialName(draftSettings.officialName);
    setPrimaryTagline(draftSettings.primaryTagline);
    setSecondaryIdentity(draftSettings.secondaryIdentity);
    setLocation(draftSettings.location);
    setEstablishedYear(draftSettings.establishedYear);
    setHeroMediaId(draftSettings.heroMediaId || '');
    setLogoMediaId(draftSettings.logoMediaId || '');
    setHeroDescription(draftSettings.heroDescription || '');
    setHeroPrimaryCtaLabel(draftSettings.heroPrimaryCtaLabel || 'View Fixtures');
    setHeroSecondaryCtaLabel(draftSettings.heroSecondaryCtaLabel || 'Match Highlights');
    setGalleryLayout(draftSettings.galleryLayout || 'grid-3');
    setFeaturedTrophiesLimit(draftSettings.featuredTrophiesLimit || 4);
    setFeaturedPlayersLimit(draftSettings.featuredPlayersLimit || 4);
    setBannerEnabled(Boolean(draftSettings.announcementBanner?.enabled));
    setBannerText(draftSettings.announcementBanner?.text || '');
    setBannerLinkLabel(draftSettings.announcementBanner?.linkLabel || '');
    setBannerLinkTo(draftSettings.announcementBanner?.linkTo || '/news');
    setSections(
      draftSettings.homepageSections?.length
        ? draftSettings.homepageSections
        : DEFAULT_HOMEPAGE_SECTIONS,
    );
    setNavLabels(draftSettings.navigationLabels || {});
    setRequireApprovalForEditors(
      draftSettings.approvalPolicies?.requireApprovalForEditors !== false,
    );
    setRequireApprovalForHomepageDesign(
      Boolean(draftSettings.approvalPolicies?.requireApprovalForHomepageDesign),
    );
  }, [draftSettings]);

  const buildInput = () => ({
    officialName,
    primaryTagline,
    secondaryIdentity,
    location,
    establishedYear,
    heroMediaId: heroMediaId || undefined,
    logoMediaId: logoMediaId || undefined,
    altLogoMediaIds: draftSettings.altLogoMediaIds || [],
    heroDescription,
    heroPrimaryCtaLabel,
    heroSecondaryCtaLabel,
    galleryLayout,
    featuredTrophiesLimit,
    featuredPlayersLimit,
    announcementBanner: {
      enabled: bannerEnabled,
      text: bannerText,
      linkLabel: bannerLinkLabel,
      linkTo: bannerLinkTo,
    },
    homepageSections: sections,
    navigationLabels: navLabels,
    approvalPolicies: {
      requireApprovalForEditors,
      requireApprovalForHomepageDesign,
    },
  });

  const canPublishLiveDirectly =
    canApprove ||
    ((canManageBranding || canChangeAppearance) && !requireApprovalForHomepageDesign);

  const handleSave = async (mode: 'draft' | 'preview' | 'submit' | 'publish') => {
    setSaving(true);
    setFeedback(null);
    setErrorMsg(null);
    try {
      const payload = buildInput();
      if (mode === 'draft' || mode === 'preview' || mode === 'submit') {
        await saveClubSettings(actorUid, actorEmail, payload, {
          target: 'draft',
          actorRole,
        });
      }

      if (mode === 'submit') {
        await createChangeRequest({
          actorUid,
          actorEmail,
          actorRole,
          targetType: 'homepage_design',
          targetCollection: 'clubSettings',
          targetRecordId: 'draft',
          title: 'Homepage & Website Interface Update',
          summary: `Proposed layout & appearance update (${sections.filter((s) => s.visible).length} visible homepage sections, gallery=${galleryLayout}).`,
          previousSnapshot: JSON.stringify({
            officialName: liveSettings.officialName,
            galleryLayout: liveSettings.galleryLayout,
            bannerEnabled: liveSettings.announcementBanner?.enabled,
          }),
          proposedSnapshot: JSON.stringify({
            officialName: payload.officialName,
            galleryLayout: payload.galleryLayout,
            bannerEnabled: payload.announcementBanner.enabled,
          }),
        });
        setFeedback('Saved changes to Draft and submitted an approval request.');
      } else if (mode === 'publish') {
        await saveClubSettings(actorUid, actorEmail, payload, {
          target: 'draft',
          actorRole,
          summary: 'Synchronized Draft settings before live publication.',
        });
        await saveClubSettings(actorUid, actorEmail, payload, {
          target: 'main',
          actorRole,
        });
        setFeedback('Website interface, homepage section order, and branding published live.');
      } else if (mode === 'preview') {
        enterDraftPreview();
        await onRefresh();
        navigate('/?previewDraft=1');
        return;
      } else {
        setFeedback('Interface customization saved to Draft. Click Live Draft Preview to inspect.');
      }

      await onRefresh();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to save website interface settings.',
      );
    } finally {
      setSaving(false);
    }
  };

  const moveSection = (index: number, delta: -1 | 1) => {
    const targetIdx = index + delta;
    if (targetIdx < 0 || targetIdx >= sections.length) return;
    setSections((prev) => {
      const copy = [...prev];
      const [moved] = copy.splice(index, 1);
      copy.splice(targetIdx, 0, moved);
      return copy;
    });
  };

  return (
    <div className="space-y-8">
      {feedback && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 font-sans text-sm text-emerald-900">
          {feedback}
        </div>
      )}
      {errorMsg && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 font-sans text-sm text-red-900">
          {errorMsg}
        </div>
      )}

      {/* Action Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#0B162C] text-[#C89B3C]">
            <Layout className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <p className="font-sans text-xs font-semibold tracking-wider text-[#9A7220] uppercase">
              Appearance, Layout &amp; Draft Preview
            </p>
            <h2 className="type-card-title uppercase text-[#0B162C]">
              Website Interface Studio
            </h2>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSave('draft')}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 font-sans text-xs font-semibold text-[#0B162C] hover:border-[#0B162C]"
          >
            <Save className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Save Draft</span>
          </button>

          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSave('preview')}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg border border-[#C89B3C] bg-[#C89B3C]/15 px-4 py-2 font-sans text-xs font-semibold text-[#0B162C] hover:bg-[#C89B3C]/30"
          >
            <Eye className="h-3.5 w-3.5 text-[#9A7220]" aria-hidden="true" />
            <span>Save &amp; Live Draft Preview</span>
          </button>

          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSave('submit')}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 font-sans text-xs font-semibold text-[#0B162C] hover:border-[#0B162C]"
          >
            <Send className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Submit for Approval</span>
          </button>

          {canPublishLiveDirectly && (
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSave('publish')}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg bg-[#0B162C] px-4 py-2 font-sans text-xs font-semibold text-white hover:bg-[#132240]"
            >
              <CheckCircle2 className="h-3.5 w-3.5 text-[#C89B3C]" aria-hidden="true" />
              <span>Publish Live</span>
            </button>
          )}
        </div>
      </div>

      {/* Hero Copy & Branding Controls */}
      {(canManageBranding || canChangeAppearance || canEditHomepage) && (
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
          <h3 className="type-card-title border-b border-slate-200 pb-3 uppercase text-[#0B162C]">
            Hero Showcase, Copy &amp; Announcement Banner
          </h3>

          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block font-sans text-xs font-semibold text-slate-700">
                Hero Headline (Club Name)
              </label>
              <input
                type="text"
                disabled={!canManageBranding && !canApprove}
                value={officialName}
                onChange={(e) => setOfficialName(e.target.value)}
                className="mt-1 min-h-[42px] w-full rounded-lg border border-slate-300 px-3 py-1.5 font-sans text-sm disabled:bg-slate-100"
              />
            </div>

            <div>
              <label className="block font-sans text-xs font-semibold text-slate-700">
                Secondary Identity Line
              </label>
              <input
                type="text"
                disabled={!canManageBranding && !canApprove}
                value={secondaryIdentity}
                onChange={(e) => setSecondaryIdentity(e.target.value)}
                className="mt-1 min-h-[42px] w-full rounded-lg border border-slate-300 px-3 py-1.5 font-sans text-sm disabled:bg-slate-100"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block font-sans text-xs font-semibold text-slate-700">
                Primary Tagline
              </label>
              <input
                type="text"
                disabled={!canManageBranding && !canApprove}
                value={primaryTagline}
                onChange={(e) => setPrimaryTagline(e.target.value)}
                className="mt-1 min-h-[42px] w-full rounded-lg border border-slate-300 px-3 py-1.5 font-sans text-sm disabled:bg-slate-100"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block font-sans text-xs font-semibold text-slate-700">
                Hero Welcome Copy
              </label>
              <textarea
                rows={2}
                value={heroDescription}
                onChange={(e) => setHeroDescription(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-sans text-sm"
              />
            </div>

            <div>
              <label className="block font-sans text-xs font-semibold text-slate-700">
                Primary Hero Button Label
              </label>
              <input
                type="text"
                value={heroPrimaryCtaLabel}
                onChange={(e) => setHeroPrimaryCtaLabel(e.target.value)}
                className="mt-1 min-h-[42px] w-full rounded-lg border border-slate-300 px-3 py-1.5 font-sans text-sm"
              />
            </div>

            <div>
              <label className="block font-sans text-xs font-semibold text-slate-700">
                Secondary Hero Button Label
              </label>
              <input
                type="text"
                value={heroSecondaryCtaLabel}
                onChange={(e) => setHeroSecondaryCtaLabel(e.target.value)}
                className="mt-1 min-h-[42px] w-full rounded-lg border border-slate-300 px-3 py-1.5 font-sans text-sm"
              />
            </div>

            <DirectImageUploadField
              label="Homepage Hero Team Photograph"
              category="Homepage hero"
              targetFolder="club/hero"
              value={heroMediaId}
              onChange={setHeroMediaId}
              mediaList={mediaList}
              actorUid={actorUid}
              actorEmail={actorEmail}
              canPublish={canApprove}
              onMediaLibraryUpdated={onRefresh}
              assignedSection="Homepage Hero Background"
              disabled={!canManageBranding && !canApprove}
            />

            <DirectImageUploadField
              label="Official Club Crest / Logo"
              category="Club identity and logo"
              targetFolder="club/logo"
              value={logoMediaId}
              onChange={setLogoMediaId}
              mediaList={mediaList}
              actorUid={actorUid}
              actorEmail={actorEmail}
              canPublish={canApprove}
              onMediaLibraryUpdated={onRefresh}
              assignedSection="Header, Hero, Footer & PWA"
              isLogoOrSponsor
              cropAspect="1:1"
              disabled={!canManageBranding && !canApprove}
            />
          </div>

          {/* Announcement Banner */}
          <div className="mt-6 space-y-3 rounded-xl border border-slate-200 bg-[#F8FAFC] p-4">
            <label className="flex items-center gap-2 font-sans text-sm font-semibold text-[#0B162C]">
              <input
                type="checkbox"
                checked={bannerEnabled}
                onChange={(e) => setBannerEnabled(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-[#0B162C]"
              />
              <span>Show Top Club Announcement Banner Across Website</span>
            </label>

            <div className="grid gap-3 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <input
                  type="text"
                  value={bannerText}
                  onChange={(e) => setBannerText(e.target.value)}
                  placeholder="e.g. WEMA FC 2026 Squad Trials & Community Matchday Details Announced"
                  className="min-h-[40px] w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-sans text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={bannerLinkLabel}
                  onChange={(e) => setBannerLinkLabel(e.target.value)}
                  placeholder="Link text"
                  className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-sans text-xs"
                />
                <input
                  type="text"
                  value={bannerLinkTo}
                  onChange={(e) => setBannerLinkTo(e.target.value)}
                  placeholder="/news"
                  className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-sans text-xs"
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Homepage Section Ordering & Visibility */}
      {canEditHomepage && (
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
          <h3 className="type-card-title border-b border-slate-200 pb-3 uppercase text-[#0B162C]">
            Homepage Section Order &amp; Visibility
          </h3>
          <p className="mt-2 font-sans text-xs text-slate-600">
            Reorder homepage sections, toggle visibility, or customize section headlines before
            saving a draft preview.
          </p>

          <div className="mt-4 space-y-3">
            {sections.map((sec, idx) => (
              <div
                key={sec.id}
                className={`rounded-xl border p-4 ${
                  sec.visible ? 'border-slate-200 bg-[#F8FAFC]' : 'border-slate-200 bg-slate-100/80 opacity-75'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <span className="font-display text-sm font-bold text-[#9A7220]">
                      #{idx + 1}
                    </span>
                    <span className="font-sans text-sm font-bold text-[#0B162C]">{sec.label}</span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => moveSection(idx, -1)}
                      disabled={idx === 0}
                      aria-label={`Move ${sec.label} up`}
                      className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded border border-slate-300 bg-white text-[#0B162C] disabled:opacity-40"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveSection(idx, 1)}
                      disabled={idx === sections.length - 1}
                      aria-label={`Move ${sec.label} down`}
                      className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded border border-slate-300 bg-white text-[#0B162C] disabled:opacity-40"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setSections((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, visible: !item.visible } : item,
                          ),
                        )
                      }
                      className={`inline-flex min-h-[36px] items-center gap-1 rounded border px-3 font-sans text-xs font-semibold ${
                        sec.visible
                          ? 'border-emerald-200 bg-white text-emerald-700'
                          : 'border-slate-300 bg-white text-slate-600'
                      }`}
                    >
                      {sec.visible ? (
                        <>
                          <Eye className="h-3.5 w-3.5" />
                          <span>Visible</span>
                        </>
                      ) : (
                        <>
                          <EyeOff className="h-3.5 w-3.5" />
                          <span>Hidden</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {sec.id !== 'hero' && sec.id !== 'install' && (
                  <div className="mt-3 grid gap-2 sm:grid-cols-2">
                    <input
                      type="text"
                      value={sec.customTitle || ''}
                      onChange={(e) =>
                        setSections((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, customTitle: e.target.value } : item,
                          ),
                        )
                      }
                      placeholder="Section heading override"
                      className="min-h-[38px] rounded-lg border border-slate-300 bg-white px-3 py-1 font-sans text-xs"
                    />
                    <input
                      type="text"
                      value={sec.customSubtitle || ''}
                      onChange={(e) =>
                        setSections((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, customSubtitle: e.target.value } : item,
                          ),
                        )
                      }
                      placeholder="Section subtitle override"
                      className="min-h-[38px] rounded-lg border border-slate-300 bg-white px-3 py-1 font-sans text-xs"
                    />
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Gallery Layout, Navigation Labels & Governance Policies */}
      <div className="grid gap-6 lg:grid-cols-2">
        {(canChangeAppearance || canEditHomepage) && (
          <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
            <h3 className="type-card-title border-b border-slate-200 pb-3 uppercase text-[#0B162C]">
              Gallery &amp; Showcase Display Modes
            </h3>
            <div className="mt-4 space-y-4">
              <div>
                <label className="block font-sans text-xs font-semibold text-slate-700">
                  Homepage Media Highlights Layout
                </label>
                <select
                  value={galleryLayout}
                  onChange={(e) => setGalleryLayout(e.target.value as GalleryLayoutMode)}
                  className="mt-1 min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-sans text-sm"
                >
                  <option value="grid-3">3-Column Classic Grid</option>
                  <option value="grid-2">2-Column Showcase Grid</option>
                  <option value="editorial">Editorial Feature + 2 Cards</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-sans text-xs font-semibold text-slate-700">
                    Featured Trophies Count
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={12}
                    value={featuredTrophiesLimit}
                    onChange={(e) => setFeaturedTrophiesLimit(Number(e.target.value) || 4)}
                    className="mt-1 min-h-[42px] w-full rounded-lg border border-slate-300 px-3 py-1.5 font-sans text-sm"
                  />
                </div>
                <div>
                  <label className="block font-sans text-xs font-semibold text-slate-700">
                    Spotlight Players Count
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={16}
                    value={featuredPlayersLimit}
                    onChange={(e) => setFeaturedPlayersLimit(Number(e.target.value) || 4)}
                    className="mt-1 min-h-[42px] w-full rounded-lg border border-slate-300 px-3 py-1.5 font-sans text-sm"
                  />
                </div>
              </div>
            </div>
          </div>
        )}

        {(canManagePages || canManageBranding || canApprove) && (
          <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
            <h3 className="type-card-title border-b border-slate-200 pb-3 uppercase text-[#0B162C]">
              Navigation Labels &amp; Approval Policies
            </h3>
            <div className="mt-4 space-y-3">
              {PRIMARY_NAV_GROUPS.map((group) => (
                <div key={group.id} className="grid grid-cols-2 items-center gap-3">
                  <span className="font-sans text-xs font-semibold text-slate-600">
                    Default: {group.label}
                  </span>
                  <input
                    type="text"
                    value={navLabels[group.id] || ''}
                    onChange={(e) =>
                      setNavLabels((prev) => ({ ...prev, [group.id]: e.target.value }))
                    }
                    placeholder={group.label}
                    className="min-h-[38px] rounded-lg border border-slate-300 px-3 py-1 font-sans text-xs"
                  />
                </div>
              ))}

              {canApprove && (
                <div className="space-y-2 border-t border-slate-200 pt-3">
                  <p className="inline-flex items-center gap-1.5 font-sans text-xs font-semibold text-[#9A7220] uppercase">
                    <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Approval Workflow Rules</span>
                  </p>
                  <label className="flex items-center gap-2 font-sans text-xs text-slate-700">
                    <input
                      type="checkbox"
                      checked={requireApprovalForEditors}
                      onChange={(e) => setRequireApprovalForEditors(e.target.checked)}
                      className="h-4 w-4 rounded border-slate-300"
                    />
                    <span>Require approval before editor content goes live</span>
                  </label>
                  <label className="flex items-center gap-2 font-sans text-xs text-slate-700">
                    <input
                      type="checkbox"
                      checked={requireApprovalForHomepageDesign}
                      onChange={(e) => setRequireApprovalForHomepageDesign(e.target.checked)}
                      className="h-4 w-4 rounded border-slate-300"
                    />
                    <span>Require Super Admin/Approver sign-off before publishing design</span>
                  </label>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
