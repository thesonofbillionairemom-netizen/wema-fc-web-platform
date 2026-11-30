import { RefreshCw, WifiOff, X } from 'lucide-react';
import { usePWA } from '@/src/contexts/PWAContext';

export function ConnectivityStatus() {
  const { isOnline, needRefresh, updateApp, dismissUpdatePrompt } = usePWA();

  if (isOnline && !needRefresh) {
    return null;
  }

  return (
    <div className="pointer-events-none fixed bottom-3 left-3 right-3 z-40 flex flex-col items-center gap-2 sm:left-auto sm:right-4 sm:items-end">
      {!isOnline && (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-auto flex max-w-md items-center gap-2.5 rounded-lg border border-[#C89B3C]/50 bg-[#0B162C] px-3.5 py-2.5 text-xs font-medium text-white shadow-lg"
        >
          <WifiOff className="h-4 w-4 shrink-0 text-[#C89B3C]" aria-hidden="true" />
          <span>
            Offline Mode — Viewing cached club content. Live updates and Admin tools require a
            connection.
          </span>
        </div>
      )}

      {needRefresh && (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-auto flex max-w-md items-center gap-3 rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-xs text-[#0B162C] shadow-lg"
        >
          <span className="font-medium">A newer version of WEMA FC is ready.</span>
          <button
            type="button"
            onClick={() => void updateApp()}
            className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-md bg-[#0B162C] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#132240]"
          >
            <RefreshCw className="h-3.5 w-3.5 text-[#C89B3C]" aria-hidden="true" />
            <span>Update</span>
          </button>
          <button
            type="button"
            onClick={dismissUpdatePrompt}
            aria-label="Dismiss update notification"
            className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-[#0B162C]"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
