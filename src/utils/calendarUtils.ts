import {
  CALENDAR_EVENT_CATEGORIES,
  CalendarEventCategory,
  CalendarEventRecord,
  FixtureRecord,
} from '@/src/types/club';
import { CalendarSettingsConfig, DEFAULT_CALENDAR_SETTINGS } from '@/src/types/rbac';
import {
  CLUB_TIMEZONE,
  CLUB_TIMEZONE_LABEL,
  CLUB_TIMEZONE_OFFSET,
  formatKickoffTimeEAT,
  formatMatchDateEAT,
  getDateKeyInClubTimezone,
  getTimePartInClubTimezone,
  parseFixtureDateTime,
} from '@/src/utils/matchTime';

export const AUTHORITATIVE_TIMEZONE = CLUB_TIMEZONE;

export type CalendarCategoryDomain = 'match' | 'team' | 'history' | 'media' | 'club';

export interface CalendarCategoryMeta {
  category: CalendarEventCategory;
  shortLabel: string;
  domain: CalendarCategoryDomain;
  badgeClass: string;
  dotColor: string;
  pillClass: string;
}

export const CALENDAR_CATEGORY_META: Record<CalendarEventCategory, CalendarCategoryMeta> = {
  'Official football matches': {
    category: 'Official football matches',
    shortLabel: 'Official Match',
    domain: 'match',
    badgeClass: 'border-[#0B162C] bg-[#0B162C] text-[#C89B3C]',
    dotColor: '#0B162C',
    pillClass: 'bg-[#0B162C] text-white',
  },
  'Upcoming fixtures': {
    category: 'Upcoming fixtures',
    shortLabel: 'Fixture',
    domain: 'match',
    badgeClass: 'border-blue-300 bg-blue-50 text-blue-900',
    dotColor: '#1D4ED8',
    pillClass: 'bg-blue-700 text-white',
  },
  'Training sessions': {
    category: 'Training sessions',
    shortLabel: 'Training',
    domain: 'team',
    badgeClass: 'border-emerald-300 bg-emerald-50 text-emerald-900',
    dotColor: '#047857',
    pillClass: 'bg-emerald-700 text-white',
  },
  'Friendly matches': {
    category: 'Friendly matches',
    shortLabel: 'Friendly',
    domain: 'match',
    badgeClass: 'border-teal-300 bg-teal-50 text-teal-900',
    dotColor: '#0F766E',
    pillClass: 'bg-teal-700 text-white',
  },
  'Tournaments and competitions': {
    category: 'Tournaments and competitions',
    shortLabel: 'Tournament',
    domain: 'match',
    badgeClass: 'border-amber-400 bg-amber-50 text-amber-950',
    dotColor: '#B45309',
    pillClass: 'bg-[#C89B3C] text-[#0B162C]',
  },
  'Club meetings': {
    category: 'Club meetings',
    shortLabel: 'Meeting',
    domain: 'club',
    badgeClass: 'border-slate-300 bg-slate-100 text-slate-800',
    dotColor: '#475569',
    pillClass: 'bg-slate-700 text-white',
  },
  'Annual general meetings': {
    category: 'Annual general meetings',
    shortLabel: 'AGM',
    domain: 'club',
    badgeClass: 'border-indigo-300 bg-indigo-50 text-indigo-900',
    dotColor: '#4338CA',
    pillClass: 'bg-indigo-700 text-white',
  },
  'Award ceremonies': {
    category: 'Award ceremonies',
    shortLabel: 'Awards',
    domain: 'history',
    badgeClass: 'border-yellow-400 bg-yellow-50 text-yellow-900',
    dotColor: '#CA8A04',
    pillClass: 'bg-amber-600 text-white',
  },
  'Trophy celebrations': {
    category: 'Trophy celebrations',
    shortLabel: 'Trophy',
    domain: 'history',
    badgeClass: 'border-[#C89B3C] bg-[#C89B3C]/15 text-[#0B162C]',
    dotColor: '#C89B3C',
    pillClass: 'bg-[#9A7220] text-white',
  },
  'Player registration deadlines': {
    category: 'Player registration deadlines',
    shortLabel: 'Registration',
    domain: 'team',
    badgeClass: 'border-red-300 bg-red-50 text-red-900',
    dotColor: '#B91C1C',
    pillClass: 'bg-red-700 text-white',
  },
  'Community activities': {
    category: 'Community activities',
    shortLabel: 'Community',
    domain: 'media',
    badgeClass: 'border-sky-300 bg-sky-50 text-sky-900',
    dotColor: '#0369A1',
    pillClass: 'bg-sky-700 text-white',
  },
  'Club announcements': {
    category: 'Club announcements',
    shortLabel: 'Announcement',
    domain: 'media',
    badgeClass: 'border-cyan-300 bg-cyan-50 text-cyan-900',
    dotColor: '#0E7490',
    pillClass: 'bg-cyan-700 text-white',
  },
  'Club anniversaries': {
    category: 'Club anniversaries',
    shortLabel: 'Anniversary',
    domain: 'history',
    badgeClass: 'border-purple-300 bg-purple-50 text-purple-900',
    dotColor: '#7E22CE',
    pillClass: 'bg-purple-700 text-white',
  },
  'Other special events': {
    category: 'Other special events',
    shortLabel: 'Special Event',
    domain: 'club',
    badgeClass: 'border-zinc-300 bg-zinc-100 text-zinc-900',
    dotColor: '#52525B',
    pillClass: 'bg-zinc-700 text-white',
  },
};

