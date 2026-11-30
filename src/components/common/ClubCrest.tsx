import { useEffect, useState } from 'react';
import { CLUB_IDENTITY } from '@/src/types/club';
import { useClubBranding } from '@/src/contexts/ClubBrandingContext';

export const OFFICIAL_CREST_URL = CLUB_IDENTITY.officialCrestUrl;
export const OFFICIAL_CREST_ORIGINAL_URL = CLUB_IDENTITY.officialCrestOriginalUrl;

interface ClubCrestProps {
  size?: number;
  className?: string;
  alt?: string;
}

/**
 * Displays the authentic official WEMA FC crest with exact proportions and colours.
 * Uses the published Media Library replacement when configured in Club Settings,
 * and always defaults cleanly to the official uploaded WEMA FC crest asset.
 */
export function ClubCrest({ size = 40, className = '', alt }: ClubCrestProps) {
  const { logoMedia } = useClubBranding();
  const [imgError, setImgError] = useState(false);

  const activeSrc = !imgError && logoMedia?.url ? logoMedia.url : OFFICIAL_CREST_URL;

  useEffect(() => {
    setImgError(false);
  }, [logoMedia?.url]);

  return (
    <img
      src={activeSrc}
      alt={alt || logoMedia?.altText || 'Official WEMA FC Crest — Est. 2010'}
      width={size}
      height={size}
      style={{ width: size, height: size }}
      referrerPolicy="no-referrer"
      onError={() => {
        if (activeSrc !== OFFICIAL_CREST_URL) {
          setImgError(true);
        }
      }}
      className={`shrink-0 select-none object-contain ${className}`}
    />
  );
}
