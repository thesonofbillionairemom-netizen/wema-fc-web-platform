import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ShieldAlert, ShieldCheck, X } from 'lucide-react';
import { MediaAsset, OFFICIAL_SECOND_TROPHY_MEDIA, TrophyRecord } from '@/src/types/club';
import { ClubCrest } from '@/src/components/common/ClubCrest';
import { ManagedImage } from '@/src/components/common/ManagedImage';

interface TrophyDetailModalProps {
  trophy: TrophyRecord | null;
  media?: MediaAsset | null;
  onClose: () => void;
  showCabinetLink?: boolean;
}

export function TrophyDetailModal({
  trophy,
  media,
  onClose,
  showCabinetLink = false,
}: TrophyDetailModalProps) {
  useEffect(() => {
    if (!trophy) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose();
    }
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [trophy, onClose]);

  if (!trophy) return null;

  const isAwaiting = trophy.confirmationStatus === 'awaiting_confirmation';
  const resolvedMedia =
    media ?? (trophy.id === 'trophy-2026-02' && !trophy.mediaId ? OFFICIAL_SECOND_TROPHY_MEDIA : null);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#0B162C]/70 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="trophy-modal-title"
      onClick={onClose}
    >
      <div
        className="animate-modal-enter pb-safe max-h-[90dvh] w-full max-w-xl overflow-y-auto rounded-t-2xl border border-slate-200 bg-white shadow-xl sm:rounded-xl"
        onClick={(event) => event.stopPropagation()}
      >
        {resolvedMedia?.url && (
          <ManagedImage
            src={resolvedMedia.url}
            alt={resolvedMedia.altText || trophy.title}
            focalX={resolvedMedia.focalX}
            focalY={resolvedMedia.focalY}
            aspectClassName={resolvedMedia.cropAspect === '3:4' ? 'aspect-[4/3]' : 'aspect-[16/9]'}
            objectFit={resolvedMedia.cropAspect === '3:4' ? 'contain' : 'cover'}
            caption={resolvedMedia.caption}
            photoDate={resolvedMedia.photoDate}
          />
        )}

        <div className="p-6 sm:p-8">
          <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
            <div className="flex items-center gap-3.5">
              <ClubCrest size={38} />
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <p className="type-stat text-sm font-semibold text-[#9A7220]">
                    SEASON {trophy.seasonYear}
                  </p>
                  <span
                    className={`inline-flex items-center gap-1 font-sans text-xs font-semibold ${
                      isAwaiting ? 'text-amber-700' : 'text-emerald-700'
                    }`}
                  >
                    {isAwaiting ? (
                      <>
                        <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Awaiting Official Confirmation</span>
                      </>
                    ) : (
                      <>
                        <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Verified Archive Record</span>
                      </>
                    )}
                  </span>
                </div>
                <h3
                  id="trophy-modal-title"
                  className="type-card-title mt-1 uppercase tracking-tight text-[#0B162C]"
                >
                  {trophy.title}
                </h3>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close trophy details"
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition-colors hover:bg-slate-50 hover:text-[#0B162C]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-5 space-y-4 font-sans text-sm text-slate-700">
            <div>
              <p className="text-xs font-semibold text-slate-500">Competition</p>
              <p className="mt-1 font-medium text-[#0B162C]">{trophy.competitionName}</p>
            </div>
            <div>
              <p className="text-xs font-semibold text-slate-500">Achievement</p>
              <p className="mt-1">{trophy.achievement}</p>
            </div>
            <div>
              <p className="text-xs font-semibold text-slate-500">Description</p>
              <p className="mt-1 leading-relaxed text-slate-600">{trophy.description}</p>
            </div>
            <div>
              <p className="text-xs font-semibold text-slate-500">Historical Context</p>
              <p className="mt-1 leading-relaxed text-slate-600">{trophy.historicalContext}</p>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-end gap-3 border-t border-slate-200 pt-4">
            {showCabinetLink && (
              <Link
                to="/trophies"
                onClick={onClose}
                className="inline-flex min-h-[44px] items-center rounded-lg border border-slate-300 px-4 py-2 font-sans text-sm font-semibold text-[#0B162C] transition-colors hover:border-[#0B162C]"
              >
                Open Trophy Cabinet
              </Link>
            )}
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] rounded-lg bg-[#0B162C] px-5 py-2 font-sans text-sm font-semibold text-white transition-colors hover:bg-[#132240]"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
