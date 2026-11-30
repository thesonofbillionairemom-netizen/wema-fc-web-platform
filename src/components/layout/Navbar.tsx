import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ChevronDown, Menu, X } from 'lucide-react';
import { PRIMARY_NAV_GROUPS } from '@/src/config/navigation';
import { CLUB_IDENTITY } from '@/src/types/club';
import { useClubBranding } from '@/src/contexts/ClubBrandingContext';
import { ClubCrest } from '@/src/components/common/ClubCrest';
import { InstallInvitation } from '@/src/components/pwa/InstallInvitation';

export function Navbar() {
  const location = useLocation();
  const { settings } = useClubBranding();
  const [openDropdown, setOpenDropdown] = useState<string | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const navRef = useRef<HTMLDivElement>(null);

  const getGroupLabel = (groupId: string, fallback: string) => {
    const custom = settings.navigationLabels?.[groupId];
    return custom && custom.trim() ? custom.trim() : fallback;
  };

  // Close menus on route change
  useEffect(() => {
    setOpenDropdown(null);
    setMobileOpen(false);
  }, [location.pathname]);

  // Lock body scroll when mobile drawer is open
  useEffect(() => {
    if (!mobileOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [mobileOpen]);

  // Close dropdown / mobile drawer on outside click or Escape key
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setOpenDropdown(null);
        setMobileOpen(false);
      }
    }
    function handleClickOutside(event: MouseEvent) {
      if (navRef.current && !navRef.current.contains(event.target as Node)) {
        setOpenDropdown(null);
      }
    }
    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  const isGroupActive = (directTo?: string, items?: { to: string }[]) => {
    if (directTo) {
      return location.pathname === directTo;
    }
    if (items) {
      return items.some((item) => location.pathname === item.to);
    }
    return false;
  };

  return (
    <header
      ref={navRef}
      className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur-md"
    >
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-3 focus:z-50 focus:rounded-md focus:bg-[#0B162C] focus:px-4 focus:py-2 focus:font-sans focus:text-sm focus:font-semibold focus:text-white"
      >
        Skip to main content
      </a>

      {/* Strict 3-zone Top Bar Contract */}
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-8 px-4 sm:px-6 lg:h-16 lg:px-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <Link
          to="/"
          className="inline-flex shrink-0 items-center gap-2.5 whitespace-nowrap text-[#0B162C]"
          aria-label="WEMA FC Home"
        >
          <ClubCrest size={36} />
          <span className="font-display text-2xl font-extrabold tracking-tight uppercase sm:text-[1.65rem]">
            {settings.officialName || CLUB_IDENTITY.officialName}
          </span>
        </Link>

        {/* Zone 2: 5 concise single-line navigation links (desktop) */}
        <nav className="hidden items-center gap-6 lg:flex" aria-label="Main navigation">
          {PRIMARY_NAV_GROUPS.map((group) => {
            const active = isGroupActive(group.to, group.items);
            const isOpen = openDropdown === group.id;
            const resolvedLabel = getGroupLabel(group.id, group.label);

            if (group.to) {
              return (
                <Link
                  key={group.id}
                  to={group.to}
                  className={`inline-flex min-h-[44px] shrink-0 items-center font-sans text-sm font-medium whitespace-nowrap transition-colors duration-150 hover:text-[#0B162C] ${
                    active
                      ? 'font-semibold text-[#0B162C] underline decoration-[#C89B3C] decoration-2 underline-offset-8'
                      : 'text-slate-600'
                  }`}
                >
                  {resolvedLabel}
                </Link>
              );
            }

            return (
              <div key={group.id} className="relative">
                <button
                  type="button"
                  aria-expanded={isOpen}
                  aria-haspopup="true"
                  onClick={() => setOpenDropdown(isOpen ? null : group.id)}
                  className={`inline-flex min-h-[44px] shrink-0 items-center gap-1 font-sans text-sm font-medium whitespace-nowrap transition-colors duration-150 hover:text-[#0B162C] ${
                    active || isOpen
                      ? 'font-semibold text-[#0B162C] underline decoration-[#C89B3C] decoration-2 underline-offset-8'
                      : 'text-slate-600'
                  }`}
                >
                  <span>{resolvedLabel}</span>
                  <ChevronDown
                    className={`h-3.5 w-3.5 transition-transform duration-150 ${
                      isOpen ? 'rotate-180 text-[#C89B3C]' : ''
                    }`}
                    aria-hidden="true"
                  />
                </button>

                {isOpen && group.items && (
                  <div
                    role="menu"
                    aria-label={`${group.label} pages`}
                    className="animate-drawer-slide absolute left-0 top-full mt-2 w-72 rounded-xl border border-slate-200 bg-white p-2 shadow-xl"
                  >
                    {group.items.map((item) => {
                      const itemActive = location.pathname === item.to;
                      return (
                        <Link
                          key={item.to}
                          to={item.to}
                          role="menuitem"
                          onClick={() => setOpenDropdown(null)}
                          className={`block rounded-lg px-3 py-2.5 transition-colors duration-150 ${
                            itemActive
                              ? 'bg-[#F8FAFC] text-[#0B162C]'
                              : 'text-slate-700 hover:bg-[#F8FAFC] hover:text-[#0B162C]'
                          }`}
                        >
                          <p className="font-sans text-sm font-semibold">{item.label}</p>
                          <p className="mt-0.5 font-sans text-xs text-slate-500">
                            {item.description}
                          </p>
                        </Link>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </nav>

        {/* Zone 3: 1 Primary CTA + Mobile Toggle */}
        <div className="flex shrink-0 items-center gap-3">
          <Link
            to="/contact"
            className="hidden min-h-[40px] shrink-0 items-center justify-center rounded-lg bg-[#0B162C] px-4 py-2 font-sans text-sm font-semibold whitespace-nowrap text-white transition-colors duration-150 hover:bg-[#132240] active:scale-[0.98] sm:inline-flex"
          >
            Contact Club
          </Link>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-slate-200 text-[#0B162C] transition-colors duration-150 hover:bg-slate-50 active:scale-[0.96] lg:hidden"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <nav
          aria-label="Mobile navigation"
          className="animate-drawer-slide pb-safe max-h-[calc(100dvh-3.5rem)] overflow-y-auto border-t border-slate-200 bg-white px-4 py-5 lg:hidden"
        >
          <div className="space-y-5">
            <Link
              to="/"
              onClick={() => setMobileOpen(false)}
              className={`flex min-h-[44px] items-center rounded-lg px-3 font-sans text-sm font-semibold transition-colors ${
                location.pathname === '/'
                  ? 'bg-[#0B162C] text-white'
                  : 'text-[#0B162C] hover:bg-[#F8FAFC]'
              }`}
            >
              Home
            </Link>

            {PRIMARY_NAV_GROUPS.map((group) => {
              const resolvedLabel = getGroupLabel(group.id, group.label);
              return (
              <div key={group.id} className="space-y-1.5">
                {group.to ? (
                  <Link
                    to={group.to}
                    onClick={() => setMobileOpen(false)}
                    className={`flex min-h-[44px] items-center rounded-lg px-3 font-sans text-sm font-semibold transition-colors ${
                      location.pathname === group.to
                        ? 'bg-[#0B162C] text-white'
                        : 'text-[#0B162C] hover:bg-[#F8FAFC]'
                    }`}
                  >
                    {resolvedLabel}
                  </Link>
                ) : (
                  <>
                    <p className="px-3 font-sans text-xs font-semibold tracking-wider text-[#9A7220] uppercase">
                      {resolvedLabel}
                    </p>
                    <div className="space-y-1 border-b border-slate-100 pb-3">
                      {group.items?.map((item) => {
                        const active = location.pathname === item.to;
                        return (
                          <Link
                            key={item.to}
                            to={item.to}
                            onClick={() => setMobileOpen(false)}
                            className={`flex min-h-[44px] items-center rounded-lg px-3 font-sans text-sm transition-colors ${
                              active
                                ? 'bg-[#0B162C] font-semibold text-white'
                                : 'font-medium text-slate-700 hover:bg-[#F8FAFC] hover:text-[#0B162C]'
                            }`}
                          >
                            {item.label}
                          </Link>
                        );
                      })}
                    </div>
                  </>
                )}
              </div>
              );
            })}

            <div className="flex flex-col gap-2.5 pt-2">
              <InstallInvitation
                variant="compact"
                onActionComplete={() => setMobileOpen(false)}
              />
              <Link
                to="/contact"
                onClick={() => setMobileOpen(false)}
                className="flex min-h-[44px] items-center justify-center rounded-lg bg-[#0B162C] px-4 py-2.5 font-sans text-sm font-semibold text-white transition-colors hover:bg-[#132240]"
              >
                Contact Club
              </Link>
              <Link
                to="/admin"
                onClick={() => setMobileOpen(false)}
                className="flex min-h-[44px] items-center justify-center rounded-lg border border-slate-300 px-4 py-2.5 font-sans text-sm font-semibold text-[#0B162C] transition-colors hover:border-[#0B162C]"
              >
                Club Admin Portal
              </Link>
            </div>
          </div>
        </nav>
      )}
    </header>
  );
}
