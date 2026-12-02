import { useState } from 'react';
import { Calendar, CheckCircle2, History, Newspaper, Sparkles, Star } from 'lucide-react';
import {
  CalendarEventRecord,
  ConfirmationStatus,
  FixtureRecord,
  HallOfFameEntry,
  HistoryMilestoneRecord,
  LineupRecord,
  MatchStatus,
  MatchType,
  MediaAsset,
  NewsArticleRecord,
  NewsCategory,
  PublicationStatus,
  SeasonArchiveRecord,
} from '@/src/types/club';
import { ApprovalPoliciesConfig, requiresApprovalForCategory } from '@/src/types/rbac';
import {
  saveFixtureRecord,
  saveHallOfFameEntry,
  saveHistoryMilestone,
  saveNewsArticle,
  saveSeasonArchiveRecord,
  seedFounding2010Milestone,
} from '@/src/services/contentService';
import { syncFixtureToCalendarEvent } from '@/src/services/calendarService';
import {
  DirectImageUploadField,
  MultiImageUploadGalleryField,
} from '@/src/components/admin/ImageUploadField';
import {
  CLUB_TIMEZONE_LABEL,
  combineMatchDateForAdmin,
  formatKickoffTimeEAT,
  formatMatchDateEAT,
  splitMatchDateForAdmin,
} from '@/src/utils/matchTime';

interface HeritageAndMatchesPanelProps {
  actorUid: string;
  actorEmail: string;
  actorRole?: string;
  isSuperAdmin?: boolean;
  canPublish: boolean;
  canEditHistory?: boolean;
  canManageLegends?: boolean;
  canManageFixtures?: boolean;
  canPublishNews?: boolean;
  canManagePages?: boolean;
  approvalPolicies?: ApprovalPoliciesConfig;
  history: HistoryMilestoneRecord[];
  seasonArchives?: SeasonArchiveRecord[];
  calendarEvents?: CalendarEventRecord[];
  hallOfFame: HallOfFameEntry[];
  fixtures: FixtureRecord[];
  lineups: LineupRecord[];
  news: NewsArticleRecord[];
  mediaList: MediaAsset[];
  onRefresh: () => Promise<void>;
}

