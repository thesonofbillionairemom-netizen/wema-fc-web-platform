import { useEffect } from 'react';
import { Calendar, ChevronLeft, ChevronRight, ShieldCheck, X } from 'lucide-react';
import { MediaAsset } from '@/src/types/club';

interface LightboxModalProps {
  items: MediaAsset[];
  activeIndex: number | null;
  onClose: () => void;
  onChangeIndex?: (nextIndex: number) => void;
}

export function LightboxModal({
  items,
  activeIndex,
  onClose,
  onChangeIndex,
}: LightboxModalProps) {
  const isOpen = activeIndex !== null && activeIndex >= 0 && activeIndex < items.length;
  const activeItem = isOpen ? items[activeIndex!] : null;

  useEffect(() => {
    if (!isOpen || activeIndex === null) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        onClose();
      } else if (event.key === 'ArrowRight' && onChangeIndex && items.length > 1) {
        onChangeIndex((activeIndex! + 1) % items.length);
      } else if (event.key === 'ArrowLeft' && onChangeIndex && items.length > 1) {
        onChangeIndex((activeIndex! - 1 + items.length) % items.length);
      }
    }
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, activeIndex, items.length, onClose, onChangeIndex]);

  if (!activeItem) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-[#060D1B]/95 text-white backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="lightbox-title"
      onClick={onClose}
    >
      {/* Top Bar */}
      <div
        className="flex items-center justify-between gap-4 border-b border-[#1E3256] px-4 py-3 sm:px-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="min-w-0">
          <p className="font-sans text-xs font-semibold tracking-wider text-[#C89B3C] uppercase">
            {activeItem.category}
            {items.length > 1 && ` · ${(activeIndex ?? 0) + 1} of ${items.length}`}
          </p>
          <h2 id="lightbox-title" className="type-card-title truncate uppercase text-white">
            {activeItem.title}
          </h2>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close photograph viewer"
          className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-lg border border-[#1E3256] bg-[#0B162C] text-white transition-colors hover:border-[#C89B3C] hover:text-[#C89B3C]"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      {/* Main Image Frame */}
      <div
        className="relative flex flex-1 items-center justify-center overflow-hidden p-4 sm:p-8"
        onClick={(e) => e.stopPropagation()}
      >
        {items.length > 1 && onChangeIndex && (
          <button
            type="button"
            onClick={() => onChangeIndex((activeIndex! - 1 + items.length) % items.length)}
            aria-label="Previous photograph"
            className="absolute left-3 z-10 inline-flex min-h-[46px] min-w-[46px] items-center justify-center rounded-full border border-white/20 bg-[#0B162C]/85 text-white transition-colors hover:border-[#C89B3C] hover:text-[#C89B3C] sm:left-6"
          >
            <ChevronLeft className="h-5 w-5" aria-hidden="true" />
          </button>
        )}

        <img
          src={activeItem.url}
          alt={activeItem.altText || activeItem.title}
          referrerPolicy="no-referrer"
          className="max-h-[70dvh] w-auto max-w-full rounded-lg object-contain shadow-2xl"
        />

        {items.length > 1 && onChangeIndex && (
          <button
            type="button"
            onClick={() => onChangeIndex((activeIndex! + 1) % items.length)}
            aria-label="Next photograph"
            className="absolute right-3 z-10 inline-flex min-h-[46px] min-w-[46px] items-center justify-center rounded-full border border-white/20 bg-[#0B162C]/85 text-white transition-colors hover:border-[#C89B3C] hover:text-[#C89B3C] sm:right-6"
          >
            <ChevronRight className="h-5 w-5" aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Metadata & Caption Footer */}
      <div
        className="border-t border-[#1E3256] bg-[#0B162C] px-4 py-4 sm:px-8"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto flex max-w-5xl flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <p className="font-sans text-sm font-medium text-white">
              {activeItem.caption || activeItem.altText}
            </p>
            {activeItem.description && (
              <p className="font-sans text-xs leading-relaxed text-slate-300">
                {activeItem.description}
              </p>
            )}
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-4 font-sans text-xs text-slate-300">
            {activeItem.photoDate && (
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="h-3.5 w-3.5 text-[#C89B3C]" aria-hidden="true" />
                <span>{activeItem.photoDate}</span>
              </span>
            )}
            <span className="inline-flex items-center gap-1.5 text-[#C89B3C]">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              <span>WEMA FC Official Archive</span>
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
