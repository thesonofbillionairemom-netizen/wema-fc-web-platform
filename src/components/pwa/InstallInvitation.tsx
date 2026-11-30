import { CheckCircle2, Download, HelpCircle, Smartphone, X } from 'lucide-react';
import { usePWA } from '@/src/contexts/PWAContext';
import { ClubCrest } from '@/src/components/common/ClubCrest';

interface InstallInvitationProps {
  variant?: 'section' | 'compact';
  onActionComplete?: () => void;
}

export function InstallInvitation({
  variant = 'section',
  onActionComplete,
}: InstallInvitationProps) {
  const {
    isInstalled,
    isInstallable,
    isIOS,
    installStatus,
    inviteDismissed,
    triggerInstall,
    openInstallGuide,
    dismissInvitation,
  } = usePWA();

  // Never show installation invitations when already running in standalone installed mode
  if (isInstalled) {
    return null;
  }

  if (variant === 'compact') {
    return (
      <button
        type="button"
        onClick={() => {
          void triggerInstall();
          onActionComplete?.();
        }}
        disabled={installStatus === 'prompting'}
        className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg border border-[#C89B3C]/60 bg-[#0B162C] px-4 py-2.5 text-sm font-semibold whitespace-nowrap text-white transition-colors duration-150 hover:bg-[#132240] active:scale-[0.99] disabled:opacity-60"
      >
        <Download className="h-4 w-4 text-[#C89B3C]" aria-hidden="true" />
        <span>
          {installStatus === 'prompting'
            ? 'Opening Prompt...'
            : isIOS && !isInstallable
              ? 'INSTALL WEMA FC (iPhone Guide)'
              : 'INSTALL WEMA FC'}
        </span>
      </button>
    );
  }

  // Respect visitor dismissal on the main homepage invitation banner
  if (inviteDismissed) {
    return null;
  }

  return (
    <section
      aria-label="Install WEMA FC App"
      className="border-b border-[#1E3256] bg-[#0B162C] py-12 text-white sm:py-16"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="relative overflow-hidden rounded-xl border border-[#C89B3C]/35 bg-[#132240] p-6 sm:p-10">
          <button
            type="button"
            onClick={dismissInvitation}
            aria-label="Dismiss installation invitation"
            className="absolute right-3 top-3 inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-slate-300 transition-colors hover:bg-[#0B162C] hover:text-white sm:right-4 sm:top-4"
          >
            <X className="h-4 w-4" />
          </button>

          <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between lg:gap-10">
            <div className="flex items-start gap-4 pr-10 sm:items-center sm:pr-0">
              <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl border border-[#C89B3C]/40 bg-[#0B162C] p-1 sm:h-[72px] sm:w-[72px]">
                <ClubCrest size={54} />
              </div>

              <div className="space-y-1.5">
                <p className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-wider text-[#C89B3C] uppercase">
                  <Smartphone className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Official Club App Experience</span>
                </p>
                <h2 className="type-section-title uppercase tracking-tight text-white">
                  TAKE WEMA FC WITH YOU.
                </h2>
                <p className="max-w-2xl text-sm leading-relaxed text-slate-200 sm:text-base">
                  Install the official WEMA FC app and stay connected with the club wherever you go.
                </p>
              </div>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row sm:items-center lg:shrink-0">
              <button
                type="button"
                onClick={() => void triggerInstall()}
                disabled={installStatus === 'prompting'}
                className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-lg bg-[#C89B3C] px-6 py-3 text-sm font-bold tracking-wide whitespace-nowrap text-[#0B162C] transition-colors duration-150 hover:bg-[#B0862E] active:scale-[0.98] disabled:opacity-60"
              >
                <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{installStatus === 'prompting' ? 'OPENING INSTALLER...' : 'INSTALL WEMA FC'}</span>
              </button>

              {!isInstallable && (
                <button
                  type="button"
                  onClick={openInstallGuide}
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-[#2B4470] bg-[#0B162C] px-4 py-2.5 font-sans text-sm font-semibold whitespace-nowrap text-slate-200 transition-colors hover:border-[#C89B3C] hover:text-white"
                >
                  <HelpCircle className="h-4 w-4 text-[#C89B3C]" aria-hidden="true" />
                  <span>{isIOS ? 'iPhone Steps' : 'How to Install'}</span>
                </button>
              )}
            </div>
          </div>

          {installStatus === 'accepted' && (
            <p className="mt-4 inline-flex items-center gap-2 text-xs font-medium text-emerald-300">
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              <span>WEMA FC has been added to your device.</span>
            </p>
          )}
          {installStatus === 'dismissed' && (
            <p className="mt-4 text-xs text-slate-300">
              Installation cancelled. You can install WEMA FC anytime from the footer or menu.
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
