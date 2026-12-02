import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  Calendar as CalendarIcon,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  History,
  MapPin,
  Plus,
  Search,
  Settings,
  XCircle,
} from 'lucide-react';
import {
  CALENDAR_EVENT_CATEGORIES,
  CalendarEventCategory,
  CalendarEventRecord,
  CalendarVisibility,
  ClubSettingsRecord,
  FixtureRecord,
  MediaAsset,
  PublicationStatus,
} from '@/src/types/club';
import {
  AdminRoleProfile,
  CalendarSettingsConfig,
  DEFAULT_CALENDAR_SETTINGS,
  PermissionKey,
  requiresApprovalForCategory,
} from '@/src/types/rbac';
import { saveCalendarEvent } from '@/src/services/calendarService';
import { saveClubSettings } from '@/src/services/clubSettingsService';
import { DirectImageUploadField } from '@/src/components/admin/ImageUploadField';
import {
  addDaysToDateKey,
  addMonthsToYearMonth,
  buildGoogleCalendarUrl,
  buildMonthGrid,
  buildWeekDateKeys,
  CALENDAR_CATEGORY_META,
  combineDateAndTimeEAT,
  downloadIcsFile,
  eventOccursOnDateKey,
  findDuplicateCalendarEvents,
  formatEventTimeRangeEAT,
  formatLongDateEAT,
  formatMonthHeadingEAT,
  formatShortDayEAT,
  getCalendarCategoryMeta,
  getDefaultReminderMinutesForCategory,
  getTodayDateKeyEAT,
  parseDateKeyParts,
  splitIsoToEATInputs,
} from '@/src/utils/calendarUtils';
import { CLUB_TIMEZONE_LABEL } from '@/src/utils/matchTime';

interface CalendarManagerPanelProps {
  actorUid: string;
  actorEmail: string;
  actorRole: string;
  isSuperAdmin: boolean;
  canPublish: boolean;
  hasPermission: (key: PermissionKey) => boolean;
  settings: ClubSettingsRecord;
  calendarEvents: CalendarEventRecord[];
  fixtures: FixtureRecord[];
  mediaList: MediaAsset[];
  roles: AdminRoleProfile[];
  onRefresh: () => Promise<void>;
}

type CalendarViewMode = 'month' | 'week' | 'day' | 'upcoming' | 'archive';

