import { Award, ShieldAlert } from 'lucide-react';
import { MediaAsset, OFFICIAL_SECOND_TROPHY_MEDIA, TrophyRecord } from '@/src/types/club';
import { ClubCrest } from '@/src/components/common/ClubCrest';
import { ManagedImage } from '@/src/components/common/ManagedImage';

interface TrophyCardProps {
  trophy: TrophyRecord;
  media?: MediaAsset | null;
  onSelect?: (trophy: TrophyRecord) => void;
}

export function TrophyCard({ trophy, media, onSelect }: TrophyCardProps) {
  const isAwaiting = trophy.confirmationStatus === 'awaiting_confirmation';
  const resolvedMedia =
    media ?? (trophy.id === 'trophy-2026-02' && !trophy.mediaId ? OFFICIAL_SECOND_TROPHY_MEDIA : null);

  return (
    <article className="flex flex-col justify-between overflow-hidden rounded-xl border border-slate-200 bg-white transition-[border-color,transform,box-shadow] duration-150 hover:-translate-y-0.5 hover:border-[#C89B3C]/70 hover:shadow-md">
      {resolvedMedia?.url && (
        <ManagedImage
          src={resolvedMedia.url}
          alt={resolvedMedia.altText || trophy.title}
          focalX={resolvedMedia.focalX}
          focalY={resolvedMedia.focalY}
          aspectClassName={resolvedMedia.cropAspect === '3:4' ? 'aspect-[4/3]' : 'aspect-[16/10]'}
          objectFit={resolvedMedia.cropAspect === '3:4' ? 'contain' : 'cover'}
          caption={resolvedMedia.caption}
          photoDate={resolvedMedia.photoDate}
        />
      )}

      <div className="flex flex-1 flex-col justify-between p-6">
        <div>
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-[#0B162C] text-[#C89B3C]">
                <Award className="h-5 w-5" aria-hidden="true" />
              </div>
              <ClubCrest size={28} />
            </div>
            <span className="type-stat text-lg text-[#9A7220]">{trophy.seasonYear}</span>
          </div>

          <div className="mt-5 space-y-2">
            <div className="flex flex-wrap items-center gap-2 font-sans text-xs text-slate-500">
              <span>{trophy.competitionName}</span>
              {isAwaiting && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 font-medium text-[#9A7220]">
                    <ShieldAlert className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    Awaiting Official Confirmation
                  </span>
                </>
              )}
            </div>

            <h3 className="type-card-title uppercase tracking-tight text-[#0B162C]">
              {trophy.title}
            </h3>

            <p className="font-sans text-sm font-medium text-slate-700">{trophy.achievement}</p>
            <p className="font-sans text-[15px] leading-relaxed text-slate-600 sm:text-base">
              {trophy.description}
            </p>
          </div>
        </div>

        {onSelect && (
          <div className="mt-6 border-t border-slate-100 pt-3">
            <button
              type="button"
              onClick={() => onSelect(trophy)}
              className="inline-flex min-h-[44px] items-center font-sans text-sm font-semibold text-[#0B162C] underline decoration-[#C89B3C] decoration-2 underline-offset-4 transition-colors duration-150 hover:text-[#9A7220]"
            >
              View Archive Record
            </button>
          </div>
        )}
      </div>
    </article>
  );
}
