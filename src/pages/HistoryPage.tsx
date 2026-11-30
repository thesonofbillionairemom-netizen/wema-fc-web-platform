import { useEffect, useState } from 'react';
import { ShieldAlert, ShieldCheck } from 'lucide-react';
import { useClubBranding } from '@/src/contexts/ClubBrandingContext';
import {
  HistoryMilestoneRecord,
  INITIAL_2010_HISTORY_MILESTONE,
  MediaAsset,
} from '@/src/types/club';
import { fetchPublishedHistoryMilestones } from '@/src/services/contentService';
import { ClubCrest } from '@/src/components/common/ClubCrest';
import { LightboxModal } from '@/src/components/common/LightboxModal';
import { ManagedImage } from '@/src/components/common/ManagedImage';
import { PageMeta } from '@/src/components/common/PageMeta';
import { PublicPageHero } from '@/src/components/common/PublicPageHero';
import { SectionHeader } from '@/src/components/common/SectionHeader';

export default function HistoryPage() {
  const { mediaMap, publishedMedia } = useClubBranding();
  const [milestones, setMilestones] = useState<HistoryMilestoneRecord[]>([
    INITIAL_2010_HISTORY_MILESTONE,
  ]);
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);

  useEffect(() => {
    let active = true;
    fetchPublishedHistoryMilestones()
      .then((list) => {
        if (active && list.length > 0) setMilestones(list);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const historicalPhotos: MediaAsset[] = publishedMedia.filter(
    (m) => m.category === 'Historical photographs',
  );

  return (
    <>
      <PageMeta
        title="Club History"
        description="Visual chronological timeline of WEMA FC starting from club establishment in 2010 in Benane Town, Garissa County."
      />

      <PublicPageHero
        kicker="Chronological Archive · Since 2010"
        title="WEMA FC History Timeline"
        description="Tracing WEMA FC from our establishment in 2010 in Benane Town through every verified milestone, squad era, and archival photograph."
      />

      {/* Chronological Timeline */}
      <section className="border-b border-slate-200 bg-white py-12 sm:py-16">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
          <SectionHeader
            kicker="2010 – Present"
            title="Verified Club Milestones"
            subtitle="Only confirmed historical milestones and archival club photographs appear in this timeline. Unverified records remain clearly marked."
          />

          <div className="relative space-y-10 border-l-2 border-[#C89B3C]/50 pl-6 sm:pl-10">
            {milestones.map((item) => {
              const photo = item.mediaId ? mediaMap[item.mediaId] : undefined;
              const isAwaiting = item.confirmationStatus === 'awaiting_confirmation';

              return (
                <article
                  key={item.id}
                  className="relative rounded-xl border border-slate-200 bg-[#F8FAFC] p-6 shadow-xs sm:p-8"
                >
                  <span
                    aria-hidden="true"
                    className="absolute top-8 -left-[33px] h-4 w-4 rounded-full border-2 border-[#0B162C] bg-[#C89B3C] sm:-left-[49px]"
                  />

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-3">
                      <ClubCrest size={26} />
                      <span className="type-stat text-3xl text-[#9A7220]">{item.year}</span>
                      <span className="font-sans text-xs font-semibold text-slate-600 uppercase">
                        {item.dateLabel}
                      </span>
                    </div>

                    <span
                      className={`inline-flex items-center gap-1.5 font-sans text-xs font-semibold ${
                        isAwaiting ? 'text-amber-700' : 'text-emerald-700'
                      }`}
                    >
                      {isAwaiting ? (
                        <>
                          <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Awaiting Confirmation</span>
                        </>
                      ) : (
                        <>
                          <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Verified Milestone</span>
                        </>
                      )}
                    </span>
                  </div>

                  <h2 className="type-card-title mt-3 uppercase text-[#0B162C]">{item.title}</h2>

                  {item.achievementSummary && (
                    <p className="mt-1 font-sans text-xs font-semibold text-[#9A7220] uppercase">
                      {item.achievementSummary}
                    </p>
                  )}

                  {photo?.url && (
                    <div className="mt-5 overflow-hidden rounded-xl border border-slate-200">
                      <ManagedImage
                        src={photo.url}
                        alt={photo.altText}
                        focalX={photo.focalX}
                        focalY={photo.focalY}
                        aspectClassName="aspect-[16/9]"
                        caption={photo.caption || photo.title}
                        photoDate={photo.photoDate}
                      />
                    </div>
                  )}

                  <p className="mt-4 font-sans text-[15px] leading-relaxed text-slate-700 sm:text-base">
                    {item.story}
                  </p>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* Historical Photographs Archive */}
      {historicalPhotos.length > 0 && (
        <section className="bg-[#F8FAFC] py-12 sm:py-16">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <SectionHeader
              kicker="Archival Gallery"
              title="Historical Club Photographs"
              subtitle="Preserved team photographs and memorable moments from WEMA FC's journey since 2010."
            />

            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {historicalPhotos.map((photo, index) => (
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

      <LightboxModal
        items={historicalPhotos}
        activeIndex={lightboxIdx}
        onClose={() => setLightboxIdx(null)}
        onChangeIndex={setLightboxIdx}
      />
    </>
  );
}
