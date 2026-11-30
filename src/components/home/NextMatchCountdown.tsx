import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Calendar, Clock, MapPin, Shield, Trophy } from 'lucide-react';
import { FixtureRecord } from '@/src/types/club';
import { ClubCrest } from '@/src/components/common/ClubCrest';
import {
  CLUB_TIMEZONE_LABEL,
  formatKickoffTimeEAT,
  formatMatchDateEAT,
  selectHeroMatchDisplay,
} from '@/src/utils/matchTime';

interface NextMatchCountdownProps {
  fixtures: FixtureRecord[];
  loading?: boolean;
  error?: string | null;
}

function padTwo(value: number): string {
  return String(Math.max(0, Math.floor(value))).padStart(2, '0');
}

function MatchupRow({
  fixture,
  scoreDisplay,
}: {
  fixture: FixtureRecord;
  scoreDisplay?: string | null;
}) {
  const homeTeam = fixture.isHome ? 'WEMA FC' : fixture.opponent;
  const awayTeam = fixture.isHome ? fixture.opponent : 'WEMA FC';

  return (
    <div className="flex items-center justify-between gap-3 rounded-lg border border-[#1E3256] bg-[#132240]/85 px-3.5 py-3">
      {/* Home Side */}
      <div className="flex min-w-0 flex-1 items-center gap-2.5">
        {fixture.isHome ? (
          <ClubCrest size={34} />
        ) : (
          <div
            aria-hidden="true"
            className="flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-lg border border-[#1E3256] bg-[#0B162C] text-slate-300"
          >
            <Shield className="h-4 w-4" />
          </div>
        )}
        <div className="min-w-0">
          <p className="font-sans text-[11px] font-semibold tracking-wider text-slate-300 uppercase">
            Home
          </p>
          <p className="type-card-title truncate text-base leading-tight uppercase text-white sm:text-lg">
            {homeTeam}
          </p>
        </div>
      </div>

      {/* Centre Score or VS */}
      <div className="shrink-0 text-center">
        {scoreDisplay ? (
          <span className="type-stat inline-block rounded-md border border-[#C89B3C]/40 bg-[#0B162C] px-2.5 py-1 text-lg text-[#C89B3C] tabular-nums">
            {scoreDisplay}
          </span>
        ) : (
          <span className="type-stat inline-block px-1.5 text-sm tracking-widest text-[#C89B3C] uppercase">
            VS
          </span>
        )}
      </div>

      {/* Away Side */}
      <div className="flex min-w-0 flex-1 items-center justify-end gap-2.5 text-right">
        <div className="min-w-0">
          <p className="font-sans text-[11px] font-semibold tracking-wider text-slate-300 uppercase">
            Away
          </p>
          <p className="type-card-title truncate text-base leading-tight uppercase text-white sm:text-lg">
            {awayTeam}
          </p>
        </div>
        {!fixture.isHome ? (
          <ClubCrest size={34} />
        ) : (
          <div
            aria-hidden="true"
            className="flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-lg border border-[#1E3256] bg-[#0B162C] text-slate-300"
          >
            <Shield className="h-4 w-4" />
          </div>
        )}
      </div>
    </div>
  );
}

function formatScoreline(fixture: FixtureRecord): string | null {
  if (typeof fixture.wemaScore !== 'number' && typeof fixture.opponentScore !== 'number') {
    return null;
  }
  const wema = fixture.wemaScore ?? 0;
  const opp = fixture.opponentScore ?? 0;
  return fixture.isHome ? `${wema} – ${opp}` : `${opp} – ${wema}`;
}

