import { FixtureRecord } from '@/src/types/club';

export const CLUB_TIMEZONE = 'Africa/Nairobi';
export const CLUB_TIMEZONE_SHORT = 'EAT';
export const CLUB_TIMEZONE_OFFSET = '+03:00';
export const CLUB_TIMEZONE_LABEL = 'EAT (UTC+3)';

/**
 * Duration after kick-off during which a scheduled match is treated as underway
 * if an official has not yet updated matchState to "completed".
 */
export const MATCH_LIVE_WINDOW_MS = 150 * 60 * 1000;

export interface ParsedMatchDateTime {
  raw: string;
  isValid: boolean;
  hasExplicitTime: boolean;
  /** UTC epoch ms of kick-off when explicit time is present, otherwise null. */
  timestampMs: number | null;
  /** Calendar date in Africa/Nairobi (YYYY-MM-DD). */
  dateKey: string | null;
}

export interface CountdownParts {
  totalMs: number;
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
}

export type HeroMatchDisplay =
  | {
      kind: 'live';
      fixture: FixtureRecord;
      parsed: ParsedMatchDateTime;
      elapsedMinutes: number;
      nextUpcoming: FixtureRecord | null;
    }
  | {
      kind: 'upcoming';
      fixture: FixtureRecord;
      parsed: ParsedMatchDateTime;
      countdown: CountdownParts | null;
    }
  | {
      kind: 'announced_only';
      latestResult: FixtureRecord | null;
      finishedStatus: 'completed' | 'elapsed' | null;
    };

function isValidCalendarDate(year: number, month: number, day: number): boolean {
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) {
    return false;
  }
  if (year < 1900 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }
  const check = new Date(Date.UTC(year, month - 1, day));
  return (
    check.getUTCFullYear() === year &&
    check.getUTCMonth() + 1 === month &&
    check.getUTCDate() === day
  );
}

export function getDateKeyInClubTimezone(timestampMs: number): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: CLUB_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date(timestampMs));

  const year = parts.find((p) => p.type === 'year')?.value ?? '0000';
  const month = parts.find((p) => p.type === 'month')?.value ?? '01';
  const day = parts.find((p) => p.type === 'day')?.value ?? '01';
  return `${year}-${month}-${day}`;
}

export function getTimePartInClubTimezone(timestampMs: number): string {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: CLUB_TIMEZONE,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(new Date(timestampMs));

  const hour = parts.find((p) => p.type === 'hour')?.value ?? '00';
  const minute = parts.find((p) => p.type === 'minute')?.value ?? '00';
  // Intl can return "24" for midnight in some locales; normalize to "00".
  return `${hour === '24' ? '00' : hour}:${minute}`;
}

/**
 * Parses a stored Firestore matchDate string without inventing missing kick-off times.
 * Supported formats:
 * - Date-only: "YYYY-MM-DD" (valid calendar date, hasExplicitTime = false)
 * - ISO date+time with offset or Z: "YYYY-MM-DDTHH:mm[:ss[.sss]](Z|±HH:MM)"
 * - Naive date+time without offset: "YYYY-MM-DDTHH:mm[:ss]" (interpreted in Africa/Nairobi +03:00)
 */
