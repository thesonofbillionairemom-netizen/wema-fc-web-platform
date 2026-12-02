import { Link } from 'react-router-dom';
import { CLUB_IDENTITY } from '@/src/types/club';
import { ClubCrest } from '@/src/components/common/ClubCrest';
import { InstallInvitation } from '@/src/components/pwa/InstallInvitation';

export function Footer() {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="border-t border-[#1E3256] bg-[#0B162C] text-slate-300">
      <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-4">
          {/* Club Identity */}
          <div className="space-y-4">
            <Link to="/" className="inline-flex items-center gap-3 text-white">
              <ClubCrest size={48} />
              <div>
                <p className="font-display text-2xl font-extrabold tracking-tight uppercase text-white">
                  {CLUB_IDENTITY.officialName}
                </p>
                <p className="font-sans text-xs font-semibold text-[#C89B3C]">
                  {CLUB_IDENTITY.secondaryIdentity}
                </p>
              </div>
            </Link>
            <p className="font-sans text-sm leading-relaxed text-slate-300">
              {CLUB_IDENTITY.primaryTagline}
            </p>
            <p className="font-sans text-xs text-slate-400 tabular-nums">
              Established {CLUB_IDENTITY.establishedYear} · {CLUB_IDENTITY.location}
            </p>
            <div className="pt-1">
              <InstallInvitation variant="compact" />
            </div>
          </div>

          {/* Club & Heritage */}
          <div className="space-y-3">
            <h2 className="font-sans text-xs font-semibold tracking-wider text-[#C89B3C] uppercase">
              Club &amp; Heritage
            </h2>
            <ul className="space-y-1 font-sans text-sm">
              <li>
                <Link
                  to="/about"
                  className="inline-flex min-h-[36px] items-center transition-colors hover:text-white"
                >
                  About WEMA FC
                </Link>
              </li>
              <li>
                <Link
                  to="/history"
                  className="inline-flex min-h-[36px] items-center transition-colors hover:text-white"
                >
                  Club History
                </Link>
              </li>
              <li>
                <Link
                  to="/trophies"
                  className="inline-flex min-h-[36px] items-center transition-colors hover:text-white"
                >
                  Trophy Cabinet
                </Link>
              </li>
              <li>
                <Link
                  to="/hall-of-fame"
                  className="inline-flex min-h-[36px] items-center transition-colors hover:text-white"
                >
                  Hall of Fame
                </Link>
              </li>
              <li>
                <Link
                  to="/management"
                  className="inline-flex min-h-[36px] items-center transition-colors hover:text-white"
                >
                  Club Management
                </Link>
              </li>
            </ul>
          </div>

          {/* Football & Media */}
          <div className="space-y-3">
            <h2 className="font-sans text-xs font-semibold tracking-wider text-[#C89B3C] uppercase">
              Football &amp; Media
            </h2>
            <ul className="space-y-1 font-sans text-sm">
              <li>
                <Link
                  to="/teams"
                  className="inline-flex min-h-[36px] items-center transition-colors hover:text-white"
                >
                  Teams &amp; Players
                </Link>
              </li>
              <li>
                <Link
                  to="/fixtures"
                  className="inline-flex min-h-[36px] items-center transition-colors hover:text-white"
                >
                  Fixtures &amp; Results
                </Link>
              </li>
              <li>
                <Link
                  to="/calendar"
                  className="inline-flex min-h-[36px] items-center transition-colors hover:text-white"
                >
                  Club Calendar (EAT)
                </Link>
              </li>
              <li>
                <Link
                  to="/seasons"
                  className="inline-flex min-h-[36px] items-center transition-colors hover:text-white"
                >
                  Seasons Archive
                </Link>
              </li>
              <li>
                <Link
                  to="/news"
                  className="inline-flex min-h-[36px] items-center transition-colors hover:text-white"
                >
                  Newsroom
                </Link>
              </li>
              <li>
                <Link
                  to="/media"
                  className="inline-flex min-h-[36px] items-center transition-colors hover:text-white"
                >
                  Media Centre
                </Link>
              </li>
            </ul>
          </div>

          {/* Community & Governance */}
          <div className="space-y-3">
            <h2 className="font-sans text-xs font-semibold tracking-wider text-[#C89B3C] uppercase">
              Community &amp; Portal
            </h2>
            <ul className="space-y-1 font-sans text-sm">
              <li>
                <Link
                  to="/community"
                  className="inline-flex min-h-[36px] items-center transition-colors hover:text-white"
                >
                  Community &amp; Supporters
                </Link>
              </li>
              <li>
                <Link
                  to="/sponsors"
                  className="inline-flex min-h-[36px] items-center transition-colors hover:text-white"
                >
                  Sponsors &amp; Partners
                </Link>
              </li>
              <li>
                <Link
                  to="/contact"
                  className="inline-flex min-h-[36px] items-center transition-colors hover:text-white"
                >
                  Contact WEMA FC
                </Link>
              </li>
              <li>
                <Link
                  to="/admin"
                  className="inline-flex min-h-[36px] items-center font-semibold text-[#C89B3C] transition-colors hover:text-white"
                >
                  Club Admin Portal
                </Link>
              </li>
            </ul>
            <p className="pt-2 font-sans text-xs leading-relaxed text-slate-400">
              Official club social channels and verified contact details will appear here once
              published in Club Settings.
            </p>
          </div>
        </div>

        <div className="mt-12 flex flex-col gap-4 border-t border-[#1E3256] pt-8 font-sans text-xs text-slate-400 sm:flex-row sm:items-center sm:justify-between">
          <p className="tabular-nums">
            © {currentYear} {CLUB_IDENTITY.officialName} ({CLUB_IDENTITY.location}). All rights
            reserved.
          </p>
          <div className="flex flex-wrap items-center gap-6">
            <Link to="/privacy" className="transition-colors hover:text-white">
              Privacy Policy
            </Link>
            <Link to="/terms" className="transition-colors hover:text-white">
              Terms &amp; Conditions
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
