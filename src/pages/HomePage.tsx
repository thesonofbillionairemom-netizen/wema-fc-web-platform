import { ReactNode, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Calendar, Clock, MapPin, ShieldCheck, User, Users } from 'lucide-react';
import {
  CalendarEventRecord,
  CLUB_IDENTITY,
  FixtureRecord,
  HistoryMilestoneRecord,
  INITIAL_2026_TROPHIES,
  MediaAsset,
  PlayerRecord,
  TrophyRecord,
} from '@/src/types/club';
import {
  DEFAULT_HOMEPAGE_SECTIONS,
  HomepageSectionConfig,
  HomepageSectionId,
} from '@/src/types/rbac';
import { useClubBranding } from '@/src/contexts/ClubBrandingContext';
import {
  fetchPublishedFixtures,
  fetchPublishedHistoryMilestones,
  fetchPublishedPlayers,
  fetchPublishedTrophies,
} from '@/src/services/contentService';
import { fetchPublicCalendarEvents } from '@/src/services/calendarService';
import { formatDisplayDate } from '@/src/services/firestoreUtils';
import { formatKickoffTimeEAT } from '@/src/utils/matchTime';
import {
  formatEventTimeRangeEAT,
  formatShortDayEAT,
  getCalendarCategoryMeta,
  getTodayDateKeyEAT,
} from '@/src/utils/calendarUtils';
import { ClubCrest } from '@/src/components/common/ClubCrest';
import { LightboxModal } from '@/src/components/common/LightboxModal';
import { ManagedImage } from '@/src/components/common/ManagedImage';
import { PageMeta } from '@/src/components/common/PageMeta';
import { RevealSection } from '@/src/components/common/RevealSection';
import { SectionHeader } from '@/src/components/common/SectionHeader';
import { StatusNotice } from '@/src/components/common/StatusNotice';
import { TrophyCard } from '@/src/components/common/TrophyCard';
import { TrophyDetailModal } from '@/src/components/common/TrophyDetailModal';
import { HeroSection } from '@/src/components/home/HeroSection';
import { NewsFeed } from '@/src/components/home/NewsFeed';
import { InstallInvitation } from '@/src/components/pwa/InstallInvitation';

