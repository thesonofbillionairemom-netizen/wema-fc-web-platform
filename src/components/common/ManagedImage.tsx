import { useEffect, useState } from 'react';
import { Expand, Image as ImageIcon } from 'lucide-react';
import { CropAspect } from '@/src/types/club';

interface ManagedImageProps {
  src?: string | null;
  alt: string;
  focalX?: number;
  focalY?: number;
  cropAspect?: CropAspect;
  aspectClassName?: string;
  className?: string;
  fallbackTitle?: string;
  fallbackSubtitle?: string;
  priority?: boolean;
  objectFit?: 'cover' | 'contain';
  caption?: string;
  photoDate?: string;
  onExpand?: () => void;
}

const ASPECT_CLASS_MAP: Record<CropAspect, string> = {
  '16:9': 'aspect-video',
  '4:3': 'aspect-[4/3]',
  '1:1': 'aspect-square',
  '3:4': 'aspect-[3/4]',
};

/**
 * Resilient media renderer supporting adjustable focal positioning,
 * aspect presets, full-screen lightbox expansion, and a clean styled fallback
 * container when authentic club photographs are not yet uploaded.
 */
export function ManagedImage({
  src,
  alt,
  focalX = 50,
  focalY = 50,
  cropAspect,
  aspectClassName,
  className = '',
  fallbackTitle = 'Replaceable Official Media Slot',
  fallbackSubtitle = 'Upload authentic WEMA FC photography in the Admin Media Manager',
  priority = false,
  objectFit = 'cover',
  caption,
  photoDate,
  onExpand,
}: ManagedImageProps) {
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    setHasError(false);
  }, [src]);

  const resolvedAspect =
    aspectClassName || (cropAspect ? ASPECT_CLASS_MAP[cropAspect] : 'aspect-video');

  if (!src || hasError) {
    return (
      <div
        className={`relative flex w-full flex-col items-center justify-center overflow-hidden bg-gradient-to-br from-[#0B162C] via-[#132240] to-[#0B162C] p-6 text-center text-white ${resolvedAspect} ${className}`}
        role="img"
        aria-label={alt}
      >
        <div
          className="pointer-events-none absolute inset-0 opacity-20"
          style={{
            backgroundImage:
              'radial-gradient(circle at 25% 25%, rgba(200, 155, 60, 0.35), transparent 55%), radial-gradient(circle at 80% 75%, rgba(255, 255, 255, 0.12), transparent 50%)',
          }}
        />
        <div className="relative z-10 flex max-w-md flex-col items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-lg border border-[#C89B3C]/40 bg-[#0B162C]/80 text-[#C89B3C]">
            <ImageIcon className="h-5 w-5" aria-hidden="true" />
          </div>
          <p className="type-card-title tracking-wide text-white uppercase">{fallbackTitle}</p>
          <p className="font-sans text-xs leading-relaxed text-slate-300 sm:text-sm">
            {fallbackSubtitle}
          </p>
        </div>
      </div>
    );
  }

  return (
    <figure className={`group relative w-full overflow-hidden bg-[#0B162C] ${className}`}>
      <div className={`relative w-full overflow-hidden ${resolvedAspect}`}>
        <img
          src={src}
          alt={alt}
          loading={priority ? 'eager' : 'lazy'}
          decoding={priority ? 'sync' : 'async'}
          referrerPolicy="no-referrer"
          onError={() => setHasError(true)}
          style={{ objectPosition: `${focalX}% ${focalY}%` }}
          className={`h-full w-full ${objectFit === 'contain' ? 'object-contain' : 'object-cover'} transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.02]`}
        />
        {onExpand && (
          <button
            type="button"
            onClick={onExpand}
            aria-label={`View full-screen photograph: ${alt}`}
            className="absolute top-3 right-3 inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg border border-white/25 bg-[#0B162C]/80 text-white backdrop-blur-xs transition-colors hover:border-[#C89B3C] hover:text-[#C89B3C]"
          >
            <Expand className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>
      {(caption || photoDate) && (
        <figcaption className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-white px-4 py-2.5 font-sans text-xs text-slate-600">
          <span className="line-clamp-1 font-medium text-slate-800">{caption || alt}</span>
          {photoDate && <span className="shrink-0 text-slate-500 tabular-nums">{photoDate}</span>}
        </figcaption>
      )}
    </figure>
  );
}