export function CalendarManagerPanel({
  actorUid,
  actorEmail,
  actorRole,
  isSuperAdmin,
  canPublish,
  hasPermission,
  settings,
  calendarEvents,
  fixtures,
  mediaList,
  roles,
  onRefresh,
}: CalendarManagerPanelProps) {
  const todayKey = useMemo(() => getTodayDateKeyEAT(), []);
  const todayParts = useMemo(() => parseDateKeyParts(todayKey), [todayKey]);

  const [viewMode, setViewMode] = useState<CalendarViewMode>('month');
  const [cursorYear, setCursorYear] = useState(todayParts.year);
  const [cursorMonth, setCursorMonth] = useState(todayParts.month);
  const [selectedDateKey, setSelectedDateKey] = useState(todayKey);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [visibilityFilter, setVisibilityFilter] = useState<'all' | CalendarVisibility>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');

  // Form state
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editReviewNotes, setEditReviewNotes] = useState<string | undefined>(undefined);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<CalendarEventCategory>('Upcoming fixtures');
  const [description, setDescription] = useState('');
  const [startDateKey, setStartDateKey] = useState(todayKey);
  const [startTime, setStartTime] = useState('15:00');
  const [endDateKey, setEndDateKey] = useState(todayKey);
  const [endTime, setEndTime] = useState('17:00');
  const [allDay, setAllDay] = useState(false);
  const [venue, setVenue] = useState('Benane Grounds, Garissa County');
  const [opponent, setOpponent] = useState('');
  const [competitionName, setCompetitionName] = useState('');
  const [responsibleAdminUid, setResponsibleAdminUid] = useState(actorUid);
  const [mediaId, setMediaId] = useState('');
  const [linkedFixtureId, setLinkedFixtureId] = useState('');
  const [visibility, setVisibility] = useState<CalendarVisibility>('public');
  const [reminderMinutesBefore, setReminderMinutesBefore] = useState<string>('');
  const [status, setStatus] = useState<PublicationStatus>('published');
  const [isCancelled, setIsCancelled] = useState(false);
  const [cancellationReason, setCancellationReason] = useState('');
  const [rescheduleReason, setRescheduleReason] = useState('');

  // Detail & audit expansion
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);
  const [showHistoryForId, setShowHistoryForId] = useState<string | null>(null);

  // Reminder policy config (Super Admin only)
  const [reminderConfig, setReminderConfig] = useState<CalendarSettingsConfig>(
    settings.calendarSettings || DEFAULT_CALENDAR_SETTINGS,
  );
  const [savingSettings, setSavingSettings] = useState(false);

  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const approvalRequired = requiresApprovalForCategory(
    settings.approvalPolicies,
    'calendar',
    isSuperAdmin,
    canPublish,
  );
  const canPublishCalendarDirectly = !approvalRequired;

  // Domain-scoped allowed categories
  const allowedCategories = useMemo<CalendarEventCategory[]>(() => {
    if (
      isSuperAdmin ||
      canPublish ||
      actorRole === 'club_admin' ||
      hasPermission('manageCalendar')
    ) {
      return [...CALENDAR_EVENT_CATEGORIES];
    }
    const set = new Set<CalendarEventCategory>();
    if (hasPermission('manageFixtures')) {
      set.add('Official football matches');
      set.add('Upcoming fixtures');
      set.add('Friendly matches');
      set.add('Tournaments and competitions');
    }
    if (hasPermission('managePlayers')) {
      set.add('Training sessions');
      set.add('Player registration deadlines');
    }
    if (
      hasPermission('editHistory') ||
      hasPermission('manageLegends') ||
      hasPermission('manageTrophies')
    ) {
      set.add('Award ceremonies');
      set.add('Trophy celebrations');
      set.add('Club anniversaries');
    }
    if (
      hasPermission('manageMedia') ||
      hasPermission('publishNews') ||
      hasPermission('manageCommunity')
    ) {
      set.add('Community activities');
      set.add('Club announcements');
    }
    return set.size > 0 ? Array.from(set) : [...CALENDAR_EVENT_CATEGORIES];
  }, [actorRole, canPublish, hasPermission, isSuperAdmin]);

  const activeAdmins = useMemo(
    () => roles.filter((r) => r.accountStatus === 'active'),
    [roles],
  );

  const filteredEvents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return calendarEvents.filter((ev) => {
      if (categoryFilter !== 'all' && ev.category !== categoryFilter) return false;
      if (visibilityFilter !== 'all' && ev.visibility !== visibilityFilter) return false;
      if (statusFilter !== 'all' && ev.status !== statusFilter) return false;
      if (q) {
        const hay = `${ev.title} ${ev.category} ${ev.venue} ${ev.opponent || ''} ${ev.competitionName || ''} ${ev.description}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [calendarEvents, categoryFilter, searchQuery, statusFilter, visibilityFilter]);

  const monthCells = useMemo(
    () => buildMonthGrid(cursorYear, cursorMonth, todayKey),
    [cursorYear, cursorMonth, todayKey],
  );

  const weekDateKeys = useMemo(
    () => buildWeekDateKeys(selectedDateKey),
    [selectedDateKey],
  );

  const dayEvents = useMemo(
    () => filteredEvents.filter((ev) => eventOccursOnDateKey(ev, selectedDateKey)),
    [filteredEvents, selectedDateKey],
  );

  const upcomingEvents = useMemo(
    () =>
      filteredEvents
        .filter((ev) => ev.status !== 'archived' && ev.endDateKey >= todayKey)
        .sort((a, b) => a.startAt.localeCompare(b.startAt)),
    [filteredEvents, todayKey],
  );

  const pastOrArchivedEvents = useMemo(
    () =>
      filteredEvents
        .filter((ev) => ev.status === 'archived' || ev.endDateKey < todayKey)
        .sort((a, b) => b.startAt.localeCompare(a.startAt)),
    [filteredEvents, todayKey],
  );

  const selectedEvent = useMemo(
    () => calendarEvents.find((ev) => ev.id === selectedEventId) || null,
    [calendarEvents, selectedEventId],
  );

  const duplicateMatches = useMemo(() => {
    if (!showForm || !title.trim() || !startDateKey) return [];
    return findDuplicateCalendarEvents(
      {
        id: editingId || undefined,
        title,
        category,
        startDateKey,
        endDateKey: endDateKey >= startDateKey ? endDateKey : startDateKey,
        venue,
      },
      calendarEvents,
    );
  }, [calendarEvents, category, editingId, endDateKey, showForm, startDateKey, title, venue]);

  const resetForm = (presetDateKey?: string) => {
    const baseDate = presetDateKey || selectedDateKey || todayKey;
    setEditingId(null);
    setEditReviewNotes(undefined);
    setTitle('');
    setCategory(allowedCategories[0] || 'Upcoming fixtures');
    setDescription('');
    setStartDateKey(baseDate);
    setStartTime('15:00');
    setEndDateKey(baseDate);
    setEndTime('17:00');
    setAllDay(false);
    setVenue('Benane Grounds, Garissa County');
    setOpponent('');
    setCompetitionName('');
    setResponsibleAdminUid(actorUid);
    setMediaId('');
    setLinkedFixtureId('');
    setVisibility('public');
    setReminderMinutesBefore('');
    setStatus(canPublishCalendarDirectly ? 'published' : 'pending_review');
    setIsCancelled(false);
    setCancellationReason('');
    setRescheduleReason('');
  };

  const openNewEventForm = (presetDateKey?: string) => {
    resetForm(presetDateKey);
    setShowForm(true);
    setFeedback(null);
    setErrorMsg(null);
  };

  const openEditEventForm = (ev: CalendarEventRecord) => {
    const startInputs = splitIsoToEATInputs(ev.startAt, ev.allDay);
    const endInputs = splitIsoToEATInputs(ev.endAt, ev.allDay);
    setEditingId(ev.id);
    setEditReviewNotes(ev.reviewNotes);
    setTitle(ev.title);
    setCategory(ev.category);
    setDescription(ev.description || '');
    setStartDateKey(startInputs.dateKey || ev.startDateKey);
    setStartTime(startInputs.timeHHmm || '15:00');
    setEndDateKey(endInputs.dateKey || ev.endDateKey || ev.startDateKey);
    setEndTime(endInputs.timeHHmm || '17:00');
    setAllDay(ev.allDay);
    setVenue(ev.venue);
    setOpponent(ev.opponent || '');
    setCompetitionName(ev.competitionName || '');
    setResponsibleAdminUid(ev.responsibleAdminUid || actorUid);
    setMediaId(ev.mediaId || '');
    setLinkedFixtureId(ev.linkedFixtureId || '');
    setVisibility(ev.visibility);
    setReminderMinutesBefore(
      typeof ev.reminderMinutesBefore === 'number' ? String(ev.reminderMinutesBefore) : '',
    );
    setStatus(ev.status);
    setIsCancelled(Boolean(ev.isCancelled));
    setCancellationReason(ev.cancellationReason || '');
    setRescheduleReason('');
    setShowForm(true);
    setFeedback(null);
    setErrorMsg(null);
  };

  const handleLinkFixtureChange = (fixtureId: string) => {
    setLinkedFixtureId(fixtureId);
    const fix = fixtures.find((f) => f.id === fixtureId);
    if (!fix) return;
    if (!title.trim()) {
      setTitle(fix.isHome ? `WEMA FC vs ${fix.opponent}` : `${fix.opponent} vs WEMA FC`);
    }
    setVenue(fix.venue || venue);
    setOpponent(fix.opponent || '');
    setCompetitionName(fix.competitionName || '');
    const split = splitIsoToEATInputs(fix.matchDate, false);
    if (split.dateKey) {
      setStartDateKey(split.dateKey);
      setEndDateKey(split.dateKey);
    }
    if (split.timeHHmm) {
      setStartTime(split.timeHHmm);
      const [hh, mm] = split.timeHHmm.split(':').map(Number);
      const endHr = (hh + 2) % 24;
      setEndTime(`${String(endHr).padStart(2, '0')}:${String(mm).padStart(2, '0')}`);
    }
  };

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

  const handleSaveEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setFeedback(null);

    const safeEndKey = endDateKey >= startDateKey ? endDateKey : startDateKey;
    const startAt = combineDateAndTimeEAT(startDateKey, startTime, allDay);
    const endAt = allDay
      ? combineDateAndTimeEAT(safeEndKey, '23:59', false)
      : combineDateAndTimeEAT(safeEndKey, endTime, false);

    const startMs = Date.parse(startAt);
    const endMs = Date.parse(endAt);
    if (Number.isNaN(startMs) || Number.isNaN(endMs) || endMs < startMs) {
      setErrorMsg(
        'End date & time in Africa/Nairobi (EAT) must be on or after the start date & time.',
      );
      return;
    }

    if (isCancelled && !cancellationReason.trim()) {
      setErrorMsg('Please provide a brief cancellation reason for the audit log.');
      return;
    }

    const assignedAdmin =
      activeAdmins.find((r) => r.uid === responsibleAdminUid) ||
      (responsibleAdminUid === actorUid
        ? { uid: actorUid, email: actorEmail, displayName: actorEmail }
        : undefined);

    setSaving(true);
    try {
      await saveCalendarEvent(actorUid, actorEmail, actorRole, canPublishCalendarDirectly, {
        id: editingId || undefined,
        title: title.trim(),
        category,
        description: description.trim(),
        startAt,
        endAt,
        allDay,
        multiDay: safeEndKey > startDateKey,
        venue: venue.trim() || 'Benane Grounds, Garissa County',
        opponent: opponent.trim() || undefined,
        competitionName: competitionName.trim() || undefined,
        responsibleAdminUid: assignedAdmin?.uid,
        responsibleAdminEmail: assignedAdmin?.email,
        responsibleAdminName: assignedAdmin?.displayName,
        mediaId: mediaId || undefined,
        linkedFixtureId: linkedFixtureId || undefined,
        visibility,
        status,
        reminderMinutesBefore:
          reminderMinutesBefore.trim() !== '' && !Number.isNaN(Number(reminderMinutesBefore))
            ? Number(reminderMinutesBefore)
            : undefined,
        isCancelled,
        cancellationReason: isCancelled ? cancellationReason.trim() : undefined,
        rescheduleReason: rescheduleReason.trim() || undefined,
      });

      await onRefresh();
      setShowForm(false);
      setFeedback(
        editingId
          ? `Calendar event "${title.trim()}" updated in Africa/Nairobi (EAT).`
          : canPublishCalendarDirectly && status === 'published'
            ? `Event "${title.trim()}" scheduled and published.`
            : `Event "${title.trim()}" saved (${canPublishCalendarDirectly ? status : 'queued for review'}).`,
      );
      resetForm();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save calendar event.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveReminderSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSuperAdmin) return;
    setSavingSettings(true);
    setFeedback(null);
    setErrorMsg(null);
    try {
      const { id: _id, updatedBy: _u, updatedAt: _t, ...rest } = settings;
      await saveClubSettings(
        actorUid,
        actorEmail,
        {
          ...rest,
          calendarSettings: reminderConfig,
        },
        {
          target: 'main',
          actorRole,
          summary: 'Updated Official Club Calendar EAT reminder thresholds.',
        },
      );
      await onRefresh();
      setFeedback('Official Club Calendar reminder thresholds updated for dashboard alerts.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save calendar reminder settings.');
    } finally {
      setSavingSettings(false);
    }
  };

  const resetFilters = () => {
    setSearchQuery('');
    setCategoryFilter('all');
    setVisibilityFilter('all');
    setStatusFilter('all');
  };

  const renderEventRow = (ev: CalendarEventRecord) => {
    const meta = getCalendarCategoryMeta(ev.category);
    const linkedMedia = ev.mediaId ? mediaList.find((m) => m.id === ev.mediaId) : undefined;
    const historyOpen = showHistoryForId === ev.id;

    return (
      <div
        key={ev.id}
        className={`rounded-xl border p-4 transition-colors ${
          ev.isCancelled
            ? 'border-red-200 bg-red-50/40'
            : selectedEventId === ev.id
              ? 'border-[#C89B3C] bg-amber-50/30'
              : 'border-slate-200 bg-white'
        }`}
      >
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex min-w-0 flex-1 gap-3.5">
            {linkedMedia ? (
              <img
                src={linkedMedia.url}
                alt={linkedMedia.altText || ev.title}
                className="h-16 w-20 shrink-0 rounded-lg border border-slate-200 object-cover"
              />
            ) : (
              <div
                className="flex h-16 w-16 shrink-0 flex-col items-center justify-center rounded-lg border border-slate-200 bg-[#0B162C] text-white"
              >
                <span className="font-sans text-[10px] font-bold text-[#C89B3C] uppercase">
                  {ev.startDateKey.slice(5, 7)}/{ev.startDateKey.slice(8, 10)}
                </span>
                <span className="font-sans text-[10px] text-slate-300">
                  {ev.startDateKey.slice(0, 4)}
                </span>
              </div>
            )}

            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="flex flex-wrap items-center gap-1.5">
                <span
                  className={`rounded border px-2 py-0.5 font-sans text-[11px] font-bold ${meta.badgeClass}`}
                >
                  {meta.category}
                </span>
                <span
                  className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 font-sans text-[11px] font-semibold ${
                    ev.visibility === 'internal'
                      ? 'border-purple-200 bg-purple-50 text-purple-900'
                      : 'border-emerald-200 bg-emerald-50 text-emerald-900'
                  }`}
                >
                  {ev.visibility === 'internal' ? (
                    <EyeOff className="h-3 w-3" aria-hidden="true" />
                  ) : (
                    <Eye className="h-3 w-3" aria-hidden="true" />
                  )}
                  <span>{ev.visibility === 'internal' ? 'Internal Only' : 'Public'}</span>
                </span>
                <span className="rounded border border-slate-200 bg-[#F8FAFC] px-2 py-0.5 font-sans text-[11px] font-semibold text-slate-700 uppercase">
                  {ev.status.replace('_', ' ')}
                </span>
                {ev.isCancelled && (
                  <span className="inline-flex items-center gap-1 rounded border border-red-300 bg-red-100 px-2 py-0.5 font-sans text-[11px] font-bold text-red-900 uppercase">
                    <XCircle className="h-3 w-3" aria-hidden="true" />
                    Cancelled
                  </span>
                )}
              </div>

              <h3 className="font-sans text-sm font-bold text-[#0B162C] sm:text-base">
                {ev.title}
              </h3>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-sans text-xs text-slate-600">
                <span className="inline-flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5 text-[#9A7220]" aria-hidden="true" />
                  {formatShortDayEAT(ev.startDateKey)} · {formatEventTimeRangeEAT(ev)}
                </span>
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5 text-[#9A7220]" aria-hidden="true" />
                  {ev.venue}
                </span>
              </div>

              {(ev.opponent || ev.competitionName || ev.responsibleAdminName) && (
                <p className="font-sans text-xs text-slate-500">
                  {ev.competitionName ? `${ev.competitionName}` : ''}
                  {ev.opponent ? ` · Opponent: ${ev.opponent}` : ''}
                  {ev.responsibleAdminName ? ` · Lead: ${ev.responsibleAdminName}` : ''}
                </p>
              )}

              {ev.reviewNotes && (
                <p className="rounded border border-amber-200 bg-amber-50 px-2.5 py-1.5 font-sans text-xs text-amber-900">
                  <strong>Reviewer Note:</strong> {ev.reviewNotes}
                </p>
              )}
              {ev.isCancelled && ev.cancellationReason && (
                <p className="font-sans text-xs font-medium text-red-800">
                  Reason: {ev.cancellationReason}
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => openEditEventForm(ev)}
              className="min-h-[38px] rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-sans text-xs font-semibold text-[#0B162C] hover:border-[#0B162C]"
            >
              Edit
            </button>
            <button
              type="button"
              onClick={() =>
                downloadIcsFile([ev], `wema-fc-${ev.startDateKey}-${ev.id.slice(0, 6)}.ics`)
              }
              className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-sans text-xs font-semibold text-[#0B162C] hover:border-[#C89B3C]"
              title="Download .ics calendar invite"
            >
              <Download className="h-3.5 w-3.5 text-[#9A7220]" aria-hidden="true" />
              <span>.ics</span>
            </button>
            <a
              href={buildGoogleCalendarUrl(ev)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-sans text-xs font-semibold text-[#0B162C] hover:border-[#C89B3C]"
              title="Add to Google Calendar"
            >
              <ExternalLink className="h-3.5 w-3.5 text-[#9A7220]" aria-hidden="true" />
              <span>Google Cal</span>
            </a>
            {ev.changeHistory && ev.changeHistory.length > 0 && (
              <button
                type="button"
                onClick={() => setShowHistoryForId(historyOpen ? null : ev.id)}
                className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-slate-200 bg-[#F8FAFC] px-2.5 py-1.5 font-sans text-xs font-semibold text-slate-700"
              >
                <History className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{ev.changeHistory.length}</span>
              </button>
            )}
          </div>
        </div>

        {historyOpen && ev.changeHistory && (
          <div className="mt-3 space-y-1.5 border-t border-slate-200 pt-3">
            <p className="font-sans text-[11px] font-bold text-slate-600 uppercase">
              Schedule Change History
            </p>
            {ev.changeHistory
              .slice()
              .reverse()
              .map((entry, idx) => (
                <div
                  key={`${ev.id}-hist-${idx}`}
                  className="flex flex-wrap items-center justify-between gap-2 rounded bg-[#F8FAFC] px-2.5 py-1.5 font-sans text-[11px] text-slate-700"
                >
                  <span>
                    <strong className="uppercase">{entry.changeType.replace('_', ' ')}:</strong>{' '}
                    {entry.summary}
                  </span>
                  <span className="text-slate-500">
                    {entry.changedByEmail} · {entry.changedAt.slice(0, 16).replace('T', ' ')} UTC
                  </span>
                </div>
              ))}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Header & Primary Controls */}
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 font-sans text-xs font-semibold text-[#9A7220] uppercase">
              <CalendarIcon className="h-4 w-4" aria-hidden="true" />
              <span>Authoritative Timezone: Africa/Nairobi · {CLUB_TIMEZONE_LABEL}</span>
            </div>
            <h2 className="type-card-title mt-1 uppercase text-[#0B162C]">
              WEMA FC Official Club Calendar
            </h2>
            <p className="mt-1 max-w-3xl font-sans text-sm text-slate-600">
              Schedule official matches, training sessions, AGMs, trophy celebrations, and club
              events. Public events publish to the club calendar; Internal events remain strictly
              visible only to authorized administrators.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() =>
                downloadIcsFile(
                  filteredEvents.filter((e) => !e.isCancelled && e.status !== 'archived'),
                  'wema-fc-club-calendar.ics',
                )
              }
              disabled={filteredEvents.length === 0}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 font-sans text-xs font-semibold text-[#0B162C] hover:border-[#0B162C] disabled:opacity-50"
            >
              <Download className="h-4 w-4 text-[#9A7220]" aria-hidden="true" />
              <span>Export Filtered (.ics)</span>
            </button>
            <button
              type="button"
              onClick={() => openNewEventForm()}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#0B162C] px-4 py-2 font-sans text-xs font-bold text-white hover:bg-[#132240]"
            >
              <Plus className="h-4 w-4 text-[#C89B3C]" aria-hidden="true" />
              <span>Schedule New Event</span>
            </button>
          </div>
        </div>

        {feedback && (
          <div
            role="status"
            className="mt-4 flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 font-sans text-xs text-emerald-900"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{feedback}</span>
          </div>
        )}
        {errorMsg && (
          <div
            role="alert"
            className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 font-sans text-xs text-red-800"
          >
            {errorMsg}
          </div>
        )}

        {/* View Switcher & Date Navigation */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4">
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                ['month', 'Month'],
                ['week', 'Week'],
                ['day', 'Day'],
                ['upcoming', `Upcoming (${upcomingEvents.length})`],
                ['archive', `Past & Archived (${pastOrArchivedEvents.length})`],
              ] as const
            ).map(([mode, label]) => (
              <button
                key={mode}
                type="button"
                onClick={() => setViewMode(mode)}
                className={`min-h-[38px] rounded-lg px-3 py-1.5 font-sans text-xs font-semibold transition-colors ${
                  viewMode === mode
                    ? 'bg-[#0B162C] text-white'
                    : 'border border-slate-200 bg-[#F8FAFC] text-slate-700 hover:border-[#0B162C]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleToday}
              className="min-h-[38px] rounded-lg border border-slate-300 px-3 py-1.5 font-sans text-xs font-semibold text-[#0B162C] hover:border-[#C89B3C]"
            >
              Today (EAT)
            </button>
            {(viewMode === 'month' || viewMode === 'week' || viewMode === 'day') && (
              <>
                <button
                  type="button"
                  onClick={() => handleNavigate(-1)}
                  aria-label="Previous period"
                  className="inline-flex h-[38px] w-[38px] items-center justify-center rounded-lg border border-slate-300 text-[#0B162C] hover:border-[#0B162C]"
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                </button>
                <span className="min-w-[160px] text-center font-sans text-xs font-bold text-[#0B162C] sm:text-sm">
                  {viewMode === 'month'
                    ? formatMonthHeadingEAT(cursorYear, cursorMonth)
                    : viewMode === 'week'
                      ? `${formatShortDayEAT(weekDateKeys[0])} – ${formatShortDayEAT(weekDateKeys[6])}`
                      : formatLongDateEAT(selectedDateKey)}
                </span>
                <button
                  type="button"
                  onClick={() => handleNavigate(1)}
                  aria-label="Next period"
                  className="inline-flex h-[38px] w-[38px] items-center justify-center rounded-lg border border-slate-300 text-[#0B162C] hover:border-[#0B162C]"
                >
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </>
            )}
          </div>
        </div>

        {/* Search & Filter Bar */}
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="relative lg:col-span-2">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search event, venue, opponent, competition..."
              className="min-h-[42px] w-full rounded-lg border border-slate-300 bg-[#F8FAFC] py-2 pr-3 pl-9 font-sans text-xs"
            />
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            aria-label="Filter by category"
            className="min-h-[42px] rounded-lg border border-slate-300 bg-white px-3 py-2 font-sans text-xs"
          >
            <option value="all">All 14 Event Categories</option>
            {CALENDAR_EVENT_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <select
            value={visibilityFilter}
            onChange={(e) => setVisibilityFilter(e.target.value as 'all' | CalendarVisibility)}
            aria-label="Filter by visibility"
            className="min-h-[42px] rounded-lg border border-slate-300 bg-white px-3 py-2 font-sans text-xs"
          >
            <option value="all">All Visibility</option>
            <option value="public">Public Events</option>
            <option value="internal">Internal Admin-Only</option>
          </select>

          <div className="flex gap-2">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              aria-label="Filter by publication status"
              className="min-h-[42px] flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 font-sans text-xs"
            >
              <option value="all">All Statuses</option>
              <option value="published">Published</option>
              <option value="approved">Approved</option>
              <option value="pending_review">Pending Review</option>
              <option value="under_review">Under Review</option>
              <option value="draft">Draft</option>
              <option value="rejected">Rejected</option>
              <option value="archived">Archived</option>
            </select>
            {(searchQuery ||
              categoryFilter !== 'all' ||
              visibilityFilter !== 'all' ||
              statusFilter !== 'all') && (
              <button
                type="button"
                onClick={resetFilters}
                className="min-h-[42px] rounded-lg border border-slate-300 px-2.5 font-sans text-xs font-semibold text-slate-700 hover:border-[#0B162C]"
              >
                Reset
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Create / Edit Calendar Event Drawer */}
      {showForm && (
        <form
          onSubmit={handleSaveEvent}
          className="space-y-5 rounded-xl border-2 border-[#C89B3C] bg-white p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
            <div>
              <h3 className="type-card-title uppercase text-[#0B162C]">
                {editingId ? 'Edit Calendar Event (EAT)' : 'Create Official Club Event (EAT)'}
              </h3>
              <p className="font-sans text-xs text-slate-500">
                All dates and times are stored and displayed in authoritative Africa/Nairobi time.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setShowForm(false);
                resetForm();
              }}
              className="rounded-lg border border-slate-300 px-3 py-1.5 font-sans text-xs font-semibold text-slate-700"
            >
              Close Form
            </button>
          </div>

          {editReviewNotes && (
            <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 font-sans text-xs text-amber-950">
              <strong>Reviewer Feedback:</strong> {editReviewNotes}
            </div>
          )}

          {duplicateMatches.length > 0 && (
            <div className="flex items-start gap-2.5 rounded-lg border border-amber-300 bg-amber-50 p-3.5 font-sans text-xs text-amber-950">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
              <div>
                <p className="font-bold">Possible Duplicate / Conflicting Event Detected</p>
                <p className="mt-0.5">
                  Found {duplicateMatches.length} overlapping event(s) on {startDateKey}:{' '}
                  {duplicateMatches.map((m) => `"${m.title}" (${m.venue})`).join(', ')}. Verify
                  before saving.
                </p>
              </div>
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block font-sans text-xs font-semibold text-slate-700">
                Event Title *
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. WEMA FC vs Garissa Stars"
                className="mt-1 min-h-[42px] w-full rounded-lg border border-slate-300 px-3 py-2 font-sans text-sm"
              />
            </div>

            <div>
              <label className="block font-sans text-xs font-semibold text-slate-700">
                Event Category *
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as CalendarEventCategory)}
                className="mt-1 min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-sans text-sm"
              >
                {(allowedCategories.includes(category)
                  ? allowedCategories
                  : [category, ...allowedCategories]
                ).map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* EAT Schedule Controls */}
          <div className="space-y-3 rounded-xl border border-slate-200 bg-[#F8FAFC] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-sans text-xs font-bold text-[#0B162C] uppercase">
                Date &amp; Time ({CLUB_TIMEZONE_LABEL})
              </span>
              <label className="inline-flex cursor-pointer items-center gap-2 font-sans text-xs font-semibold text-[#0B162C]">
                <input
                  type="checkbox"
                  checked={allDay}
                  onChange={(e) => setAllDay(e.target.checked)}
                />
                <span>All-day / multi-day event</span>
              </label>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label className="block font-sans text-[11px] font-semibold text-slate-700">
                  Start Date (EAT) *
                </label>
                <input
                  type="date"
                  required
                  value={startDateKey}
                  onChange={(e) => {
                    const next = e.target.value;
                    setStartDateKey(next);
                    if (!endDateKey || endDateKey < next) setEndDateKey(next);
                  }}
                  className="mt-1 min-h-[40px] w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-sans text-xs"
                />
              </div>

              {!allDay && (
                <div>
                  <label className="block font-sans text-[11px] font-semibold text-slate-700">
                    Start Time (EAT)
                  </label>
                  <input
                    type="time"
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    className="mt-1 min-h-[40px] w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-sans text-xs"
                  />
                </div>
              )}

              <div>
                <label className="block font-sans text-[11px] font-semibold text-slate-700">
                  End Date (EAT) *
                </label>
                <input
                  type="date"
                  required
                  min={startDateKey}
                  value={endDateKey}
                  onChange={(e) => setEndDateKey(e.target.value)}
                  className="mt-1 min-h-[40px] w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-sans text-xs"
                />
              </div>

              {!allDay && (
                <div>
                  <label className="block font-sans text-[11px] font-semibold text-slate-700">
                    End Time (EAT)
                  </label>
                  <input
                    type="time"
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                    className="mt-1 min-h-[40px] w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-sans text-xs"
                  />
                </div>
              )}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="block font-sans text-xs font-semibold text-slate-700">
                Venue / Location *
              </label>
              <input
                type="text"
                required
                value={venue}
                onChange={(e) => setVenue(e.target.value)}
                className="mt-1 min-h-[42px] w-full rounded-lg border border-slate-300 px-3 py-2 font-sans text-sm"
              />
            </div>
            <div>
              <label className="block font-sans text-xs font-semibold text-slate-700">
                Opponent (if match)
              </label>
              <input
                type="text"
                value={opponent}
                onChange={(e) => setOpponent(e.target.value)}
                placeholder="Optional opponent club"
                className="mt-1 min-h-[42px] w-full rounded-lg border border-slate-300 px-3 py-2 font-sans text-sm"
              />
            </div>
            <div>
              <label className="block font-sans text-xs font-semibold text-slate-700">
                Competition / Programme
              </label>
              <input
                type="text"
                value={competitionName}
                onChange={(e) => setCompetitionName(e.target.value)}
                placeholder="e.g. Garissa County League"
                className="mt-1 min-h-[42px] w-full rounded-lg border border-slate-300 px-3 py-2 font-sans text-sm"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="block font-sans text-xs font-semibold text-slate-700">
                Visibility Scope
              </label>
              <select
                value={visibility}
                onChange={(e) => setVisibility(e.target.value as CalendarVisibility)}
                className="mt-1 min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-sans text-xs"
              >
                <option value="public">Public (Visible on /calendar)</option>
                <option value="internal">Internal (Admins Only)</option>
              </select>
            </div>

            <div>
              <label className="block font-sans text-xs font-semibold text-slate-700">
                Publication Status
              </label>
              <select
                value={canPublishCalendarDirectly ? status : 'pending_review'}
                disabled={!canPublishCalendarDirectly && status === 'published'}
                onChange={(e) => setStatus(e.target.value as PublicationStatus)}
                className="mt-1 min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-sans text-xs"
              >
                {canPublishCalendarDirectly ? (
                  <>
                    <option value="published">Published</option>
                    <option value="approved">Approved</option>
                    <option value="draft">Draft</option>
                    <option value="pending_review">Pending Review</option>
                    <option value="archived">Archived</option>
                  </>
                ) : (
                  <>
                    <option value="pending_review">Submit for Review</option>
                    <option value="draft">Save as Draft</option>
                  </>
                )}
              </select>
            </div>

            <div>
              <label className="block font-sans text-xs font-semibold text-slate-700">
                Responsible Club Official
              </label>
              <select
                value={responsibleAdminUid}
                onChange={(e) => setResponsibleAdminUid(e.target.value)}
                className="mt-1 min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-sans text-xs"
              >
                {activeAdmins.length > 0 ? (
                  activeAdmins.map((r) => (
                    <option key={r.uid} value={r.uid}>
                      {r.displayName} ({r.email})
                    </option>
                  ))
                ) : (
                  <option value={actorUid}>{actorEmail}</option>
                )}
              </select>
            </div>

            <div>
              <label className="block font-sans text-xs font-semibold text-slate-700">
                Reminder Lead (Minutes)
              </label>
              <input
                type="number"
                min={0}
                max={43200}
                value={reminderMinutesBefore}
                onChange={(e) => setReminderMinutesBefore(e.target.value)}
                placeholder={`Default: ${getDefaultReminderMinutesForCategory(category, settings.calendarSettings)}m`}
                className="mt-1 min-h-[42px] w-full rounded-lg border border-slate-300 px-3 py-2 font-sans text-xs"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block font-sans text-xs font-semibold text-slate-700">
                Link Existing Match Fixture (Optional)
              </label>
              <select
                value={linkedFixtureId}
                onChange={(e) => handleLinkFixtureChange(e.target.value)}
                className="mt-1 min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-sans text-xs"
              >
                <option value="">No linked fixture</option>
                {fixtures
                  .filter((f) => f.status !== 'archived')
                  .map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.matchDate.slice(0, 10)} · {f.isHome ? `WEMA FC vs ${f.opponent}` : `${f.opponent} vs WEMA FC`} ({f.competitionName})
                    </option>
                  ))}
              </select>
            </div>

            {editingId && (
              <div>
                <label className="block font-sans text-xs font-semibold text-slate-700">
                  Reschedule Note (recorded if date/time/venue changed)
                </label>
                <input
                  type="text"
                  value={rescheduleReason}
                  onChange={(e) => setRescheduleReason(e.target.value)}
                  placeholder="Optional reason for time or venue adjustment"
                  className="mt-1 min-h-[42px] w-full rounded-lg border border-slate-300 px-3 py-2 font-sans text-xs"
                />
              </div>
            )}
          </div>

          <div>
            <label className="block font-sans text-xs font-semibold text-slate-700">
              Event Description / Official Notes *
            </label>
            <textarea
              rows={3}
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Provide verified event details, reporting times, or matchday guidance..."
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-sans text-sm"
            />
          </div>

          <DirectImageUploadField
            label="Event Poster / Banner Image (Direct Upload)"
            helperText="Upload from phone, tablet, or computer directly to Firebase Storage (/events)."
            category="Fixtures and competitions"
            targetFolder="events"
            value={mediaId}
            onChange={setMediaId}
            mediaList={mediaList}
            actorUid={actorUid}
            actorEmail={actorEmail}
            canPublish={canPublishCalendarDirectly}
            onMediaLibraryUpdated={onRefresh}
            defaultTitlePrefix={title.trim() || 'WEMA FC Event'}
            assignedSection="Official Club Calendar Event"
          />

          <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-4 space-y-2">
            <label className="inline-flex cursor-pointer items-center gap-2 font-sans text-xs font-bold text-red-900">
              <input
                type="checkbox"
                checked={isCancelled}
                onChange={(e) => setIsCancelled(e.target.checked)}
              />
              <span>Mark this event as Cancelled (retains audit record with notice)</span>
            </label>
            {isCancelled && (
              <input
                type="text"
                required={isCancelled}
                value={cancellationReason}
                onChange={(e) => setCancellationReason(e.target.value)}
                placeholder="Official cancellation reason *"
                className="min-h-[40px] w-full rounded-lg border border-red-300 bg-white px-3 py-1.5 font-sans text-xs"
              />
            )}
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              type="submit"
              disabled={saving}
              className="min-h-[44px] rounded-lg bg-[#0B162C] px-5 py-2.5 font-sans text-sm font-semibold text-white hover:bg-[#132240] disabled:opacity-60"
            >
              {saving
                ? 'Saving Event...'
                : editingId
                  ? 'Save Event Changes'
                  : canPublishCalendarDirectly && status === 'published'
                    ? 'Save & Publish Event'
                    : 'Save Event'}
            </button>
            <button
              type="button"
              onClick={() => {
                setShowForm(false);
                resetForm();
              }}
              className="min-h-[44px] rounded-lg border border-slate-300 px-4 py-2 font-sans text-sm font-semibold text-slate-700"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* MONTH VIEW */}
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
                    className={`min-h-[82px] rounded-lg border p-1.5 text-left transition-colors ${
                      isSelected
                        ? 'border-[#C89B3C] bg-amber-50/70 ring-1 ring-[#C89B3C]'
                        : cell.isToday
                          ? 'border-[#0B162C] bg-[#0B162C]/5'
                          : cell.inCurrentMonth
                            ? 'border-slate-200 bg-white hover:border-slate-400'
                            : 'border-slate-100 bg-slate-50/60 text-slate-400'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span
                        className={`font-sans text-xs font-bold ${
                          cell.isToday
                            ? 'rounded bg-[#0B162C] px-1.5 py-0.5 text-[#C89B3C]'
                            : ''
                        }`}
                      >
                        {cell.dayNumber}
                      </span>
                      {cellEvents.length > 0 && (
                        <span className="font-sans text-[10px] font-bold text-slate-500">
                          {cellEvents.length}
                        </span>
                      )}
                    </div>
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
                          +{cellEvents.length - 2} more
                        </p>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Selected Day Agenda Sidebar */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
            <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-3">
              <div>
                <p className="font-sans text-[11px] font-semibold text-[#9A7220] uppercase">
                  Selected Date (EAT)
                </p>
                <h3 className="font-sans text-sm font-bold text-[#0B162C]">
                  {formatLongDateEAT(selectedDateKey)}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => openNewEventForm(selectedDateKey)}
                className="inline-flex min-h-[36px] items-center gap-1 rounded-lg bg-[#0B162C] px-3 py-1.5 font-sans text-xs font-semibold text-white"
              >
                <Plus className="h-3.5 w-3.5 text-[#C89B3C]" aria-hidden="true" />
                <span>Add</span>
              </button>
            </div>

            {dayEvents.length === 0 ? (
              <p className="font-sans text-xs text-slate-500">
                No scheduled WEMA FC events on {selectedDateKey}.
              </p>
            ) : (
              <div className="space-y-3">
                {dayEvents.map((ev) => {
                  const meta = getCalendarCategoryMeta(ev.category);
                  return (
                    <div
                      key={ev.id}
                      onClick={() => setSelectedEventId(ev.id)}
                      className="cursor-pointer rounded-lg border border-slate-200 bg-[#F8FAFC] p-3 hover:border-[#C89B3C]"
                    >
                      <span
                        className={`inline-block rounded border px-1.5 py-0.5 font-sans text-[10px] font-bold ${meta.badgeClass}`}
                      >
                        {meta.shortLabel}
                      </span>
                      <p className="mt-1 font-sans text-xs font-bold text-[#0B162C]">{ev.title}</p>
                      <p className="mt-0.5 font-sans text-[11px] text-slate-600">
                        {formatEventTimeRangeEAT(ev)} · {ev.venue}
                      </p>
                      <div className="mt-2 flex gap-2">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            openEditEventForm(ev);
                          }}
                          className="font-sans text-[11px] font-bold text-[#0B162C] underline"
                        >
                          Edit Event
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* WEEK VIEW */}
      {viewMode === 'week' && (
        <div className="grid gap-3 md:grid-cols-7">
          {weekDateKeys.map((dateKey) => {
            const items = filteredEvents.filter((ev) => eventOccursOnDateKey(ev, dateKey));
            const isToday = dateKey === todayKey;
            return (
              <div
                key={dateKey}
                className={`flex flex-col rounded-xl border p-3 ${
                  isToday ? 'border-[#C89B3C] bg-amber-50/40' : 'border-slate-200 bg-white'
                }`}
              >
                <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                  <span className="font-sans text-xs font-bold text-[#0B162C]">
                    {formatShortDayEAT(dateKey)}
                  </span>
                  <button
                    type="button"
                    onClick={() => openNewEventForm(dateKey)}
                    className="rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-[#0B162C]"
                    title={`Add event on ${dateKey}`}
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
                <div className="mt-2.5 space-y-2">
                  {items.length === 0 ? (
                    <p className="font-sans text-[11px] text-slate-400">Open schedule</p>
                  ) : (
                    items.map((ev) => {
                      const meta = getCalendarCategoryMeta(ev.category);
                      return (
                        <button
                          key={ev.id}
                          type="button"
                          onClick={() => openEditEventForm(ev)}
                          className="w-full rounded-lg border border-slate-200 bg-[#F8FAFC] p-2 text-left hover:border-[#C89B3C]"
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

      {/* DAY VIEW */}
      {viewMode === 'day' && (
        <div className="space-y-3">
          {dayEvents.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white p-6 text-center font-sans text-sm text-slate-500">
              No scheduled WEMA FC events on {formatLongDateEAT(selectedDateKey)}.
            </div>
          ) : (
            dayEvents.map(renderEventRow)
          )}
        </div>
      )}

      {/* UPCOMING LIST VIEW */}
      {viewMode === 'upcoming' && (
        <div className="space-y-3">
          {upcomingEvents.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white p-6 text-center font-sans text-sm text-slate-500">
              No upcoming events match your current filters.
            </div>
          ) : (
            upcomingEvents.map(renderEventRow)
          )}
        </div>
      )}

      {/* PAST & ARCHIVED VIEW */}
      {viewMode === 'archive' && (
        <div className="space-y-3">
          {pastOrArchivedEvents.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white p-6 text-center font-sans text-sm text-slate-500">
              No past or archived calendar events match your current filters.
            </div>
          ) : (
            pastOrArchivedEvents.map(renderEventRow)
          )}
        </div>
      )}

      {/* Quick Detail Panel if clicked from Month view */}
      {selectedEvent && viewMode === 'month' && (
        <div className="space-y-2">
          <p className="font-sans text-xs font-bold text-slate-500 uppercase">
            Selected Event Details
          </p>
          {renderEventRow(selectedEvent)}
        </div>
      )}

      {/* Category Color Legend */}
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <p className="font-sans text-xs font-bold text-[#0B162C] uppercase">
          Official Club Calendar Category Legend
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          {CALENDAR_EVENT_CATEGORIES.map((cat) => {
            const meta = CALENDAR_CATEGORY_META[cat];
            return (
              <span
                key={cat}
                className={`rounded border px-2 py-0.5 font-sans text-[11px] font-semibold ${meta.badgeClass}`}
              >
                {cat}
              </span>
            );
          })}
        </div>
      </div>

      {/* Super Admin Reminder & Notification Lead Times */}
      {isSuperAdmin && (
        <form
          onSubmit={handleSaveReminderSettings}
          className="rounded-xl border border-slate-200 bg-white p-6 space-y-4"
        >
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#0B162C] text-[#C89B3C]">
              <Bell className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h3 className="type-card-title uppercase text-[#0B162C]">
                Calendar Reminder &amp; Alert Windows (Platform Owner Setting)
              </h3>
              <p className="font-sans text-xs text-slate-600">
                Configure how many minutes before each event category the Admin Dashboard displays
                in-app countdown reminder alerts in Africa/Nairobi (EAT). Set 0 to disable a
                category window.
              </p>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {(
              [
                ['matchReminderMinutes', 'Matches & Fixtures (mins)'],
                ['trainingReminderMinutes', 'Training & Registration (mins)'],
                ['meetingReminderMinutes', 'Club Meetings & AGM (mins)'],
                ['tournamentReminderMinutes', 'Tournaments (mins)'],
                ['specialEventReminderMinutes', 'Ceremonies & Specials (mins)'],
              ] as const
            ).map(([field, label]) => (
              <div key={field}>
                <label className="block font-sans text-[11px] font-semibold text-slate-700">
                  {label}
                </label>
                <input
                  type="number"
                  min={0}
                  max={43200}
                  value={reminderConfig[field]}
                  onChange={(e) =>
                    setReminderConfig((prev) => ({
                      ...prev,
                      [field]: Math.max(0, Math.min(43200, Number(e.target.value) || 0)),
                    }))
                  }
                  className="mt-1 min-h-[40px] w-full rounded-lg border border-slate-300 px-3 py-1.5 font-sans text-xs"
                />
              </div>
            ))}
          </div>

          <button
            type="submit"
            disabled={savingSettings}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-[#0B162C] px-4 py-2 font-sans text-xs font-semibold text-white hover:bg-[#132240] disabled:opacity-60"
          >
            <Settings className="h-3.5 w-3.5 text-[#C89B3C]" aria-hidden="true" />
            <span>{savingSettings ? 'Saving Reminder Settings...' : 'Save Reminder Settings'}</span>
          </button>
        </form>
      )}
    </div>
  );
}