export function NextMatchCountdown({
  fixtures,
  loading = false,
  error = null,
}: NextMatchCountdownProps) {
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    setNowMs(Date.now());
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(timer);
  }, [fixtures]);

  const display = useMemo(() => selectHeroMatchDisplay(fixtures, nowMs), [fixtures, nowMs]);

  if (loading) {
    return (
      <div
        aria-busy="true"
        aria-label="Loading next match countdown"
        className="w-full rounded-xl border border-[#1E3256] bg-[#0B162C]/92 p-5 text-white backdrop-blur-xs sm:p-6"
      >
        <div className="flex items-center justify-between border-b border-[#1E3256] pb-3">
          <div className="h-3.5 w-32 rounded bg-[#1E3256]" />
          <div className="h-3.5 w-20 rounded bg-[#1E3256]" />
        </div>
        <div className="mt-4 h-16 rounded-lg border border-[#1E3256] bg-[#132240]" />
        <div className="mt-4 grid grid-cols-4 gap-2">
          {['Days', 'Hours', 'Mins', 'Secs'].map((unit) => (
            <div
              key={unit}
              className="rounded-lg border border-[#1E3256] bg-[#132240] px-2 py-3 text-center"
            >
              <div className="mx-auto h-6 w-8 rounded bg-[#1E3256]" />
              <p className="mt-1.5 font-sans text-[11px] font-medium text-slate-300 uppercase">
                {unit}
              </p>
            </div>
          ))}
        </div>
        <div className="mt-4 h-11 rounded-lg bg-[#132240]" />
      </div>
    );
  }

  if (error) {
    return (
      <div
        role="region"
        aria-label="Match Centre Status"
        className="w-full rounded-xl border border-[#1E3256] bg-[#0B162C]/92 p-5 text-white backdrop-blur-xs sm:p-6"
      >
        <div className="flex items-center justify-between gap-2 border-b border-[#1E3256] pb-3">
          <div className="flex items-center gap-2">
            <ClubCrest size={22} />
            <span className="font-sans text-xs font-semibold tracking-wider text-[#C89B3C] uppercase">
              Match Centre
            </span>
          </div>
          <span className="font-sans text-[11px] font-medium text-slate-300 uppercase">
            {CLUB_TIMEZONE_LABEL}
          </span>
        </div>

        <div className="mt-4 space-y-2">
          <h2 className="type-card-title text-xl uppercase text-white">
            Match Schedule Temporarily Unavailable
          </h2>
          <p className="font-sans text-xs leading-relaxed text-slate-300 sm:text-sm">
            Unable to retrieve confirmed fixture timings right now. Visit the Match Centre to view
            club schedules and verified results.
          </p>
        </div>

        <Link
          to="/fixtures"
          className="mt-4 inline-flex min-h-[44px] w-full items-center justify-between gap-2 rounded-lg border border-[#1E3256] bg-[#132240] px-4 py-2.5 font-sans text-xs font-semibold text-white transition-colors hover:border-[#C89B3C] hover:text-[#C89B3C] sm:text-sm"
        >
          <span className="whitespace-nowrap">View Fixtures &amp; Results</span>
          <ArrowRight className="h-4 w-4 shrink-0 text-[#C89B3C]" aria-hidden="true" />
        </Link>
      </div>
    );
  }

  if (display.kind === 'live') {
    const { fixture, elapsedMinutes, nextUpcoming } = display;
    const kickoffFormatted = formatKickoffTimeEAT(fixture.matchDate);
    const scoreDisplay = formatScoreline(fixture);

    return (
      <div
        role="region"
        aria-label="Matchday In Progress"
        className="w-full rounded-xl border border-[#C89B3C]/65 bg-[#0B162C]/94 p-5 text-white backdrop-blur-xs sm:p-6"
      >
        <div className="flex items-center justify-between gap-2 border-b border-[#1E3256] pb-3">
          <div className="flex items-center gap-2">
            <ClubCrest size={22} />
            <span className="font-sans text-xs font-semibold tracking-wider text-[#C89B3C] uppercase">
              Matchday · In Progress
            </span>
          </div>
          <span className="font-sans text-[11px] font-medium text-slate-300 uppercase tabular-nums">
            {CLUB_TIMEZONE_LABEL}
          </span>
        </div>

        <div className="mt-4 space-y-3">
          {fixture.competitionName && (
            <p className="flex items-center gap-1.5 font-sans text-xs font-semibold tracking-wide text-[#C89B3C] uppercase">
              <Trophy className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">{fixture.competitionName}</span>
            </p>
          )}

          <MatchupRow fixture={fixture} scoreDisplay={scoreDisplay} />

          <div className="rounded-lg border border-[#1E3256] bg-[#132240] px-4 py-3 text-center">
            <p className="type-stat text-lg tracking-wide text-[#C89B3C] uppercase sm:text-xl">
              {scoreDisplay ? `Match Underway · ${scoreDisplay}` : 'Kick-Off Reached · Match Underway'}
            </p>
            <p className="mt-0.5 font-sans text-xs text-slate-300 tabular-nums">
              {elapsedMinutes === 0
                ? 'Match kicked off'
                : `${elapsedMinutes} min since scheduled kick-off`}
              {!scoreDisplay ? ' · Official score pending confirmation' : ''}
            </p>
          </div>

          <div className="grid gap-1.5 font-sans text-xs text-slate-200 sm:grid-cols-2">
            <div className="flex items-center gap-1.5">
              <Calendar className="h-3.5 w-3.5 shrink-0 text-[#C89B3C]" aria-hidden="true" />
              <span>{formatMatchDateEAT(fixture.matchDate)}</span>
            </div>
            {kickoffFormatted && (
              <div className="flex items-center gap-1.5 sm:justify-end">
                <Clock className="h-3.5 w-3.5 shrink-0 text-[#C89B3C]" aria-hidden="true" />
                <span className="tabular-nums">{kickoffFormatted}</span>
              </div>
            )}
            {fixture.venue && (
              <div className="flex items-center gap-1.5 sm:col-span-2">
                <MapPin className="h-3.5 w-3.5 shrink-0 text-[#C89B3C]" aria-hidden="true" />
                <span className="truncate">{fixture.venue}</span>
              </div>
            )}
          </div>

          {nextUpcoming && (
            <p className="border-t border-[#1E3256] pt-2.5 font-sans text-xs text-slate-300">
              Following fixture: <span className="font-semibold text-white">vs {nextUpcoming.opponent}</span>{' '}
              ({formatMatchDateEAT(nextUpcoming.matchDate)})
            </p>
          )}
        </div>

        <Link
          to="/fixtures"
          className="mt-4 inline-flex min-h-[44px] w-full items-center justify-between gap-2 rounded-lg border border-[#1E3256] bg-[#132240] px-4 py-2.5 font-sans text-xs font-semibold text-white transition-colors hover:border-[#C89B3C] hover:text-[#C89B3C] sm:text-sm"
        >
          <span className="whitespace-nowrap">View Full Fixtures &amp; Results</span>
          <ArrowRight className="h-4 w-4 shrink-0 text-[#C89B3C]" aria-hidden="true" />
        </Link>
      </div>
    );
  }

  if (display.kind === 'upcoming') {
    const { fixture, countdown } = display;
    const kickoffFormatted = formatKickoffTimeEAT(fixture.matchDate);

    return (
      <div
        role="region"
        aria-label="Next Match Countdown"
        className="w-full rounded-xl border border-[#1E3256] bg-[#0B162C]/94 p-5 text-white backdrop-blur-xs sm:p-6"
      >
        <div className="flex items-center justify-between gap-2 border-b border-[#1E3256] pb-3">
          <div className="flex items-center gap-2">
            <ClubCrest size={22} />
            <span className="font-sans text-xs font-semibold tracking-wider text-[#C89B3C] uppercase">
              Next Match Countdown
            </span>
          </div>
          <span className="font-sans text-[11px] font-medium text-slate-300 uppercase">
            {CLUB_TIMEZONE_LABEL}
          </span>
        </div>

        <div className="mt-4 space-y-3.5">
          {fixture.competitionName && (
            <p className="flex items-center gap-1.5 font-sans text-xs font-semibold tracking-wide text-[#C89B3C] uppercase">
              <Trophy className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">{fixture.competitionName}</span>
            </p>
          )}

          <MatchupRow fixture={fixture} />

          {countdown ? (
            <div
              aria-live="off"
              aria-label={`Countdown to kick-off: ${countdown.days} days, ${countdown.hours} hours, ${countdown.minutes} minutes, ${countdown.seconds} seconds`}
              className="grid grid-cols-4 gap-2"
            >
              {[
                { label: 'Days', value: padTwo(countdown.days) },
                { label: 'Hours', value: padTwo(countdown.hours) },
                { label: 'Mins', value: padTwo(countdown.minutes) },
                { label: 'Secs', value: padTwo(countdown.seconds) },
              ].map((unit) => (
                <div
                  key={unit.label}
                  className="rounded-lg border border-[#1E3256] bg-[#132240] px-2 py-2.5 text-center"
                >
                  <p className="type-stat text-2xl leading-none text-white tabular-nums sm:text-3xl">
                    {unit.value}
                  </p>
                  <p className="mt-1.5 font-sans text-[11px] font-semibold tracking-wider text-[#C89B3C] uppercase">
                    {unit.label}
                  </p>
                </div>
              ))}
            </div>
          ) : (
            <div className="rounded-lg border border-[#1E3256] bg-[#132240] px-4 py-3 text-center">
              <p className="font-sans text-xs font-semibold tracking-wider text-[#C89B3C] uppercase">
                Kick-Off Time To Be Confirmed
              </p>
              <p className="mt-1 font-sans text-xs text-slate-300">
                Match date is confirmed; live timer starts once official kick-off time (EAT) is
                published.
              </p>
            </div>
          )}

          <div className="grid gap-1.5 font-sans text-xs text-slate-200 sm:grid-cols-2">
            <div className="flex items-center gap-1.5">
              <Calendar className="h-3.5 w-3.5 shrink-0 text-[#C89B3C]" aria-hidden="true" />
              <span>{formatMatchDateEAT(fixture.matchDate)}</span>
            </div>
            <div className="flex items-center gap-1.5 sm:justify-end">
              <Clock className="h-3.5 w-3.5 shrink-0 text-[#C89B3C]" aria-hidden="true" />
              <span className="tabular-nums">
                {kickoffFormatted ? kickoffFormatted : 'Time TBC (EAT)'}
              </span>
            </div>
            {fixture.venue && (
              <div className="flex items-center gap-1.5 sm:col-span-2">
                <MapPin className="h-3.5 w-3.5 shrink-0 text-[#C89B3C]" aria-hidden="true" />
                <span className="truncate">{fixture.venue}</span>
              </div>
            )}
          </div>
        </div>

        <Link
          to="/fixtures"
          className="mt-4 inline-flex min-h-[44px] w-full items-center justify-between gap-2 rounded-lg border border-[#1E3256] bg-[#132240] px-4 py-2.5 font-sans text-xs font-semibold text-white transition-colors hover:border-[#C89B3C] hover:text-[#C89B3C] sm:text-sm"
        >
          <span className="whitespace-nowrap">View Full Fixtures &amp; Results</span>
          <ArrowRight className="h-4 w-4 shrink-0 text-[#C89B3C]" aria-hidden="true" />
        </Link>
      </div>
    );
  }

  // Fallback: No confirmed upcoming match exists
  const { latestResult, finishedStatus } = display;
  const latestScore = latestResult ? formatScoreline(latestResult) : null;

  return (
    <div
      role="region"
      aria-label="Next Match Status"
      className="w-full rounded-xl border border-[#1E3256] bg-[#0B162C]/94 p-5 text-white backdrop-blur-xs sm:p-6"
    >
      <div className="flex items-center justify-between gap-2 border-b border-[#1E3256] pb-3">
        <div className="flex items-center gap-2">
          <ClubCrest size={22} />
          <span className="font-sans text-xs font-semibold tracking-wider text-[#C89B3C] uppercase">
            Match Centre
          </span>
        </div>
        <span className="font-sans text-[11px] font-medium text-slate-300 uppercase">
          {CLUB_TIMEZONE_LABEL}
        </span>
      </div>

      <div className="mt-4 space-y-3.5">
        <div className="rounded-lg border border-[#1E3256] bg-[#132240] px-4 py-4">
          <p className="type-card-title text-lg tracking-wide uppercase text-white sm:text-xl">
            NEXT FIXTURE TO BE ANNOUNCED
          </p>
          <p className="mt-1.5 font-sans text-xs leading-relaxed text-slate-300">
            Official match dates, opponents, venues, and kick-off times appear here once confirmed
            by WEMA FC officials.
          </p>
        </div>

        {latestResult && (
          <div className="space-y-2.5 border-t border-[#1E3256] pt-3.5">
            <div className="flex items-center justify-between gap-2 font-sans text-[11px] font-semibold uppercase">
              <span className="text-[#C89B3C]">
                {finishedStatus === 'completed' ? 'Latest Full-Time Result' : 'Latest Match Finished'}
              </span>
              <span className="text-slate-300">{formatMatchDateEAT(latestResult.matchDate)}</span>
            </div>

            <MatchupRow fixture={latestResult} scoreDisplay={latestScore} />

            <div className="flex flex-wrap items-center justify-between gap-2 font-sans text-xs text-slate-300">
              <span className="truncate">{latestResult.competitionName}</span>
              {!latestScore && (
                <span className="text-slate-300">Result awaiting official confirmation</span>
              )}
            </div>
          </div>
        )}
      </div>

      <Link
        to="/fixtures"
        className="mt-4 inline-flex min-h-[44px] w-full items-center justify-between gap-2 rounded-lg border border-[#1E3256] bg-[#132240] px-4 py-2.5 font-sans text-xs font-semibold text-white transition-colors hover:border-[#C89B3C] hover:text-[#C89B3C] sm:text-sm"
      >
        <span className="whitespace-nowrap">View Fixtures &amp; Results</span>
        <ArrowRight className="h-4 w-4 shrink-0 text-[#C89B3C]" aria-hidden="true" />
      </Link>
    </div>
  );
}