export function parseFixtureDateTime(raw?: string | null): ParsedMatchDateTime {
  const trimmed = (raw ?? '').trim();
  if (!trimmed) {
    return { raw: trimmed, isValid: false, hasExplicitTime: false, timestampMs: null, dateKey: null };
  }

  const dateOnlyMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (dateOnlyMatch) {
    const year = Number(dateOnlyMatch[1]);
    const month = Number(dateOnlyMatch[2]);
    const day = Number(dateOnlyMatch[3]);
    if (!isValidCalendarDate(year, month, day)) {
      return { raw: trimmed, isValid: false, hasExplicitTime: false, timestampMs: null, dateKey: null };
    }
    return {
      raw: trimmed,
      isValid: true,
      hasExplicitTime: false,
      timestampMs: null,
      dateKey: `${dateOnlyMatch[1]}-${dateOnlyMatch[2]}-${dateOnlyMatch[3]}`,
    };
  }

  const dateTimeMatch =
    /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.\d{1,3})?)?(Z|[+-]\d{2}:?\d{2})?$/i.exec(
      trimmed,
    );
  if (dateTimeMatch) {
    const year = Number(dateTimeMatch[1]);
    const month = Number(dateTimeMatch[2]);
    const day = Number(dateTimeMatch[3]);
    const hour = Number(dateTimeMatch[4]);
    const minute = Number(dateTimeMatch[5]);
    const second = dateTimeMatch[6] ? Number(dateTimeMatch[6]) : 0;

    if (
      !isValidCalendarDate(year, month, day) ||
      hour < 0 ||
      hour > 23 ||
      minute < 0 ||
      minute > 59 ||
      second < 0 ||
      second > 59
    ) {
      return { raw: trimmed, isValid: false, hasExplicitTime: false, timestampMs: null, dateKey: null };
    }

    const secStr = String(second).padStart(2, '0');
    let tz = dateTimeMatch[7] || CLUB_TIMEZONE_OFFSET;
    if (/^[+-]\d{4}$/.test(tz)) {
      tz = `${tz.slice(0, 3)}:${tz.slice(3)}`;
    }
    const iso = `${dateTimeMatch[1]}-${dateTimeMatch[2]}-${dateTimeMatch[3]}T${dateTimeMatch[4]}:${dateTimeMatch[5]}:${secStr}${tz.toUpperCase()}`;
    const parsedMs = Date.parse(iso);
    if (!Number.isFinite(parsedMs)) {
      return { raw: trimmed, isValid: false, hasExplicitTime: false, timestampMs: null, dateKey: null };
    }
    return {
      raw: trimmed,
      isValid: true,
      hasExplicitTime: true,
      timestampMs: parsedMs,
      dateKey: getDateKeyInClubTimezone(parsedMs),
    };
  }

  const fallbackMs = Date.parse(trimmed);
  if (!Number.isFinite(fallbackMs)) {
    return { raw: trimmed, isValid: false, hasExplicitTime: false, timestampMs: null, dateKey: null };
  }
  const hasTimeToken = /[T ]\d{1,2}:\d{2}/.test(trimmed);
  return {
    raw: trimmed,
    isValid: true,
    hasExplicitTime: hasTimeToken,
    timestampMs: hasTimeToken ? fallbackMs : null,
    dateKey: getDateKeyInClubTimezone(fallbackMs),
  };
}