export function HeritageAndMatchesPanel({
  actorUid,
  actorEmail,
  actorRole = 'editor',
  isSuperAdmin = false,
  canPublish,
  canEditHistory = true,
  canManageLegends = true,
  canManageFixtures = true,
  canPublishNews = false,
  canManagePages = true,
  approvalPolicies,
  history,
  seasonArchives = [],
  calendarEvents = [],
  hallOfFame,
  fixtures,
  lineups,
  news,
  mediaList,
  onRefresh,
}: HeritageAndMatchesPanelProps) {
  const canPublishHistory = !requiresApprovalForCategory(
    approvalPolicies,
    'history',
    isSuperAdmin,
    canPublish,
  );
  const canPublishFixtures = !requiresApprovalForCategory(
    approvalPolicies,
    'fixtures',
    isSuperAdmin,
    canPublish,
  );
  const canAccessNews = canPublish || canPublishNews || canManagePages;
  const canPublishNewsLive =
    (canPublish || canPublishNews) &&
    !requiresApprovalForCategory(approvalPolicies, 'news', isSuperAdmin, canPublish || canPublishNews);
  const firstPermittedSection: 'history' | 'legends' | 'fixtures' | 'news' = canEditHistory
    ? 'history'
    : canManageLegends
      ? 'legends'
      : canManageFixtures
        ? 'fixtures'
        : 'news';
  const [section, setSection] = useState<'history' | 'legends' | 'fixtures' | 'news'>(
    firstPermittedSection,
  );
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // History State
  const [editHistId, setEditHistId] = useState<string | null>(null);
  const [editHistNotes, setEditHistNotes] = useState<string | undefined>(undefined);
  const [histYear, setHistYear] = useState('2010');
  const [histDateLabel, setHistDateLabel] = useState('');
  const [histTitle, setHistTitle] = useState('');
  const [histStory, setHistStory] = useState('');
  const [histSummary, setHistSummary] = useState('');
  const [histMediaId, setHistMediaId] = useState('');
  const [histConf, setHistConf] = useState<ConfirmationStatus>('verified');
  const [histStatus, setHistStatus] = useState<PublicationStatus>(
    canPublishHistory ? 'published' : 'pending_review',
  );

  // Season Archive (2010+) State
  const [editSeasonId, setEditSeasonId] = useState<string | null>(null);
  const [seasonArchiveYear, setSeasonArchiveYear] = useState('2026');
  const [seasonHeadCoach, setSeasonHeadCoach] = useState('');
  const [seasonCaptain, setSeasonCaptain] = useState('');
  const [seasonCompetitions, setSeasonCompetitions] = useState('');
  const [seasonStanding, setSeasonStanding] = useState('');
  const [seasonPlayed, setSeasonPlayed] = useState('');
  const [seasonWins, setSeasonWins] = useState('');
  const [seasonDraws, setSeasonDraws] = useState('');
  const [seasonLosses, setSeasonLosses] = useState('');
  const [seasonGF, setSeasonGF] = useState('');
  const [seasonGA, setSeasonGA] = useState('');
  const [seasonHighlights, setSeasonHighlights] = useState('');
  const [seasonNotablePlayers, setSeasonNotablePlayers] = useState('');
  const [seasonMediaId, setSeasonMediaId] = useState('');
  const [seasonGalleryIds, setSeasonGalleryIds] = useState<string[]>([]);
  const [seasonConf, setSeasonConf] = useState<ConfirmationStatus>('verified');
  const [seasonStatus, setSeasonStatus] = useState<PublicationStatus>(
    canPublishHistory ? 'published' : 'pending_review',
  );

  // Hall of Fame State
  const [editLegendId, setEditLegendId] = useState<string | null>(null);
  const [legendName, setLegendName] = useState('');
  const [legendRole, setLegendRole] = useState('');
  const [legendYears, setLegendYears] = useState('');
  const [legendHighlights, setLegendHighlights] = useState('');
  const [legendContrib, setLegendContrib] = useState('');
  const [legendBio, setLegendBio] = useState('');
  const [legendMediaId, setLegendMediaId] = useState('');
  const [legendGalleryMediaIds, setLegendGalleryMediaIds] = useState<string[]>([]);
  const [legendConf, setLegendConf] = useState<ConfirmationStatus>('verified');
  const [legendStatus, setLegendStatus] = useState<PublicationStatus>(
    canPublish ? 'published' : 'pending_review',
  );

  // Fixture State
  const [editFixId, setEditFixId] = useState<string | null>(null);
  const [editFixNotes, setEditFixNotes] = useState<string | undefined>(undefined);
  const [fixComp, setFixComp] = useState('');
  const [fixOpp, setFixOpp] = useState('');
  const [fixVenue, setFixVenue] = useState('Benane Grounds');
  const [fixHome, setFixHome] = useState(true);
  const [fixDate, setFixDate] = useState('');
  const [fixTime, setFixTime] = useState('');
  const [fixSeason, setFixSeason] = useState('2026');
  const [fixMatchType, setFixMatchType] = useState<MatchType>('League');
  const [fixState, setFixState] = useState<MatchStatus>('scheduled');
  const [fixWemaScore, setFixWemaScore] = useState('');
  const [fixOppScore, setFixOppScore] = useState('');
  const [fixMotm, setFixMotm] = useState('');
  const [fixReport, setFixReport] = useState('');
  const [fixMediaId, setFixMediaId] = useState('');
  const [fixGalleryMediaIds, setFixGalleryMediaIds] = useState<string[]>([]);
  const [fixLineupId, setFixLineupId] = useState('');
  const [fixLinkedCalId, setFixLinkedCalId] = useState('');
  const [syncToCalendar, setSyncToCalendar] = useState(true);
  const [fixStatus, setFixStatus] = useState<PublicationStatus>(
    canPublishFixtures ? 'published' : 'pending_review',
  );

  // News State
  const [editNewsId, setEditNewsId] = useState<string | null>(null);
  const [editNewsNotes, setEditNewsNotes] = useState<string | undefined>(undefined);
  const [newsTitle, setNewsTitle] = useState('');
  const [newsCategory, setNewsCategory] = useState<NewsCategory>('Announcement');
  const [newsExcerpt, setNewsExcerpt] = useState('');
  const [newsBody, setNewsBody] = useState('');
  const [newsAuthor, setNewsAuthor] = useState('WEMA FC Communications');
  const [newsFeatured, setNewsFeatured] = useState(false);
  const [newsMediaId, setNewsMediaId] = useState('');
  const [newsStatus, setNewsStatus] = useState<PublicationStatus>(
    canPublishNewsLive ? 'published' : 'pending_review',
  );

  const handleSaveHistory = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    setErrorMsg(null);
    try {
      await saveHistoryMilestone(actorUid, actorEmail, canPublishHistory, {
        id: editHistId || undefined,
        year: histYear,
        dateLabel: histDateLabel,
        title: histTitle,
        story: histStory,
        achievementSummary: histSummary || undefined,
        mediaId: histMediaId || undefined,
        confirmationStatus: histConf,
        status: histStatus,
      });
      setFeedback(`Saved history milestone "${histYear} · ${histTitle}".`);
      setEditHistId(null);
      setEditHistNotes(undefined);
      setHistTitle('');
      setHistDateLabel('');
      setHistStory('');
      setHistSummary('');
      setHistMediaId('');
      await onRefresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save history milestone.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveSeasonArchive = async (e: React.FormEvent) => {
    e.preventDefault();
    const numericYear = Number.parseInt(seasonArchiveYear.slice(0, 4), 10);
    if (!Number.isFinite(numericYear) || numericYear < 2010) {
      setErrorMsg('WEMA FC was founded in 2010. Season year must be 2010 or later.');
      return;
    }
    setSaving(true);
    setFeedback(null);
    setErrorMsg(null);
    try {
      await saveSeasonArchiveRecord(actorUid, actorEmail, canPublishHistory, {
        id: editSeasonId || undefined,
        seasonYear: seasonArchiveYear,
        headCoach: seasonHeadCoach || undefined,
        captain: seasonCaptain || undefined,
        competitionsSummary: seasonCompetitions || undefined,
        finalStanding: seasonStanding || undefined,
        matchesPlayed: seasonPlayed !== '' ? Number(seasonPlayed) : undefined,
        wins: seasonWins !== '' ? Number(seasonWins) : undefined,
        draws: seasonDraws !== '' ? Number(seasonDraws) : undefined,
        losses: seasonLosses !== '' ? Number(seasonLosses) : undefined,
        goalsFor: seasonGF !== '' ? Number(seasonGF) : undefined,
        goalsAgainst: seasonGA !== '' ? Number(seasonGA) : undefined,
        highlightsSummary: seasonHighlights,
        notablePlayers: seasonNotablePlayers || undefined,
        mediaId: seasonMediaId || undefined,
        galleryMediaIds: seasonGalleryIds,
        confirmationStatus: seasonConf,
        status: seasonStatus,
      });
      setFeedback(`Saved ${seasonArchiveYear} season archive record.`);
      setEditSeasonId(null);
      setSeasonHeadCoach('');
      setSeasonCaptain('');
      setSeasonCompetitions('');
      setSeasonStanding('');
      setSeasonPlayed('');
      setSeasonWins('');
      setSeasonDraws('');
      setSeasonLosses('');
      setSeasonGF('');
      setSeasonGA('');
      setSeasonHighlights('');
      setSeasonNotablePlayers('');
      setSeasonMediaId('');
      setSeasonGalleryIds([]);
      await onRefresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save season archive.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveLegend = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    setErrorMsg(null);
    try {
      await saveHallOfFameEntry(actorUid, actorEmail, canPublish, {
        id: editLegendId || undefined,
        fullName: legendName,
        roleOrPosition: legendRole,
        yearsAssociated: legendYears,
        careerHighlights: legendHighlights || undefined,
        contributions: legendContrib || undefined,
        biography: legendBio || undefined,
        mediaId: legendMediaId || undefined,
        galleryMediaIds: legendGalleryMediaIds,
        confirmationStatus: legendConf,
        status: legendStatus,
      });
      setFeedback(`Saved Hall of Fame entry "${legendName}".`);
      setEditLegendId(null);
      setLegendName('');
      setLegendRole('');
      setLegendYears('');
      setLegendHighlights('');
      setLegendContrib('');
      setLegendBio('');
      setLegendMediaId('');
      setLegendGalleryMediaIds([]);
      await onRefresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save Hall of Fame entry.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveFixture = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    setErrorMsg(null);
    try {
      const combinedMatchDate = combineMatchDateForAdmin(fixDate, fixTime);
      const fixturePayload = {
        id: editFixId || undefined,
        competitionName: fixComp,
        opponent: fixOpp,
        venue: fixVenue,
        isHome: fixHome,
        matchDate: combinedMatchDate,
        seasonYear: fixSeason || undefined,
        matchType: fixMatchType,
        matchState: fixState,
        wemaScore: fixWemaScore !== '' ? Number(fixWemaScore) : undefined,
        opponentScore: fixOppScore !== '' ? Number(fixOppScore) : undefined,
        manOfTheMatch: fixMotm || undefined,
        matchReport: fixReport || undefined,
        mediaId: fixMediaId || undefined,
        galleryMediaIds: fixGalleryMediaIds,
        lineupId: fixLineupId || undefined,
        linkedCalendarEventId: fixLinkedCalId || undefined,
        status: fixStatus,
      };
      const savedFixtureId = await saveFixtureRecord(
        actorUid,
        actorEmail,
        canPublishFixtures,
        fixturePayload,
      );

      let syncedNote = '';
      if (syncToCalendar) {
        const canPublishCal = !requiresApprovalForCategory(
          approvalPolicies,
          'calendar',
          isSuperAdmin,
          canPublish,
        );
        const syncedEventId = await syncFixtureToCalendarEvent({
          actorUid,
          actorEmail,
          actorRole,
          canPublish: canPublishCal,
          fixture: {
            ...fixturePayload,
            id: savedFixtureId,
          },
          existingEvents: calendarEvents,
        });
        if (syncedEventId && syncedEventId !== fixLinkedCalId) {
          await saveFixtureRecord(actorUid, actorEmail, canPublishFixtures, {
            ...fixturePayload,
            id: savedFixtureId,
            linkedCalendarEventId: syncedEventId,
          });
        }
        syncedNote = ' & synced to Official Club Calendar (EAT)';
      }

      setFeedback(`Saved match record WEMA FC vs ${fixOpp}${syncedNote}.`);
      setEditFixId(null);
      setEditFixNotes(undefined);
      setFixComp('');
      setFixOpp('');
      setFixDate('');
      setFixTime('');
      setFixMatchType('League');
      setFixWemaScore('');
      setFixOppScore('');
      setFixMotm('');
      setFixReport('');
      setFixMediaId('');
      setFixGalleryMediaIds([]);
      setFixLineupId('');
      setFixLinkedCalId('');
      await onRefresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save fixture.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveNews = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    setErrorMsg(null);
    try {
      await saveNewsArticle(actorUid, actorEmail, canPublishNewsLive, {
        id: editNewsId || undefined,
        title: newsTitle,
        category: newsCategory,
        excerpt: newsExcerpt,
        body: newsBody,
        authorName: newsAuthor,
        featured: newsFeatured,
        mediaId: newsMediaId || undefined,
        status: newsStatus,
      });
      setFeedback(`Saved news article "${newsTitle}".`);
      setEditNewsId(null);
      setEditNewsNotes(undefined);
      setNewsTitle('');
      setNewsExcerpt('');
      setNewsBody('');
      setNewsFeatured(false);
      setNewsMediaId('');
      await onRefresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save news article.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2">
        {[
          {
            id: 'history',
            label: `History Timeline (${history.length})`,
            Icon: History,
            allowed: canEditHistory || canPublish,
          },
          {
            id: 'legends',
            label: `Hall of Fame (${hallOfFame.length})`,
            Icon: Star,
            allowed: canManageLegends || canPublish,
          },
          {
            id: 'fixtures',
            label: `Fixtures & Results (${fixtures.length})`,
            Icon: Calendar,
            allowed: canManageFixtures || canPublish,
          },
          {
            id: 'news',
            label: `Newsroom (${news.length})`,
            Icon: Newspaper,
            allowed: canAccessNews,
          },
        ]
          .filter((tab) => tab.allowed)
          .map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setSection(id as typeof section)}
              className={`inline-flex min-h-[42px] items-center gap-2 rounded-lg px-4 py-2 font-sans text-sm font-semibold ${
                section === id
                  ? 'bg-[#0B162C] text-white'
                  : 'border border-slate-300 bg-white text-slate-700 hover:border-[#0B162C]'
              }`}
            >
              <Icon className="h-4 w-4 text-[#C89B3C]" aria-hidden="true" />
              <span>{label}</span>
            </button>
          ))}
      </div>

      {feedback && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 font-sans text-sm text-emerald-900">
          {feedback}
        </div>
      )}
      {errorMsg && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 font-sans text-sm text-red-900">
          {errorMsg}
        </div>
      )}

      {/* HISTORY TIMELINE */}
      {section === 'history' && (
        <div className="space-y-6 rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
            <h2 className="type-card-title uppercase text-[#0B162C]">
              Club History Milestones (2010 Onwards)
            </h2>
            {history.length === 0 && (
              <button
                type="button"
                onClick={async () => {
                  await seedFounding2010Milestone(actorUid, actorEmail);
                  setFeedback('Initialized 2010 club founding milestone in Firestore.');
                  await onRefresh();
                }}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-[#C89B3C] bg-[#C89B3C]/15 px-3 py-1.5 font-sans text-xs font-semibold text-[#0B162C]"
              >
                <Sparkles className="h-3.5 w-3.5 text-[#9A7220]" />
                <span>Seed Verified 2010 Founding Record</span>
              </button>
            )}
          </div>

          {editHistNotes && (
            <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 font-sans text-xs text-amber-950">
              <strong>Reviewer Feedback:</strong> {editHistNotes}
            </div>
          )}

          <form onSubmit={handleSaveHistory} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label className="block font-sans text-xs font-semibold text-slate-700">
                  Year *
                </label>
                <input
                  type="text"
                  required
                  value={histYear}
                  onChange={(e) => setHistYear(e.target.value)}
                  className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 px-3 py-2 font-sans text-sm"
                />
              </div>
              <div>
                <label className="block font-sans text-xs font-semibold text-slate-700">
                  Date Label *
                </label>
                <input
                  type="text"
                  required
                  value={histDateLabel}
                  onChange={(e) => setHistDateLabel(e.target.value)}
                  placeholder="e.g. August 2010"
                  className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 px-3 py-2 font-sans text-sm"
                />
              </div>
              <div>
                <label className="block font-sans text-xs font-semibold text-slate-700">
                  Headline *
                </label>
                <input
                  type="text"
                  required
                  value={histTitle}
                  onChange={(e) => setHistTitle(e.target.value)}
                  className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 px-3 py-2 font-sans text-sm"
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div className="sm:col-span-3">
                <DirectImageUploadField
                  label="Historical Milestone Photograph"
                  category="Historical photographs"
                  targetFolder="history"
                  value={histMediaId}
                  onChange={setHistMediaId}
                  mediaList={mediaList}
                  actorUid={actorUid}
                  actorEmail={actorEmail}
                  canPublish={canPublishHistory}
                  onMediaLibraryUpdated={onRefresh}
                  defaultTitlePrefix={histTitle || `WEMA FC ${histYear}`}
                  assignedSection="History Timeline"
                />
              </div>
              <div>
                <label className="block font-sans text-xs font-semibold text-slate-700">
                  Confirmation
                </label>
                <select
                  disabled={!canPublishHistory}
                  value={histConf}
                  onChange={(e) => setHistConf(e.target.value as ConfirmationStatus)}
                  className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-sans text-sm"
                >
                  <option value="verified">Verified</option>
                  <option value="awaiting_confirmation">Awaiting Confirmation</option>
                </select>
              </div>
              <div>
                <label className="block font-sans text-xs font-semibold text-slate-700">
                  Status
                </label>
                <select
                  value={histStatus}
                  onChange={(e) => setHistStatus(e.target.value as PublicationStatus)}
                  className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-sans text-sm"
                >
                  <option value="draft">Draft</option>
                  <option value="pending_review">Pending Review</option>
                  {canPublishHistory && <option value="published">Published</option>}
                  {canPublishHistory && <option value="archived">Archived</option>}
                </select>
              </div>
            </div>

            <div>
              <label className="block font-sans text-xs font-semibold text-slate-700">
                Historical Story *
              </label>
              <textarea
                rows={3}
                required
                value={histStory}
                onChange={(e) => setHistStory(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-sans text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={saving}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#0B162C] px-5 py-2.5 font-sans text-sm font-semibold text-white"
            >
              <CheckCircle2 className="h-4 w-4 text-[#C89B3C]" />
              <span>{editHistId ? 'Update Milestone' : 'Add History Milestone'}</span>
            </button>
          </form>

          <div className="space-y-2 border-t border-slate-200 pt-4">
            {history.map((m) => (
              <div
                key={m.id}
                className="flex items-center justify-between gap-4 rounded-lg border border-slate-200 bg-[#F8FAFC] p-3"
              >
                <div>
                  <p className="font-sans text-xs font-semibold text-[#9A7220]">
                    {m.year} · {m.dateLabel} · {m.status}
                  </p>
                  <p className="font-sans text-sm font-semibold text-[#0B162C]">{m.title}</p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setEditHistId(m.id);
                    setEditHistNotes(m.reviewNotes);
                    setHistYear(m.year);
                    setHistDateLabel(m.dateLabel);
                    setHistTitle(m.title);
                    setHistStory(m.story);
                    setHistSummary(m.achievementSummary || '');
                    setHistMediaId(m.mediaId || '');
                    setHistConf(m.confirmationStatus);
                    setHistStatus(m.status);
                  }}
                  className="rounded-md border border-slate-300 bg-white px-3 py-1 font-sans text-xs font-semibold text-[#0B162C]"
                >
                  Edit
                </button>
              </div>
            ))}
          </div>

          {/* 2010+ Season Archives Section */}
          <div className="space-y-5 border-t-2 border-slate-200 pt-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="font-sans text-xs font-semibold tracking-wider text-[#9A7220] uppercase">
                  Permanent Season-by-Season Record (2010 Onwards)
                </p>
                <h3 className="type-card-title uppercase text-[#0B162C]">
                  Season Archives ({seasonArchives.length})
                </h3>
              </div>
              {editSeasonId && (
                <button
                  type="button"
                  onClick={() => setEditSeasonId(null)}
                  className="font-sans text-xs font-semibold text-slate-600 underline"
                >
                  Cancel Season Edit
                </button>
              )}
            </div>

            <form onSubmit={handleSaveSeasonArchive} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label className="block font-sans text-xs font-semibold text-slate-700">
                    Season Year (2010+) *
                  </label>
                  <input
                    type="text"
                    required
                    value={seasonArchiveYear}
                    onChange={(e) => setSeasonArchiveYear(e.target.value)}
                    placeholder="e.g. 2010 or 2026"
                    className="mt-1 min-h-[42px] w-full rounded-lg border border-slate-300 px-3 py-2 font-sans text-sm"
                  />
                </div>
                <div>
                  <label className="block font-sans text-xs font-semibold text-slate-700">
                    Head Coach
                  </label>
                  <input
                    type="text"
                    value={seasonHeadCoach}
                    onChange={(e) => setSeasonHeadCoach(e.target.value)}
                    className="mt-1 min-h-[42px] w-full rounded-lg border border-slate-300 px-3 py-2 font-sans text-sm"
                  />
                </div>
                <div>
                  <label className="block font-sans text-xs font-semibold text-slate-700">
                    Club Captain
                  </label>
                  <input
                    type="text"
                    value={seasonCaptain}
                    onChange={(e) => setSeasonCaptain(e.target.value)}
                    className="mt-1 min-h-[42px] w-full rounded-lg border border-slate-300 px-3 py-2 font-sans text-sm"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block font-sans text-xs font-semibold text-slate-700">
                    Competitions Entered
                  </label>
                  <input
                    type="text"
                    value={seasonCompetitions}
                    onChange={(e) => setSeasonCompetitions(e.target.value)}
                    placeholder="e.g. Garissa County League, Regional Cup"
                    className="mt-1 min-h-[42px] w-full rounded-lg border border-slate-300 px-3 py-2 font-sans text-sm"
                  />
                </div>
                <div>
                  <label className="block font-sans text-xs font-semibold text-slate-700">
                    Final Standing / Honour
                  </label>
                  <input
                    type="text"
                    value={seasonStanding}
                    onChange={(e) => setSeasonStanding(e.target.value)}
                    placeholder="e.g. Champions / Runners-Up"
                    className="mt-1 min-h-[42px] w-full rounded-lg border border-slate-300 px-3 py-2 font-sans text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3 rounded-lg border border-slate-200 bg-[#F8FAFC] p-3 sm:grid-cols-6">
                <div>
                  <label className="block font-sans text-[11px] font-semibold text-slate-700">
                    Played
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={seasonPlayed}
                    onChange={(e) => setSeasonPlayed(e.target.value)}
                    className="mt-1 min-h-[38px] w-full rounded border border-slate-300 bg-white px-2 font-sans text-xs"
                  />
                </div>
                <div>
                  <label className="block font-sans text-[11px] font-semibold text-slate-700">
                    Wins
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={seasonWins}
                    onChange={(e) => setSeasonWins(e.target.value)}
                    className="mt-1 min-h-[38px] w-full rounded border border-slate-300 bg-white px-2 font-sans text-xs"
                  />
                </div>
                <div>
                  <label className="block font-sans text-[11px] font-semibold text-slate-700">
                    Draws
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={seasonDraws}
                    onChange={(e) => setSeasonDraws(e.target.value)}
                    className="mt-1 min-h-[38px] w-full rounded border border-slate-300 bg-white px-2 font-sans text-xs"
                  />
                </div>
                <div>
                  <label className="block font-sans text-[11px] font-semibold text-slate-700">
                    Losses
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={seasonLosses}
                    onChange={(e) => setSeasonLosses(e.target.value)}
                    className="mt-1 min-h-[38px] w-full rounded border border-slate-300 bg-white px-2 font-sans text-xs"
                  />
                </div>
                <div>
                  <label className="block font-sans text-[11px] font-semibold text-slate-700">
                    Goals For
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={seasonGF}
                    onChange={(e) => setSeasonGF(e.target.value)}
                    className="mt-1 min-h-[38px] w-full rounded border border-slate-300 bg-white px-2 font-sans text-xs"
                  />
                </div>
                <div>
                  <label className="block font-sans text-[11px] font-semibold text-slate-700">
                    Goals Against
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={seasonGA}
                    onChange={(e) => setSeasonGA(e.target.value)}
                    className="mt-1 min-h-[38px] w-full rounded border border-slate-300 bg-white px-2 font-sans text-xs"
                  />
                </div>
              </div>

              <DirectImageUploadField
                label="Season Cover Photograph"
                category="Historical photographs"
                targetFolder="history"
                value={seasonMediaId}
                onChange={setSeasonMediaId}
                mediaList={mediaList}
                actorUid={actorUid}
                actorEmail={actorEmail}
                canPublish={canPublishHistory}
                onMediaLibraryUpdated={onRefresh}
                defaultTitlePrefix={`WEMA FC Season ${seasonArchiveYear}`}
                assignedSection="Season Archive"
              />

              <MultiImageUploadGalleryField
                label="Season Archive Photo Gallery"
                category="Historical photographs"
                targetFolder="history"
                values={seasonGalleryIds}
                onChange={setSeasonGalleryIds}
                mediaList={mediaList}
                actorUid={actorUid}
                actorEmail={actorEmail}
                canPublish={canPublishHistory}
                onMediaLibraryUpdated={onRefresh}
                defaultTitlePrefix={`WEMA FC Season ${seasonArchiveYear}`}
                assignedSection="Season Archive Gallery"
                maxItems={12}
              />

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block font-sans text-xs font-semibold text-slate-700">
                    Season Highlights &amp; Summary *
                  </label>
                  <textarea
                    rows={3}
                    required
                    value={seasonHighlights}
                    onChange={(e) => setSeasonHighlights(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-sans text-sm"
                  />
                </div>
                <div>
                  <label className="block font-sans text-xs font-semibold text-slate-700">
                    Notable Squad Players
                  </label>
                  <textarea
                    rows={3}
                    value={seasonNotablePlayers}
                    onChange={(e) => setSeasonNotablePlayers(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-sans text-sm"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block font-sans text-xs font-semibold text-slate-700">
                    Verification Status
                  </label>
                  <select
                    disabled={!canPublishHistory}
                    value={seasonConf}
                    onChange={(e) => setSeasonConf(e.target.value as ConfirmationStatus)}
                    className="mt-1 min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-sans text-sm"
                  >
                    <option value="verified">Verified</option>
                    <option value="awaiting_confirmation">Awaiting Confirmation</option>
                  </select>
                </div>
                <div>
                  <label className="block font-sans text-xs font-semibold text-slate-700">
                    Publication Status
                  </label>
                  <select
                    value={seasonStatus}
                    onChange={(e) => setSeasonStatus(e.target.value as PublicationStatus)}
                    className="mt-1 min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-sans text-sm"
                  >
                    <option value="draft">Draft</option>
                    <option value="pending_review">Pending Review</option>
                    {canPublishHistory && <option value="published">Published</option>}
                    {canPublishHistory && <option value="archived">Archived</option>}
                  </select>
                </div>
              </div>

              <button
                type="submit"
                disabled={saving}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#0B162C] px-5 py-2 font-sans text-sm font-semibold text-white"
              >
                <CheckCircle2 className="h-4 w-4 text-[#C89B3C]" />
                <span>{editSeasonId ? 'Update Season Archive' : 'Save Season Archive'}</span>
              </button>
            </form>

            {seasonArchives.length > 0 && (
              <div className="grid gap-3 sm:grid-cols-2">
                {seasonArchives.map((sa) => (
                  <div
                    key={sa.id}
                    className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 bg-[#F8FAFC] p-3"
                  >
                    <div>
                      <p className="font-sans text-xs font-semibold text-[#9A7220]">
                        Season {sa.seasonYear} · {sa.status}
                      </p>
                      <p className="font-sans text-sm font-semibold text-[#0B162C]">
                        {sa.finalStanding || sa.competitionsSummary || 'Verified Season Archive'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setEditSeasonId(sa.id);
                        setSeasonArchiveYear(sa.seasonYear);
                        setSeasonHeadCoach(sa.headCoach || '');
                        setSeasonCaptain(sa.captain || '');
                        setSeasonCompetitions(sa.competitionsSummary || '');
                        setSeasonStanding(sa.finalStanding || '');
                        setSeasonPlayed(sa.matchesPlayed !== undefined ? String(sa.matchesPlayed) : '');
                        setSeasonWins(sa.wins !== undefined ? String(sa.wins) : '');
                        setSeasonDraws(sa.draws !== undefined ? String(sa.draws) : '');
                        setSeasonLosses(sa.losses !== undefined ? String(sa.losses) : '');
                        setSeasonGF(sa.goalsFor !== undefined ? String(sa.goalsFor) : '');
                        setSeasonGA(sa.goalsAgainst !== undefined ? String(sa.goalsAgainst) : '');
                        setSeasonHighlights(sa.highlightsSummary);
                        setSeasonNotablePlayers(sa.notablePlayers || '');
                        setSeasonMediaId(sa.mediaId || '');
                        setSeasonGalleryIds(sa.galleryMediaIds || []);
                        setSeasonConf(sa.confirmationStatus);
                        setSeasonStatus(sa.status);
                      }}
                      className="rounded-md border border-slate-300 bg-white px-3 py-1 font-sans text-xs font-semibold text-[#0B162C]"
                    >
                      Edit
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* HALL OF FAME */}
      {section === 'legends' && (
        <div className="space-y-6 rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
          <h2 className="type-card-title border-b border-slate-200 pb-4 uppercase text-[#0B162C]">
            Club Legends &amp; Hall of Fame
          </h2>

          <form onSubmit={handleSaveLegend} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label className="block font-sans text-xs font-semibold text-slate-700">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={legendName}
                  onChange={(e) => setLegendName(e.target.value)}
                  className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 px-3 py-2 font-sans text-sm"
                />
              </div>
              <div>
                <label className="block font-sans text-xs font-semibold text-slate-700">
                  Playing Position / Club Role *
                </label>
                <input
                  type="text"
                  required
                  value={legendRole}
                  onChange={(e) => setLegendRole(e.target.value)}
                  className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 px-3 py-2 font-sans text-sm"
                />
              </div>
              <div>
                <label className="block font-sans text-xs font-semibold text-slate-700">
                  Years Associated *
                </label>
                <input
                  type="text"
                  required
                  value={legendYears}
                  onChange={(e) => setLegendYears(e.target.value)}
                  placeholder="e.g. 2010 – 2018"
                  className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 px-3 py-2 font-sans text-sm"
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <DirectImageUploadField
                  label="Individual Portrait (Former Player / Club Legend / Coach)"
                  category="Players and team portraits"
                  targetFolder="players"
                  value={legendMediaId}
                  onChange={setLegendMediaId}
                  mediaList={mediaList}
                  actorUid={actorUid}
                  actorEmail={actorEmail}
                  canPublish={canPublish}
                  onMediaLibraryUpdated={onRefresh}
                  defaultTitlePrefix={legendName || 'WEMA FC Legend'}
                  assignedSection="Hall of Fame Portrait"
                  cropAspect="3:4"
                />
              </div>
              <div className="sm:col-span-2">
                <MultiImageUploadGalleryField
                  label="Additional Career & Historical Photographs"
                  category="Historical photographs"
                  targetFolder="history"
                  values={legendGalleryMediaIds}
                  onChange={setLegendGalleryMediaIds}
                  mediaList={mediaList}
                  actorUid={actorUid}
                  actorEmail={actorEmail}
                  canPublish={canPublish}
                  onMediaLibraryUpdated={onRefresh}
                  defaultTitlePrefix={legendName || 'WEMA FC Legend'}
                  assignedSection="Hall of Fame Gallery"
                  maxItems={8}
                />
              </div>
              <div>
                <label className="block font-sans text-xs font-semibold text-slate-700">
                  Confirmation Status
                </label>
                <select
                  disabled={!canPublish}
                  value={legendConf}
                  onChange={(e) => setLegendConf(e.target.value as ConfirmationStatus)}
                  className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-sans text-sm"
                >
                  <option value="verified">Verified</option>
                  <option value="awaiting_confirmation">Awaiting Confirmation</option>
                </select>
              </div>
              <div>
                <label className="block font-sans text-xs font-semibold text-slate-700">
                  Status
                </label>
                <select
                  value={legendStatus}
                  onChange={(e) => setLegendStatus(e.target.value as PublicationStatus)}
                  className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-sans text-sm"
                >
                  <option value="draft">Draft</option>
                  <option value="pending_review">Pending Review</option>
                  {canPublish && <option value="published">Published</option>}
                  {canPublish && <option value="archived">Archived</option>}
                </select>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block font-sans text-xs font-semibold text-slate-700">
                  Career Highlights
                </label>
                <textarea
                  rows={2}
                  value={legendHighlights}
                  onChange={(e) => setLegendHighlights(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-sans text-sm"
                />
              </div>
              <div>
                <label className="block font-sans text-xs font-semibold text-slate-700">
                  Contributions to WEMA FC
                </label>
                <textarea
                  rows={2}
                  value={legendContrib}
                  onChange={(e) => setLegendContrib(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-sans text-sm"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={saving}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#0B162C] px-5 py-2.5 font-sans text-sm font-semibold text-white"
            >
              <CheckCircle2 className="h-4 w-4 text-[#C89B3C]" />
              <span>{editLegendId ? 'Update Legend Profile' : 'Add Hall of Fame Legend'}</span>
            </button>
          </form>

          {hallOfFame.length > 0 && (
            <div className="grid gap-3 border-t border-slate-200 pt-4 sm:grid-cols-2">
              {hallOfFame.map((entry) => (
                <div
                  key={entry.id}
                  className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 bg-[#F8FAFC] p-3"
                >
                  <div>
                    <p className="font-sans text-sm font-semibold text-[#0B162C]">
                      {entry.fullName}
                    </p>
                    <p className="font-sans text-xs text-slate-600">
                      {entry.roleOrPosition} · {entry.yearsAssociated} · {entry.status}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setEditLegendId(entry.id);
                      setLegendName(entry.fullName);
                      setLegendRole(entry.roleOrPosition);
                      setLegendYears(entry.yearsAssociated);
                      setLegendHighlights(entry.careerHighlights || '');
                      setLegendContrib(entry.contributions || '');
                      setLegendBio(entry.biography || '');
                      setLegendMediaId(entry.mediaId || '');
                      setLegendGalleryMediaIds(entry.galleryMediaIds || []);
                      setLegendConf(entry.confirmationStatus);
                      setLegendStatus(entry.status);
                    }}
                    className="rounded-md border border-slate-300 bg-white px-3 py-1 font-sans text-xs font-semibold text-[#0B162C]"
                  >
                    Edit
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* FIXTURES & RESULTS */}
      {section === 'fixtures' && (
        <div className="space-y-6 rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
          <h2 className="type-card-title border-b border-slate-200 pb-4 uppercase text-[#0B162C]">
            Matches, Fixtures &amp; Results
          </h2>

          {editFixNotes && (
            <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 font-sans text-xs text-amber-950">
              <strong>Reviewer Feedback:</strong> {editFixNotes}
            </div>
          )}

          <form onSubmit={handleSaveFixture} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label className="block font-sans text-xs font-semibold text-slate-700">
                  Competition *
                </label>
                <input
                  type="text"
                  required
                  value={fixComp}
                  onChange={(e) => setFixComp(e.target.value)}
                  className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 px-3 py-2 font-sans text-sm"
                />
              </div>
              <div>
                <label className="block font-sans text-xs font-semibold text-slate-700">
                  Opponent *
                </label>
                <input
                  type="text"
                  required
                  value={fixOpp}
                  onChange={(e) => setFixOpp(e.target.value)}
                  className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 px-3 py-2 font-sans text-sm"
                />
              </div>
              <div>
                <label className="block font-sans text-xs font-semibold text-slate-700">
                  Venue *
                </label>
                <input
                  type="text"
                  required
                  value={fixVenue}
                  onChange={(e) => setFixVenue(e.target.value)}
                  className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 px-3 py-2 font-sans text-sm"
                />
              </div>

              <div>
                <label className="block font-sans text-xs font-semibold text-slate-700">
                  Match Date *
                </label>
                <input
                  type="date"
                  required
                  value={fixDate}
                  onChange={(e) => setFixDate(e.target.value)}
                  className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 px-3 py-2 font-sans text-sm"
                />
              </div>

              <div>
                <label className="block font-sans text-xs font-semibold text-slate-700">
                  Kick-off Time ({CLUB_TIMEZONE_LABEL})
                </label>
                <input
                  type="time"
                  value={fixTime}
                  onChange={(e) => setFixTime(e.target.value)}
                  className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 px-3 py-2 font-sans text-sm"
                />
                <p className="mt-1 font-sans text-[11px] text-slate-500">
                  East Africa Time (Africa/Nairobi). Powers the homepage countdown.
                </p>
              </div>

              <div>
                <label className="block font-sans text-xs font-semibold text-slate-700">
                  Match Type
                </label>
                <select
                  value={fixMatchType}
                  onChange={(e) => setFixMatchType(e.target.value as MatchType)}
                  className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-sans text-sm"
                >
                  <option value="League">League Match</option>
                  <option value="Tournament">Tournament</option>
                  <option value="Cup">Cup / Knockout</option>
                  <option value="Friendly">Friendly Match</option>
                </select>
              </div>

              <div>
                <label className="block font-sans text-xs font-semibold text-slate-700">
                  Match State
                </label>
                <select
                  value={fixState}
                  onChange={(e) => setFixState(e.target.value as MatchStatus)}
                  className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-sans text-sm"
                >
                  <option value="scheduled">Scheduled (Upcoming)</option>
                  <option value="completed">Completed (Full-Time Result)</option>
                  <option value="postponed">Postponed</option>
                  <option value="cancelled">Cancelled</option>
                </select>
              </div>

              <div>
                <label className="block font-sans text-xs font-semibold text-slate-700">
                  Season Year
                </label>
                <input
                  type="text"
                  value={fixSeason}
                  onChange={(e) => setFixSeason(e.target.value)}
                  className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 px-3 py-2 font-sans text-sm"
                />
              </div>

              <div>
                <label className="block font-sans text-xs font-semibold text-slate-700">
                  Man of the Match (Optional)
                </label>
                <input
                  type="text"
                  value={fixMotm}
                  onChange={(e) => setFixMotm(e.target.value)}
                  placeholder="Verified MOTM player name"
                  className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 px-3 py-2 font-sans text-sm"
                />
              </div>
            </div>

            {fixState === 'completed' && (
              <div className="grid gap-4 rounded-lg border border-slate-200 bg-[#F8FAFC] p-4 sm:grid-cols-2">
                <div>
                  <label className="block font-sans text-xs font-semibold text-slate-700">
                    WEMA FC Score
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={fixWemaScore}
                    onChange={(e) => setFixWemaScore(e.target.value)}
                    className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-sans text-sm"
                  />
                </div>
                <div>
                  <label className="block font-sans text-xs font-semibold text-slate-700">
                    Opponent Score
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={fixOppScore}
                    onChange={(e) => setFixOppScore(e.target.value)}
                    className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-sans text-sm"
                  />
                </div>
              </div>
            )}

            <div className="space-y-4">
              <DirectImageUploadField
                label="Matchday Cover Photo / Highlights Thumbnail"
                category="Matches and matchday photographs"
                targetFolder="matches"
                value={fixMediaId}
                onChange={setFixMediaId}
                mediaList={mediaList}
                actorUid={actorUid}
                actorEmail={actorEmail}
                canPublish={canPublishFixtures}
                onMediaLibraryUpdated={onRefresh}
                defaultTitlePrefix={fixOpp ? `WEMA FC vs ${fixOpp}` : 'WEMA FC Match'}
                assignedSection="Match Centre Cover & Thumbnail"
              />

              <MultiImageUploadGalleryField
                label="Match Photos & Highlights Gallery"
                category="Matches and matchday photographs"
                targetFolder="matches"
                values={fixGalleryMediaIds}
                onChange={setFixGalleryMediaIds}
                mediaList={mediaList}
                actorUid={actorUid}
                actorEmail={actorEmail}
                canPublish={canPublishFixtures}
                onMediaLibraryUpdated={onRefresh}
                defaultTitlePrefix={fixOpp ? `WEMA FC vs ${fixOpp}` : 'WEMA FC Match'}
                assignedSection="Match Highlights Gallery"
                maxItems={12}
                helperText="Upload multiple match action photos or highlights thumbnails directly from your device."
              />

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block font-sans text-xs font-semibold text-slate-700">
                    Linked Tactical Lineup
                  </label>
                  <select
                    value={fixLineupId}
                    onChange={(e) => setFixLineupId(e.target.value)}
                    className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-sans text-sm"
                  >
                    <option value="">No lineup linked</option>
                    {lineups.map((lu) => (
                      <option key={lu.id} value={lu.id}>
                        {lu.title} ({lu.formation})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-sans text-xs font-semibold text-slate-700">
                    Publish Status
                  </label>
                  <select
                    value={fixStatus}
                    onChange={(e) => setFixStatus(e.target.value as PublicationStatus)}
                    className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-sans text-sm"
                  >
                    <option value="draft">Draft</option>
                    <option value="pending_review">Pending Review</option>
                    {canPublishFixtures && <option value="published">Published</option>}
                    {canPublishFixtures && <option value="archived">Archived</option>}
                  </select>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap gap-6">
              <label className="inline-flex items-center gap-2 font-sans text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={fixHome}
                  onChange={(e) => setFixHome(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300"
                />
                <span>Home Match for WEMA FC</span>
              </label>

              <label className="inline-flex items-center gap-2 font-sans text-sm font-medium text-[#0B162C]">
                <input
                  type="checkbox"
                  checked={syncToCalendar}
                  onChange={(e) => setSyncToCalendar(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-[#0B162C]"
                />
                <span>Sync Automatically to Official Club Calendar (EAT)</span>
              </label>
            </div>

            <div>
              <label className="block font-sans text-xs font-semibold text-slate-700">
                Match Preview / Official Report
              </label>
              <textarea
                rows={3}
                value={fixReport}
                onChange={(e) => setFixReport(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-sans text-sm"
              />
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="submit"
                disabled={saving}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#0B162C] px-5 py-2.5 font-sans text-sm font-semibold text-white"
              >
                <CheckCircle2 className="h-4 w-4 text-[#C89B3C]" />
                <span>{editFixId ? 'Update Match Record' : 'Save Match Record'}</span>
              </button>
              {editFixId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditFixId(null);
                    setEditFixNotes(undefined);
                    setFixComp('');
                    setFixOpp('');
                    setFixVenue('Benane Grounds');
                    setFixHome(true);
                    setFixDate('');
                    setFixTime('');
                    setFixSeason('2026');
                    setFixMatchType('League');
                    setFixState('scheduled');
                    setFixWemaScore('');
                    setFixOppScore('');
                    setFixMotm('');
                    setFixReport('');
                    setFixMediaId('');
                    setFixGalleryMediaIds([]);
                    setFixLineupId('');
                    setFixLinkedCalId('');
                    setFixStatus(canPublishFixtures ? 'published' : 'pending_review');
                  }}
                  className="inline-flex min-h-[44px] items-center rounded-lg border border-slate-300 bg-white px-4 py-2.5 font-sans text-sm font-semibold text-slate-700 hover:border-[#0B162C]"
                >
                  Cancel Edit
                </button>
              )}
            </div>
          </form>

          {fixtures.length > 0 && (
            <div className="space-y-2 border-t border-slate-200 pt-4">
              {fixtures.map((f) => {
                const kickoff = formatKickoffTimeEAT(f.matchDate);
                return (
                  <div
                    key={f.id}
                    className="flex items-center justify-between gap-4 rounded-lg border border-slate-200 bg-[#F8FAFC] p-3"
                  >
                    <div>
                      <p className="font-sans text-sm font-semibold text-[#0B162C]">
                        {f.isHome ? `WEMA FC vs ${f.opponent}` : `${f.opponent} vs WEMA FC`}{' '}
                        {f.matchState === 'completed' && f.wemaScore !== undefined
                          ? `(${f.wemaScore} – ${f.opponentScore ?? 0})`
                          : ''}
                      </p>
                      <p className="font-sans text-xs text-slate-600">
                        {f.competitionName}
                        {f.matchType ? ` (${f.matchType})` : ''} · {formatMatchDateEAT(f.matchDate)}
                        {kickoff ? ` · ${kickoff}` : ''} · {f.matchState} · {f.status}
                        {f.manOfTheMatch ? ` · MOTM: ${f.manOfTheMatch}` : ''}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const split = splitMatchDateForAdmin(f.matchDate);
                        setEditFixId(f.id);
                        setEditFixNotes(f.reviewNotes);
                        setFixComp(f.competitionName);
                        setFixOpp(f.opponent);
                        setFixVenue(f.venue);
                        setFixHome(f.isHome);
                        setFixDate(split.datePart);
                        setFixTime(split.timePart);
                        setFixSeason(f.seasonYear || '2026');
                        setFixMatchType(f.matchType || 'League');
                        setFixState(f.matchState);
                        setFixWemaScore(f.wemaScore !== undefined ? String(f.wemaScore) : '');
                        setFixOppScore(
                          f.opponentScore !== undefined ? String(f.opponentScore) : '',
                        );
                        setFixMotm(f.manOfTheMatch || '');
                        setFixReport(f.matchReport || '');
                        setFixMediaId(f.mediaId || '');
                        setFixGalleryMediaIds(f.galleryMediaIds || []);
                        setFixLineupId(f.lineupId || '');
                        setFixLinkedCalId(f.linkedCalendarEventId || '');
                        setFixStatus(f.status);
                      }}
                      className="rounded-md border border-slate-300 bg-white px-3 py-1 font-sans text-xs font-semibold text-[#0B162C]"
                    >
                      Edit
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* NEWSROOM */}
      {section === 'news' && (
        <div className="space-y-6 rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
          <h2 className="type-card-title border-b border-slate-200 pb-4 uppercase text-[#0B162C]">
            Newsroom &amp; Announcements
          </h2>

          {editNewsNotes && (
            <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 font-sans text-xs text-amber-950">
              <strong>Reviewer Feedback:</strong> {editNewsNotes}
            </div>
          )}

          <form onSubmit={handleSaveNews} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block font-sans text-xs font-semibold text-slate-700">
                  Headline *
                </label>
                <input
                  type="text"
                  required
                  value={newsTitle}
                  onChange={(e) => setNewsTitle(e.target.value)}
                  className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 px-3 py-2 font-sans text-sm"
                />
              </div>
              <div>
                <label className="block font-sans text-xs font-semibold text-slate-700">
                  Category
                </label>
                <select
                  value={newsCategory}
                  onChange={(e) => setNewsCategory(e.target.value as NewsCategory)}
                  className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-sans text-sm"
                >
                  <option value="Announcement">Announcement</option>
                  <option value="Match Report">Match Report</option>
                  <option value="Club Update">Club Update</option>
                  <option value="Community Story">Community Story</option>
                </select>
              </div>
              <div>
                <label className="block font-sans text-xs font-semibold text-slate-700">
                  Author Attribution *
                </label>
                <input
                  type="text"
                  required
                  value={newsAuthor}
                  onChange={(e) => setNewsAuthor(e.target.value)}
                  className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 px-3 py-2 font-sans text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <DirectImageUploadField
                  label="Featured Article / Announcement Photograph"
                  category="News and announcements"
                  targetFolder="news"
                  value={newsMediaId}
                  onChange={setNewsMediaId}
                  mediaList={mediaList}
                  actorUid={actorUid}
                  actorEmail={actorEmail}
                  canPublish={canPublishNewsLive}
                  onMediaLibraryUpdated={onRefresh}
                  defaultTitlePrefix={newsTitle || 'WEMA FC News'}
                  assignedSection="Newsroom & Announcements"
                />
              </div>
            </div>

            <div>
              <label className="block font-sans text-xs font-semibold text-slate-700">
                Short Summary / Excerpt *
              </label>
              <input
                type="text"
                required
                value={newsExcerpt}
                onChange={(e) => setNewsExcerpt(e.target.value)}
                className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 px-3 py-2 font-sans text-sm"
              />
            </div>

            <div>
              <label className="block font-sans text-xs font-semibold text-slate-700">
                Article Body *
              </label>
              <textarea
                rows={4}
                required
                value={newsBody}
                onChange={(e) => setNewsBody(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-sans text-sm"
              />
            </div>

            <div className="flex flex-wrap items-center gap-6">
              <label className="inline-flex items-center gap-2 font-sans text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={newsFeatured}
                  onChange={(e) => setNewsFeatured(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300"
                />
                <span>Feature on Homepage News Section</span>
              </label>

              <select
                value={newsStatus}
                onChange={(e) => setNewsStatus(e.target.value as PublicationStatus)}
                className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-sans text-sm"
              >
                <option value="draft">Draft</option>
                <option value="pending_review">Pending Review</option>
                {canPublishNewsLive && <option value="published">Published</option>}
                {canPublishNewsLive && <option value="archived">Archived</option>}
              </select>
            </div>

            <button
              type="submit"
              disabled={saving}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#0B162C] px-5 py-2.5 font-sans text-sm font-semibold text-white"
            >
              <CheckCircle2 className="h-4 w-4 text-[#C89B3C]" />
              <span>{editNewsId ? 'Update Article' : 'Publish / Save Article'}</span>
            </button>
          </form>

          {news.length > 0 && (
            <div className="space-y-2 border-t border-slate-200 pt-4">
              {news.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-4 rounded-lg border border-slate-200 bg-[#F8FAFC] p-3"
                >
                  <div>
                    <p className="font-sans text-sm font-semibold text-[#0B162C]">
                      {item.title} {item.featured ? '· Featured' : ''}
                    </p>
                    <p className="font-sans text-xs text-slate-600">
                      {item.category} · {item.status}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setEditNewsId(item.id);
                      setEditNewsNotes(item.reviewNotes);
                      setNewsTitle(item.title);
                      setNewsCategory(item.category);
                      setNewsExcerpt(item.excerpt);
                      setNewsBody(item.body);
                      setNewsAuthor(item.authorName);
                      setNewsFeatured(item.featured);
                      setNewsMediaId(item.mediaId || '');
                      setNewsStatus(item.status);
                    }}
                    className="rounded-md border border-slate-300 bg-white px-3 py-1 font-sans text-xs font-semibold text-[#0B162C]"
                  >
                    Edit
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
