import { createContext, ReactNode, useCallback, useContext, useEffect, useState } from 'react';
import { registerSW } from 'virtual:pwa-register';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export type BrowserInstallHint =
  | 'ios-safari'
  | 'ios-other'
  | 'android-chrome'
  | 'samsung-internet'
  | 'desktop-chromium'
  | 'other';

export type InstallPromptStatus = 'idle' | 'prompting' | 'accepted' | 'dismissed';

interface PWAContextValue {
  isInstallable: boolean;
  isInstalled: boolean;
  isIOS: boolean;
  browserHint: BrowserInstallHint;
  installStatus: InstallPromptStatus;
  isOnline: boolean;
  inviteDismissed: boolean;
  showGuideModal: boolean;
  needRefresh: boolean;
  triggerInstall: () => Promise<void>;
  openInstallGuide: () => void;
  closeInstallGuide: () => void;
  dismissInvitation: () => void;
  updateApp: () => Promise<void>;
  dismissUpdatePrompt: () => void;
}

const DISMISS_STORAGE_KEY = 'wema_fc_pwa_invite_dismissed_at';
const DISMISS_DURATION_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

const PWAContext = createContext<PWAContextValue | undefined>(undefined);

function detectEnvironment(): { isIOS: boolean; browserHint: BrowserInstallHint } {
  if (typeof window === 'undefined') {
    return { isIOS: false, browserHint: 'other' };
  }
  const ua = window.navigator.userAgent;
  const lower = ua.toLowerCase();
  const isIPadOS =
    window.navigator.platform === 'MacIntel' && window.navigator.maxTouchPoints > 1;
  const isIOS = /iphone|ipad|ipod/.test(lower) || isIPadOS;

  if (isIOS) {
    const isSafari =
      /safari/.test(lower) && !/crios|fxios|opios|edgios|duckduckgo/.test(lower);
    return { isIOS: true, browserHint: isSafari ? 'ios-safari' : 'ios-other' };
  }

  if (/samsungbrowser/.test(lower)) {
    return { isIOS: false, browserHint: 'samsung-internet' };
  }
  if (/android/.test(lower)) {
    return { isIOS: false, browserHint: 'android-chrome' };
  }
  if (/chrome|edg|brave|opera/.test(lower) && !/firefox/.test(lower)) {
    return { isIOS: false, browserHint: 'desktop-chromium' };
  }
  return { isIOS: false, browserHint: 'other' };
}

function readInitialDismissed(): boolean {
  try {
    const raw = window.localStorage.getItem(DISMISS_STORAGE_KEY);
    if (!raw) return false;
    const timestamp = Number(raw);
    if (!Number.isFinite(timestamp)) return false;
    return Date.now() - timestamp < DISMISS_DURATION_MS;
  } catch {
    return false;
  }
}

export function PWAProvider({ children }: { children: ReactNode }) {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [installStatus, setInstallStatus] = useState<InstallPromptStatus>('idle');
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );
  const [inviteDismissed, setInviteDismissed] = useState(false);
  const [showGuideModal, setShowGuideModal] = useState(false);
  const [needRefresh, setNeedRefresh] = useState(false);
  const [updateSWFn, setUpdateSWFn] = useState<((reloadPage?: boolean) => Promise<void>) | null>(
    null,
  );
  const [{ isIOS, browserHint }, setEnv] = useState<{
    isIOS: boolean;
    browserHint: BrowserInstallHint;
  }>({ isIOS: false, browserHint: 'other' });

  useEffect(() => {
    setEnv(detectEnvironment());
    setInviteDismissed(readInitialDismissed());

    const checkStandalone = () => {
      const standaloneMatch = window.matchMedia('(display-mode: standalone)').matches;
      const iosStandalone =
        (window.navigator as unknown as { standalone?: boolean }).standalone === true;
      setIsInstalled(standaloneMatch || iosStandalone);
    };

    checkStandalone();

    const displayMedia = window.matchMedia('(display-mode: standalone)');
    const handleDisplayChange = () => checkStandalone();
    displayMedia.addEventListener?.('change', handleDisplayChange);

    const handleBeforeInstallPrompt = (event: Event) => {
      event.preventDefault();
      setDeferredPrompt(event as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
      setInstallStatus('accepted');
      setShowGuideModal(false);
    };

    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      displayMedia.removeEventListener?.('change', handleDisplayChange);
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Register VitePWA service worker in production; clean up any stale dev workers in development
  useEffect(() => {
    if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
      return;
    }
    if (!import.meta.env.PROD) {
      void navigator.serviceWorker
        .getRegistrations()
        .then((regs) => Promise.all(regs.map((reg) => reg.unregister())))
        .catch(() => undefined);
      return;
    }
    try {
      const updateServiceWorker = registerSW({
        immediate: true,
        onNeedRefresh() {
          setNeedRefresh(true);
        },
        onRegisterError(error) {
          console.warn('WEMA FC service worker registration skipped:', error);
        },
      });
      setUpdateSWFn(() => updateServiceWorker);
    } catch (err) {
      console.warn('Service worker unavailable in current browser context:', err);
    }
  }, []);

  const triggerInstall = useCallback(async () => {
    if (isInstalled) return;

    if (deferredPrompt) {
      try {
        setInstallStatus('prompting');
        await deferredPrompt.prompt();
        const { outcome } = await deferredPrompt.userChoice;
        if (outcome === 'accepted') {
          setInstallStatus('accepted');
          setIsInstalled(true);
          setDeferredPrompt(null);
        } else {
          setInstallStatus('dismissed');
        }
      } catch {
        setInstallStatus('idle');
        setShowGuideModal(true);
      }
      return;
    }

    setShowGuideModal(true);
  }, [deferredPrompt, isInstalled]);

  const openInstallGuide = useCallback(() => setShowGuideModal(true), []);
  const closeInstallGuide = useCallback(() => setShowGuideModal(false), []);

  const dismissInvitation = useCallback(() => {
    setInviteDismissed(true);
    try {
      window.localStorage.setItem(DISMISS_STORAGE_KEY, String(Date.now()));
    } catch {
      // Ignore storage errors in private browsing
    }
  }, []);

  const updateApp = useCallback(async () => {
    if (updateSWFn) {
      await updateSWFn(true);
    } else {
      window.location.reload();
    }
    setNeedRefresh(false);
  }, [updateSWFn]);

  const dismissUpdatePrompt = useCallback(() => setNeedRefresh(false), []);

  return (
    <PWAContext.Provider
      value={{
        isInstallable: Boolean(deferredPrompt),
        isInstalled,
        isIOS,
        browserHint,
        installStatus,
        isOnline,
        inviteDismissed,
        showGuideModal,
        needRefresh,
        triggerInstall,
        openInstallGuide,
        closeInstallGuide,
        dismissInvitation,
        updateApp,
        dismissUpdatePrompt,
      }}
    >
      {children}
    </PWAContext.Provider>
  );
}

export function usePWA() {
  const ctx = useContext(PWAContext);
  if (!ctx) {
    throw new Error('usePWA must be used within a PWAProvider');
  }
  return ctx;
}