export function formatMatchDateEAT(raw?: string | null): string {
  const parsed = parseFixtureDateTime(raw);
  if (!parsed.isValid || !parsed.dateKey) {
    return raw?.trim() ? 'Date awaiting confirmation' : 'Date awaiting confirmation';
  }
  const referenceMs =
    parsed.timestampMs ?? Date.parse(`${parsed.dateKey}T12:00:00${CLUB_TIMEZONE_OFFSET}`);
  return new Intl.DateTimeFormat('en-KE', {
    timeZone: CLUB_TIMEZONE,
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date(referenceMs));
}

export function formatKickoffTimeEAT(raw?: string | null): string | null {
  const parsed = parseFixtureDateTime(raw);
  if (!parsed.isValid || !parsed.hasExplicitTime || parsed.timestampMs === null) {
    return null;
  }
  const timeFormatted = new Intl.DateTimeFormat('en-KE', {
    timeZone: CLUB_TIMEZONE,
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(new Date(parsed.timestampMs));
  return `${timeFormatted.toUpperCase()} ${CLUB_TIMEZONE_SHORT}`;
}

export function splitMatchDateForAdmin(raw?: string | null): { datePart: string; timePart: string } {
  const parsed = parseFixtureDateTime(raw);
  if (!parsed.isValid || !parsed.dateKey) {
    return { datePart: '', timePart: '' };
  }
  if (parsed.hasExplicitTime && parsed.timestampMs !== null) {
    return {
      datePart: parsed.dateKey,
      timePart: getTimePartInClubTimezone(parsed.timestampMs),
    };
  }
  return { datePart: parsed.dateKey, timePart: '' };
}

export function combineMatchDateForAdmin(datePart: string, timePart: string): string {
  const cleanDate = datePart.trim();
  const cleanTime = timePart.trim();
  if (!cleanDate) return '';
  if (/^\d{2}:\d{2}$/.test(cleanTime)) {
    return `${cleanDate}T${cleanTime}:00${CLUB_TIMEZONE_OFFSET}`;
  }
  return cleanDate;
}

export function getCountdownBreakdown(targetMs: number, nowMs: number): CountdownParts {
  const totalMs = Math.max(0, targetMs - nowMs);
  const totalSeconds = Math.floor(totalMs / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return { totalMs, days, hours, minutes, seconds };
}

function getSortableEpochMs(parsed: ParsedMatchDateTime): number {
  if (parsed.timestampMs !== null) return parsed.timestampMs;
  if (parsed.dateKey) {
    const noonMs = Date.parse(`${parsed.dateKey}T12:00:00${CLUB_TIMEZONE_OFFSET}`);
    if (Number.isFinite(noonMs)) return noonMs;
  }
  return 0;
}

/**
 * Selects the hero match countdown / status state strictly from real published Firestore fixtures.
 * Never fabricates fixtures, opponents, venues, kick-off times, or scores.
 */
export function selectHeroMatchDisplay(
  fixtures: FixtureRecord[],
  nowMs: number = Date.now(),
): HeroMatchDisplay {
  const todayKey = getDateKeyInClubTimezone(nowMs);

  const published = fixtures
    .filter((f) => f.status === 'published' && f.matchState !== 'cancelled')
    .map((fixture) => ({
      fixture,
      parsed: parseFixtureDateTime(fixture.matchDate),
    }));

  const validScheduled = published.filter(
    ({ fixture, parsed }) => fixture.matchState === 'scheduled' && parsed.isValid,
  );

  const liveMatches = validScheduled
    .filter(
      ({ parsed }) =>
        parsed.hasExplicitTime &&
        parsed.timestampMs !== null &&
        parsed.timestampMs <= nowMs &&
        nowMs < parsed.timestampMs + MATCH_LIVE_WINDOW_MS,
    )
    .sort((a, b) => (b.parsed.timestampMs ?? 0) - (a.parsed.timestampMs ?? 0));

  const upcomingMatches = validScheduled
    .filter(({ parsed }) => {
      if (parsed.hasExplicitTime && parsed.timestampMs !== null) {
        return parsed.timestampMs > nowMs;
      }
      return Boolean(parsed.dateKey && parsed.dateKey >= todayKey);
    })
    .sort((a, b) => getSortableEpochMs(a.parsed) - getSortableEpochMs(b.parsed));

  if (liveMatches.length > 0) {
    const active = liveMatches[0];
    const elapsedMinutes = Math.max(
      0,
      Math.floor((nowMs - (active.parsed.timestampMs ?? nowMs)) / 60000),
    );
    return {
      kind: 'live',
      fixture: active.fixture,
      parsed: active.parsed,
      elapsedMinutes,
      nextUpcoming: upcomingMatches[0]?.fixture ?? null,
    };
  }

  if (upcomingMatches.length > 0) {
    const next = upcomingMatches[0];
    const countdown =
      next.parsed.hasExplicitTime && next.parsed.timestampMs !== null
        ? getCountdownBreakdown(next.parsed.timestampMs, nowMs)
        : null;
    return {
      kind: 'upcoming',
      fixture: next.fixture,
      parsed: next.parsed,
      countdown,
    };
  }

  // No confirmed upcoming match exists; surface any recent completed or elapsed match status cleanly.
  const finishedCandidates = published
    .filter(({ fixture, parsed }) => {
      if (fixture.matchState === 'completed') return true;
      if (fixture.matchState === 'scheduled' && parsed.isValid) {
        if (parsed.hasExplicitTime && parsed.timestampMs !== null) {
          return nowMs >= parsed.timestampMs + MATCH_LIVE_WINDOW_MS;
        }
        if (parsed.dateKey) {
          return parsed.dateKey < todayKey;
        }
      }
      return false;
    })
    .sort((a, b) => getSortableEpochMs(b.parsed) - getSortableEpochMs(a.parsed));

  if (finishedCandidates.length > 0) {
    const latest = finishedCandidates[0];
    return {
      kind: 'announced_only',
      latestResult: latest.fixture,
      finishedStatus: latest.fixture.matchState === 'completed' ? 'completed' : 'elapsed',
    };
  }

  return {
    kind: 'announced_only',
    latestResult: null,
    finishedStatus: null,
  };
}
