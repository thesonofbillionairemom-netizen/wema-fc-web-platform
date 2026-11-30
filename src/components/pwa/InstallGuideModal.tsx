import { useEffect } from 'react';
import { PlusSquare, Share, Smartphone, X } from 'lucide-react';
import { usePWA } from '@/src/contexts/PWAContext';
import { ClubCrest } from '@/src/components/common/ClubCrest';

export function InstallGuideModal() {
  const { showGuideModal, closeInstallGuide, isIOS, browserHint } = usePWA();

  useEffect(() => {
    if (!showGuideModal) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') closeInstallGuide();
    }
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [showGuideModal, closeInstallGuide]);

  if (!showGuideModal) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#0B162C]/75 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="wema-install-guide-title"
      onClick={closeInstallGuide}
    >
      <div
        className="animate-modal-enter pb-safe w-full max-w-md rounded-t-2xl border border-slate-200 bg-white p-6 shadow-2xl sm:rounded-xl sm:p-7"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
          <div className="flex items-center gap-3">
            <ClubCrest size={42} />
            <div>
              <p className="font-sans text-xs font-semibold tracking-wider text-[#9A7220] uppercase">
                {isIOS ? 'iPhone & iPad Guide' : 'Browser Installation Guide'}
              </p>
              <h3
                id="wema-install-guide-title"
                className="font-display text-2xl font-bold tracking-tight text-[#0B162C]"
              >
                INSTALL WEMA FC
              </h3>
            </div>
          </div>

          <button
            type="button"
            onClick={closeInstallGuide}
            aria-label="Close installation guide"
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition-colors hover:bg-slate-50 hover:text-[#0B162C]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {isIOS ? (
          <div className="mt-5 space-y-4 text-sm text-slate-700">
            {browserHint === 'ios-other' && (
              <div className="rounded-lg border border-amber-200 bg-amber-50 p-3.5 text-xs leading-relaxed text-amber-900">
                iPhone and iPad Home Screen installation works through Apple Safari. Please open
                this WEMA FC page in <strong>Safari</strong> first if you do not see{' '}
                <strong>Add to Home Screen</strong>.
              </div>
            )}

            <ol className="space-y-3">
              <li className="flex items-start gap-3">
                <span className="type-stat flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-[#0B162C] text-sm text-[#C89B3C]">
                  1
                </span>
                <p className="pt-0.5 leading-relaxed">
                  Open the <strong>WEMA FC</strong> website in <strong>Safari</strong>.
                </p>
              </li>
              <li className="flex items-start gap-3">
                <span className="type-stat flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-[#0B162C] text-sm text-[#C89B3C]">
                  2
                </span>
                <p className="pt-0.5 leading-relaxed">
                  Tap the{' '}
                  <span className="inline-flex items-center gap-1 font-semibold text-[#0B162C]">
                    <Share className="h-4 w-4 text-[#9A7220]" aria-hidden="true" />
                    Share
                  </span>{' '}
                  icon in the Safari toolbar.
                </p>
              </li>
              <li className="flex items-start gap-3">
                <span className="type-stat flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-[#0B162C] text-sm text-[#C89B3C]">
                  3
                </span>
                <p className="pt-0.5 leading-relaxed">
                  Scroll down and select{' '}
                  <span className="inline-flex items-center gap-1 font-semibold text-[#0B162C]">
                    <PlusSquare className="h-4 w-4 text-[#9A7220]" aria-hidden="true" />
                    Add to Home Screen
                  </span>
                  .
                </p>
              </li>
              <li className="flex items-start gap-3">
                <span className="type-stat flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-[#0B162C] text-sm text-[#C89B3C]">
                  4
                </span>
                <p className="pt-0.5 leading-relaxed">
                  Confirm <strong>Add</strong> in the top-right corner to place the WEMA FC icon on
                  your Home Screen.
                </p>
              </li>
            </ol>
          </div>
        ) : (
          <div className="mt-5 space-y-4 text-sm text-slate-700">
            <div className="flex items-start gap-3 rounded-lg border border-slate-200 bg-[#F8FAFC] p-3.5">
              <Smartphone className="mt-0.5 h-5 w-5 shrink-0 text-[#9A7220]" aria-hidden="true" />
              <p className="text-xs leading-relaxed text-slate-600">
                Your browser did not present an automatic install prompt in this view. You can still
                add WEMA FC manually in seconds:
              </p>
            </div>

            {browserHint === 'samsung-internet' ? (
              <ol className="space-y-2.5 text-sm leading-relaxed">
                <li>
                  <strong>1.</strong> Tap the <strong>Menu</strong> button (three lines) in Samsung
                  Internet.
                </li>
                <li>
                  <strong>2.</strong> Select <strong>Add page to</strong> and choose{' '}
                  <strong>Home screen</strong>.
                </li>
                <li>
                  <strong>3.</strong> Confirm <strong>Add</strong> to install the WEMA FC shortcut.
                </li>
              </ol>
            ) : browserHint === 'android-chrome' ? (
              <ol className="space-y-2.5 text-sm leading-relaxed">
                <li>
                  <strong>1.</strong> Tap the browser menu (<strong>⋮</strong>) in the top-right
                  corner of Chrome.
                </li>
                <li>
                  <strong>2.</strong> Tap <strong>Install app</strong> or{' '}
                  <strong>Add to Home screen</strong>.
                </li>
                <li>
                  <strong>3.</strong> Confirm <strong>Install</strong> to launch WEMA FC as an app.
                </li>
              </ol>
            ) : (
              <ol className="space-y-2.5 text-sm leading-relaxed">
                <li>
                  <strong>1.</strong> In Chrome or Edge on desktop, look for the{' '}
                  <strong>Install WEMA FC</strong> icon on the right side of the address bar, or
                  open the browser menu (<strong>⋮</strong> / <strong>···</strong>).
                </li>
                <li>
                  <strong>2.</strong> Choose <strong>Install WEMA FC</strong> (or{' '}
                  <strong>Apps → Install this site as an app</strong>).
                </li>
                <li>
                  <strong>3.</strong> If viewing inside an embedded preview, open the site directly in
                  your browser tab for full install support.
                </li>
              </ol>
            )}
          </div>
        )}

        <div className="mt-6 flex justify-end border-t border-slate-200 pt-4">
          <button
            type="button"
            onClick={closeInstallGuide}
            className="min-h-[44px] w-full rounded-lg bg-[#0B162C] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#132240] sm:w-auto"
          >
            Got It
          </button>
        </div>
      </div>
    </div>
  );
}
