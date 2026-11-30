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
  const [search, setSearch] = useState('');
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);

  useEffect(() => {
    setSelectedCategory(requestedCategory || 'All');
  }, [requestedCategory]);

  const availableCategories = useMemo(() => {
    const present = new Set(publishedMedia.map((m) => m.category));
    return MEDIA_CATEGORIES.filter((cat) => present.has(cat));
  }, [publishedMedia]);

  const filteredMedia = useMemo(() => {
    const q = search.trim().toLowerCase();
    return publishedMedia.filter((m) => {
      if (selectedCategory !== 'All' && m.category !== selectedCategory) return false;
      if (q && !`${m.title} ${m.caption || ''} ${m.category}`.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [publishedMedia, selectedCategory, search]);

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
          {/* Search & Category Filter */}
          <div className="flex flex-col gap-4 border-b border-slate-200 pb-6 sm:flex-row sm:items-center sm:justify-between">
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

            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search gallery..."
              className="min-h-[42px] w-full rounded-lg border border-slate-300 px-3.5 py-2 font-sans text-sm sm:w-64"
            />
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
