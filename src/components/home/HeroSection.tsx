import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Calendar, Camera, Expand, MapPin, ShieldCheck } from 'lucide-react';
import { CLUB_IDENTITY, FixtureRecord, MediaAsset } from '@/src/types/club';
import { useClubBranding } from '@/src/contexts/ClubBrandingContext';
import { fetchPublishedFixtures } from '@/src/services/contentService';
import { ClubCrest } from '@/src/components/common/ClubCrest';
import { LightboxModal } from '@/src/components/common/LightboxModal';
import { NextMatchCountdown } from '@/src/components/home/NextMatchCountdown';

export interface HeroSectionProps {
  heroImageUrl?: string | null;
  heroImageAlt?: string;
  focalX?: number;
  focalY?: number;
  headline?: string;
  description?: string;
  fixtures?: FixtureRecord[];
  fixturesLoading?: boolean;
  fixturesError?: string | null;
}

export function HeroSection({
  heroImageUrl,
  heroImageAlt,
  focalX,
  focalY,
  headline,
  description,
  fixtures,
  fixturesLoading,
  fixturesError,
}: HeroSectionProps) {
  const { settings, heroMedia } = useClubBranding();
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [standaloneFixtures, setStandaloneFixtures] = useState<FixtureRecord[]>([]);
  const [standaloneLoading, setStandaloneLoading] = useState(fixtures === undefined);
  const [standaloneError, setStandaloneError] = useState<string | null>(null);

  useEffect(() => {
    if (fixtures !== undefined) {
      setStandaloneLoading(false);
      setStandaloneError(null);
      return;
    }
    let active = true;
    setStandaloneLoading(true);
    fetchPublishedFixtures()
      .then((list) => {
        if (!active) return;
        setStandaloneFixtures(list);
        setStandaloneError(null);
      })
      .catch((err) => {
        if (!active) return;
        setStandaloneError(err instanceof Error ? err.message : 'Unable to load fixtures.');
      })
      .finally(() => {
        if (active) setStandaloneLoading(false);
      });
    return () => {
      active = false;
    };
  }, [fixtures]);

  const resolvedFixtures = fixtures ?? standaloneFixtures;
  const resolvedFixturesLoading = fixtures !== undefined ? Boolean(fixturesLoading) : standaloneLoading;
  const resolvedFixturesError = fixtures !== undefined ? (fixturesError ?? null) : standaloneError;

  const customHeroUrl = heroImageUrl ?? heroMedia?.url ?? null;
  const usesBuiltInOfficialHero =
    !customHeroUrl ||
    customHeroUrl === CLUB_IDENTITY.officialHeroUrl ||
    customHeroUrl === CLUB_IDENTITY.officialHeroFallbackUrl ||
    customHeroUrl === CLUB_IDENTITY.officialHeroOriginalUrl;

  const resolvedHeroAlt =
    heroImageAlt ??
    heroMedia?.altText ??
    'WEMA FC squad and club members celebrating together with the club trophy';

  // Default focal framing (50% X, 34% Y) keeps standing heads, faces, neon kits, and the silver trophy framed cleanly across viewports.
  const resolvedFocalX = focalX ?? heroMedia?.focalX ?? 50;
  const resolvedFocalY = focalY ?? heroMedia?.focalY ?? 34;

  const resolvedHeadline = headline ?? settings.officialName ?? CLUB_IDENTITY.officialName;
  const resolvedDescription =
    description ??
    settings.heroDescription ??
    'The permanent digital home of WEMA FC. From our founding in 2010 in Benane Town, Garissa County, this portal preserves our history, celebrates our community, and records every verified milestone.';

  const primaryCtaLabel =
    settings.heroPrimaryCtaLabel && settings.heroPrimaryCtaLabel !== 'Explore Club Heritage'
      ? settings.heroPrimaryCtaLabel
      : 'View Fixtures';
  const secondaryCtaLabel =
    settings.heroSecondaryCtaLabel && settings.heroSecondaryCtaLabel !== 'Trophy Cabinet'
      ? settings.heroSecondaryCtaLabel
      : 'Match Highlights';

  const lightboxItem: MediaAsset = heroMedia ?? {
    id: 'official-wema-fc-hero',
    title: 'Official WEMA FC Squad & Trophy Photograph',
    category: 'Homepage hero',
    url: CLUB_IDENTITY.officialHeroUrl,
    altText: resolvedHeroAlt,
    caption: 'WEMA FC — Official Squad & Trophy Photograph',
    focalX: resolvedFocalX,
    focalY: resolvedFocalY,
    cropAspect: '4:3',
    status: 'published',
    uploadedBy: 'club-archive',
    createdAt: '',
    updatedAt: '',
  };

  const heroFacts = [
    {
      label: 'Established',
      value: String(settings.establishedYear || CLUB_IDENTITY.establishedYear),
      detail: 'Benane Town, Kenya',
    },
    { label: 'County', value: 'Garissa County', detail: 'Community Football Club' },
    { label: '2026 Honours', value: '02 Trophies', detail: 'Editable Official Records' },
    { label: 'Club Standard', value: 'Official Archive', detail: 'Authentic Records Only' },
  ];

  return (
    <section
      aria-label="WEMA FC Hero Showcase"
      className="relative isolate overflow-hidden border-b border-[#1E3256] bg-[#0B162C] text-white"
    >
      {/* Full-Bleed Official WEMA FC Team Photograph Background */}
      <div aria-hidden="true" className="absolute inset-0 -z-10 overflow-hidden bg-[#0B162C]">
        {usesBuiltInOfficialHero ? (
          <picture className="block h-full w-full">
            <source
              type="image/webp"
              srcSet="/wema-fc-hero-800.webp 800w, /wema-fc-hero-1280.webp 1280w, /wema-fc-hero-1920.webp 1920w"
              sizes="100vw"
            />
            <img
              src={CLUB_IDENTITY.officialHeroFallbackUrl}
              alt={resolvedHeroAlt}
              fetchPriority="high"
              loading="eager"
              decoding="async"
              className="h-full w-full object-cover"
              style={{ objectPosition: `${resolvedFocalX}% ${resolvedFocalY}%` }}
            />
          </picture>
        ) : (
          <img
            src={customHeroUrl}
            alt={resolvedHeroAlt}
            referrerPolicy="no-referrer"
            fetchPriority="high"
            loading="eager"
            decoding="async"
            className="h-full w-full object-cover"
            style={{ objectPosition: `${resolvedFocalX}% ${resolvedFocalY}%` }}
          />
        )}

        {/* Subtle Dark Gradient Overlays for Text & Crest Readability While Keeping Squad Visible */}
        <div className="absolute inset-0 bg-gradient-to-b from-[#0B162C]/82 via-[#0B162C]/62 to-[#0B162C]/92 sm:from-[#0B162C]/72 sm:via-[#0B162C]/45 sm:to-[#0B162C]/90" />
        <div className="absolute inset-0 bg-gradient-to-r from-[#0B162C]/92 via-[#0B162C]/68 to-[#0B162C]/22 lg:from-[#0B162C]/92 lg:via-[#0B162C]/60 lg:to-[#0B162C]/15" />
      </div>

      <div className="relative mx-auto flex min-h-[540px] max-w-6xl flex-col justify-between px-4 pt-8 pb-10 sm:min-h-[600px] sm:px-6 sm:pt-12 sm:pb-12 lg:min-h-[650px] lg:px-8 lg:pt-14 lg:pb-14">
        <div className="grid items-end gap-8 lg:grid-cols-12 lg:gap-10">
          {/* Brand Identity, Official Tagline & Primary/Secondary CTAs */}
          <div className="animate-hero-reveal flex flex-col justify-center space-y-5 lg:col-span-7">
            {/* Official Club Crest + Club Identity */}
            <div className="flex items-center gap-4">
              <div className="shrink-0">
                <ClubCrest size={68} />
              </div>
              <div className="min-w-0">
                <p className="type-stat text-sm font-bold tracking-wider text-[#C89B3C] uppercase">
                  EST. {settings.establishedYear || CLUB_IDENTITY.establishedYear}
                </p>
                <p className="mt-0.5 flex items-center gap-1.5 font-sans text-xs text-slate-200 sm:text-sm">
                  <MapPin className="h-3.5 w-3.5 shrink-0 text-[#C89B3C]" aria-hidden="true" />
                  <span className="truncate">{settings.location || CLUB_IDENTITY.location}</span>
                </p>
              </div>
            </div>

            {/* Official Brand Typography Hierarchy */}
            <div className="space-y-3">
              <p className="font-sans text-xs font-semibold tracking-wider text-[#C89B3C] uppercase">
                {settings.secondaryIdentity || CLUB_IDENTITY.secondaryIdentity}
              </p>
              <h1 className="type-hero uppercase text-white drop-shadow-sm">{resolvedHeadline}</h1>
              <p className="type-hero-tagline max-w-2xl text-slate-100 uppercase drop-shadow-xs">
                {settings.primaryTagline || CLUB_IDENTITY.primaryTagline}
              </p>
            </div>

            {/* Primary & Secondary Action Buttons Beneath Hero Tagline */}
            <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:flex-wrap sm:items-center">
              <Link
                to="/fixtures"
                className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-lg bg-[#C89B3C] px-6 py-3 font-sans text-sm font-semibold whitespace-nowrap text-[#0B162C] transition-all duration-150 hover:bg-[#D9AD4E] active:scale-[0.98]"
              >
                <Calendar className="h-4 w-4" aria-hidden="true" />
                <span>{primaryCtaLabel}</span>
              </Link>
              <Link
                to="/media"
                className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-lg border border-white/35 bg-[#0B162C]/80 px-6 py-3 font-sans text-sm font-semibold whitespace-nowrap text-white backdrop-blur-xs transition-all duration-150 hover:border-[#C89B3C] hover:bg-[#132240] active:scale-[0.98]"
              >
                <Camera className="h-4 w-4 text-[#C89B3C]" aria-hidden="true" />
                <span>{secondaryCtaLabel}</span>
              </Link>
            </div>

            <p className="max-w-xl font-sans text-[15px] leading-relaxed text-slate-200 sm:text-base">
              {resolvedDescription}
            </p>
          </div>

          {/* Next Match Countdown + Full Team Photo Inspection Control */}
          <div className="animate-hero-reveal-delayed flex flex-col items-stretch justify-end gap-3 lg:col-span-5 lg:items-end">
            <NextMatchCountdown
              fixtures={resolvedFixtures}
              loading={resolvedFixturesLoading}
              error={resolvedFixturesError}
            />
            <button
              type="button"
              onClick={() => setLightboxOpen(true)}
              className="inline-flex min-h-[40px] items-center gap-2 self-start rounded-lg border border-white/25 bg-[#0B162C]/75 px-3.5 py-2 font-sans text-xs font-medium text-slate-100 backdrop-blur-xs transition-colors hover:border-[#C89B3C] hover:bg-[#0B162C] lg:self-end"
            >
              <ShieldCheck className="h-3.5 w-3.5 text-[#C89B3C]" aria-hidden="true" />
              <span>{heroMedia?.caption || 'Official WEMA FC Squad Photograph'}</span>
              <Expand className="h-3.5 w-3.5 text-[#C89B3C]" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Full-Width Club Identity Strip */}
        <div className="mt-8 grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-[#1E3256] bg-[#1E3256]/90 backdrop-blur-xs lg:mt-10 lg:grid-cols-4">
          {heroFacts.map((fact) => (
            <div key={fact.label} className="bg-[#0B162C]/88 px-4 py-4 sm:px-6 sm:py-5">
              <p className="font-sans text-xs font-semibold text-[#C89B3C] uppercase">
                {fact.label}
              </p>
              <p className="type-stat mt-1 text-xl uppercase text-white sm:text-2xl">
                {fact.value}
              </p>
              <p className="mt-0.5 font-sans text-xs text-slate-300">{fact.detail}</p>
            </div>
          ))}
        </div>
      </div>

      <LightboxModal
        items={[lightboxItem]}
        activeIndex={lightboxOpen ? 0 : null}
        onClose={() => setLightboxOpen(false)}
      />
    </section>
  );
}