export function getCalendarCategoryMeta(category: CalendarEventCategory): CalendarCategoryMeta {
  return CALENDAR_CATEGORY_META[category] ?? CALENDAR_CATEGORY_META['Other special events'];
}

export function getTodayDateKeyEAT(nowMs: number = Date.now()): string {
  return getDateKeyInClubTimezone(nowMs);
}

export function toDateKeyEAT(raw: string | number): string {
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    return getDateKeyInClubTimezone(raw);
  }
  const parsed = parseFixtureDateTime(String(raw ?? ''));
  if (parsed.isValid && parsed.dateKey) {
    return parsed.dateKey;
  }
  return getTodayDateKeyEAT();
}

export function parseDateKeyParts(dateKey: string): { year: number; month: number; day: number } {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey.trim());
  if (!m) {
    const today = getTodayDateKeyEAT();
    const fallback = /^(\d{4})-(\d{2})-(\d{2})$/.exec(today)!;
    return {
      year: Number(fallback[1]),
      month: Number(fallback[2]),
      day: Number(fallback[3]),
    };
  }
  return { year: Number(m[1]), month: Number(m[2]), day: Number(m[3]) };
}

export function formatDateKeyFromParts(year: number, month: number, day: number): string {
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function addDaysToDateKey(dateKey: string, deltaDays: number): string {
  const { year, month, day } = parseDateKeyParts(dateKey);
  const dt = new Date(Date.UTC(year, month - 1, day + deltaDays));
  return formatDateKeyFromParts(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
}

export function addMonthsToYearMonth(
  year: number,
  month: number,
  deltaMonths: number,
): { year: number; month: number } {
  const zeroBased = year * 12 + (month - 1) + deltaMonths;
  const nextYear = Math.floor(zeroBased / 12);
  const nextMonth = ((zeroBased % 12) + 12) % 12 + 1;
  return { year: nextYear, month: nextMonth };
}

export interface CalendarGridCell {
  dateKey: string;
  dayNumber: number;
  inCurrentMonth: boolean;
  isToday: boolean;
}

/**
 * Builds a Monday-first 42-day grid for an Africa/Nairobi month view.
 */
export function buildMonthGrid(year: number, month: number, todayKey: string): CalendarGridCell[] {
  const firstOfMonthUtc = new Date(Date.UTC(year, month - 1, 1));
  const jsDay = firstOfMonthUtc.getUTCDay(); // 0=Sun..6=Sat
  const mondayOffset = (jsDay + 6) % 7; // 0=Mon..6=Sun
  const startKey = addDaysToDateKey(formatDateKeyFromParts(year, month, 1), -mondayOffset);

  const cells: CalendarGridCell[] = [];
  for (let i = 0; i < 42; i++) {
    const dateKey = addDaysToDateKey(startKey, i);
    const parts = parseDateKeyParts(dateKey);
    cells.push({
      dateKey,
      dayNumber: parts.day,
      inCurrentMonth: parts.year === year && parts.month === month,
      isToday: dateKey === todayKey,
    });
  }
  return cells;
}

/**
 * Builds 7 Monday-Sunday dateKeys containing anchorDateKey.
 */
export function buildWeekDateKeys(anchorDateKey: string): string[] {
  const { year, month, day } = parseDateKeyParts(anchorDateKey);
  const utc = new Date(Date.UTC(year, month - 1, day));
  const mondayOffset = (utc.getUTCDay() + 6) % 7;
  const mondayKey = addDaysToDateKey(anchorDateKey, -mondayOffset);
  return Array.from({ length: 7 }, (_, i) => addDaysToDateKey(mondayKey, i));
}

export function formatMonthHeadingEAT(year: number, month: number): string {
  const refMs = Date.parse(`${formatDateKeyFromParts(year, month, 15)}T12:00:00${CLUB_TIMEZONE_OFFSET}`);
  return new Intl.DateTimeFormat('en-KE', {
    timeZone: CLUB_TIMEZONE,
    month: 'long',
    year: 'numeric',
  }).format(new Date(refMs));
}

export function formatLongDateEAT(dateKey: string): string {
  const refMs = Date.parse(`${dateKey}T12:00:00${CLUB_TIMEZONE_OFFSET}`);
  if (!Number.isFinite(refMs)) return dateKey;
  return new Intl.DateTimeFormat('en-KE', {
    timeZone: CLUB_TIMEZONE,
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date(refMs));
}

export function formatShortDayEAT(dateKey: string): string {
  const refMs = Date.parse(`${dateKey}T12:00:00${CLUB_TIMEZONE_OFFSET}`);
  if (!Number.isFinite(refMs)) return dateKey;
  return new Intl.DateTimeFormat('en-KE', {
    timeZone: CLUB_TIMEZONE,
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  }).format(new Date(refMs));
}

export function formatEventTimeRangeEAT(event: CalendarEventRecord): string {
  if (event.allDay) {
    return event.multiDay && event.endDateKey > event.startDateKey
      ? `All Day (${event.startDateKey} – ${event.endDateKey}) · ${CLUB_TIMEZONE_LABEL}`
      : `All Day · ${CLUB_TIMEZONE_LABEL}`;
  }
  const startTime = formatKickoffTimeEAT(event.startAt);
  const endTime = formatKickoffTimeEAT(event.endAt);
  if (event.multiDay && event.endDateKey > event.startDateKey) {
    return `${event.startDateKey} ${startTime || ''} – ${event.endDateKey} ${endTime || ''}`.trim();
  }
  if (startTime && endTime && startTime !== endTime) {
    return `${startTime.replace(' EAT', '')} – ${endTime}`;
  }
  return startTime || CLUB_TIMEZONE_LABEL;
}

export function combineDateAndTimeEAT(dateKey: string, timeHHmm: string, allDay: boolean): string {
  const cleanDate = dateKey.trim();
  if (!cleanDate) return '';
  if (allDay || !/^\d{2}:\d{2}$/.test(timeHHmm.trim())) {
    return `${cleanDate}T00:00:00${CLUB_TIMEZONE_OFFSET}`;
  }
  return `${cleanDate}T${timeHHmm.trim()}:00${CLUB_TIMEZONE_OFFSET}`;
}

export function splitIsoToEATInputs(iso: string, allDay: boolean): { dateKey: string; timeHHmm: string } {
  const parsed = parseFixtureDateTime(iso);
  if (!parsed.isValid || !parsed.dateKey) {
    return { dateKey: '', timeHHmm: '' };
  }
  if (allDay || !parsed.hasExplicitTime || parsed.timestampMs === null) {
    return { dateKey: parsed.dateKey, timeHHmm: '' };
  }
  return {
    dateKey: parsed.dateKey,
    timeHHmm: getTimePartInClubTimezone(parsed.timestampMs),
  };
}

export function eventOccursOnDateKey(event: CalendarEventRecord, dateKey: string): boolean {
  const start = event.startDateKey;
  const end = event.endDateKey >= event.startDateKey ? event.endDateKey : event.startDateKey;
  return dateKey >= start && dateKey <= end;
}

export function getEventStartMs(event: CalendarEventRecord): number {
  const parsed = parseFixtureDateTime(event.startAt);
  if (parsed.timestampMs !== null) return parsed.timestampMs;
  const ref = Date.parse(`${event.startDateKey}T09:00:00${CLUB_TIMEZONE_OFFSET}`);
  return Number.isFinite(ref) ? ref : 0;
}

export function getEventEndMs(event: CalendarEventRecord): number {
  const parsed = parseFixtureDateTime(event.endAt);
  if (parsed.timestampMs !== null) {
    if (event.allDay) {
      return parsed.timestampMs + 24 * 60 * 60 * 1000 - 1;
    }
    return parsed.timestampMs;
  }
  const endKey = event.endDateKey || event.startDateKey;
  const ref = Date.parse(`${endKey}T23:59:59${CLUB_TIMEZONE_OFFSET}`);
  return Number.isFinite(ref) ? ref : getEventStartMs(event);
}

/**
 * Checks for duplicate or conflicting WEMA FC events on the same EAT calendar date.
 */
export function findDuplicateCalendarEvents(
  candidate: {
    id?: string;
    title: string;
    category: CalendarEventCategory;
    startDateKey: string;
    endDateKey: string;
    venue: string;
  },
  existingEvents: CalendarEventRecord[],
): CalendarEventRecord[] {
  const normTitle = candidate.title.trim().toLowerCase();
  const normVenue = candidate.venue.trim().toLowerCase();
  return existingEvents.filter((ev) => {
    if (candidate.id && ev.id === candidate.id) return false;
    if (ev.status === 'archived' || ev.isCancelled) return false;
    const overlapsDate =
      candidate.startDateKey <= (ev.endDateKey || ev.startDateKey) &&
      (candidate.endDateKey || candidate.startDateKey) >= ev.startDateKey;
    if (!overlapsDate) return false;
    const sameTitle = normTitle.length > 2 && ev.title.trim().toLowerCase() === normTitle;
    const sameCategoryAndVenue =
      ev.category === candidate.category &&
      normVenue.length > 2 &&
      ev.venue.trim().toLowerCase() === normVenue;
    return sameTitle || sameCategoryAndVenue;
  });
}

export function getDefaultReminderMinutesForCategory(
  category: CalendarEventCategory,
  settings?: CalendarSettingsConfig,
): number {
  const cfg = settings || DEFAULT_CALENDAR_SETTINGS;
  switch (category) {
    case 'Official football matches':
    case 'Upcoming fixtures':
    case 'Friendly matches':
      return cfg.matchReminderMinutes;
    case 'Training sessions':
    case 'Player registration deadlines':
      return cfg.trainingReminderMinutes;
    case 'Club meetings':
    case 'Annual general meetings':
      return cfg.meetingReminderMinutes;
    case 'Tournaments and competitions':
      return cfg.tournamentReminderMinutes;
    default:
      return cfg.specialEventReminderMinutes;
  }
}

export interface DashboardReminderAlert {
  id: string;
  source: 'calendar' | 'fixture';
  title: string;
  category: string;
  startLabel: string;
  venue: string;
  minutesRemaining: number;
  reminderWindowMinutes: number;
}

export function computeActiveReminders(
  events: CalendarEventRecord[],
  fixtures: FixtureRecord[],
  calendarSettings?: CalendarSettingsConfig,
  nowMs: number = Date.now(),
): DashboardReminderAlert[] {
  const alerts: DashboardReminderAlert[] = [];

  for (const ev of events) {
    if (ev.status === 'archived' || ev.status === 'rejected' || ev.isCancelled) continue;
    const startMs = getEventStartMs(ev);
    if (startMs <= nowMs) continue;
    const diffMinutes = Math.ceil((startMs - nowMs) / 60000);
    const windowMins =
      ev.reminderMinutesBefore ??
      getDefaultReminderMinutesForCategory(ev.category, calendarSettings);
    if (windowMins > 0 && diffMinutes <= windowMins) {
      alerts.push({
        id: `cal:${ev.id}`,
        source: 'calendar',
        title: ev.title,
        category: ev.category,
        startLabel: `${formatMatchDateEAT(ev.startAt)} · ${formatEventTimeRangeEAT(ev)}`,
        venue: ev.venue,
        minutesRemaining: diffMinutes,
        reminderWindowMinutes: windowMins,
      });
    }
  }

  // Also alert for scheduled fixtures that aren't already backed by a linked calendar event
  const linkedFixtureIds = new Set(
    events.map((e) => e.linkedFixtureId).filter((id): id is string => Boolean(id)),
  );
  const matchWindow =
    calendarSettings?.matchReminderMinutes ?? DEFAULT_CALENDAR_SETTINGS.matchReminderMinutes;

  for (const fix of fixtures) {
    if (fix.status === 'archived' || fix.matchState !== 'scheduled') continue;
    if (linkedFixtureIds.has(fix.id)) continue;
    const parsed = parseFixtureDateTime(fix.matchDate);
    if (!parsed.isValid) continue;
    const startMs =
      parsed.timestampMs ??
      Date.parse(`${parsed.dateKey}T15:00:00${CLUB_TIMEZONE_OFFSET}`);
    if (!Number.isFinite(startMs) || startMs <= nowMs) continue;
    const diffMinutes = Math.ceil((startMs - nowMs) / 60000);
    if (diffMinutes <= matchWindow) {
      const kickoff = formatKickoffTimeEAT(fix.matchDate);
      alerts.push({
        id: `fix:${fix.id}`,
        source: 'fixture',
        title: fix.isHome ? `WEMA FC vs ${fix.opponent}` : `${fix.opponent} vs WEMA FC`,
        category: fix.competitionName,
        startLabel: `${formatMatchDateEAT(fix.matchDate)}${kickoff ? ` · ${kickoff}` : ''}`,
        venue: fix.venue,
        minutesRemaining: diffMinutes,
        reminderWindowMinutes: matchWindow,
      });
    }
  }

  return alerts.sort((a, b) => a.minutesRemaining - b.minutesRemaining);
}

function escapeIcsText(val: string): string {
  return val
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n');
}

function formatIcsUtc(ms: number): string {
  const d = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(
    d.getUTCHours(),
  )}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}Z`;
}

function formatIcsDateOnly(dateKey: string): string {
  return dateKey.replace(/-/g, '');
}

function buildVEventLines(ev: CalendarEventRecord): string[] {
  const uid = `${ev.id}@wemafc.official`;
  const stamp = formatIcsUtc(Date.now());
  const lines = [
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTAMP:${stamp}`,
  ];

  if (ev.allDay) {
    const dtStart = formatIcsDateOnly(ev.startDateKey);
    const dtEndExclusive = formatIcsDateOnly(addDaysToDateKey(ev.endDateKey || ev.startDateKey, 1));
    lines.push(`DTSTART;VALUE=DATE:${dtStart}`);
    lines.push(`DTEND;VALUE=DATE:${dtEndExclusive}`);
  } else {
    const startMs = getEventStartMs(ev);
    const rawEndMs = getEventEndMs(ev);
    const endMs = rawEndMs > startMs ? rawEndMs : startMs + 2 * 60 * 60 * 1000;
    lines.push(`DTSTART:${formatIcsUtc(startMs)}`);
    lines.push(`DTEND:${formatIcsUtc(endMs)}`);
  }

  const descParts = [
    ev.description,
    ev.competitionName ? `Competition: ${ev.competitionName}` : '',
    ev.opponent ? `Opponent: ${ev.opponent}` : '',
    `Timezone: ${CLUB_TIMEZONE} (${CLUB_TIMEZONE_LABEL})`,
  ].filter(Boolean);

  lines.push(`SUMMARY:${escapeIcsText(ev.isCancelled ? `[CANCELLED] ${ev.title}` : ev.title)}`);
  lines.push(`DESCRIPTION:${escapeIcsText(descParts.join('\n'))}`);
  lines.push(`LOCATION:${escapeIcsText(ev.venue)}`);
  lines.push(`CATEGORIES:${escapeIcsText(ev.category)}`);
  lines.push(`STATUS:${ev.isCancelled ? 'CANCELLED' : 'CONFIRMED'}`);
  lines.push('END:VEVENT');
  return lines;
}

