import { useEffect, useState } from 'react';
import { useClubBranding } from '@/src/contexts/ClubBrandingContext';
import {
  CLUB_IDENTITY,
  INITIAL_2026_TROPHIES,
  MediaAsset,
  OFFICIAL_SECOND_TROPHY_MEDIA,
  TrophyRecord,
} from '@/src/types/club';
import { fetchPublishedTrophies } from '@/src/services/contentService';
import { LightboxModal } from '@/src/components/common/LightboxModal';
import { ManagedImage } from '@/src/components/common/ManagedImage';
import { PageMeta } from '@/src/components/common/PageMeta';
import { PublicPageHero } from '@/src/components/common/PublicPageHero';
import { SectionHeader } from '@/src/components/common/SectionHeader';
import { TrophyCard } from '@/src/components/common/TrophyCard';
import { TrophyDetailModal } from '@/src/components/common/TrophyDetailModal';

export default function TrophiesPage() {
  const { mediaMap, publishedMedia } = useClubBranding();
  const [trophies, setTrophies] = useState<TrophyRecord[]>(INITIAL_2026_TROPHIES);
  const [selectedTrophy, setSelectedTrophy] = useState<TrophyRecord | null>(null);
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);

  useEffect(() => {
    let active = true;
    fetchPublishedTrophies()
      .then((list) => {
        if (active && list.length > 0) setTrophies(list);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const firestoreTrophyGallery: MediaAsset[] = publishedMedia.filter(
    (m) => m.category === 'Trophy cabinet',
  );
  const hasNovemberTrophyPhoto = firestoreTrophyGallery.some(
    (m) => m.url === CLUB_IDENTITY.officialSecondTrophyUrl,
  );
  const trophyGallery: MediaAsset[] = hasNovemberTrophyPhoto
    ? firestoreTrophyGallery
    : [...firestoreTrophyGallery, OFFICIAL_SECOND_TROPHY_MEDIA];

  return (
    <>
      <PageMeta
        title="Trophy Cabinet"
        description="WEMA FC's official trophy archive, celebration photography, and two 2026 club honours."
      />

      <PublicPageHero
        kicker="Club Honours · Est. 2010"
        title="Trophy Cabinet"
        description="Official silverware and honours earned by WEMA FC. Competition names and verified details for 2026 honours are maintained directly by club administrators."
      />

      <section className="border-b border-slate-200 bg-white py-12 sm:py-16">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <SectionHeader
            kicker="Honours Archive"
            title="Official Trophy Records"
            subtitle="Select any record to inspect verified competition context, dates, and team presentation notes."
          />

          <div className="grid gap-6 md:grid-cols-2">
            {trophies.map((trophy) => (
              <TrophyCard
                key={trophy.id}
                trophy={trophy}
                media={trophy.mediaId ? mediaMap[trophy.mediaId] : null}
                onSelect={(item) => setSelectedTrophy(item)}
              />
            ))}
          </div>
        </div>
      </section>

      {trophyGallery.length > 0 && (
        <section className="bg-[#F8FAFC] py-12 sm:py-16">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <SectionHeader
              kicker="Celebrations & Silverware"
              title="Trophy Presentation Gallery"
              subtitle="Authentic WEMA FC trophy and award celebration photographs."
            />

            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {trophyGallery.map((photo, index) => (
                <div
                  key={photo.id}
                  className="overflow-hidden rounded-xl border border-slate-200 bg-white"
                >
                  <ManagedImage
                    src={photo.url}
                    alt={photo.altText}
                    focalX={photo.focalX}
                    focalY={photo.focalY}
                    cropAspect={photo.cropAspect}
                    objectFit={photo.cropAspect === '3:4' ? 'contain' : 'cover'}
                    caption={photo.caption || photo.title}
                    photoDate={photo.photoDate}
                    onExpand={() => setLightboxIdx(index)}
                  />
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      <TrophyDetailModal
        trophy={selectedTrophy}
        media={selectedTrophy?.mediaId ? mediaMap[selectedTrophy.mediaId] : null}
        onClose={() => setSelectedTrophy(null)}
      />

      <LightboxModal
        items={trophyGallery}
        activeIndex={lightboxIdx}
        onClose={() => setLightboxIdx(null)}
        onChangeIndex={setLightboxIdx}
      />
    </>
  );
}
