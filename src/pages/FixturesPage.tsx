import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Calendar, MapPin, ShieldAlert, Star, X } from 'lucide-react';
import { useClubBranding } from '@/src/contexts/ClubBrandingContext';
import {
  FixtureRecord,
  LineupRecord,
  MatchStatus,
  PlayerRecord,
  SeasonArchiveRecord,
} from '@/src/types/club';
import {
  fetchPublishedFixtures,
  fetchPublishedLineups,
  fetchPublishedPlayers,
  fetchPublishedSeasonArchives,
} from '@/src/services/contentService';
import { formatDisplayDate } from '@/src/services/firestoreUtils';
import { formatKickoffTimeEAT } from '@/src/utils/matchTime';
import { ClubCrest } from '@/src/components/common/ClubCrest';
import { LightboxModal } from '@/src/components/common/LightboxModal';
import { ManagedImage } from '@/src/components/common/ManagedImage';
import { PageMeta } from '@/src/components/common/PageMeta';
import { PublicPageHero } from '@/src/components/common/PublicPageHero';
import { SectionHeader } from '@/src/components/common/SectionHeader';
import { StatusNotice } from '@/src/components/common/StatusNotice';
import { LineupPitch } from '@/src/components/football/LineupPitch';

const MATCH_FILTERS: ('all' | MatchStatus)[] = ['all', 'scheduled', 'completed', 'postponed'];

const STATE_LABELS: Record<MatchStatus, string> = {
  scheduled: 'Upcoming Fixture',
  completed: 'Full-Time Result',
  postponed: 'Postponed',
  cancelled: 'Cancelled',
};