export default function HomePage() {
  const { settings, publishedMedia, mediaMap } = useClubBranding();
  const [selectedTrophy, setSelectedTrophy] = useState<TrophyRecord | null>(null);
  const [trophies, setTrophies] = useState<TrophyRecord[]>(INITIAL_2026_TROPHIES);
  const [fixtures, setFixtures] = useState<FixtureRecord[]>([]);
  const [fixturesLoading, setFixturesLoading] = useState(true);
  const [fixturesError, setFixturesError] = useState<string | null>(null);
  const [players, setPlayers] = useState<PlayerRecord[]>([]);
  const [history, setHistory] = useState<HistoryMilestoneRecord[]>([]);
  const [calendarEvents, setCalendarEvents] = useState<CalendarEventRecord[]>([]);
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);

  const trophiesLimit = settings.featuredTrophiesLimit || 4;
  const playersLimit = settings.featuredPlayersLimit || 4;

  useEffect(() => {
    let active = true;
    setFixturesLoading(true);
    setFixturesError(null);

    Promise.all([
      fetchPublishedTrophies().catch(() => []),
      fetchPublishedFixtures()
        .then((list) => ({ ok: true as const, list }))
        .catch((err) => ({
          ok: false as const,
          error: err instanceof Error ? err.message : 'Unable to load fixtures.',
        })),
      fetchPublishedPlayers().catch(() => []),
      fetchPublishedHistoryMilestones().catch(() => []),
      fetchPublicCalendarEvents().catch(() => []),
    ]).then(([tList, fResult, pList, hList, calList]) => {
      if (!active) return;
      if (tList.length > 0) setTrophies(tList);
      if (fResult.ok) {
        setFixtures(fResult.list);
        setFixturesError(null);
      } else {
        setFixtures([]);
        setFixturesError(fResult.error);
      }
      setFixturesLoading(false);
      setPlayers(pList);
      setHistory(hList.slice(0, 2));
      setCalendarEvents(
        calList.filter((ev) => ev.status === 'published' && ev.visibility === 'public'),
      );
    });
    return () => {
      active = false;
    };
  }, []);

  const todayKeyEAT = getTodayDateKeyEAT();
  const upcomingCalendarEvents = calendarEvents
    .filter((ev) => !ev.isCancelled && ev.endDateKey >= todayKeyEAT)
    .slice(0, 4);

  const upcomingMatches = fixtures
    .filter((f) => f.matchState === 'scheduled')
    .sort((a, b) => a.matchDate.localeCompare(b.matchDate))
    .slice(0, 2);
  const completedMatches = fixtures.filter((f) => f.matchState === 'completed').slice(0, 2);
  const displayedPlayers = players.slice(0, playersLimit);

  const galleryLimit = settings.galleryLayout === 'grid-2' ? 4 : 3;
  const galleryHighlights: MediaAsset[] = publishedMedia
    .filter((m) => m.category !== 'Club identity and logo')
    .slice(0, galleryLimit);
  const communityPhotos = publishedMedia.filter((m) => m.category === 'Supporters and community');
  const sponsorPhotos = publishedMedia.filter((m) => m.category === 'Sponsors and partners');

  const orderedSections = (
    settings.homepageSections && settings.homepageSections.length > 0
      ? settings.homepageSections
      : DEFAULT_HOMEPAGE_SECTIONS
  ).filter((s) => s.visible);

  const renderSection = (sec: HomepageSectionConfig): ReactNode => {
    const id: HomepageSectionId = sec.id;
    switch (id) {
      case 'hero':
        return (
          <HeroSection
            key={id}
            fixtures={fixtures}
            fixturesLoading={fixturesLoading}
            fixturesError={fixturesError}
          />
        );

      case 'identity':
        return (
          <section key={id} className="border-b border-slate-200 bg-white py-14 sm:py-20">
            <RevealSection className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
              <SectionHeader
                kicker="Our Identity"
                title={sec.customTitle || 'Rooted in Benane Town Since 2010'}
                subtitle={
                  sec.customSubtitle ||
                  'WEMA FC stands for sporting discipline, community belonging, and long-term football development in Garissa County, Kenya.'
                }
                actionLabel="About WEMA FC"
                actionTo="/about"
              />

              <div className="grid gap-6 md:grid-cols-3 md:gap-8">
                <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-6 transition-colors duration-150 hover:border-[#C89B3C]/60">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#0B162C] text-[#C89B3C]">
                    <Calendar className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <h3 className="type-card-title mt-4 uppercase text-[#0B162C]">
                    Established {settings.establishedYear || 2010}
                  </h3>
                  <p className="mt-2 font-sans text-[15px] leading-relaxed text-slate-600 sm:text-base">
                    Over a decade of football heritage built by players, coaches, officials, and
                    loyal supporters.
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-6 transition-colors duration-150 hover:border-[#C89B3C]/60">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#0B162C] text-[#C89B3C]">
                    <MapPin className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <h3 className="type-card-title mt-4 uppercase text-[#0B162C]">
                    Benane Town, Garissa
                  </h3>
                  <p className="mt-2 font-sans text-[15px] leading-relaxed text-slate-600 sm:text-base">
                    Proudly representing Benane Town and the wider Garissa County football
                    community.
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-6 transition-colors duration-150 hover:border-[#C89B3C]/60">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#0B162C] text-[#C89B3C]">
                    <ShieldCheck className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <h3 className="type-card-title mt-4 uppercase text-[#0B162C]">
                    Verified Historical Archive
                  </h3>
                  <p className="mt-2 font-sans text-[15px] leading-relaxed text-slate-600 sm:text-base">
                    Every photograph, player record, match result, and honour published on this
                    platform is authentic and verified.
                  </p>
                </div>
              </div>
            </RevealSection>
          </section>
        );

      case 'trophies':
        return (
          <section key={id} className="border-b border-slate-200 bg-[#F8FAFC] py-14 sm:py-20">
            <RevealSection className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
              <SectionHeader
                kicker="Club Achievements"
                title={sec.customTitle || 'Honours & 2026 Trophies'}
                subtitle={
                  sec.customSubtitle ||
                  'WEMA FC holds two trophies associated with its 2026 achievements. Their official names and verified competition details are maintained directly in our club archive.'
                }
                actionLabel="Open Trophy Cabinet"
                actionTo="/trophies"
              />

              <div className="grid gap-6 md:grid-cols-2">
                {trophies.slice(0, trophiesLimit).map((trophy) => (
                  <TrophyCard
                    key={trophy.id}
                    trophy={trophy}
                    media={trophy.mediaId ? mediaMap[trophy.mediaId] : null}
                    onSelect={(item) => setSelectedTrophy(item)}
                  />
                ))}
              </div>
            </RevealSection>
          </section>
        );

      case 'news':
        return (
          <section key={id} className="border-b border-slate-200 bg-white py-14 sm:py-20">
            <RevealSection className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
              <SectionHeader
                kicker="Newsroom"
                title={sec.customTitle || 'Latest Club Announcements'}
                subtitle={
                  sec.customSubtitle ||
                  'Official statements, match reports, and community updates published by WEMA FC.'
                }
                actionLabel="Visit Newsroom"
                actionTo="/news"
              />
              <NewsFeed maxItems={6} />
            </RevealSection>
          </section>
        );

      case 'matches':
        return (
          <section key={id} className="border-b border-slate-200 bg-[#F8FAFC] py-14 sm:py-20">
            <RevealSection className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
              <SectionHeader
                kicker="Match Centre"
                title={sec.customTitle || 'Fixtures & Results'}
                subtitle={
                  sec.customSubtitle ||
                  'Verified match schedules and official full-time results across all competitions.'
                }
                actionLabel="All Fixtures & Results"
                actionTo="/fixtures"
              />

              <div className="grid gap-6 lg:grid-cols-2">
                <div className="space-y-4">
                  <h3 className="type-card-title uppercase text-[#0B162C]">Upcoming Fixtures</h3>
                  {upcomingMatches.length === 0 ? (
                    <StatusNotice
                      kicker="Match Schedule"
                      title="Awaiting Verified Fixture Schedule"
                      description="Upcoming WEMA FC fixtures are never fabricated. Official dates, opponents, and venues appear once confirmed."
                      actionLabel="View Match Centre"
                      actionTo="/fixtures"
                    />
                  ) : (
                    upcomingMatches.map((m) => {
                      const kickoff = formatKickoffTimeEAT(m.matchDate);
                      return (
                        <Link
                          key={m.id}
                          to="/fixtures"
                          className="flex items-center gap-3.5 rounded-xl border border-slate-200 bg-white p-5 transition-colors hover:border-[#C89B3C]"
                        >
                          <ClubCrest size={32} />
                          <div>
                            <p className="font-sans text-xs font-semibold text-[#9A7220] uppercase">
                              {m.competitionName}
                            </p>
                            <p className="type-card-title mt-1 uppercase text-[#0B162C]">
                              {m.isHome ? `WEMA FC vs ${m.opponent}` : `${m.opponent} vs WEMA FC`}
                            </p>
                            <p className="mt-1 font-sans text-xs text-slate-600">
                              {formatDisplayDate(m.matchDate)}
                              {kickoff ? ` · ${kickoff}` : ''} · {m.venue}
                            </p>
                          </div>
                        </Link>
                      );
                    })
                  )}
                </div>

                <div className="space-y-4">
                  <h3 className="type-card-title uppercase text-[#0B162C]">Latest Results</h3>
                  {completedMatches.length === 0 ? (
                    <StatusNotice
                      kicker="Official Scores"
                      title="Awaiting Verified Match Results"
                      description="Completed match scores and reports are displayed here once verified by club officials."
                      actionLabel="Seasons Archive"
                      actionTo="/seasons"
                    />
                  ) : (
                    completedMatches.map((m) => (
                      <Link
                        key={m.id}
                        to="/fixtures"
                        className="flex items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5 transition-colors hover:border-[#C89B3C]"
                      >
                        <div className="flex items-center gap-3.5">
                          <ClubCrest size={32} />
                          <div>
                            <p className="font-sans text-xs font-semibold text-[#9A7220] uppercase">
                              {m.competitionName} · {formatDisplayDate(m.matchDate)}
                            </p>
                            <p className="type-card-title mt-1 uppercase text-[#0B162C]">
                              {m.isHome ? `WEMA FC vs ${m.opponent}` : `${m.opponent} vs WEMA FC`}
                            </p>
                          </div>
                        </div>
                        {m.wemaScore !== undefined && (
                          <span className="type-stat rounded-lg bg-[#0B162C] px-3 py-1 text-xl text-[#C89B3C] tabular-nums">
                            {m.isHome
                              ? `${m.wemaScore} – ${m.opponentScore ?? 0}`
                              : `${m.opponentScore ?? 0} – ${m.wemaScore}`}
                          </span>
                        )}
                      </Link>
                    ))
                  )}
                </div>
              </div>
            </RevealSection>
          </section>
        );

      case 'calendar':
        return (
          <section key={id} className="border-b border-slate-200 bg-white py-14 sm:py-20">
            <RevealSection className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
              <SectionHeader
                kicker="Africa/Nairobi (EAT)"
                title={sec.customTitle || 'Official Club Calendar'}
                subtitle={
                  sec.customSubtitle ||
                  'Upcoming matches, training sessions, community activities, and official club dates in East Africa Time (EAT).'
                }
                actionLabel="Open Full Calendar"
                actionTo="/calendar"
              />

              {upcomingCalendarEvents.length === 0 ? (
                <StatusNotice
                  kicker="Official Club Schedule"
                  title="Upcoming Club Calendar Dates Pending"
                  description="Published public matches, training schedules, ceremonies, and community events appear here in East Africa Time (EAT)."
                  actionLabel="View Calendar Page"
                  actionTo="/calendar"
                />
              ) : (
                <div className="grid gap-5 md:grid-cols-2">
                  {upcomingCalendarEvents.map((ev) => {
                    const meta = getCalendarCategoryMeta(ev.category);
                    return (
                      <Link
                        key={ev.id}
                        to="/calendar"
                        className="flex flex-col justify-between rounded-xl border border-slate-200 bg-[#F8FAFC] p-5 transition-colors hover:border-[#C89B3C]"
                      >
                        <div className="space-y-2">
                          <span
                            className={`inline-block rounded border px-2 py-0.5 font-sans text-[11px] font-bold ${meta.badgeClass}`}
                          >
                            {meta.category}
                          </span>
                          <h3 className="type-card-title uppercase text-[#0B162C]">{ev.title}</h3>
                          <p className="inline-flex items-center gap-1.5 font-sans text-xs text-slate-600">
                            <Clock className="h-3.5 w-3.5 text-[#9A7220]" aria-hidden="true" />
                            <span>
                              {formatShortDayEAT(ev.startDateKey)} · {formatEventTimeRangeEAT(ev)}
                            </span>
                          </p>
                          <p className="flex items-center gap-1.5 font-sans text-xs text-slate-600">
                            <MapPin className="h-3.5 w-3.5 shrink-0 text-[#9A7220]" aria-hidden="true" />
                            <span>{ev.venue}</span>
                          </p>
                        </div>
                      </Link>
                    );
                  })}
                </div>
              )}
            </RevealSection>
          </section>
        );

      case 'spotlight':
        return (
          <section key={id} className="border-b border-slate-200 bg-white py-14 sm:py-20">
            <RevealSection className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
              <SectionHeader
                kicker="Squad Directory"
                title={sec.customTitle || 'Team Spotlight'}
                subtitle={
                  sec.customSubtitle ||
                  'Meet the players and technical staff representing WEMA FC.'
                }
                actionLabel="Explore Teams & Lineups"
                actionTo="/teams"
              />
              {displayedPlayers.length === 0 ? (
                <StatusNotice
                  title="Official Squad Profiles Pending Verification"
                  description="To protect player accuracy and privacy—especially for younger athletes—WEMA FC does not publish placeholder or invented player profiles."
                  actionLabel="View Teams & Lineups"
                  actionTo="/teams"
                />
              ) : (
                <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
                  {displayedPlayers.map((p) => {
                    const photo = p.mediaId ? mediaMap[p.mediaId] : undefined;
                    return (
                      <Link
                        key={p.id}
                        to="/teams"
                        className="overflow-hidden rounded-xl border border-slate-200 bg-[#F8FAFC] transition-colors hover:border-[#C89B3C]"
                      >
                        {photo?.url ? (
                          <ManagedImage
                            src={photo.url}
                            alt={photo.altText || p.fullName}
                            focalX={photo.focalX}
                            focalY={photo.focalY}
                            aspectClassName="aspect-square"
                          />
                        ) : (
                          <div className="flex aspect-square items-center justify-center bg-[#0B162C] text-[#C89B3C]">
                            <User className="h-10 w-10 opacity-60" aria-hidden="true" />
                          </div>
                        )}
                        <div className="p-4">
                          <p className="inline-flex items-center gap-1.5 font-sans text-xs font-semibold text-[#9A7220] uppercase">
                            <ClubCrest size={16} />
                            <span>
                              {p.position}
                              {p.squadNumber !== undefined ? ` · #${p.squadNumber}` : ''}
                            </span>
                          </p>
                          <h3 className="type-card-title mt-1 uppercase text-[#0B162C]">
                            {p.fullName}
                          </h3>
                        </div>
                      </Link>
                    );
                  })}
                </div>
              )}
            </RevealSection>
          </section>
        );

      case 'history':
        return (
          <section
            key={id}
            className="border-b border-[#1E3256] bg-[#0B162C] py-14 text-white sm:py-20"
          >
            <RevealSection className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
              <SectionHeader
                kicker="Since 2010"
                title={sec.customTitle || 'Our Journey in Motion'}
                subtitle={
                  sec.customSubtitle ||
                  'Preserving the founding milestones, seasons, and individuals who shaped WEMA FC.'
                }
                actionLabel="Explore History Timeline"
                actionTo="/history"
                tone="dark"
              />

              {history.length > 0 ? (
                <div className="grid gap-6 md:grid-cols-2 md:gap-8">
                  {history.map((item) => {
                    const photo = item.mediaId ? mediaMap[item.mediaId] : undefined;
                    return (
                      <div
                        key={item.id}
                        className="overflow-hidden rounded-xl border border-[#1E3256] bg-[#132240]"
                      >
                        {photo?.url && (
                          <ManagedImage
                            src={photo.url}
                            alt={photo.altText || item.title}
                            focalX={photo.focalX}
                            focalY={photo.focalY}
                            aspectClassName="aspect-[16/9]"
                          />
                        )}
                        <div className="p-6 sm:p-8">
                          <p className="type-stat text-2xl text-[#C89B3C]">{item.year}</p>
                          <h3 className="type-card-title mt-2 uppercase text-white">{item.title}</h3>
                          <p className="mt-3 line-clamp-3 font-sans text-[15px] leading-relaxed text-slate-300 sm:text-base">
                            {item.story}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="grid gap-6 md:grid-cols-2 md:gap-8">
                  <div className="rounded-xl border border-[#1E3256] bg-[#132240] p-6 sm:p-8">
                    <p className="type-stat text-2xl text-[#C89B3C]">2010</p>
                    <h3 className="type-card-title mt-2 uppercase text-white">
                      Club Establishment in Benane Town
                    </h3>
                    <p className="mt-3 font-sans text-[15px] leading-relaxed text-slate-300 sm:text-base">
                      WEMA FC was founded in 2010 in Benane Town, Garissa County, Kenya. Additional
                      historical milestones, contributors, and archival photographs appear
                      chronologically as verified records are added.
                    </p>
                  </div>

                  <div className="rounded-xl border border-[#1E3256] bg-[#132240] p-6 sm:p-8">
                    <p className="type-stat text-2xl text-[#C89B3C]">2026</p>
                    <h3 className="type-card-title mt-2 uppercase text-white">
                      Two 2026 Honours &amp; Digital Preservation
                    </h3>
                    <p className="mt-3 font-sans text-[15px] leading-relaxed text-slate-300 sm:text-base">
                      Building on our heritage, WEMA FC marks two 2026 trophy achievements alongside
                      the launch of this permanent digital portal to safeguard club records for
                      future generations.
                    </p>
                  </div>
                </div>
              )}
            </RevealSection>
          </section>
        );

      case 'media': {
        const gridClass =
          settings.galleryLayout === 'grid-2'
            ? 'grid gap-6 md:grid-cols-2'
            : settings.galleryLayout === 'editorial'
              ? 'grid gap-6 md:grid-cols-12'
              : 'grid gap-6 md:grid-cols-3';

        return (
          <section key={id} className="border-b border-slate-200 bg-white py-14 sm:py-20">
            <RevealSection className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
              <SectionHeader
                kicker="Media Centre"
                title={sec.customTitle || 'Club Media Highlights'}
                subtitle={
                  sec.customSubtitle ||
                  'Matchday photographs, training sessions, trophy celebrations, and archival moments.'
                }
                actionLabel="Open Media Centre"
                actionTo="/media"
              />

              {galleryHighlights.length > 0 ? (
                <div className={gridClass}>
                  {galleryHighlights.map((photo, index) => {
                    const editorialSpan =
                      settings.galleryLayout === 'editorial'
                        ? index === 0
                          ? 'md:col-span-12'
                          : 'md:col-span-6'
                        : '';
                    return (
                      <div
                        key={photo.id}
                        className={`overflow-hidden rounded-xl border border-slate-200 transition-colors duration-150 hover:border-[#C89B3C]/60 ${editorialSpan}`}
                      >
                        <ManagedImage
                          src={photo.url}
                          alt={photo.altText}
                          focalX={photo.focalX}
                          focalY={photo.focalY}
                          aspectClassName={
                            settings.galleryLayout === 'editorial' && index === 0
                              ? 'aspect-[16/9]'
                              : 'aspect-[4/3]'
                          }
                          caption={photo.caption || photo.title}
                          photoDate={photo.photoDate}
                          onExpand={() => setLightboxIdx(index)}
                        />
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="grid gap-6 md:grid-cols-3">
                  {[
                    {
                      title: 'Matchday Moments',
                      subtitle: 'Upload matchday photographs via the Admin Media Library',
                    },
                    {
                      title: 'Training Ground',
                      subtitle: 'Upload training session photography via the Admin Media Library',
                    },
                    {
                      title: '2026 Trophy Celebrations',
                      subtitle: 'Upload verified trophy photographs via the Admin Media Library',
                    },
                  ].map((slot) => (
                    <div
                      key={slot.title}
                      className="overflow-hidden rounded-xl border border-slate-200 transition-colors duration-150 hover:border-[#C89B3C]/60"
                    >
                      <ManagedImage
                        src={null}
                        alt={slot.title}
                        aspectClassName="aspect-[4/3]"
                        fallbackTitle={slot.title}
                        fallbackSubtitle={slot.subtitle}
                      />
                    </div>
                  ))}
                </div>
              )}
            </RevealSection>
          </section>
        );
      }

      case 'community':
        return (
          <section key={id} className="border-b border-slate-200 bg-[#F8FAFC] py-14 sm:py-20">
            <RevealSection className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
              <SectionHeader
                kicker="Supporters & Community"
                title={sec.customTitle || 'Heart of the Community'}
                subtitle={
                  sec.customSubtitle ||
                  'Celebrating the supporters, families, and local initiatives that stand behind WEMA FC.'
                }
                actionLabel="Community Hub"
                actionTo="/community"
              />

              {communityPhotos.length > 0 && (
                <div className="mb-6 grid gap-6 md:grid-cols-3">
                  {communityPhotos.slice(0, 3).map((photo) => (
                    <div
                      key={photo.id}
                      className="overflow-hidden rounded-xl border border-slate-200 bg-white"
                    >
                      <ManagedImage
                        src={photo.url}
                        alt={photo.altText}
                        focalX={photo.focalX}
                        focalY={photo.focalY}
                        aspectClassName="aspect-[4/3]"
                        caption={photo.caption || photo.title}
                      />
                    </div>
                  ))}
                </div>
              )}

              <div className="flex flex-col justify-between gap-6 rounded-xl border border-slate-200 bg-white p-6 sm:flex-row sm:items-center sm:p-8">
                <div className="max-w-2xl space-y-2">
                  <div className="flex items-center gap-2 font-sans text-xs font-semibold text-[#9A7220]">
                    <Users className="h-4 w-4" aria-hidden="true" />
                    <span>Benane Town &amp; Garissa County</span>
                  </div>
                  <h3 className="type-card-title uppercase text-[#0B162C]">
                    Community Stories &amp; Supporter Initiatives
                  </h3>
                  <p className="font-sans text-[15px] leading-relaxed text-slate-600 sm:text-base">
                    Supporter stories, youth engagement programmes, and community events with proper
                    consent are showcased in the Community Hub.
                  </p>
                </div>
                <Link
                  to="/community"
                  className="inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-lg bg-[#0B162C] px-5 py-2.5 font-sans text-sm font-semibold whitespace-nowrap text-white transition-colors duration-150 hover:bg-[#132240] active:scale-[0.98]"
                >
                  Explore Community
                </Link>
              </div>
            </RevealSection>
          </section>
        );

      case 'sponsors':
        return (
          <section key={id} className="border-b border-slate-200 bg-white py-14 sm:py-20">
            <RevealSection className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
              <SectionHeader
                kicker="Partnerships"
                title={sec.customTitle || 'Sponsors & Partners'}
                subtitle={
                  sec.customSubtitle ||
                  'Organizations partnering with WEMA FC to support football and community growth.'
                }
                actionLabel="View Partners"
                actionTo="/sponsors"
              />
              {sponsorPhotos.length > 0 ? (
                <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                  {sponsorPhotos.slice(0, 6).map((photo) => (
                    <div
                      key={photo.id}
                      className="overflow-hidden rounded-xl border border-slate-200 bg-[#F8FAFC]"
                    >
                      <ManagedImage
                        src={photo.url}
                        alt={photo.altText}
                        focalX={photo.focalX}
                        focalY={photo.focalY}
                        aspectClassName="aspect-[16/10]"
                        caption={photo.caption || photo.title}
                      />
                    </div>
                  ))}
                </div>
              ) : (
                <StatusNotice
                  title="Confirmed Sponsors Will Appear Here"
                  description="Only officially confirmed club sponsors and partners are displayed on the WEMA FC portal. Interested organizations can reach out through our official contact page."
                  actionLabel="Partner With WEMA FC"
                  actionTo="/contact"
                />
              )}
            </RevealSection>
          </section>
        );

      case 'install':
        return <InstallInvitation key={id} />;

      case 'cta':
        return (
          <section key={id} className="bg-[#132240] py-14 text-white sm:py-20">
            <RevealSection className="mx-auto flex max-w-4xl flex-col items-center px-4 text-center sm:px-6 lg:px-8">
              <p className="font-sans text-xs font-semibold tracking-wider text-[#C89B3C] uppercase">
                {settings.secondaryIdentity || CLUB_IDENTITY.secondaryIdentity}
              </p>
              <h2 className="type-section-title mt-3 uppercase tracking-tight text-white">
                {sec.customTitle || 'Connect With WEMA FC'}
              </h2>
              <p className="mt-4 max-w-2xl font-sans text-[15px] leading-relaxed text-slate-300 sm:text-base">
                {sec.customSubtitle ||
                  'Whether you are a supporter, former player, local partner, or community member in Benane Town and beyond, we welcome your engagement and verified club history contributions.'}
              </p>
              <div className="mt-8 flex w-full flex-col items-stretch justify-center gap-3 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center sm:gap-4">
                <Link
                  to="/contact"
                  className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-lg bg-[#C89B3C] px-6 py-3 font-sans text-sm font-semibold whitespace-nowrap text-[#0B162C] transition-all duration-150 hover:bg-[#B0862E] active:scale-[0.98]"
                >
                  <span>Contact WEMA FC</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <Link
                  to="/hall-of-fame"
                  className="inline-flex min-h-[46px] items-center justify-center rounded-lg border border-[#1E3256] bg-[#0B162C] px-6 py-3 font-sans text-sm font-semibold whitespace-nowrap text-white transition-all duration-150 hover:border-[#C89B3C] active:scale-[0.98]"
                >
                  Visit Hall of Fame
                </Link>
              </div>
            </RevealSection>
          </section>
        );
    }
  };

  return (
    <>
      <PageMeta
        title={CLUB_IDENTITY.browserTitleSuffix}
        description="The official digital home of WEMA FC — Honouring Our Past. Celebrating Our Present. Building Our Future. Established 2010 in Benane Town, Garissa County, Kenya."
      />

      {orderedSections.map((sec) => renderSection(sec))}

      <TrophyDetailModal
        trophy={selectedTrophy}
        media={selectedTrophy?.mediaId ? mediaMap[selectedTrophy.mediaId] : null}
        onClose={() => setSelectedTrophy(null)}
        showCabinetLink
      />

      <LightboxModal
        items={galleryHighlights}
        activeIndex={lightboxIdx}
        onClose={() => setLightboxIdx(null)}
        onChangeIndex={setLightboxIdx}
      />
    </>
  );
}
