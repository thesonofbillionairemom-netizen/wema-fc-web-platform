import { useEffect, useMemo, useState } from 'react';
import { ShieldAlert, ShieldCheck, User, X } from 'lucide-react';
import { useClubBranding } from '@/src/contexts/ClubBrandingContext';
import { CoachStaffRecord, LineupRecord, PlayerPosition, PlayerRecord } from '@/src/types/club';
import {
  fetchPublishedCoaches,
  fetchPublishedLineups,
  fetchPublishedPlayers,
} from '@/src/services/contentService';
import { ClubCrest } from '@/src/components/common/ClubCrest';
import { ManagedImage } from '@/src/components/common/ManagedImage';
import { PageMeta } from '@/src/components/common/PageMeta';
import { PublicPageHero } from '@/src/components/common/PublicPageHero';
import { SectionHeader } from '@/src/components/common/SectionHeader';
import { StatusNotice } from '@/src/components/common/StatusNotice';
import { LineupPitch } from '@/src/components/football/LineupPitch';

const POSITION_FILTERS: ('All' | PlayerPosition)[] = [
  'All',
  'Goalkeeper',
  'Defender',
  'Midfielder',
  'Forward',
];

export default function TeamsPage() {
  const { mediaMap, publishedMedia } = useClubBranding();
  const [players, setPlayers] = useState<PlayerRecord[]>([]);
  const [coaches, setCoaches] = useState<CoachStaffRecord[]>([]);
  const [lineups, setLineups] = useState<LineupRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const [positionFilter, setPositionFilter] = useState<'All' | PlayerPosition>('All');
  const [search, setSearch] = useState('');
  const [selectedPlayer, setSelectedPlayer] = useState<PlayerRecord | null>(null);
  const [selectedLineupId, setSelectedLineupId] = useState<string>('');

  useEffect(() => {
    let active = true;
    Promise.all([
      fetchPublishedPlayers().catch(() => []),
      fetchPublishedCoaches().catch(() => []),
      fetchPublishedLineups().catch(() => []),
    ]).then(([pList, cList, lList]) => {
      if (!active) return;
      setPlayers(pList);
      setCoaches(cList);
      setLineups(lList);
      if (lList.length > 0) setSelectedLineupId(lList[0].id);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  const filteredPlayers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return players.filter((p) => {
      if (positionFilter !== 'All' && p.position !== positionFilter) return false;
      if (q && !`${p.fullName} ${p.teamName} ${p.squadNumber ?? ''}`.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [players, positionFilter, search]);

  const playerMap = useMemo(() => {
    const map: Record<string, PlayerRecord> = {};
    for (const p of players) map[p.id] = p;
    return map;
  }, [players]);

  const squadPhotos = publishedMedia.filter(
    (m) => m.category === 'Players and team portraits' || m.category === 'Coaching staff',
  );

  const activeLineup = lineups.find((l) => l.id === selectedLineupId) || lineups[0] || null;

  return (
    <>
      <PageMeta
        title="Teams, Squad & Lineups"
        description="WEMA FC verified squad directory, individual player profiles, coaching staff photography, and tactical team lineups."
      />

      <PublicPageHero
        kicker="Football Department"
        title="Teams, Squad & Lineups"
        description="Official squad directory, player portraits, verified statistics, and tactical starting XI layouts. Placeholder or unconfirmed player identities are never published."
      />

      {/* Current Squad Directory */}
      <section className="border-b border-slate-200 bg-white py-12 sm:py-16">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <SectionHeader
            kicker="Current Squad"
            title="Player Directory"
            subtitle="Browse published WEMA FC player profiles by position or name. Select any profile for biography and verified season records."
          />

          <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap gap-2">
              {POSITION_FILTERS.map((pos) => (
                <button
                  key={pos}
                  type="button"
                  onClick={() => setPositionFilter(pos)}
                  className={`min-h-[40px] rounded-lg px-3.5 py-1.5 font-sans text-xs font-semibold transition-colors sm:text-sm ${
                    positionFilter === pos
                      ? 'bg-[#0B162C] text-white'
                      : 'border border-slate-300 bg-white text-slate-700 hover:border-[#0B162C]'
                  }`}
                >
                  {pos}
                </button>
              ))}
            </div>

            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search player name or number..."
              className="min-h-[42px] w-full rounded-lg border border-slate-300 px-3.5 py-2 font-sans text-sm sm:w-64"
            />
          </div>

          {loading ? (
            <p className="font-sans text-sm text-slate-600">Loading verified squad records...</p>
          ) : filteredPlayers.length === 0 ? (
            <StatusNotice
              title="Squad Profiles Pending Verification"
              description="No published squad player profiles match this view yet. Administrators add verified player portraits, shirt numbers, positions, and confirmed details through the Admin Portal."
            />
          ) : (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {filteredPlayers.map((player) => {
                const photo = player.mediaId ? mediaMap[player.mediaId] : undefined;
                return (
                  <article
                    key={player.id}
                    className="flex flex-col justify-between overflow-hidden rounded-xl border border-slate-200 bg-[#F8FAFC] transition-colors hover:border-[#C89B3C]"
                  >
                    <div>
                      {photo?.url ? (
                        <ManagedImage
                          src={photo.url}
                          alt={photo.altText || player.fullName}
                          focalX={photo.focalX}
                          focalY={photo.focalY}
                          aspectClassName="aspect-[4/3]"
                        />
                      ) : (
                        <div className="flex aspect-[4/3] items-center justify-center bg-[#0B162C] text-[#C89B3C]">
                          <User className="h-12 w-12 opacity-60" aria-hidden="true" />
                        </div>
                      )}

                      <div className="space-y-2 p-5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 font-sans text-xs font-semibold text-[#9A7220] uppercase">
                            <ClubCrest size={18} />
                            <span>{player.position} · {player.squadStatus || 'Active'}</span>
                          </span>
                          {player.squadNumber !== undefined && (
                            <span className="type-stat text-2xl text-[#0B162C] tabular-nums">
                              #{player.squadNumber}
                            </span>
                          )}
                        </div>
                        <h3 className="type-card-title uppercase text-[#0B162C]">
                          {player.fullName}
                        </h3>
                        <p className="font-sans text-xs text-slate-600">
                          {player.teamName} · Season {player.seasonYear}
                          {player.nationality ? ` · ${player.nationality}` : ''}
                        </p>
                      </div>
                    </div>

                    <div className="border-t border-slate-200 bg-white px-5 py-3">
                      <button
                        type="button"
                        onClick={() => setSelectedPlayer(player)}
                        className="inline-flex min-h-[40px] items-center font-sans text-sm font-semibold text-[#0B162C] underline decoration-[#C89B3C] decoration-2 underline-offset-4 hover:text-[#9A7220]"
                      >
                        View Player Profile
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Tactical Lineups Showcase */}
      <section className="border-b border-slate-200 bg-[#F8FAFC] py-12 sm:py-16">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <SectionHeader
            kicker="Tactical Formations"
            title="Team Lineups"
            subtitle="Interactive pitch layouts for WEMA FC's current squad, historical teams, legendary XIs, and verified matchday selections."
          />

          {lineups.length === 0 ? (
            <StatusNotice
              title="Team Lineups Pending Publication"
              description="Tactical 4-3-3, 4-4-2, and 4-2-3-1 team lineups published by club administrators will appear on the pitch board here once verified."
            />
          ) : (
            <div className="space-y-6">
              {lineups.length > 1 && (
                <div className="flex flex-wrap gap-2">
                  {lineups.map((lu) => (
                    <button
                      key={lu.id}
                      type="button"
                      onClick={() => setSelectedLineupId(lu.id)}
                      className={`min-h-[42px] rounded-lg px-4 py-2 font-sans text-xs font-semibold sm:text-sm ${
                        activeLineup?.id === lu.id
                          ? 'bg-[#0B162C] text-white'
                          : 'border border-slate-300 bg-white text-slate-700 hover:border-[#0B162C]'
                      }`}
                    >
                      {lu.title} ({lu.formation})
                    </button>
                  ))}
                </div>
              )}

              {activeLineup && (
                <LineupPitch
                  lineup={activeLineup}
                  mediaMap={mediaMap}
                  playerMap={playerMap}
                />
              )}
            </div>
          )}
        </div>
      </section>

      {/* Coaching & Technical Staff */}
      <section className="border-b border-slate-200 bg-white py-12 sm:py-16">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <SectionHeader
            kicker="Technical Leadership"
            title="Coaches &amp; Technical Staff"
            subtitle="Verified WEMA FC coaches, managers, and backroom personnel supporting squad development."
          />

          {coaches.length === 0 ? (
            <StatusNotice
              title="Coaching &amp; Staff Profiles Pending Publication"
              description="Verified coach and technical staff profiles published in the Admin Portal appear here automatically."
            />
          ) : (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {coaches.map((coach) => {
                const photo = coach.mediaId ? mediaMap[coach.mediaId] : undefined;
                return (
                  <article
                    key={coach.id}
                    className="overflow-hidden rounded-xl border border-slate-200 bg-[#F8FAFC]"
                  >
                    {photo?.url ? (
                      <ManagedImage
                        src={photo.url}
                        alt={photo.altText || coach.fullName}
                        focalX={photo.focalX}
                        focalY={photo.focalY}
                        aspectClassName="aspect-[4/3]"
                      />
                    ) : (
                      <div className="flex aspect-[4/3] items-center justify-center bg-[#0B162C] text-[#C89B3C]">
                        <User className="h-12 w-12 opacity-60" aria-hidden="true" />
                      </div>
                    )}
                    <div className="space-y-2 p-5">
                      <p className="font-sans text-xs font-semibold text-[#9A7220] uppercase">
                        {coach.roleTitle} · {coach.tenureStatus} ({coach.seasonYears})
                      </p>
                      <h3 className="type-card-title uppercase text-[#0B162C]">
                        {coach.fullName}
                      </h3>
                      {coach.biography && (
                        <p className="font-sans text-sm leading-relaxed text-slate-600">
                          {coach.biography}
                        </p>
                      )}
                      {coach.achievements && (
                        <p className="rounded border border-slate-200 bg-white p-2.5 font-sans text-xs text-slate-700">
                          <strong>Highlights:</strong> {coach.achievements}
                        </p>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Coaching Staff & Squad Group Photographs */}
      {squadPhotos.length > 0 && (
        <section className="bg-[#F8FAFC] py-12 sm:py-16">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <SectionHeader
              kicker="Team Photography"
              title="Squad & Coaching Portraits"
              subtitle="Genuine WEMA FC team group photographs and technical staff imagery."
            />
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {squadPhotos.map((photo) => (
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

      {/* Player Detail Modal */}
      {selectedPlayer && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-[#0B162C]/70 p-0 backdrop-blur-xs sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setSelectedPlayer(null)}
        >
          <div
            className="max-h-[90dvh] w-full max-w-xl overflow-y-auto rounded-t-2xl border border-slate-200 bg-white shadow-xl sm:rounded-xl"
            onClick={(e) => e.stopPropagation()}
          >
            {selectedPlayer.mediaId && mediaMap[selectedPlayer.mediaId]?.url && (
              <ManagedImage
                src={mediaMap[selectedPlayer.mediaId].url}
                alt={selectedPlayer.fullName}
                focalX={mediaMap[selectedPlayer.mediaId].focalX}
                focalY={mediaMap[selectedPlayer.mediaId].focalY}
                aspectClassName="aspect-[16/10]"
              />
            )}

            <div className="space-y-4 p-6 sm:p-8">
              <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
                <div className="flex items-center gap-3">
                  <ClubCrest size={38} />
                  <div>
                    <p className="font-sans text-xs font-semibold text-[#9A7220] uppercase">
                      {selectedPlayer.position}
                      {selectedPlayer.squadNumber !== undefined
                        ? ` · Shirt #${selectedPlayer.squadNumber}`
                        : ''}
                    </p>
                    <h3 className="type-card-title mt-1 uppercase text-[#0B162C]">
                      {selectedPlayer.fullName}
                    </h3>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedPlayer(null)}
                  className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:text-[#0B162C]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3 font-sans text-xs text-slate-600 sm:grid-cols-3">
                <div>
                  <p className="font-semibold text-slate-500">Team</p>
                  <p className="mt-0.5 font-medium text-[#0B162C]">{selectedPlayer.teamName}</p>
                </div>
                <div>
                  <p className="font-semibold text-slate-500">Squad Status</p>
                  <p className="mt-0.5 font-medium text-[#0B162C]">
                    {selectedPlayer.squadStatus || 'Active'}
                  </p>
                </div>
                <div>
                  <p className="font-semibold text-slate-500">Nationality</p>
                  <p className="mt-0.5 font-medium text-[#0B162C]">
                    {selectedPlayer.nationality || 'Awaiting confirmation'}
                  </p>
                </div>
              </div>

              {(selectedPlayer.appearances !== undefined ||
                selectedPlayer.goals !== undefined ||
                selectedPlayer.assists !== undefined ||
                selectedPlayer.cleanSheets !== undefined) && (
                <div className="grid grid-cols-4 gap-2 rounded-lg border border-slate-200 bg-[#F8FAFC] p-3 text-center">
                  {selectedPlayer.appearances !== undefined && (
                    <div>
                      <p className="type-stat text-2xl text-[#0B162C] tabular-nums">
                        {selectedPlayer.appearances}
                      </p>
                      <p className="font-sans text-[11px] text-slate-500 uppercase">Apps</p>
                    </div>
                  )}
                  {selectedPlayer.goals !== undefined && (
                    <div>
                      <p className="type-stat text-2xl text-[#0B162C] tabular-nums">
                        {selectedPlayer.goals}
                      </p>
                      <p className="font-sans text-[11px] text-slate-500 uppercase">Goals</p>
                    </div>
                  )}
                  {selectedPlayer.assists !== undefined && (
                    <div>
                      <p className="type-stat text-2xl text-[#0B162C] tabular-nums">
                        {selectedPlayer.assists}
                      </p>
                      <p className="font-sans text-[11px] text-slate-500 uppercase">Assists</p>
                    </div>
                  )}
                  {selectedPlayer.cleanSheets !== undefined && (
                    <div>
                      <p className="type-stat text-2xl text-[#0B162C] tabular-nums">
                        {selectedPlayer.cleanSheets}
                      </p>
                      <p className="font-sans text-[11px] text-slate-500 uppercase">Clean Sheets</p>
                    </div>
                  )}
                </div>
              )}

              {selectedPlayer.biography && (
                <div>
                  <p className="font-sans text-xs font-semibold text-slate-500 uppercase">
                    Biography
                  </p>
                  <p className="mt-1 font-sans text-sm leading-relaxed text-slate-700">
                    {selectedPlayer.biography}
                  </p>
                </div>
              )}

              {selectedPlayer.careerHistory && (
                <div>
                  <p className="font-sans text-xs font-semibold text-slate-500 uppercase">
                    Career History
                  </p>
                  <p className="mt-1 font-sans text-sm leading-relaxed text-slate-700">
                    {selectedPlayer.careerHistory}
                  </p>
                </div>
              )}

              <div className="flex items-center justify-between border-t border-slate-200 pt-4 font-sans text-xs">
                <span
                  className={`inline-flex items-center gap-1 font-semibold ${
                    selectedPlayer.confirmationStatus === 'awaiting_confirmation'
                      ? 'text-amber-700'
                      : 'text-emerald-700'
                  }`}
                >
                  {selectedPlayer.confirmationStatus === 'awaiting_confirmation' ? (
                    <>
                      <ShieldAlert className="h-3.5 w-3.5" />
                      <span>Some Details Awaiting Confirmation</span>
                    </>
                  ) : (
                    <>
                      <ShieldCheck className="h-3.5 w-3.5" />
                      <span>Verified Squad Profile</span>
                    </>
                  )}
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedPlayer(null)}
                  className="min-h-[40px] rounded-lg bg-[#0B162C] px-4 py-2 font-semibold text-white"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