export function FixturesPage() {
  const { mediaMap, publishedMedia } = useClubBranding();
  const [fixtures, setFixtures] = useState<FixtureRecord[]>([]);
  const [lineups, setLineups] = useState<LineupRecord[]>([]);
  const [players, setPlayers] = useState<PlayerRecord[]>([]);
  const [filter, setFilter] = useState<'all' | MatchStatus>('all');
  const [selectedMatch, setSelectedMatch] = useState<FixtureRecord | null>(null);
  const [matchGalleryIndex, setMatchGalleryIndex] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetchPublishedFixtures().catch(() => []),
      fetchPublishedLineups().catch(() => []),
      fetchPublishedPlayers().catch(() => []),
    ]).then(([f, l, p]) => {
      if (!active) return;
      setFixtures(f);
      setLineups(l);
      setPlayers(p);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  const filtered = useMemo(() => {
    if (filter === 'all') return fixtures;
    return fixtures.filter((f) => f.matchState === filter);
  }, [fixtures, filter]);

  const lineupMap = useMemo(() => {
    const map: Record<string, LineupRecord> = {};
    for (const lu of lineups) map[lu.id] = lu;
    return map;
  }, [lineups]);

  const playerMap = useMemo(() => {
    const map: Record<string, PlayerRecord> = {};
    for (const p of players) map[p.id] = p;
    return map;
  }, [players]);

  const matchdayPhotos = publishedMedia.filter(
    (m) => m.category === 'Matches and matchday photographs' || m.category === 'Fixtures and competitions',
  );

  return (
    <>
      <PageMeta
        title="Fixtures & Results"
        description="Upcoming WEMA FC fixtures, verified full-time match results, matchday photography, and starting XI lineups."
      />

      <PublicPageHero
        kicker="Match Centre"
        title="Fixtures & Results"
        description="Verified WEMA FC schedules, official scores, match reports, and starting lineups. Match outcomes are never invented."
      />

      <section className="border-b border-slate-200 bg-white py-12 sm:py-16">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="mb-8 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              {MATCH_FILTERS.map((state) => (
                <button
                  key={state}
                  type="button"
                  onClick={() => setFilter(state)}
                  className={`min-h-[42px] rounded-lg px-4 py-2 font-sans text-xs font-semibold uppercase sm:text-sm ${
                    filter === state
                      ? 'bg-[#0B162C] text-white'
                      : 'border border-slate-300 bg-white text-slate-700 hover:border-[#0B162C]'
                  }`}
                >
                  {state === 'all' ? 'All Matches' : STATE_LABELS[state]}
                </button>
              ))}
            </div>
            <Link
              to="/calendar"
              className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-[#C89B3C] bg-[#0B162C] px-4 py-2 font-sans text-xs font-semibold text-white hover:bg-[#132240]"
            >
              <Calendar className="h-4 w-4 text-[#C89B3C]" aria-hidden="true" />
              <span>View Club Calendar (EAT)</span>
            </Link>
          </div>

          {loading ? (
            <p className="font-sans text-sm text-slate-600">Loading match centre...</p>
          ) : filtered.length === 0 ? (
            <StatusNotice
              title="Awaiting Verified Match Records"
              description="No matches in this view have been published yet. Verified fixture dates, opponents, venues, scores, and matchday photography appear here once confirmed by club officials."
            />
          ) : (
            <div className="grid gap-6 md:grid-cols-2">
              {filtered.map((match) => {
                const photo = match.mediaId ? mediaMap[match.mediaId] : undefined;
                return (
                  <article
                    key={match.id}
                    className="flex flex-col justify-between overflow-hidden rounded-xl border border-slate-200 bg-[#F8FAFC]"
                  >
                    <div>
                      {photo?.url && (
                        <ManagedImage
                          src={photo.url}
                          alt={photo.altText || `WEMA FC vs ${match.opponent}`}
                          focalX={photo.focalX}
                          focalY={photo.focalY}
                          aspectClassName="aspect-[16/9]"
                        />
                      )}
                      <div className="space-y-3 p-6">
                        <div className="flex flex-wrap items-center justify-between gap-2 font-sans text-xs">
                          <span className="font-semibold text-[#9A7220] uppercase">
                            {match.competitionName}
                            {match.matchType ? ` · ${match.matchType}` : ''}
                          </span>
                          <span className="rounded-full bg-[#0B162C] px-2.5 py-0.5 font-semibold text-white">
                            {STATE_LABELS[match.matchState]}
                          </span>
                        </div>

                        <div className="flex items-center justify-between gap-4">
                          <div className="flex min-w-0 items-center gap-3">
                            <ClubCrest size={28} />
                            <h2 className="type-card-title uppercase text-[#0B162C]">
                              {match.isHome
                                ? `WEMA FC vs ${match.opponent}`
                                : `${match.opponent} vs WEMA FC`}
                            </h2>
                          </div>
                          {match.matchState === 'completed' && match.wemaScore !== undefined && (
                            <span className="type-stat shrink-0 rounded-lg bg-[#0B162C] px-3 py-1 text-xl text-[#C89B3C] tabular-nums">
                              {match.isHome
                                ? `${match.wemaScore} – ${match.opponentScore ?? 0}`
                                : `${match.opponentScore ?? 0} – ${match.wemaScore}`}
                            </span>
                          )}
                        </div>

                        <div className="flex flex-wrap gap-4 font-sans text-xs text-slate-600">
                          <span className="inline-flex items-center gap-1.5">
                            <Calendar className="h-3.5 w-3.5 text-[#9A7220]" />
                            <span>
                              {formatDisplayDate(match.matchDate)}
                              {(() => {
                                const kickoff = formatKickoffTimeEAT(match.matchDate);
                                return kickoff ? ` · ${kickoff}` : '';
                              })()}
                            </span>
                          </span>
                          <span className="inline-flex items-center gap-1.5">
                            <MapPin className="h-3.5 w-3.5 text-[#9A7220]" />
                            <span>{match.venue}</span>
                          </span>
                          {match.manOfTheMatch && (
                            <span className="inline-flex items-center gap-1 font-semibold text-[#0B162C]">
                              <Star className="h-3.5 w-3.5 text-[#C89B3C]" aria-hidden="true" />
                              <span>MOTM: {match.manOfTheMatch}</span>
                            </span>
                          )}
                        </div>

                        {match.matchReport && (
                          <p className="line-clamp-2 font-sans text-sm text-slate-600">
                            {match.matchReport}
                          </p>
                        )}
                      </div>
                    </div>

                    {(match.matchReport ||
                      match.lineupId ||
                      (match.galleryMediaIds && match.galleryMediaIds.length > 0)) && (
                      <div className="border-t border-slate-200 bg-white px-6 py-3">
                        <button
                          type="button"
                          onClick={() => {
                            setMatchGalleryIndex(null);
                            setSelectedMatch(match);
                          }}
                          className="min-h-[40px] font-sans text-sm font-semibold text-[#0B162C] underline decoration-[#C89B3C] decoration-2 underline-offset-4 hover:text-[#9A7220]"
                        >
                          Open Match Report, Photos &amp; Lineup
                        </button>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {matchdayPhotos.length > 0 && (
        <section className="bg-[#F8FAFC] py-12 sm:py-16">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <SectionHeader
              kicker="Matchday Photography"
              title="On the Pitch"
              subtitle="Authentic matchday action and training photography."
            />
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {matchdayPhotos.map((photo) => (
                <div
                  key={photo.id}
                  className="overflow-hidden rounded-xl border border-slate-200 bg-white"
                >
                  <ManagedImage
                    src={photo.url}
                    alt={photo.altText}
                    focalX={photo.focalX}
                    focalY={photo.focalY}
                    cropAspect={photo.cropAspect}
                    caption={photo.caption || photo.title}
                    photoDate={photo.photoDate}
                  />
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {selectedMatch && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-[#0B162C]/70 p-0 backdrop-blur-xs sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setSelectedMatch(null)}
        >
          <div
            className="max-h-[90dvh] w-full max-w-3xl overflow-y-auto rounded-t-2xl border border-slate-200 bg-white p-6 shadow-xl sm:rounded-xl sm:p-8"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
              <div className="flex items-center gap-3">
                <ClubCrest size={34} />
                <div>
                  <p className="font-sans text-xs font-semibold text-[#9A7220] uppercase">
                    {selectedMatch.competitionName} · {formatDisplayDate(selectedMatch.matchDate)}
                    {(() => {
                      const kickoff = formatKickoffTimeEAT(selectedMatch.matchDate);
                      return kickoff ? ` · ${kickoff}` : '';
                    })()}
                  </p>
                  <h3 className="type-card-title mt-1 uppercase text-[#0B162C]">
                    {selectedMatch.isHome
                      ? `WEMA FC vs ${selectedMatch.opponent}`
                      : `${selectedMatch.opponent} vs WEMA FC`}
                  </h3>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedMatch(null)}
                className="rounded-lg border border-slate-200 p-2 text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {selectedMatch.manOfTheMatch && (
              <p className="mt-3 inline-flex items-center gap-2 rounded-lg border border-[#C89B3C]/40 bg-amber-50/70 px-3 py-1.5 font-sans text-xs font-bold text-[#0B162C]">
                <Star className="h-3.5 w-3.5 text-[#C89B3C]" aria-hidden="true" />
                <span>Man of the Match: {selectedMatch.manOfTheMatch}</span>
              </p>
            )}

            {selectedMatch.matchReport ? (
              <p className="mt-4 font-sans text-sm leading-relaxed whitespace-pre-line text-slate-700">
                {selectedMatch.matchReport}
              </p>
            ) : (
              <p className="mt-4 inline-flex items-center gap-2 font-sans text-sm text-amber-700">
                <ShieldAlert className="h-4 w-4" />
                <span>Match report awaiting confirmation.</span>
              </p>
            )}

            {selectedMatch.lineupId && lineupMap[selectedMatch.lineupId] && (
              <div className="mt-6">
                <LineupPitch
                  lineup={lineupMap[selectedMatch.lineupId]}
                  mediaMap={mediaMap}
                  playerMap={playerMap}
                />
              </div>
            )}

            {(() => {
              const galleryAssets = (selectedMatch.galleryMediaIds || [])
                .map((id) => mediaMap[id])
                .filter((item): item is NonNullable<typeof item> => Boolean(item?.url));
              if (galleryAssets.length === 0) return null;
              return (
                <div className="mt-6 border-t border-slate-200 pt-6">
                  <p className="font-sans text-xs font-semibold tracking-wider text-[#9A7220] uppercase">
                    Match Photos &amp; Highlights ({galleryAssets.length})
                  </p>
                  <div className="mt-3 grid gap-3 sm:grid-cols-2 md:grid-cols-3">
                    {galleryAssets.map((photo, idx) => (
                      <button
                        key={photo.id}
                        type="button"
                        onClick={() => setMatchGalleryIndex(idx)}
                        className="group overflow-hidden rounded-lg border border-slate-200 bg-[#F8FAFC] text-left transition-colors hover:border-[#C89B3C]"
                      >
                        <ManagedImage
                          src={photo.url}
                          alt={photo.altText || photo.title}
                          focalX={photo.focalX}
                          focalY={photo.focalY}
                          aspectClassName="aspect-4/3"
                        />
                        {photo.title && (
                          <p className="truncate px-2.5 py-2 font-sans text-xs font-semibold text-[#0B162C] group-hover:text-[#9A7220]">
                            {photo.title}
                          </p>
                        )}
                      </button>
                    ))}
                  </div>
                </div>
              );
            })()}
          </div>
        </div>
      )}

      {selectedMatch && (
        <LightboxModal
          items={(selectedMatch.galleryMediaIds || [])
            .map((id) => mediaMap[id])
            .filter((item): item is NonNullable<typeof item> => Boolean(item?.url))}
          activeIndex={matchGalleryIndex}
          onClose={() => setMatchGalleryIndex(null)}
          onChangeIndex={setMatchGalleryIndex}
        />
      )}
    </>
  );
}

export function SeasonsPage() {
  const { mediaMap } = useClubBranding();
  const [fixtures, setFixtures] = useState<FixtureRecord[]>([]);
  const [seasonArchives, setSeasonArchives] = useState<SeasonArchiveRecord[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetchPublishedFixtures().catch(() => []),
      fetchPublishedSeasonArchives().catch(() => []),
    ]).then(([fList, archiveList]) => {
      if (!active) return;
      setFixtures(fList);
      setSeasonArchives(archiveList);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  const seasons = useMemo(() => {
    const grouped: Record<string, FixtureRecord[]> = {};
    for (const f of fixtures) {
      const year = f.seasonYear || f.matchDate.slice(0, 4) || '2026';
      if (!grouped[year]) grouped[year] = [];
      grouped[year].push(f);
    }
    return Object.entries(grouped).sort((a, b) => b[0].localeCompare(a[0]));
  }, [fixtures]);

  return (
    <>
      <PageMeta
        title="Seasons Archive"
        description="Verified WEMA FC historical and current season records organized chronologically since 2010."
      />

      <PublicPageHero
        kicker="Historical Archive · Since 2010"
        title="Seasons Archive"
        description="Chronological record of WEMA FC seasons since our founding in 2010, capturing coaches, captains, standings, competitions, and verified match outcomes."
      />

      <section className="bg-white py-12 sm:py-16">
        <div className="mx-auto max-w-6xl space-y-10 px-4 sm:px-6 lg:px-8">
          {loading ? (
            <p className="font-sans text-sm text-slate-600">Loading seasons archive...</p>
          ) : seasonArchives.length === 0 && seasons.length === 0 ? (
            <StatusNotice
              title="Season Records Pending Publication"
              description="Season archives from 2010 onwards populate automatically as verified season summaries and match records are published."
              actionLabel="View History Timeline"
              actionTo="/history"
            />
          ) : (
            <>
              {seasonArchives.length > 0 && (
                <div className="space-y-6">
                  <SectionHeader
                    kicker="2010–Present Campaign Records"
                    title="Official Club Season Archives"
                    subtitle="Verified leadership, standings, statistics, and historical summaries documented by WEMA FC historians."
                  />
                  {seasonArchives.map((arch) => {
                    const cover = arch.mediaId ? mediaMap[arch.mediaId] : undefined;
                    return (
                      <article
                        key={arch.id}
                        className="overflow-hidden rounded-xl border border-slate-200 bg-[#F8FAFC]"
                      >
                        {cover?.url && (
                          <ManagedImage
                            src={cover.url}
                            alt={cover.altText || `WEMA FC Season ${arch.seasonYear}`}
                            focalX={cover.focalX}
                            focalY={cover.focalY}
                            aspectClassName="aspect-[16/7]"
                          />
                        )}
                        <div className="space-y-4 p-6 sm:p-8">
                          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
                            <div>
                              <p className="type-stat text-3xl text-[#9A7220]">{arch.seasonYear}</p>
                              <h2 className="type-card-title uppercase text-[#0B162C]">
                                WEMA FC Season {arch.seasonYear}
                                {arch.finalStanding ? ` · ${arch.finalStanding}` : ''}
                              </h2>
                            </div>
                            <div className="flex flex-wrap gap-4 font-sans text-xs text-slate-600">
                              {arch.headCoach && (
                                <span>
                                  Coach: <strong className="text-[#0B162C]">{arch.headCoach}</strong>
                                </span>
                              )}
                              {arch.captain && (
                                <span>
                                  Captain: <strong className="text-[#0B162C]">{arch.captain}</strong>
                                </span>
                              )}
                            </div>
                          </div>

                          {arch.matchesPlayed !== undefined && (
                            <div className="grid grid-cols-3 gap-2 rounded-lg border border-slate-200 bg-white p-3 text-center sm:grid-cols-6">
                              <div>
                                <p className="type-stat text-xl text-[#0B162C]">{arch.matchesPlayed}</p>
                                <p className="font-sans text-[10px] text-slate-500 uppercase">Played</p>
                              </div>
                              <div>
                                <p className="type-stat text-xl text-emerald-700">{arch.wins ?? 0}</p>
                                <p className="font-sans text-[10px] text-slate-500 uppercase">Wins</p>
                              </div>
                              <div>
                                <p className="type-stat text-xl text-slate-700">{arch.draws ?? 0}</p>
                                <p className="font-sans text-[10px] text-slate-500 uppercase">Draws</p>
                              </div>
                              <div>
                                <p className="type-stat text-xl text-red-700">{arch.losses ?? 0}</p>
                                <p className="font-sans text-[10px] text-slate-500 uppercase">Losses</p>
                              </div>
                              <div>
                                <p className="type-stat text-xl text-[#0B162C]">{arch.goalsFor ?? 0}</p>
                                <p className="font-sans text-[10px] text-slate-500 uppercase">GF</p>
                              </div>
                              <div>
                                <p className="type-stat text-xl text-[#0B162C]">{arch.goalsAgainst ?? 0}</p>
                                <p className="font-sans text-[10px] text-slate-500 uppercase">GA</p>
                              </div>
                            </div>
                          )}

                          <p className="font-sans text-sm leading-relaxed text-slate-700">
                            {arch.highlightsSummary}
                          </p>
                          {arch.competitionsSummary && (
                            <p className="font-sans text-xs text-slate-600">
                              <strong>Competitions:</strong> {arch.competitionsSummary}
                            </p>
                          )}
                          {arch.notablePlayers && (
                            <p className="font-sans text-xs text-slate-600">
                              <strong>Notable Squad Contributors:</strong> {arch.notablePlayers}
                            </p>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}

              {seasons.length > 0 && (
                <div className="space-y-6">
                  <SectionHeader
                    kicker="Match Results By Season"
                    title="Recorded Match Campaigns"
                    subtitle="Chronological fixtures and verified results grouped by campaign year."
                  />
                  {seasons.map(([year, list]) => {
                    const completed = list.filter((m) => m.matchState === 'completed');
                    const wins = completed.filter(
                      (m) => (m.wemaScore ?? 0) > (m.opponentScore ?? 0),
                    ).length;
                    return (
                      <div
                        key={year}
                        className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-6 sm:p-8"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
                          <div>
                            <p className="type-stat text-3xl text-[#9A7220]">{year}</p>
                            <h2 className="type-card-title uppercase text-[#0B162C]">
                              Season {year} Verified Matches
                            </h2>
                          </div>
                          <div className="flex gap-6 font-sans text-xs text-slate-600">
                            <span>
                              Matches Recorded: <strong className="text-[#0B162C]">{list.length}</strong>
                            </span>
                            <span>
                              Wins: <strong className="text-[#0B162C]">{wins}</strong>
                            </span>
                          </div>
                        </div>
                        <div className="mt-4 grid gap-3 sm:grid-cols-2">
                          {list.map((m) => (
                            <div
                              key={m.id}
                              className="flex items-center gap-3 rounded-lg border border-slate-200 bg-white p-3 font-sans text-sm"
                            >
                              <ClubCrest size={24} />
                              <div>
                                <p className="font-semibold text-[#0B162C]">
                                  WEMA FC vs {m.opponent}{' '}
                                  {m.matchState === 'completed' && m.wemaScore !== undefined
                                    ? `(${m.wemaScore} – ${m.opponentScore ?? 0})`
                                    : ''}
                                </p>
                                <p className="text-xs text-slate-500">
                                  {m.competitionName} · {formatDisplayDate(m.matchDate)}
                                </p>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </div>
      </section>
    </>
  );
}

export default FixturesPage;
