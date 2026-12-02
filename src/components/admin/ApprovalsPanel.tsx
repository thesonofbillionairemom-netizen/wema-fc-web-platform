import { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ClipboardCheck,
  Clock,
  FileCheck2,
  MessageSquareWarning,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import {
  CalendarEventRecord,
  ClubSettingsRecord,
  CoachStaffRecord,
  FixtureRecord,
  HallOfFameEntry,
  HistoryMilestoneRecord,
  LineupRecord,
  MediaAsset,
  NewsArticleRecord,
  PlayerRecord,
  PublicationStatus,
  SeasonArchiveRecord,
  TrophyRecord,
} from '@/src/types/club';
import { ApprovalPoliciesConfig, ChangeRequestRecord } from '@/src/types/rbac';
import { publishDraftClubSettings, saveClubSettings } from '@/src/services/clubSettingsService';
import { syncStorageAssetVisibility } from '@/src/services/mediaService';
import { reviewChangeRequest, updateRecordPublicationStatus } from '@/src/services/rbacService';

interface ApprovalsPanelProps {
  actorUid: string;
  actorEmail: string;
  actorRole: string;
  isSuperAdmin: boolean;
  canApprove: boolean;
  settings: ClubSettingsRecord;
  changeRequests: ChangeRequestRecord[];
  mediaList: MediaAsset[];
  trophies: TrophyRecord[];
  players: PlayerRecord[];
  coaches: CoachStaffRecord[];
  seasonArchives: SeasonArchiveRecord[];
  calendarEvents: CalendarEventRecord[];
  hallOfFame: HallOfFameEntry[];
  history: HistoryMilestoneRecord[];
  lineups: LineupRecord[];
  fixtures: FixtureRecord[];
  news: NewsArticleRecord[];
  onRefresh: () => Promise<void>;
}

type PendingCollectionName =
  | 'trophies'
  | 'media'
  | 'players'
  | 'coaches'
  | 'seasonArchives'
  | 'calendarEvents'
  | 'hallOfFame'
  | 'historyMilestones'
  | 'lineups'
  | 'fixtures'
  | 'news';

interface PendingContentItem {
  collectionName: PendingCollectionName;
  collectionLabel: string;
  id: string;
  title: string;
  meta: string;
  status: PublicationStatus;
  reviewNotes?: string;
}

const DEFAULT_POLICIES: ApprovalPoliciesConfig = {
  requireApprovalForEditors: true,
  requireApprovalForHomepageDesign: false,
  requireApprovalForFixtures: true,
  requireApprovalForPlayers: true,
  requireApprovalForTrophies: true,
  requireApprovalForHistory: true,
  requireApprovalForNews: true,
  requireApprovalForMedia: true,
  requireApprovalForCalendar: true,
};

export function ApprovalsPanel({
  actorUid,
  actorEmail,
  actorRole,
  isSuperAdmin,
  canApprove,
  settings,
  changeRequests,
  mediaList,
  trophies,
  players,
  coaches,
  seasonArchives,
  calendarEvents,
  hallOfFame,
  history,
  lineups,
  fixtures,
  news,
  onRefresh,
}: ApprovalsPanelProps) {
  const [reviewNotesMap, setReviewNotesMap] = useState<Record<string, string>>({});
  const [contentNotesMap, setContentNotesMap] = useState<Record<string, string>>({});
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [savingPolicies, setSavingPolicies] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [policyDraft, setPolicyDraft] = useState<ApprovalPoliciesConfig>(() => ({
    ...DEFAULT_POLICIES,
    ...(settings.approvalPolicies || {}),
  }));

  useEffect(() => {
    setPolicyDraft({
      ...DEFAULT_POLICIES,
      ...(settings.approvalPolicies || {}),
    });
  }, [settings]);

  const pendingItems = useMemo<PendingContentItem[]>(() => {
    const items: PendingContentItem[] = [];
    const pushIfWaiting = (
      collectionName: PendingCollectionName,
      collectionLabel: string,
      id: string,
      title: string,
      meta: string,
      status: PublicationStatus,
      reviewNotes?: string,
    ) => {
      if (
        status === 'pending_review' ||
        status === 'under_review' ||
        status === 'approved' ||
        status === 'rejected'
      ) {
        items.push({
          collectionName,
          collectionLabel,
          id,
          title,
          meta,
          status,
          reviewNotes,
        });
      }
    };

    mediaList.forEach((m) =>
      pushIfWaiting('media', 'Club Media', m.id, m.title, m.category, m.status, m.reviewNotes),
    );
    trophies.forEach((t) =>
      pushIfWaiting(
        'trophies',
        'Trophy Cabinet',
        t.id,
        t.title,
        `${t.seasonYear} · ${t.competitionName}`,
        t.status,
        t.reviewNotes,
      ),
    );
    players.forEach((p) =>
      pushIfWaiting(
        'players',
        'Squad Directory',
        p.id,
        p.fullName,
        `${p.position} · ${p.seasonYear}`,
        p.status,
        p.reviewNotes,
      ),
    );
    coaches.forEach((c) =>
      pushIfWaiting(
        'coaches',
        'Coaches & Technical Staff',
        c.id,
        c.fullName,
        `${c.roleTitle} · ${c.seasonYears}`,
        c.status,
        c.reviewNotes,
      ),
    );
    seasonArchives.forEach((s) =>
      pushIfWaiting(
        'seasonArchives',
        '2010+ Season Archives',
        s.id,
        `${s.seasonYear} Season`,
        s.competitionsSummary || s.finalStanding || 'Season Archive',
        s.status,
        s.reviewNotes,
      ),
    );
    calendarEvents.forEach((ev) =>
      pushIfWaiting(
        'calendarEvents',
        'Official Club Calendar',
        ev.id,
        ev.title,
        `${ev.category} · ${ev.startDateKey} EAT`,
        ev.status,
        ev.reviewNotes,
      ),
    );
    hallOfFame.forEach((h) =>
      pushIfWaiting(
        'hallOfFame',
        'Hall of Fame',
        h.id,
        h.fullName,
        `${h.roleOrPosition} · ${h.yearsAssociated}`,
        h.status,
        h.reviewNotes,
      ),
    );
    history.forEach((m) =>
      pushIfWaiting(
        'historyMilestones',
        'Club History',
        m.id,
        `${m.year} · ${m.title}`,
        m.dateLabel,
        m.status,
        m.reviewNotes,
      ),
    );
    lineups.forEach((l) =>
      pushIfWaiting(
        'lineups',
        'Tactical Lineups',
        l.id,
        l.title,
        `${l.formation} · ${l.seasonYear}`,
        l.status,
        l.reviewNotes,
      ),
    );
    fixtures.forEach((f) =>
      pushIfWaiting(
        'fixtures',
        'Fixtures & Results',
        f.id,
        `WEMA FC vs ${f.opponent}`,
        `${f.competitionName} · ${f.matchDate}`,
        f.status,
        f.reviewNotes,
      ),
    );
    news.forEach((n) =>
      pushIfWaiting('news', 'Newsroom', n.id, n.title, n.category, n.status, n.reviewNotes),
    );

    const priority: Record<PublicationStatus, number> = {
      pending_review: 0,
      under_review: 1,
      approved: 2,
      rejected: 3,
      draft: 4,
      published: 5,
      archived: 6,
    };

    return items.sort((a, b) => {
      const diff = (priority[a.status] ?? 9) - (priority[b.status] ?? 9);
      if (diff !== 0) return diff;
      return a.collectionLabel.localeCompare(b.collectionLabel);
    });
  }, [
    mediaList,
    trophies,
    players,
    coaches,
    seasonArchives,
    calendarEvents,
    hallOfFame,
    history,
    lineups,
    fixtures,
    news,
  ]);

  const handleReviewChangeRequest = async (
    req: ChangeRequestRecord,
    decision: 'under_review' | 'approved' | 'published' | 'rejected' | 'draft',
  ) => {
    setBusyKey(req.id);
    setFeedback(null);
    setErrorMsg(null);
    try {
      if (
        decision === 'published' &&
        (req.targetType === 'homepage_design' || req.targetType === 'club_branding')
      ) {
        await publishDraftClubSettings(actorUid, actorEmail, actorRole);
      }

      await reviewChangeRequest({
        actorUid,
        actorEmail,
        actorRole,
        request: req,
        decision,
        reviewNotes: reviewNotesMap[req.id],
      });

      setFeedback(`Change request "${req.title}" marked as ${decision}.`);
      await onRefresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to review change request.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleContentDecision = async (
    item: PendingContentItem,
    nextStatus: 'under_review' | 'approved' | 'published' | 'draft' | 'rejected',
  ) => {
    const key = `${item.collectionName}:${item.id}`;
    const note = (contentNotesMap[key] ?? '').trim();
    if ((nextStatus === 'draft' || nextStatus === 'rejected') && !note) {
      setErrorMsg(
        `Please enter concise reviewer notes explaining why "${item.title}" is ${
          nextStatus === 'draft' ? 'returned for corrections' : 'rejected'
        }.`,
      );
      return;
    }

    setBusyKey(key);
    setFeedback(null);
    setErrorMsg(null);
    try {
      await updateRecordPublicationStatus({
        actorUid,
        actorEmail,
        actorRole,
        collectionName: item.collectionName,
        recordId: item.id,
        recordTitle: item.title,
        previousStatus: item.status,
        nextStatus,
        reviewNotes: note || undefined,
      });

      if (item.collectionName === 'media' && (nextStatus === 'published' || nextStatus === 'rejected')) {
        const matchedMedia = mediaList.find((m) => m.id === item.id);
        await syncStorageAssetVisibility(matchedMedia?.storagePath, nextStatus);
      }

      setFeedback(`${item.collectionLabel}: "${item.title}" moved to ${nextStatus.replace(/_/g, ' ')}.`);
      await onRefresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to update publication status.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleSavePolicies = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSuperAdmin) return;
    setSavingPolicies(true);
    setFeedback(null);
    setErrorMsg(null);
    try {
      const { id: _id, updatedBy: _u, updatedAt: _t, ...rest } = settings;
      await saveClubSettings(
        actorUid,
        actorEmail,
        {
          ...rest,
          approvalPolicies: policyDraft,
        },
        {
          target: 'main',
          actorRole,
          summary: 'Updated Super Admin per-category publication approval policies.',
        },
      );
      setFeedback('Approval policies saved and applied immediately across WEMA FC Admin workflows.');
      await onRefresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save approval policies.');
    } finally {
      setSavingPolicies(false);
    }
  };

  return (
    <div className="space-y-8">
      {feedback && (
        <div
          role="status"
          className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 font-sans text-sm text-emerald-900"
        >
          {feedback}
        </div>
      )}
      {errorMsg && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-4 font-sans text-sm text-red-900"
        >
          {errorMsg}
        </div>
      )}

      {/* Design & Sensitive Change Requests */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
        <div className="flex items-center gap-3 border-b border-slate-200 pb-4">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#0B162C] text-[#C89B3C]">
            <ClipboardCheck className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <p className="font-sans text-xs font-semibold tracking-wider text-[#9A7220] uppercase">
              Approval Workflow
            </p>
            <h2 className="type-card-title uppercase text-[#0B162C]">
              Interface &amp; Sensitive Change Requests ({changeRequests.length})
            </h2>
          </div>
        </div>

        {changeRequests.length === 0 ? (
          <p className="mt-4 font-sans text-sm text-slate-600">
            No homepage design or sensitive configuration change requests submitted yet.
          </p>
        ) : (
          <div className="mt-5 space-y-4">
            {changeRequests.map((req) => {
              const isActionable =
                req.status === 'pending_review' ||
                req.status === 'under_review' ||
                req.status === 'approved';
              return (
                <div
                  key={req.id}
                  className={`rounded-xl border p-4 ${
                    isActionable ? 'border-amber-300 bg-amber-50/40' : 'border-slate-200 bg-[#F8FAFC]'
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1">
                      <p className="font-sans text-xs font-semibold text-[#9A7220] uppercase">
                        {req.targetType.replace(/_/g, ' ')} · {req.status.replace(/_/g, ' ')}
                      </p>
                      <h3 className="font-sans text-sm font-bold text-[#0B162C]">{req.title}</h3>
                      <p className="font-sans text-xs text-slate-600">
                        Requested by {req.requestedByEmail} ·{' '}
                        {new Date(req.updatedAt).toLocaleString()}
                      </p>
                    </div>
                  </div>

                  <p className="mt-2 font-sans text-sm leading-relaxed text-slate-700">
                    {req.summary}
                  </p>

                  {req.reviewNotes && (
                    <p className="mt-2 rounded-lg border border-slate-200 bg-white px-3 py-2 font-sans text-xs text-slate-700">
                      <strong>Reviewer Notes:</strong> {req.reviewNotes}
                      {req.reviewedByEmail ? ` (${req.reviewedByEmail})` : ''}
                    </p>
                  )}

                  {(req.previousSnapshot || req.proposedSnapshot) && (
                    <details className="mt-3 rounded-lg border border-slate-200 bg-white p-3 font-sans text-xs text-slate-700">
                      <summary className="cursor-pointer font-semibold text-[#0B162C]">
                        Inspect Proposed Snapshot Diff
                      </summary>
                      <div className="mt-2 grid gap-3 sm:grid-cols-2">
                        {req.previousSnapshot && (
                          <div>
                            <p className="font-semibold text-slate-500 uppercase">Previous</p>
                            <pre className="mt-1 max-h-40 overflow-auto rounded bg-slate-50 p-2 text-[11px]">
                              {req.previousSnapshot}
                            </pre>
                          </div>
                        )}
                        {req.proposedSnapshot && (
                          <div>
                            <p className="font-semibold text-emerald-700 uppercase">Proposed</p>
                            <pre className="mt-1 max-h-40 overflow-auto rounded bg-emerald-50/40 p-2 text-[11px]">
                              {req.proposedSnapshot}
                            </pre>
                          </div>
                        )}
                      </div>
                    </details>
                  )}

                  {canApprove && isActionable && (
                    <div className="mt-4 flex flex-col gap-3 border-t border-slate-200 pt-3">
                      <input
                        type="text"
                        value={reviewNotesMap[req.id] || ''}
                        onChange={(e) =>
                          setReviewNotesMap((prev) => ({ ...prev, [req.id]: e.target.value }))
                        }
                        placeholder="Reviewer notes (corrections requested, approval or rejection reason)..."
                        className="min-h-[40px] w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-sans text-xs"
                      />
                      <div className="flex flex-wrap gap-2">
                        {req.status === 'pending_review' && (
                          <button
                            type="button"
                            disabled={busyKey === req.id}
                            onClick={() => void handleReviewChangeRequest(req, 'under_review')}
                            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-amber-300 bg-white px-3 py-1.5 font-sans text-xs font-semibold text-amber-900 hover:bg-amber-50 disabled:opacity-60"
                          >
                            <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Mark Under Review</span>
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={busyKey === req.id}
                          onClick={() => void handleReviewChangeRequest(req, 'draft')}
                          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-sans text-xs font-semibold text-[#0B162C] hover:border-[#0B162C] disabled:opacity-60"
                        >
                          <MessageSquareWarning className="h-3.5 w-3.5 text-amber-700" aria-hidden="true" />
                          <span>Request Corrections</span>
                        </button>
                        <button
                          type="button"
                          disabled={busyKey === req.id}
                          onClick={() =>
                            void handleReviewChangeRequest(
                              req,
                              req.targetType === 'homepage_design' ||
                                req.targetType === 'club_branding'
                                ? 'published'
                                : 'approved',
                            )
                          }
                          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#0B162C] px-3.5 py-1.5 font-sans text-xs font-semibold text-white hover:bg-[#132240] disabled:opacity-60"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5 text-[#C89B3C]" aria-hidden="true" />
                          <span>
                            {req.targetType === 'homepage_design' ||
                            req.targetType === 'club_branding'
                              ? 'Approve & Publish Live'
                              : 'Approve'}
                          </span>
                        </button>
                        <button
                          type="button"
                          disabled={busyKey === req.id}
                          onClick={() => void handleReviewChangeRequest(req, 'rejected')}
                          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3.5 py-1.5 font-sans text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-60"
                        >
                          <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Reject</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Content Records Pending Review / Under Review / Approved / Rejected */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
        <div className="flex items-center gap-3 border-b border-slate-200 pb-4">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#0B162C] text-[#C89B3C]">
            <FileCheck2 className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <p className="font-sans text-xs font-semibold tracking-wider text-[#9A7220] uppercase">
              Editorial Review Queue
            </p>
            <h2 className="type-card-title uppercase text-[#0B162C]">
              Pending, Staged &amp; Returned Club Records ({pendingItems.length})
            </h2>
          </div>
        </div>

        {pendingItems.length === 0 ? (
          <p className="mt-4 font-sans text-sm text-slate-600">
            All submitted club photographs, trophies, players, coaches, season archives, calendar
            events, lineups, fixtures, history entries, and news articles are clear with zero
            pending reviews.
          </p>
        ) : (
          <div className="mt-5 space-y-3">
            {pendingItems.map((item) => {
              const key = `${item.collectionName}:${item.id}`;
              return (
                <div
                  key={key}
                  className="space-y-3 rounded-xl border border-slate-200 bg-[#F8FAFC] p-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <p className="font-sans text-xs font-semibold text-[#9A7220] uppercase">
                        {item.collectionLabel} · {item.status.replace(/_/g, ' ')}
                      </p>
                      <h3 className="font-sans text-sm font-bold text-[#0B162C]">{item.title}</h3>
                      <p className="font-sans text-xs text-slate-600">{item.meta}</p>
                    </div>
                  </div>

                  {item.reviewNotes && (
                    <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 font-sans text-xs text-amber-950">
                      <strong>Previous Reviewer Note:</strong> {item.reviewNotes}
                    </p>
                  )}

                  {canApprove && (
                    <div className="space-y-2.5 border-t border-slate-200 pt-3">
                      <input
                        type="text"
                        value={contentNotesMap[key] || ''}
                        onChange={(e) =>
                          setContentNotesMap((prev) => ({ ...prev, [key]: e.target.value }))
                        }
                        placeholder="Reviewer notes (required when requesting corrections or rejecting)..."
                        className="min-h-[38px] w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-sans text-xs"
                      />
                      <div className="flex flex-wrap gap-2">
                        {item.status === 'pending_review' && (
                          <button
                            type="button"
                            disabled={busyKey === key}
                            onClick={() => void handleContentDecision(item, 'under_review')}
                            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-amber-300 bg-white px-3 py-1.5 font-sans text-xs font-semibold text-amber-900 hover:bg-amber-50 disabled:opacity-60"
                          >
                            <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Mark Under Review</span>
                          </button>
                        )}
                        {item.status !== 'approved' && (
                          <button
                            type="button"
                            disabled={busyKey === key}
                            onClick={() => void handleContentDecision(item, 'approved')}
                            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-emerald-300 bg-white px-3 py-1.5 font-sans text-xs font-semibold text-emerald-800 hover:bg-emerald-50 disabled:opacity-60"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Approve (Stage)</span>
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={busyKey === key}
                          onClick={() => void handleContentDecision(item, 'published')}
                          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#0B162C] px-3 py-1.5 font-sans text-xs font-semibold text-white hover:bg-[#132240] disabled:opacity-60"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5 text-[#C89B3C]" aria-hidden="true" />
                          <span>Approve &amp; Publish Live</span>
                        </button>
                        <button
                          type="button"
                          disabled={busyKey === key}
                          onClick={() => void handleContentDecision(item, 'draft')}
                          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-sans text-xs font-semibold text-[#0B162C] hover:border-[#0B162C] disabled:opacity-60"
                        >
                          <MessageSquareWarning
                            className="h-3.5 w-3.5 text-amber-700"
                            aria-hidden="true"
                          />
                          <span>Request Corrections (Draft)</span>
                        </button>
                        {item.status !== 'rejected' && (
                          <button
                            type="button"
                            disabled={busyKey === key}
                            onClick={() => void handleContentDecision(item, 'rejected')}
                            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3 py-1.5 font-sans text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-60"
                          >
                            <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Reject</span>
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Super Admin Approval Policies Configurator */}
      <form
        onSubmit={handleSavePolicies}
        className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8"
      >
        <div className="flex items-center gap-3 border-b border-slate-200 pb-4">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#0B162C] text-[#C89B3C]">
            <ShieldCheck className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <p className="font-sans text-xs font-semibold tracking-wider text-[#9A7220] uppercase">
              Super Admin Governance Controls
            </p>
            <h2 className="type-card-title uppercase text-[#0B162C]">
              Per-Category Publication Approval Policies
            </h2>
          </div>
        </div>

        <p className="mt-3 font-sans text-xs leading-relaxed text-slate-600 sm:text-sm">
          Choose which club content categories require review by the Super Administrator or an
          authorized Reviewer before delegated editors can publish records live.
        </p>

        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {(
            [
              {
                key: 'requireApprovalForFixtures',
                label: 'Fixtures, Match Scores & Results',
              },
              {
                key: 'requireApprovalForPlayers',
                label: 'Players, Squad & Technical Coaches',
              },
              {
                key: 'requireApprovalForTrophies',
                label: 'Trophy Cabinet & Honours',
              },
              {
                key: 'requireApprovalForHistory',
                label: 'Club History & 2010+ Season Archives',
              },
              {
                key: 'requireApprovalForNews',
                label: 'Newsroom & Official Announcements',
              },
              {
                key: 'requireApprovalForMedia',
                label: 'Media Library & Event Posters',
              },
              {
                key: 'requireApprovalForCalendar',
                label: 'Official Club Calendar Events (EAT)',
              },
              {
                key: 'requireApprovalForHomepageDesign',
                label: 'Homepage Layout & Branding Changes',
              },
              {
                key: 'requireApprovalForEditors',
                label: 'Default Editor Approval Baseline',
              },
            ] as const
          ).map((item) => (
            <label
              key={item.key}
              className={`flex items-start gap-2.5 rounded-lg border border-slate-200 bg-[#F8FAFC] p-3 font-sans text-xs ${
                isSuperAdmin ? 'cursor-pointer' : 'opacity-70'
              }`}
            >
              <input
                type="checkbox"
                disabled={!isSuperAdmin}
                checked={Boolean(policyDraft[item.key])}
                onChange={(e) =>
                  setPolicyDraft((prev) => ({
                    ...prev,
                    [item.key]: e.target.checked,
                  }))
                }
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#0B162C]"
              />
              <span className="font-semibold text-[#0B162C]">{item.label}</span>
            </label>
          ))}
        </div>

        {isSuperAdmin ? (
          <button
            type="submit"
            disabled={savingPolicies}
            className="mt-5 inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#0B162C] px-5 py-2 font-sans text-sm font-semibold text-white hover:bg-[#132240] disabled:opacity-60"
          >
            <CheckCircle2 className="h-4 w-4 text-[#C89B3C]" aria-hidden="true" />
            <span>{savingPolicies ? 'Saving Policies...' : 'Save Approval Policies'}</span>
          </button>
        ) : (
          <p className="mt-4 font-sans text-xs text-slate-500">
            Only the permanent Super Administrator can modify category approval policies.
          </p>
        )}
      </form>
    </div>
  );
}
