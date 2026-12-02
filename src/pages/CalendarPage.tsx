import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  ExternalLink,
  MapPin,
  Search,
  Trophy,
  X,
  XCircle,
} from 'lucide-react';
import { useClubBranding } from '@/src/contexts/ClubBrandingContext';
import {
  CALENDAR_EVENT_CATEGORIES,
  CalendarEventRecord,
  FixtureRecord,
} from '@/src/types/club';
import { fetchPublicCalendarEvents } from '@/src/services/calendarService';
import { fetchPublishedFixtures } from '@/src/services/contentService';
import { ManagedImage } from '@/src/components/common/ManagedImage';
import { PageMeta } from '@/src/components/common/PageMeta';
import { PublicPageHero } from '@/src/components/common/PublicPageHero';
import { StatusNotice } from '@/src/components/common/StatusNotice';
import {
  addDaysToDateKey,
  addMonthsToYearMonth,
  buildGoogleCalendarUrl,
  buildMonthGrid,
  buildWeekDateKeys,
  downloadIcsFile,
  eventOccursOnDateKey,
  formatEventTimeRangeEAT,
  formatLongDateEAT,
  formatMonthHeadingEAT,
  formatShortDayEAT,
  getCalendarCategoryMeta,
  getTodayDateKeyEAT,
  parseDateKeyParts,
} from '@/src/utils/calendarUtils';
import { CLUB_TIMEZONE_LABEL } from '@/src/utils/matchTime';

type PublicViewMode = 'month' | 'week' | 'day' | 'upcoming' | 'archive';

