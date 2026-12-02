import {
  addDoc,
  collection,
  deleteField,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '@/src/lib/firebase';
import {
  CalendarChangeHistoryEntry,
  CalendarEventCategory,
  CalendarEventRecord,
  CalendarVisibility,
  FixtureRecord,
  PublicationStatus,
} from '@/src/types/club';
import { logAdminAction } from '@/src/services/auditService';
import { clampString, timestampToIso } from '@/src/services/firestoreUtils';
import { toDateKeyEAT } from '@/src/utils/calendarUtils';

function sanitizeCalendarStatus(status: PublicationStatus, canPublish: boolean): PublicationStatus {
  if (canPublish) return status;
  if (status === 'published' || status === 'approved' || status === 'archived') {
    return 'pending_review';
  }
  return status;
}

function mapCalendarEvent(id: string, data: Record<string, unknown>): CalendarEventRecord {
  const startAt = String(data.startAt ?? new Date().toISOString());
  const endAt = String(data.endAt ?? startAt);
  const startDateKey =
    typeof data.startDateKey === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(data.startDateKey)
      ? data.startDateKey
      : toDateKeyEAT(startAt);
  const endDateKey =
    typeof data.endDateKey === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(data.endDateKey)
      ? data.endDateKey
      : toDateKeyEAT(endAt);

  return {
    id,
    title: String(data.title ?? ''),
    category: (data.category as CalendarEventCategory) || 'Other special events',
    description: String(data.description ?? ''),
    startAt,
    endAt,
    startDateKey,
    endDateKey,
    allDay: Boolean(data.allDay),
    multiDay: Boolean(data.multiDay || endDateKey > startDateKey),
    venue: String(data.venue ?? 'Benane Grounds, Garissa County'),
    opponent: data.opponent ? String(data.opponent) : undefined,
    competitionName: data.competitionName ? String(data.competitionName) : undefined,
    responsibleAdminUid: data.responsibleAdminUid ? String(data.responsibleAdminUid) : undefined,
    responsibleAdminEmail: data.responsibleAdminEmail
      ? String(data.responsibleAdminEmail)
      : undefined,
    responsibleAdminName: data.responsibleAdminName ? String(data.responsibleAdminName) : undefined,
    mediaId: data.mediaId ? String(data.mediaId) : undefined,
    linkedFixtureId: data.linkedFixtureId ? String(data.linkedFixtureId) : undefined,
    visibility: data.visibility === 'internal' ? 'internal' : 'public',
    status: (data.status as PublicationStatus) || 'draft',
    reminderMinutesBefore:
      typeof data.reminderMinutesBefore === 'number' ? data.reminderMinutesBefore : undefined,
    isCancelled: Boolean(data.isCancelled),
    cancellationReason: data.cancellationReason ? String(data.cancellationReason) : undefined,
    reviewNotes: data.reviewNotes ? String(data.reviewNotes) : undefined,
    changeHistory: Array.isArray(data.changeHistory)
      ? (data.changeHistory as CalendarChangeHistoryEntry[])
      : [],
    authorId: String(data.authorId ?? ''),
    createdAt: timestampToIso(data.createdAt),
    updatedAt: timestampToIso(data.updatedAt),
  };
}

export async function fetchPublicCalendarEvents(): Promise<CalendarEventRecord[]> {
  const path = 'calendarEvents';
  try {
    const q = query(
      collection(db, path),
      where('status', '==', 'published'),
      where('visibility', '==', 'public'),
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapCalendarEvent(d.id, d.data()))
      .sort((a, b) => a.startAt.localeCompare(b.startAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchAdminCalendarEvents(): Promise<CalendarEventRecord[]> {
  const path = 'calendarEvents';
  try {
    const snap = await getDocs(collection(db, path));
    return snap.docs
      .map((d) => mapCalendarEvent(d.id, d.data()))
      .sort((a, b) => a.startAt.localeCompare(b.startAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export interface SaveCalendarEventInput {
  id?: string;
  title: string;
  category: CalendarEventCategory;
  description: string;
  startAt: string;
  endAt: string;
  allDay: boolean;
  multiDay?: boolean;
  venue: string;
  opponent?: string;
  competitionName?: string;
  responsibleAdminUid?: string;
  responsibleAdminEmail?: string;
  responsibleAdminName?: string;
  mediaId?: string;
  linkedFixtureId?: string;
  visibility: CalendarVisibility;
  status: PublicationStatus;
  reminderMinutesBefore?: number;
  isCancelled?: boolean;
  cancellationReason?: string;
  rescheduleReason?: string;
}

export async function saveCalendarEvent(
  actorUid: string,
  actorEmail: string,
  actorRole: string,
  canPublish: boolean,
  input: SaveCalendarEventInput,
): Promise<string> {
  const startMs = Date.parse(input.startAt);
  const endMs = Date.parse(input.endAt);
  if (Number.isNaN(startMs) || Number.isNaN(endMs)) {
    throw new Error('Start and end dates must be valid Africa/Nairobi timestamps.');
  }
  if (endMs < startMs) {
    throw new Error('End date & time cannot be earlier than the start date & time.');
  }

  const startDateKey = toDateKeyEAT(input.startAt);
  const endDateKey = toDateKeyEAT(input.endAt);
  const multiDay = Boolean(input.multiDay || endDateKey > startDateKey);
  const safeStatus = sanitizeCalendarStatus(input.status, canPublish);

  if (input.id) {
    const path = `calendarEvents/${input.id}`;
    const ref = doc(db, 'calendarEvents', input.id);
    try {
      const existingSnap = await getDoc(ref);
      const existing = existingSnap.exists()
        ? mapCalendarEvent(existingSnap.id, existingSnap.data())
        : null;

      const scheduleChanged = Boolean(
        existing &&
          (existing.startAt !== input.startAt ||
            existing.endAt !== input.endAt ||
            existing.venue !== input.venue.trim()),
      );

      const nextHistory: CalendarChangeHistoryEntry[] = [...(existing?.changeHistory || [])];
      const changeType: CalendarChangeHistoryEntry['changeType'] = input.isCancelled
        ? 'cancelled'
        : scheduleChanged
          ? 'rescheduled'
          : existing && existing.status !== safeStatus
            ? 'status_changed'
            : 'updated';

      const summaryNote =
        input.isCancelled && input.cancellationReason?.trim()
          ? `Event cancelled: ${input.cancellationReason.trim()}`
          : scheduleChanged
            ? `Rescheduled in EAT${input.rescheduleReason?.trim() ? ` (${input.rescheduleReason.trim()})` : ''}: ${startDateKey} – ${endDateKey} @ ${input.venue.trim()}`
            : `Updated event details (${safeStatus}).`;

      nextHistory.push({
        changedAt: new Date().toISOString(),
        changedByUid: actorUid,
        changedByEmail: clampString(actorEmail, 200),
        changeType,
        summary: clampString(summaryNote, 300),
      });

      const updateData: Record<string, unknown> = {
        title: clampString(input.title, 160),
        category: input.category,
        description: clampString(input.description, 4000),
        startAt: clampString(input.startAt, 40),
        endAt: clampString(input.endAt, 40),
        startDateKey,
        endDateKey,
        allDay: Boolean(input.allDay),
        multiDay,
        venue: clampString(input.venue, 160),
        opponent: input.opponent?.trim() ? clampString(input.opponent, 120) : deleteField(),
        competitionName: input.competitionName?.trim()
          ? clampString(input.competitionName, 160)
          : deleteField(),
        responsibleAdminUid: input.responsibleAdminUid?.trim()
          ? clampString(input.responsibleAdminUid, 128)
          : deleteField(),
        responsibleAdminEmail: input.responsibleAdminEmail?.trim()
          ? clampString(input.responsibleAdminEmail, 200)
          : deleteField(),
        responsibleAdminName: input.responsibleAdminName?.trim()
          ? clampString(input.responsibleAdminName, 120)
          : deleteField(),
        mediaId: input.mediaId?.trim() ? clampString(input.mediaId, 128) : deleteField(),
        linkedFixtureId: input.linkedFixtureId?.trim()
          ? clampString(input.linkedFixtureId, 128)
          : deleteField(),
        visibility: input.visibility,
        status: safeStatus,
        reminderMinutesBefore:
          typeof input.reminderMinutesBefore === 'number' && !Number.isNaN(input.reminderMinutesBefore)
            ? Math.min(43200, Math.max(0, Math.round(input.reminderMinutesBefore)))
            : deleteField(),
        isCancelled: Boolean(input.isCancelled),
        cancellationReason: input.cancellationReason?.trim()
          ? clampString(input.cancellationReason, 300)
          : deleteField(),
        changeHistory: nextHistory.slice(-50),
        updatedAt: serverTimestamp(),
      };

      await updateDoc(ref, updateData);

      await logAdminAction({
        actorUid,
        actorEmail,
        actorRole,
        action: input.isCancelled
          ? 'calendar_cancel'
          : scheduleChanged
            ? 'calendar_reschedule'
            : 'calendar_update',
        collectionName: 'calendarEvents',
        recordId: input.id,
        summary: `${summaryNote} — "${input.title}"`,
        previousValue: existing ? `${existing.startAt} (${existing.status})` : undefined,
        newValue: `${input.startAt} (${safeStatus})`,
        approvalStatus: safeStatus,
      });

      return input.id;
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  }

  try {
    const initialHistory: CalendarChangeHistoryEntry[] = [
      {
        changedAt: new Date().toISOString(),
        changedByUid: actorUid,
        changedByEmail: clampString(actorEmail, 200),
        changeType: 'created',
        summary: `Scheduled in Africa/Nairobi (EAT): ${startDateKey} (${input.visibility})`,
      },
    ];

    const createData: Record<string, unknown> = {
      title: clampString(input.title, 160),
      category: input.category,
      description: clampString(input.description, 4000),
      startAt: clampString(input.startAt, 40),
      endAt: clampString(input.endAt, 40),
      startDateKey,
      endDateKey,
      allDay: Boolean(input.allDay),
      multiDay,
      venue: clampString(input.venue, 160),
      visibility: input.visibility,
      status: safeStatus,
      isCancelled: Boolean(input.isCancelled),
      changeHistory: initialHistory,
      authorId: actorUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    if (input.opponent?.trim()) createData.opponent = clampString(input.opponent, 120);
    if (input.competitionName?.trim()) {
      createData.competitionName = clampString(input.competitionName, 160);
    }
    if (input.responsibleAdminUid?.trim()) {
      createData.responsibleAdminUid = clampString(input.responsibleAdminUid, 128);
    }
    if (input.responsibleAdminEmail?.trim()) {
      createData.responsibleAdminEmail = clampString(input.responsibleAdminEmail, 200);
    }
    if (input.responsibleAdminName?.trim()) {
      createData.responsibleAdminName = clampString(input.responsibleAdminName, 120);
    }
    if (input.mediaId?.trim()) createData.mediaId = clampString(input.mediaId, 128);
    if (input.linkedFixtureId?.trim()) {
      createData.linkedFixtureId = clampString(input.linkedFixtureId, 128);
    }
    if (
      typeof input.reminderMinutesBefore === 'number' &&
      !Number.isNaN(input.reminderMinutesBefore)
    ) {
      createData.reminderMinutesBefore = Math.min(
        43200,
        Math.max(0, Math.round(input.reminderMinutesBefore)),
      );
    }
    if (input.cancellationReason?.trim()) {
      createData.cancellationReason = clampString(input.cancellationReason, 300);
    }

    const created = await addDoc(collection(db, 'calendarEvents'), createData);

    await logAdminAction({
      actorUid,
      actorEmail,
      actorRole,
      action: 'calendar_create',
      collectionName: 'calendarEvents',
      recordId: created.id,
      summary: `Created calendar event "${input.title}" (${input.category}, ${startDateKey}).`,
      newValue: `${input.startAt} (${safeStatus})`,
      approvalStatus: safeStatus,
    });

    return created.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'calendarEvents');
  }
}

export async function syncFixtureToCalendarEvent(params: {
  actorUid: string;
  actorEmail: string;
  actorRole: string;
  canPublish: boolean;
  fixture: FixtureRecord;
  existingEvents: CalendarEventRecord[];
}): Promise<string> {
  const startIso = params.fixture.matchDate.includes('T')
    ? params.fixture.matchDate
    : `${params.fixture.matchDate}T15:00:00+03:00`;
  const startDate = new Date(startIso);
  const endDate = new Date((Number.isNaN(startDate.getTime()) ? Date.now() : startDate.getTime()) + 2 * 60 * 60 * 1000);
  const existing = params.existingEvents.find(
    (ev) => ev.linkedFixtureId === params.fixture.id || ev.id === params.fixture.linkedCalendarEventId,
  );

  const category: CalendarEventCategory =
    params.fixture.matchType === 'Friendly'
      ? 'Friendly matches'
      : params.fixture.matchType === 'Tournament'
        ? 'Tournaments and competitions'
        : params.fixture.matchState === 'scheduled'
          ? 'Upcoming fixtures'
          : 'Official football matches';

  const eventId = await saveCalendarEvent(
    params.actorUid,
    params.actorEmail,
    params.actorRole,
    params.canPublish,
    {
      id: existing?.id,
      title: `WEMA FC vs ${params.fixture.opponent}`,
      category,
      description:
        params.fixture.matchReport?.trim() ||
        `${params.fixture.competitionName} (${params.fixture.isHome ? 'Home' : 'Away'}) at ${params.fixture.venue}.`,
      startAt: Number.isNaN(startDate.getTime()) ? new Date().toISOString() : startDate.toISOString(),
      endAt: endDate.toISOString(),
      allDay: false,
      venue: params.fixture.venue,
      opponent: params.fixture.opponent,
      competitionName: params.fixture.competitionName,
      mediaId: params.fixture.mediaId,
      linkedFixtureId: params.fixture.id,
      visibility: 'public',
      status: params.fixture.status,
      isCancelled: params.fixture.matchState === 'cancelled',
      cancellationReason:
        params.fixture.matchState === 'cancelled'
          ? 'Fixture marked as cancelled in Match Centre.'
          : undefined,
    },
  );

  return eventId;
}
