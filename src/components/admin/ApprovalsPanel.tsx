import { useMemo, useState } from 'react';
import { CheckCircle2, ClipboardCheck, FileCheck2, XCircle } from 'lucide-react';
import {
  FixtureRecord,
  HallOfFameEntry,
  HistoryMilestoneRecord,
  LineupRecord,
  MediaAsset,
  NewsArticleRecord,
  PlayerRecord,
  TrophyRecord,
} from '@/src/types/club';
import { ChangeRequestRecord } from '@/src/types/rbac';
import { publishDraftClubSettings } from '@/src/services/clubSettingsService';
import { syncStorageAssetVisibility } from '@/src/services/mediaService';
import { reviewChangeRequest, updateRecordPublicationStatus } from '@/src/services/rbacService';

interface ApprovalsPanelProps {
  actorUid: string;
  actorEmail: string;
  actorRole: string;
  canApprove: boolean;
  changeRequests: ChangeRequestRecord[];
  mediaList: MediaAsset[];
  trophies: TrophyRecord[];
  players: PlayerRecord[];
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
  status: 'pending_review' | 'rejected' | 'draft';
}

export function ApprovalsPanel({
  actorUid,
  actorEmail,
  actorRole,
  canApprove,
  changeRequests,
  mediaList,
  trophies,
  players,
  hallOfFame,
  history,
  lineups,
  fixtures,
  news,
  onRefresh,
}: ApprovalsPanelProps) {
  const [reviewNotesMap, setReviewNotesMap] = useState<Record<string, string>>({});
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const pendingItems = useMemo<PendingContentItem[]>(() => {
    const items: PendingContentItem[] = [];
    const pushIfWaiting = (
      collectionName: PendingCollectionName,
      collectionLabel: string,
      id: string,
      title: string,
      meta: string,
      status: string,
    ) => {
      if (status === 'pending_review' || status === 'rejected') {
        items.push({
          collectionName,
          collectionLabel,
          id,
          title,
          meta,
          status,
        });
      }
    };

    mediaList.forEach((m) =>
      pushIfWaiting('media', 'Club Media', m.id, m.title, m.category, m.status),
    );
    trophies.forEach((t) =>
      pushIfWaiting(
        'trophies',
        'Trophy Cabinet',
        t.id,
        t.title,
        `${t.seasonYear} · ${t.competitionName}`,
        t.status,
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
      ),
    );
    news.forEach((n) =>
      pushIfWaiting('news', 'Newsroom', n.id, n.title, n.category, n.status),
    );

    return items.sort((a, b) => {
      if (a.status === 'pending_review' && b.status !== 'pending_review') return -1;
      if (a.status !== 'pending_review' && b.status === 'pending_review') return 1;
      return a.collectionLabel.localeCompare(b.collectionLabel);
    });
  }, [mediaList, trophies, players, hallOfFame, history, lineups, fixtures, news]);

  const handleReviewChangeRequest = async (
    req: ChangeRequestRecord,
    decision: 'published' | 'approved' | 'rejected',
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
    nextStatus: 'published' | 'rejected',
  ) => {
    setBusyKey(`${item.collectionName}:${item.id}`);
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
      });
      if (item.collectionName === 'media') {
        const matchedMedia = mediaList.find((m) => m.id === item.id);
        await syncStorageAssetVisibility(matchedMedia?.storagePath, nextStatus);
      }
      setFeedback(
        `${item.collectionLabel}: "${item.title}" ${
          nextStatus === 'published' ? 'approved & published live' : 'marked rejected'
        }.`,
      );
      await onRefresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to update publication status.');
    } finally {
      setBusyKey(null);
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
              const isWaiting = req.status === 'pending_review';
              return (
                <div
                  key={req.id}
                  className={`rounded-xl border p-4 ${
                    isWaiting ? 'border-amber-300 bg-amber-50/40' : 'border-slate-200 bg-[#F8FAFC]'
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1">
                      <p className="font-sans text-xs font-semibold text-[#9A7220] uppercase">
                        {req.targetType.replace(/_/g, ' ')} · {req.status}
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

                  {canApprove && isWaiting && (
                    <div className="mt-4 flex flex-col gap-3 border-t border-slate-200 pt-3 sm:flex-row sm:items-center">
                      <input
                        type="text"
                        value={reviewNotesMap[req.id] || ''}
                        onChange={(e) =>
                          setReviewNotesMap((prev) => ({ ...prev, [req.id]: e.target.value }))
                        }
                        placeholder="Optional approval or rejection notes..."
                        className="min-h-[40px] flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-sans text-xs"
                      />
                      <div className="flex flex-wrap gap-2">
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
                          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#0B162C] px-3.5 py-1.5 font-sans text-xs font-semibold text-white hover:bg-[#132240] disabled:opacity-60"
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
                          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3.5 py-1.5 font-sans text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-60"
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

      {/* Content Records Pending Review / Rejected */}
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
              Pending &amp; Rejected Club Records ({pendingItems.length})
            </h2>
          </div>
        </div>

        {pendingItems.length === 0 ? (
          <p className="mt-4 font-sans text-sm text-slate-600">
            All submitted club photographs, trophies, players, lineups, fixtures, history entries,
            and news articles are up to date with zero pending reviews.
          </p>
        ) : (
          <div className="mt-5 space-y-3">
            {pendingItems.map((item) => {
              const key = `${item.collectionName}:${item.id}`;
              return (
                <div
                  key={key}
                  className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-[#F8FAFC] p-4"
                >
                  <div>
                    <p className="font-sans text-xs font-semibold text-[#9A7220] uppercase">
                      {item.collectionLabel} · {item.status}
                    </p>
                    <h3 className="font-sans text-sm font-bold text-[#0B162C]">{item.title}</h3>
                    <p className="font-sans text-xs text-slate-600">{item.meta}</p>
                  </div>

                  {canApprove && (
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={busyKey === key}
                        onClick={() => void handleContentDecision(item, 'published')}
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#0B162C] px-3 py-1.5 font-sans text-xs font-semibold text-white hover:bg-[#132240] disabled:opacity-60"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5 text-[#C89B3C]" aria-hidden="true" />
                        <span>Approve &amp; Publish</span>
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
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
