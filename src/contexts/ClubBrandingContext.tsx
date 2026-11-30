import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { ClubSettingsRecord, MediaAsset } from '@/src/types/club';
import { DEFAULT_CLUB_SETTINGS, fetchClubSettings } from '@/src/services/clubSettingsService';
import { fetchPublishedMedia } from '@/src/services/mediaService';
import { useAuth } from '@/src/contexts/AuthContext';

const PREVIEW_STORAGE_KEY = 'wema_fc_draft_preview';

interface ClubBrandingContextValue {
  settings: ClubSettingsRecord;
  publishedMedia: MediaAsset[];
  mediaMap: Record<string, MediaAsset>;
  heroMedia: MediaAsset | null;
  logoMedia: MediaAsset | null;
  activeLogoUrl: string;
  loading: boolean;
  isPreviewingDraft: boolean;
  refreshBranding: () => Promise<void>;
  enterDraftPreview: () => void;
  exitDraftPreview: () => void;
}

const ClubBrandingContext = createContext<ClubBrandingContextValue | undefined>(undefined);

function detectInitialPreviewFlag(): boolean {
  if (typeof window === 'undefined') return false;
  const params = new URLSearchParams(window.location.search);
  const queryVal = params.get('previewDraft');
  if (queryVal === '1') {
    window.sessionStorage.setItem(PREVIEW_STORAGE_KEY, '1');
    return true;
  }
  if (queryVal === '0') {
    window.sessionStorage.removeItem(PREVIEW_STORAGE_KEY);
    return false;
  }
  return window.sessionStorage.getItem(PREVIEW_STORAGE_KEY) === '1';
}

export function ClubBrandingProvider({ children }: { children: ReactNode }) {
  const { isAuthorized } = useAuth();
  const [settings, setSettings] = useState<ClubSettingsRecord>(DEFAULT_CLUB_SETTINGS);
  const [publishedMedia, setPublishedMedia] = useState<MediaAsset[]>([]);
  const [loading, setLoading] = useState(true);
  const [previewRequested, setPreviewRequested] = useState<boolean>(detectInitialPreviewFlag);

  const isPreviewingDraft = isAuthorized && previewRequested;

  const refreshBranding = useCallback(async () => {
    try {
      const target = isPreviewingDraft ? 'draft' : 'main';
      const [loadedSettings, loadedMedia] = await Promise.all([
        fetchClubSettings(target).catch(() => DEFAULT_CLUB_SETTINGS),
        fetchPublishedMedia().catch(() => []),
      ]);
      setSettings(loadedSettings);
      setPublishedMedia(loadedMedia);
    } finally {
      setLoading(false);
    }
  }, [isPreviewingDraft]);

  useEffect(() => {
    void refreshBranding();
  }, [refreshBranding]);

  const enterDraftPreview = useCallback(() => {
    if (typeof window !== 'undefined') {
      window.sessionStorage.setItem(PREVIEW_STORAGE_KEY, '1');
    }
    setPreviewRequested(true);
  }, []);

  const exitDraftPreview = useCallback(() => {
    if (typeof window !== 'undefined') {
      window.sessionStorage.removeItem(PREVIEW_STORAGE_KEY);
      const url = new URL(window.location.href);
      if (url.searchParams.has('previewDraft')) {
        url.searchParams.delete('previewDraft');
        window.history.replaceState({}, '', url.pathname + url.search);
      }
    }
    setPreviewRequested(false);
  }, []);

  const mediaMap = useMemo(() => {
    const map: Record<string, MediaAsset> = {};
    for (const item of publishedMedia) {
      map[item.id] = item;
    }
    return map;
  }, [publishedMedia]);

  const heroMedia = useMemo(() => {
    if (settings.heroMediaId && mediaMap[settings.heroMediaId]) {
      return mediaMap[settings.heroMediaId];
    }
    return publishedMedia.find((m) => m.category === 'Homepage hero') || null;
  }, [settings.heroMediaId, mediaMap, publishedMedia]);

  const logoMedia = useMemo(() => {
    if (settings.logoMediaId && mediaMap[settings.logoMediaId]) {
      return mediaMap[settings.logoMediaId];
    }
    return publishedMedia.find((m) => m.category === 'Club identity and logo') || null;
  }, [settings.logoMediaId, mediaMap, publishedMedia]);

  const activeLogoUrl = logoMedia?.url || '/wema-fc-crest-transparent.png';

  // Keep browser favicons, Apple touch icon, and OpenGraph icon synced whenever the official logo is updated
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const isDefaultOfficial =
      !logoMedia?.url ||
      logoMedia.url === '/wema-fc-crest-transparent.png' ||
      logoMedia.url === '/assets/aistudio/WEMA_FC_Crest_with_EST_2010_25855b53.png';

    const iconLinks = document.querySelectorAll<HTMLLinkElement>('link[rel="icon"]');
    iconLinks.forEach((link) => {
      if (isDefaultOfficial) {
        if (link.sizes.value === '32x32') link.href = '/favicon-32x32.png';
        else if (link.sizes.value === '192x192') link.href = '/pwa-192x192.png';
        else link.href = '/favicon.ico';
      } else {
        link.href = activeLogoUrl;
      }
    });

    const appleLink = document.querySelector<HTMLLinkElement>('link[rel="apple-touch-icon"]');
    if (appleLink) {
      appleLink.href = isDefaultOfficial ? '/apple-touch-icon.png' : activeLogoUrl;
    }
  }, [activeLogoUrl, logoMedia?.url]);

  return (
    <ClubBrandingContext.Provider
      value={{
        settings,
        publishedMedia,
        mediaMap,
        heroMedia,
        logoMedia,
        activeLogoUrl,
        loading,
        isPreviewingDraft,
        refreshBranding,
        enterDraftPreview,
        exitDraftPreview,
      }}
    >
      {children}
    </ClubBrandingContext.Provider>
  );
}

export function useClubBranding() {
  const context = useContext(ClubBrandingContext);
  if (!context) {
    throw new Error('useClubBranding must be used within a ClubBrandingProvider');
  }
  return context;
}
