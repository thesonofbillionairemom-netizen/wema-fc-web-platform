import { useEffect, useState } from 'react';
import { Award, ShieldAlert, ShieldCheck, User } from 'lucide-react';
import { useClubBranding } from '@/src/contexts/ClubBrandingContext';
import { HallOfFameEntry, MediaAsset } from '@/src/types/club';
import { fetchPublishedHallOfFame } from '@/src/services/contentService';
import { ClubCrest } from '@/src/components/common/ClubCrest';
import { LightboxModal } from '@/src/components/common/LightboxModal';
import { ManagedImage } from '@/src/components/common/ManagedImage';
import { PageMeta } from '@/src/components/common/PageMeta';
import { PublicPageHero } from '@/src/components/common/PublicPageHero';
import { SectionHeader } from '@/src/components/common/SectionHeader';
import { StatusNotice } from '@/src/components/common/StatusNotice';

export default function HallOfFamePage() {
  const { mediaMap } = useClubBranding();
  const [entries, setEntries] = useState<HallOfFameEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [lightboxItems, setLightboxItems] = useState<MediaAsset[]>([]);
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);

  useEffect(() => {
    let active = true;
    fetchPublishedHallOfFame()
      .then((list) => {
        if (active) setEntries(list);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <>
      <PageMeta
        title="Hall of Fame & Club Legends"
        description="Honouring the former WEMA FC players, coaches, and historical contributors who shaped our club since 2010."
      />

      <PublicPageHero
        kicker="Club Legends · Est. 2010"
        title="Hall of Fame"
        description="A permanent tribute to the former players, coaches, and pivotal figures whose dedication and service built WEMA FC."
      />

      <section className="bg-white py-12 sm:py-16">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <SectionHeader
            kicker="Legends Archive"
            title="Honoured Figures of WEMA FC"
            subtitle="Only verified individuals contributed by club historians and administrators are inducted into the Hall of Fame."
          />

          {loading ? (
            <p className="font-sans text-sm text-slate-600">Loading Hall of Fame records...</p>
          ) : entries.length === 0 ? (
            <StatusNotice
              title="Hall of Fame Inductees Pending Confirmation"
              description="WEMA FC never invents former player biographies or legends. Verified portraits, years associated, highlights, and archival photographs will appear here as club records are confirmed."
              actionLabel="Submit Historical Records"
              actionTo="/contact"
            />
          ) : (
            <div className="grid gap-8 md:grid-cols-2">
              {entries.map((entry) => {
                const portrait = entry.mediaId ? mediaMap[entry.mediaId] : undefined;
                const gallery = (entry.galleryMediaIds || [])
                  .map((id) => mediaMap[id])
                  .filter(Boolean) as MediaAsset[];
                const allPhotos = [...(portrait ? [portrait] : []), ...gallery];
                const isAwaiting = entry.confirmationStatus === 'awaiting_confirmation';

                return (
                  <article
                    key={entry.id}
                    className="overflow-hidden rounded-2xl border border-slate-200 bg-[#F8FAFC] shadow-xs"
                  >
                    {portrait?.url ? (
                      <ManagedImage
                        src={portrait.url}
                        alt={portrait.altText || entry.fullName}
                        focalX={portrait.focalX}
                        focalY={portrait.focalY}
                        aspectClassName="aspect-[16/10]"
                        onExpand={() => {
                          setLightboxItems(allPhotos);
                          setLightboxIdx(0);
                        }}
                      />
                    ) : (
                      <div className="flex aspect-[16/10] items-center justify-center bg-[#0B162C] text-[#C89B3C]">
                        <User className="h-14 w-14 opacity-50" aria-hidden="true" />
                      </div>
                    )}

                    <div className="space-y-4 p-6 sm:p-8">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-2 font-sans text-xs font-semibold text-[#9A7220] uppercase">
                          <ClubCrest size={22} />
                          <Award className="h-4 w-4" aria-hidden="true" />
                          <span>{entry.yearsAssociated}</span>
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 font-sans text-xs font-semibold ${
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
                              <span>Verified Legend</span>
                            </>
                          )}
                        </span>
                      </div>

                      <div>
                        <h2 className="type-card-title uppercase text-[#0B162C]">
                          {entry.fullName}
                        </h2>
                        <p className="font-sans text-sm font-medium text-slate-600">
                          {entry.roleOrPosition}
                        </p>
                      </div>

                      {entry.careerHighlights && (
                        <div>
                          <p className="font-sans text-xs font-semibold text-slate-500 uppercase">
                            Career Highlights
                          </p>
                          <p className="mt-1 font-sans text-sm leading-relaxed text-slate-700">
                            {entry.careerHighlights}
                          </p>
                        </div>
                      )}

                      {entry.contributions && (
                        <div>
                          <p className="font-sans text-xs font-semibold text-slate-500 uppercase">
                            Contributions to WEMA FC
                          </p>
                          <p className="mt-1 font-sans text-sm leading-relaxed text-slate-700">
                            {entry.contributions}
                          </p>
                        </div>
                      )}

                      {gallery.length > 0 && (
                        <div className="flex gap-2 pt-2">
                          {gallery.map((g, gIdx) => (
                            <button
                              key={g.id}
                              type="button"
                              onClick={() => {
                                setLightboxItems(allPhotos);
                                setLightboxIdx((portrait ? 1 : 0) + gIdx);
                              }}
                              className="h-14 w-16 overflow-hidden rounded-lg border border-slate-300 hover:border-[#C89B3C]"
                            >
                              <img
                                src={g.url}
                                alt={g.altText}
                                referrerPolicy="no-referrer"
                                className="h-full w-full object-cover"
                              />
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </section>

      <LightboxModal
        items={lightboxItems}
        activeIndex={lightboxIdx}
        onClose={() => setLightboxIdx(null)}
        onChangeIndex={setLightboxIdx}
      />
    </>
  );
}
