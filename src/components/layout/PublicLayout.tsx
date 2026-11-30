import { ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Eye, Megaphone, X } from 'lucide-react';
import { useClubBranding } from '@/src/contexts/ClubBrandingContext';
import { Navbar } from '@/src/components/layout/Navbar';
import { Footer } from '@/src/components/layout/Footer';
import { InstallGuideModal } from '@/src/components/pwa/InstallGuideModal';
import { ConnectivityStatus } from '@/src/components/pwa/ConnectivityStatus';

interface PublicLayoutProps {
  children: ReactNode;
}

function sanitizeInternalRoute(path?: string): string {
  if (!path) return '/news';
  const trimmed = path.trim();
  if (trimmed.startsWith('/')) return trimmed;
  return '/news';
}

export function PublicLayout({ children }: PublicLayoutProps) {
  const { pathname } = useLocation();
  const { settings, isPreviewingDraft, exitDraftPreview } = useClubBranding();
  const banner = settings.announcementBanner;

  return (
    <div className="flex min-h-screen flex-col bg-white text-slate-900">
      {isPreviewingDraft && (
        <div
          role="status"
          className="border-b border-[#C89B3C]/40 bg-[#C89B3C] px-4 py-2 text-[#0B162C]"
        >
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 font-sans text-xs font-bold sm:text-sm">
              <Eye className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                DRAFT PREVIEW MODE — Viewing unpublished interface &amp; layout changes (visible
                only to signed-in admins).
              </span>
            </div>
            <div className="flex items-center gap-2">
              <Link
                to="/admin"
                className="rounded-md bg-[#0B162C] px-3 py-1 font-sans text-xs font-semibold text-white hover:bg-[#132240]"
              >
                Return to Admin Studio
              </Link>
              <button
                type="button"
                onClick={exitDraftPreview}
                className="inline-flex items-center gap-1 rounded-md border border-[#0B162C]/30 bg-white/80 px-2.5 py-1 font-sans text-xs font-semibold text-[#0B162C] hover:bg-white"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Exit Preview</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {banner?.enabled && banner.text.trim().length > 0 && (
        <div className="border-b border-[#1E3256] bg-[#0B162C] px-4 py-2 text-white">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-center gap-2 text-center font-sans text-xs sm:text-sm">
            <Megaphone className="h-3.5 w-3.5 shrink-0 text-[#C89B3C]" aria-hidden="true" />
            <span className="text-slate-100">{banner.text}</span>
            {banner.linkLabel?.trim() && (
              <Link
                to={sanitizeInternalRoute(banner.linkTo)}
                className="font-semibold text-[#C89B3C] underline underline-offset-4 hover:text-white"
              >
                {banner.linkLabel}
              </Link>
            )}
          </div>
        </div>
      )}

      <Navbar />
      <main id="main-content" className="flex-1">
        <div key={pathname} className="animate-page-enter">
          {children}
        </div>
      </main>
      <Footer />
      <InstallGuideModal />
      <ConnectivityStatus />
    </div>
  );
}