export function generateEventsIcs(events: CalendarEventRecord[], calendarName = 'WEMA FC Official Club Calendar'): string {
  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//WEMA FC//Official Club Portal//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${escapeIcsText(calendarName)}`,
    `X-WR-TIMEZONE:${CLUB_TIMEZONE}`,
  ];

  for (const ev of events) {
    lines.push(...buildVEventLines(ev));
  }

  lines.push('END:VCALENDAR');
  return `${lines.join('\r\n')}\r\n`;
}

export function downloadIcsFile(events: CalendarEventRecord[], filename: string): void {
  const content = generateEventsIcs(events);
  const blob = new Blob([content], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename.endsWith('.ics') ? filename : `${filename}.ics`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function buildGoogleCalendarUrl(ev: CalendarEventRecord): string {
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: ev.title,
    location: ev.venue,
    ctz: CLUB_TIMEZONE,
    details: [
      ev.description,
      ev.competitionName ? `Competition: ${ev.competitionName}` : '',
      ev.opponent ? `Opponent: ${ev.opponent}` : '',
      `Official WEMA FC Schedule (${CLUB_TIMEZONE_LABEL})`,
    ]
      .filter(Boolean)
      .join('\n'),
  });

  if (ev.allDay) {
    const start = formatIcsDateOnly(ev.startDateKey);
    const end = formatIcsDateOnly(addDaysToDateKey(ev.endDateKey || ev.startDateKey, 1));
    params.set('dates', `${start}/${end}`);
  } else {
    const startMs = getEventStartMs(ev);
    const rawEndMs = getEventEndMs(ev);
    const endMs = rawEndMs > startMs ? rawEndMs : startMs + 2 * 60 * 60 * 1000;
    params.set('dates', `${formatIcsUtc(startMs)}/${formatIcsUtc(endMs)}`);
  }

  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

export { CALENDAR_EVENT_CATEGORIES };