export default function CalendarPage() {
  const { mediaMap } = useClubBranding();
  const todayKey = useMemo(() => getTodayDateKeyEAT(), []);
  const todayParts = useMemo(() => parseDateKeyParts(todayKey), [todayKey]);

  const [events, setEvents] = useState<CalendarEventRecord[]>([]);
  const [fixtures, setFixtures] = useState<FixtureRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const [viewMode, setViewMode] = useState<PublicViewMode>('month');
  const [cursorYear, setCursorYear] = useState(todayParts.year);
  const [cursorMonth, setCursorMonth] = useState(todayParts.month);
  const [selectedDateKey, setSelectedDateKey] = useState(todayKey);
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedEvent, setSelectedEvent] = useState<CalendarEventRecord | null>(null);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetchPublicCalendarEvents().catch(() => []),
      fetchPublishedFixtures().catch(() => []),
    ]).then(([evList, fixList]) => {
      if (!active) return;
      // Strict defense-in-depth filter: public pages must NEVER render internal or unpublished records
      const publicOnly = evList.filter(
        (ev) => ev.status === 'published' && ev.visibility === 'public',
      );
      setEvents(publicOnly);
      setFixtures(fixList.filter((f) => f.status === 'published'));
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  const fixtureMap = useMemo(() => {
    const map: Record<string, FixtureRecord> = {};
    for (const f of fixtures) map[f.id] = f;
    return map;
  }, [fixtures]);

  const filteredEvents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return events.filter((ev) => {
      if (categoryFilter !== 'all' && ev.category !== categoryFilter) return false;
      if (q) {
        const hay = `${ev.title} ${ev.category} ${ev.venue} ${ev.opponent || ''} ${ev.competitionName || ''} ${ev.description}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [categoryFilter, events, searchQuery]);

  const upcomingEvents = useMemo(
    () =>
      filteredEvents
        .filter((ev) => ev.endDateKey >= todayKey)
        .sort((a, b) => a.startAt.localeCompare(b.startAt)),
    [filteredEvents, todayKey],
  );

  const pastEvents = useMemo(
    () =>
      filteredEvents
        .filter((ev) => ev.endDateKey < todayKey)
        .sort((a, b) => b.startAt.localeCompare(a.startAt)),
    [filteredEvents, todayKey],
  );

  const nextHighlightEvent = useMemo(
    () => events.find((ev) => !ev.isCancelled && ev.endDateKey >= todayKey) || null,
    [events, todayKey],
  );

  const monthCells = useMemo(
    () => buildMonthGrid(cursorYear, cursorMonth, todayKey),
    [cursorYear, cursorMonth, todayKey],
  );
  const weekDateKeys = useMemo(() => buildWeekDateKeys(selectedDateKey), [selectedDateKey]);
  const dayEvents = useMemo(
    () => filteredEvents.filter((ev) => eventOccursOnDateKey(ev, selectedDateKey)),
    [filteredEvents, selectedDateKey],
  );

  const handleNavigate = (dir: -1 | 1) => {
    if (viewMode === 'month') {
      const next = addMonthsToYearMonth(cursorYear, cursorMonth, dir);
      setCursorYear(next.year);
      setCursorMonth(next.month);
    } else if (viewMode === 'week') {
      const shifted = addDaysToDateKey(selectedDateKey, dir * 7);
      setSelectedDateKey(shifted);
      const parts = parseDateKeyParts(shifted);
      setCursorYear(parts.year);
      setCursorMonth(parts.month);
    } else {
      const shifted = addDaysToDateKey(selectedDateKey, dir);
      setSelectedDateKey(shifted);
      const parts = parseDateKeyParts(shifted);
      setCursorYear(parts.year);
      setCursorMonth(parts.month);
    }
  };

  const handleToday = () => {
    setCursorYear(todayParts.year);
    setCursorMonth(todayParts.month);
    setSelectedDateKey(todayKey);
  };

  const renderEventCard = (ev: CalendarEventRecord) => {
    const meta = getCalendarCategoryMeta(ev.category);
    const poster = ev.mediaId ? mediaMap[ev.mediaId] : undefined;

    return (
      <article
        key={ev.id}
        className={`flex flex-col justify-between overflow-hidden rounded-xl border transition-colors ${
          ev.isCancelled
            ? 'border-red-200 bg-red-50/40'
            : 'border-slate-200 bg-[#F8FAFC] hover:border-[#C89B3C]'
        }`}
      >
        <div>
          {poster?.url && (
            <ManagedImage
              src={poster.url}
              alt={poster.altText || ev.title}
              focalX={poster.focalX}
              focalY={poster.focalY}
              aspectClassName="aspect-[16/9]"
            />
          )}
          <div className="space-y-2.5 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span
                className={`rounded border px-2 py-0.5 font-sans text-[11px] font-bold ${meta.badgeClass}`}
              >
                {meta.category}
              </span>
              {ev.isCancelled && (
                <span className="inline-flex items-center gap-1 rounded bg-red-100 px-2 py-0.5 font-sans text-[11px] font-bold text-red-900 uppercase">
                  <XCircle className="h-3 w-3" aria-hidden="true" />
                  Cancelled
                </span>
              )}
            </div>

            <h2 className="type-card-title uppercase text-[#0B162C]">{ev.title}</h2>

            <div className="space-y-1 font-sans text-xs text-slate-600">
              <p className="inline-flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5 text-[#9A7220]" aria-hidden="true" />
                <span>
                  {formatShortDayEAT(ev.startDateKey)} · {formatEventTimeRangeEAT(ev)}
                </span>
              </p>
              <p className="flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5 shrink-0 text-[#9A7220]" aria-hidden="true" />
                <span>{ev.venue}</span>
              </p>
            </div>

            {ev.description && (
              <p className="line-clamp-2 font-sans text-sm text-slate-600">{ev.description}</p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-white px-5 py-3">
          <button
            type="button"
            onClick={() => setSelectedEvent(ev)}
            className="min-h-[38px] font-sans text-xs font-bold text-[#0B162C] underline decoration-[#C89B3C] decoration-2 underline-offset-4 hover:text-[#9A7220]"
          >
            Event Details
          </button>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => downloadIcsFile([ev], `wema-fc-${ev.startDateKey}.ics`)}
              className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1 font-sans text-[11px] font-semibold text-[#0B162C] hover:border-[#0B162C]"
            >
              <Download className="h-3 w-3 text-[#9A7220]" aria-hidden="true" />
              <span>.ics</span>
            </button>
            <a
              href={buildGoogleCalendarUrl(ev)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1 font-sans text-[11px] font-semibold text-[#0B162C] hover:border-[#0B162C]"
            >
              <ExternalLink className="h-3 w-3 text-[#9A7220]" aria-hidden="true" />
              <span>Google</span>
            </a>
          </div>
        </div>
      </article>
    );
  };

  return (
    <>
      <PageMeta
        title="Official Club Calendar"
        description="Official WEMA FC club schedule in East Africa Time (Africa/Nairobi): matches, training sessions, tournaments, trophy celebrations, AGMs, and community events."
      />

      <PublicPageHero
        kicker={`Official Club Schedule · Africa/Nairobi (${CLUB_TIMEZONE_LABEL})`}
        title="WEMA FC Club Calendar"
        description="Every published matchday, training schedule, tournament, club celebration, and community date organized in authoritative East Africa Time (EAT)."
      />

      <section className="bg-white py-10 sm:py-14">
        <div className="mx-auto max-w-6xl space-y-8 px-4 sm:px-6 lg:px-8">
          {/* Next Upcoming Highlight Banner */}
          {nextHighlightEvent && (
            <div className="flex flex-col justify-between gap-4 rounded-xl border border-[#C89B3C] bg-[#0B162C] p-5 text-white sm:flex-row sm:items-center sm:p-6">
              <div className="space-y-1">
                <p className="font-sans text-xs font-bold tracking-wider text-[#C89B3C] uppercase">
                  Next On The Club Calendar · {nextHighlightEvent.category}
                </p>
                <h2 className="type-card-title uppercase text-white">{nextHighlightEvent.title}</h2>
                <p className="font-sans text-xs text-slate-300 sm:text-sm">
                  {formatLongDateEAT(nextHighlightEvent.startDateKey)} ·{' '}
                  {formatEventTimeRangeEAT(nextHighlightEvent)} · {nextHighlightEvent.venue}
                </p>
              </div>
              <div className="flex shrink-0 flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedEvent(nextHighlightEvent)}
                  className="min-h-[42px] rounded-lg bg-[#C89B3C] px-4 py-2 font-sans text-xs font-bold text-[#0B162C]"
                >
                  View Event
                </button>
                <a
                  href={buildGoogleCalendarUrl(nextHighlightEvent)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg border border-white/25 px-3.5 py-2 font-sans text-xs font-semibold text-white hover:border-[#C89B3C]"
                >
                  <ExternalLink className="h-3.5 w-3.5 text-[#C89B3C]" aria-hidden="true" />
                  <span>Add to Google Calendar</span>
                </a>
              </div>
            </div>
          )}

          {/* Controls & Filters */}
          <div className="space-y-4 rounded-xl border border-slate-200 bg-[#F8FAFC] p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    ['month', 'Month'],
                    ['week', 'Week'],
                    ['day', 'Day'],
                    ['upcoming', `Upcoming (${upcomingEvents.length})`],
                    ['archive', `Past Events (${pastEvents.length})`],
                  ] as const
                ).map(([mode, label]) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setViewMode(mode)}
                    className={`min-h-[40px] rounded-lg px-3.5 py-1.5 font-sans text-xs font-semibold ${
                      viewMode === mode
                        ? 'bg-[#0B162C] text-white'
                        : 'border border-slate-300 bg-white text-slate-700 hover:border-[#0B162C]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleToday}
                  className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-sans text-xs font-semibold text-[#0B162C]"
                >
                  Today (EAT)
                </button>
                {(viewMode === 'month' || viewMode === 'week' || viewMode === 'day') && (
                  <>
                    <button
                      type="button"
                      onClick={() => handleNavigate(-1)}
                      aria-label="Previous calendar period"
                      className="inline-flex h-[40px] w-[40px] items-center justify-center rounded-lg border border-slate-300 bg-white text-[#0B162C]"
                    >
                      <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <span className="min-w-[155px] text-center font-sans text-xs font-bold text-[#0B162C] sm:text-sm">
                      {viewMode === 'month'
                        ? formatMonthHeadingEAT(cursorYear, cursorMonth)
                        : viewMode === 'week'
                          ? `${formatShortDayEAT(weekDateKeys[0])} – ${formatShortDayEAT(weekDateKeys[6])}`
                          : formatLongDateEAT(selectedDateKey)}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleNavigate(1)}
                      aria-label="Next calendar period"
                      className="inline-flex h-[40px] w-[40px] items-center justify-center rounded-lg border border-slate-300 bg-white text-[#0B162C]"
                    >
                      <ChevronRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </>
                )}
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div className="relative">
                <Search
                  className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search events, opponent, venue..."
                  className="min-h-[42px] w-full rounded-lg border border-slate-300 bg-white py-2 pr-3 pl-9 font-sans text-xs"
                />
              </div>

              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                aria-label="Filter calendar by category"
                className="min-h-[42px] rounded-lg border border-slate-300 bg-white px-3 py-2 font-sans text-xs"
              >
                <option value="all">All Event Categories</option>
                {CALENDAR_EVENT_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>

              <button
                type="button"
                disabled={filteredEvents.filter((e) => !e.isCancelled).length === 0}
                onClick={() =>
                  downloadIcsFile(
                    filteredEvents.filter((e) => !e.isCancelled),
                    'wema-fc-official-calendar.ics',
                  )
                }
                className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-lg bg-[#0B162C] px-4 py-2 font-sans text-xs font-semibold text-white hover:bg-[#132240] disabled:opacity-50"
              >
                <Download className="h-4 w-4 text-[#C89B3C]" aria-hidden="true" />
                <span>Download Calendar (.ics)</span>
              </button>
            </div>
          </div>

          {loading ? (
            <p className="font-sans text-sm text-slate-600">
              Loading official WEMA FC schedule...
            </p>
          ) : events.length === 0 ? (
            <StatusNotice
              title="Club Calendar Events Pending Publication"
              description="Official WEMA FC matches, training sessions, tournaments, and community events will appear here in Africa/Nairobi (EAT) as soon as club officials publish them."
              actionLabel="View Match Fixtures"
              actionTo="/fixtures"
            />
          ) : (
            <>
              {viewMode === 'month' && (
                <div className="grid gap-6 lg:grid-cols-3">
                  <div className="lg:col-span-2 rounded-xl border border-slate-200 bg-white p-4">
                    <div className="grid grid-cols-7 gap-1 border-b border-slate-200 pb-2 text-center font-sans text-[11px] font-bold text-slate-500 uppercase">
                      {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => (
                        <div key={d}>{d}</div>
                      ))}
                    </div>
                    <div className="mt-2 grid grid-cols-7 gap-1">
                      {monthCells.map((cell) => {
                        const cellEvents = filteredEvents.filter((ev) =>
                          eventOccursOnDateKey(ev, cell.dateKey),
                        );
                        const isSelected = cell.dateKey === selectedDateKey;
                        return (
                          <button
                            key={cell.dateKey}
                            type="button"
                            onClick={() => setSelectedDateKey(cell.dateKey)}
                            className={`min-h-[78px] rounded-lg border p-1.5 text-left transition-colors ${
                              isSelected
                                ? 'border-[#C89B3C] bg-amber-50/70 ring-1 ring-[#C89B3C]'
                                : cell.isToday
                                  ? 'border-[#0B162C] bg-[#0B162C]/5'
                                  : cell.inCurrentMonth
                                    ? 'border-slate-200 bg-white hover:border-slate-400'
                                    : 'border-slate-100 bg-slate-50/60 text-slate-400'
                            }`}
                          >
                            <span
                              className={`font-sans text-xs font-bold ${
                                cell.isToday
                                  ? 'rounded bg-[#0B162C] px-1.5 py-0.5 text-[#C89B3C]'
                                  : ''
                              }`}
                            >
                              {cell.dayNumber}
                            </span>
                            <div className="mt-1 space-y-0.5">
                              {cellEvents.slice(0, 2).map((ev) => {
                                const meta = getCalendarCategoryMeta(ev.category);
                                return (
                                  <div
                                    key={ev.id}
                                    className={`truncate rounded px-1 py-0.5 font-sans text-[10px] font-semibold ${
                                      ev.isCancelled
                                        ? 'bg-red-100 text-red-900 line-through'
                                        : meta.pillClass
                                    }`}
                                  >
                                    {ev.title}
                                  </div>
                                );
                              })}
                              {cellEvents.length > 2 && (
                                <p className="font-sans text-[10px] font-semibold text-slate-500">
                                  +{cellEvents.length - 2}
                                </p>
                              )}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-5 space-y-4">
                    <div className="border-b border-slate-200 pb-3">
                      <p className="font-sans text-[11px] font-semibold text-[#9A7220] uppercase">
                        Selected Date ({CLUB_TIMEZONE_LABEL})
                      </p>
                      <h3 className="font-sans text-sm font-bold text-[#0B162C]">
                        {formatLongDateEAT(selectedDateKey)}
                      </h3>
                    </div>
                    {dayEvents.length === 0 ? (
                      <p className="font-sans text-xs text-slate-500">
                        No public club events scheduled on {selectedDateKey}.
                      </p>
                    ) : (
                      <div className="space-y-3">
                        {dayEvents.map((ev) => {
                          const meta = getCalendarCategoryMeta(ev.category);
                          return (
                            <button
                              key={ev.id}
                              type="button"
                              onClick={() => setSelectedEvent(ev)}
                              className="w-full rounded-lg border border-slate-200 bg-white p-3 text-left hover:border-[#C89B3C]"
                            >
                              <span
                                className={`inline-block rounded border px-1.5 py-0.5 font-sans text-[10px] font-bold ${meta.badgeClass}`}
                              >
                                {meta.shortLabel}
                              </span>
                              <p className="mt-1 font-sans text-xs font-bold text-[#0B162C]">
                                {ev.title}
                              </p>
                              <p className="mt-0.5 font-sans text-[11px] text-slate-600">
                                {formatEventTimeRangeEAT(ev)} · {ev.venue}
                              </p>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {viewMode === 'week' && (
                <div className="grid gap-3 md:grid-cols-7">
                  {weekDateKeys.map((dateKey) => {
                    const items = filteredEvents.filter((ev) => eventOccursOnDateKey(ev, dateKey));
                    return (
                      <div
                        key={dateKey}
                        className={`rounded-xl border p-3 ${
                          dateKey === todayKey
                            ? 'border-[#C89B3C] bg-amber-50/40'
                            : 'border-slate-200 bg-[#F8FAFC]'
                        }`}
                      >
                        <p className="border-b border-slate-200 pb-2 font-sans text-xs font-bold text-[#0B162C]">
                          {formatShortDayEAT(dateKey)}
                        </p>
                        <div className="mt-2.5 space-y-2">
                          {items.length === 0 ? (
                            <p className="font-sans text-[11px] text-slate-400">No events</p>
                          ) : (
                            items.map((ev) => {
                              const meta = getCalendarCategoryMeta(ev.category);
                              return (
                                <button
                                  key={ev.id}
                                  type="button"
                                  onClick={() => setSelectedEvent(ev)}
                                  className="w-full rounded-lg border border-slate-200 bg-white p-2 text-left hover:border-[#C89B3C]"
                                >
                                  <span
                                    className={`inline-block rounded px-1.5 py-0.5 font-sans text-[10px] font-bold ${meta.pillClass}`}
                                  >
                                    {meta.shortLabel}
                                  </span>
                                  <p className="mt-1 font-sans text-xs font-bold text-[#0B162C]">
                                    {ev.title}
                                  </p>
                                  <p className="mt-0.5 font-sans text-[10px] text-slate-600">
                                    {formatEventTimeRangeEAT(ev)}
                                  </p>
                                </button>
                              );
                            })
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {viewMode === 'day' && (
                <div className="grid gap-6 md:grid-cols-2">
                  {dayEvents.length === 0 ? (
                    <div className="md:col-span-2 rounded-xl border border-slate-200 bg-[#F8FAFC] p-6 text-center font-sans text-sm text-slate-600">
                      No scheduled WEMA FC public events on {formatLongDateEAT(selectedDateKey)}.
                    </div>
                  ) : (
                    dayEvents.map(renderEventCard)
                  )}
                </div>
              )}

              {viewMode === 'upcoming' && (
                <div className="grid gap-6 md:grid-cols-2">
                  {upcomingEvents.length === 0 ? (
                    <div className="md:col-span-2 rounded-xl border border-slate-200 bg-[#F8FAFC] p-6 text-center font-sans text-sm text-slate-600">
                      No upcoming events match your search or category filter.
                    </div>
                  ) : (
                    upcomingEvents.map(renderEventCard)
                  )}
                </div>
              )}

              {viewMode === 'archive' && (
                <div className="grid gap-6 md:grid-cols-2">
                  {pastEvents.length === 0 ? (
                    <div className="md:col-span-2 rounded-xl border border-slate-200 bg-[#F8FAFC] p-6 text-center font-sans text-sm text-slate-600">
                      No past club calendar events match your filter.
                    </div>
                  ) : (
                    pastEvents.map(renderEventCard)
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </section>

      {/* Event Detail Modal */}
      {selectedEvent && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-[#0B162C]/70 p-0 backdrop-blur-xs sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setSelectedEvent(null)}
        >
          <div
            className="max-h-[90dvh] w-full max-w-2xl overflow-y-auto rounded-t-2xl border border-slate-200 bg-white shadow-xl sm:rounded-xl"
            onClick={(e) => e.stopPropagation()}
          >
            {selectedEvent.mediaId && mediaMap[selectedEvent.mediaId]?.url && (
              <ManagedImage
                src={mediaMap[selectedEvent.mediaId].url}
                alt={mediaMap[selectedEvent.mediaId].altText || selectedEvent.title}
                focalX={mediaMap[selectedEvent.mediaId].focalX}
                focalY={mediaMap[selectedEvent.mediaId].focalY}
                aspectClassName="aspect-[16/9]"
              />
            )}

            <div className="space-y-4 p-6 sm:p-8">
              <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
                <div>
                  <span
                    className={`inline-block rounded border px-2 py-0.5 font-sans text-[11px] font-bold ${
                      getCalendarCategoryMeta(selectedEvent.category).badgeClass
                    }`}
                  >
                    {selectedEvent.category}
                  </span>
                  <h3 className="type-card-title mt-2 uppercase text-[#0B162C]">
                    {selectedEvent.title}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedEvent(null)}
                  className="rounded-lg border border-slate-200 p-2 text-slate-600"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              {selectedEvent.isCancelled && (
                <div className="rounded-lg border border-red-200 bg-red-50 p-3 font-sans text-xs text-red-900">
                  <strong>Event Cancelled:</strong>{' '}
                  {selectedEvent.cancellationReason || 'Marked cancelled by WEMA FC administration.'}
                </div>
              )}

              <div className="grid gap-3 rounded-lg border border-slate-200 bg-[#F8FAFC] p-4 font-sans text-xs sm:grid-cols-2">
                <div className="flex items-start gap-2">
                  <CalendarIcon className="mt-0.5 h-4 w-4 text-[#9A7220]" aria-hidden="true" />
                  <div>
                    <p className="font-semibold text-slate-500">Date &amp; Time (EAT)</p>
                    <p className="mt-0.5 font-bold text-[#0B162C]">
                      {formatLongDateEAT(selectedEvent.startDateKey)}
                    </p>
                    <p className="text-slate-600">{formatEventTimeRangeEAT(selectedEvent)}</p>
                  </div>
                </div>
                <div className="flex items-start gap-2">
                  <MapPin className="mt-0.5 h-4 w-4 text-[#9A7220]" aria-hidden="true" />
                  <div>
                    <p className="font-semibold text-slate-500">Venue</p>
                    <p className="mt-0.5 font-bold text-[#0B162C]">{selectedEvent.venue}</p>
                    {selectedEvent.competitionName && (
                      <p className="text-slate-600">{selectedEvent.competitionName}</p>
                    )}
                  </div>
                </div>
              </div>

              {selectedEvent.description && (
                <p className="font-sans text-sm leading-relaxed whitespace-pre-line text-slate-700">
                  {selectedEvent.description}
                </p>
              )}

              {selectedEvent.linkedFixtureId && fixtureMap[selectedEvent.linkedFixtureId] && (
                <div className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 bg-[#F8FAFC] p-3 font-sans text-xs">
                  <div className="flex items-center gap-2">
                    <Trophy className="h-4 w-4 text-[#9A7220]" aria-hidden="true" />
                    <span>
                      Linked Fixture:{' '}
                      <strong>
                        WEMA FC vs {fixtureMap[selectedEvent.linkedFixtureId].opponent}
                      </strong>
                    </span>
                  </div>
                  <Link to="/fixtures" className="font-bold text-[#0B162C] underline">
                    Match Centre
                  </Link>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4">
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      downloadIcsFile([selectedEvent], `wema-fc-${selectedEvent.startDateKey}.ics`)
                    }
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 font-sans text-xs font-semibold text-[#0B162C]"
                  >
                    <Download className="h-3.5 w-3.5 text-[#9A7220]" aria-hidden="true" />
                    <span>Download .ics</span>
                  </button>
                  <a
                    href={buildGoogleCalendarUrl(selectedEvent)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#0B162C] px-3.5 py-2 font-sans text-xs font-semibold text-white"
                  >
                    <ExternalLink className="h-3.5 w-3.5 text-[#C89B3C]" aria-hidden="true" />
                    <span>Add to Google Calendar</span>
                  </a>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedEvent(null)}
                  className="min-h-[40px] rounded-lg border border-slate-300 px-4 py-2 font-sans text-xs font-semibold text-slate-700"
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
