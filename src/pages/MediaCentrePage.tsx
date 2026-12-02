import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useClubBranding } from '@/src/contexts/ClubBrandingContext';
import { MEDIA_CATEGORIES } from '@/src/types/club';
import { LightboxModal } from '@/src/components/common/LightboxModal';
import { ManagedImage } from '@/src/components/common/ManagedImage';
import { PageMeta } from '@/src/components/common/PageMeta';
import { PublicPageHero } from '@/src/components/common/PublicPageHero';
import { StatusNotice } from '@/src/components/common/StatusNotice';

export default function MediaCentrePage() {
  const { publishedMedia, loading } = useClubBranding();
  const [searchParams] = useSearchParams();
  const requestedCategory = searchParams.get('category');
  const [selectedCategory, setSelectedCategory] = useState<string>(requestedCategory || 'All');
  const [seasonFilter, setSeasonFilter] = useState<string>('All');
  const [competitionFilter, setCompetitionFilter] = useState<string>('All');
  const [search, setSearch] = useState('');
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);

  useEffect(() => {
    setSelectedCategory(requestedCategory || 'All');
  }, [requestedCategory]);

  const availableCategories = useMemo(() => {
    const present = new Set(publishedMedia.map((m) => m.category));
    return MEDIA_CATEGORIES.filter((cat) => present.has(cat));
  }, [publishedMedia]);

  const availableSeasons = useMemo(
    () =>
      Array.from(
        new Set(publishedMedia.map((m) => m.seasonYear?.trim()).filter((v): v is string => Boolean(v))),
      ).sort((a, b) => b.localeCompare(a)),
    [publishedMedia],
  );

  const availableCompetitions = useMemo(
    () =>
      Array.from(
        new Set(
          publishedMedia.map((m) => m.competitionName?.trim()).filter((v): v is string => Boolean(v)),
        ),
      ).sort(),
    [publishedMedia],
  );

  const filteredMedia = useMemo(() => {
    const q = search.trim().toLowerCase();
    return publishedMedia.filter((m) => {
      if (selectedCategory !== 'All' && m.category !== selectedCategory) return false;
      if (seasonFilter !== 'All' && (m.seasonYear || '') !== seasonFilter) return false;
      if (competitionFilter !== 'All' && (m.competitionName || '') !== competitionFilter) return false;
      if (
        q &&
        !`${m.title} ${m.caption || ''} ${m.category} ${m.seasonYear || ''} ${m.competitionName || ''}`
          .toLowerCase()
          .includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [publishedMedia, selectedCategory, seasonFilter, competitionFilter, search]);

  return (
    <>
      <PageMeta
        title="Media Centre"
        description="Official WEMA FC photography archive covering matchdays, squad portraits, training sessions, 2026 trophy celebrations, and club history since 2010."
      />

      <PublicPageHero
        kicker="Official Photography Archive"
        title="Media Centre"
        description="Authentic photographs uploaded by WEMA FC administrators—preserving our heritage from 2010 to the present day without artificial replacements."
      />

      <section className="bg-white py-12 sm:py-16">
        <div className="mx-auto max-w-6xl space-y-8 px-4 sm:px-6 lg:px-8">
          {/* Search & Category / Season / Competition Filters */}
          <div className="space-y-4 border-b border-slate-200 pb-6">
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setSelectedCategory('All')}
                className={`min-h-[40px] rounded-lg px-3.5 py-1.5 font-sans text-xs font-semibold sm:text-sm ${
                  selectedCategory === 'All'
                    ? 'bg-[#0B162C] text-white'
                    : 'border border-slate-300 bg-white text-slate-700 hover:border-[#0B162C]'
                }`}
              >
                All ({publishedMedia.length})
              </button>
              {availableCategories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`min-h-[40px] rounded-lg px-3.5 py-1.5 font-sans text-xs font-semibold sm:text-sm ${
                    selectedCategory === cat
                      ? 'bg-[#0B162C] text-white'
                      : 'border border-slate-300 bg-white text-slate-700 hover:border-[#0B162C]'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search title, caption, season, competition..."
                className="min-h-[42px] w-full rounded-lg border border-slate-300 px-3.5 py-2 font-sans text-sm"
              />
              <select
                value={seasonFilter}
                onChange={(e) => setSeasonFilter(e.target.value)}
                aria-label="Filter gallery by season"
                className="min-h-[42px] rounded-lg border border-slate-300 bg-white px-3 py-2 font-sans text-xs"
              >
                <option value="All">All Seasons</option>
                {availableSeasons.map((yr) => (
                  <option key={yr} value={yr}>
                    Season {yr}
                  </option>
                ))}
              </select>
              <select
                value={competitionFilter}
                onChange={(e) => setCompetitionFilter(e.target.value)}
                aria-label="Filter gallery by competition"
                className="min-h-[42px] rounded-lg border border-slate-300 bg-white px-3 py-2 font-sans text-xs"
              >
                <option value="All">All Competitions</option>
                {availableCompetitions.map((comp) => (
                  <option key={comp} value={comp}>
                    {comp}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {loading ? (
            <p className="font-sans text-sm text-slate-600">Loading WEMA FC photograph gallery...</p>
          ) : filteredMedia.length === 0 ? (
            <StatusNotice
              title="Club Photographs Awaiting Upload"
              description="No published photographs appear in this category yet. Club administrators upload genuine WEMA FC team, trophy, historical, and matchday photographs in the Admin Media Library."
              actionLabel="Submit Historical Photos"
              actionTo="/contact"
            />
          ) : (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {filteredMedia.map((photo, index) => (
                <div
                  key={photo.id}
                  className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs transition-colors hover:border-[#C89B3C]"
                >
                  <ManagedImage
                    src={photo.url}
                    alt={photo.altText}
                    focalX={photo.focalX}
                    focalY={photo.focalY}
                    cropAspect={photo.cropAspect}
                    caption={photo.caption || photo.title}
                    photoDate={photo.photoDate}
                    onExpand={() => setLightboxIdx(index)}
                  />
                  {(photo.seasonYear || photo.competitionName || photo.mediaKind === 'video') && (
                    <div className="flex flex-wrap gap-1.5 border-t border-slate-100 bg-[#F8FAFC] px-3 py-2 font-sans text-[11px] font-semibold text-slate-600">
                      {photo.seasonYear && <span>Season {photo.seasonYear}</span>}
                      {photo.competitionName && <span>· {photo.competitionName}</span>}
                      {photo.mediaKind === 'video' && (
                        <span className="rounded bg-[#0B162C] px-1.5 py-0.5 text-[10px] text-[#C89B3C] uppercase">
                          Video
                        </span>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      <LightboxModal
        items={filteredMedia}
        activeIndex={lightboxIdx}
        onClose={() => setLightboxIdx(null)}
        onChangeIndex={setLightboxIdx}
      />
    </>
  );
}
