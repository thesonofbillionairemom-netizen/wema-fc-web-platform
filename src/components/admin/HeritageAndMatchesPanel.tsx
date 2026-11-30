import { useState } from 'react';
import { Calendar, CheckCircle2, History, Newspaper, Sparkles, Star } from 'lucide-react';
import {
  ConfirmationStatus,
  FixtureRecord,
  HallOfFameEntry,
  HistoryMilestoneRecord,
  LineupRecord,
  MatchStatus,
  MediaAsset,
  NewsArticleRecord,
  NewsCategory,
  PublicationStatus,
} from '@/src/types/club';
import {
  saveFixtureRecord,
  saveHallOfFameEntry,
  saveHistoryMilestone,
  saveNewsArticle,
  seedFounding2010Milestone,
} from '@/src/services/contentService';
import { MediaSelectField } from '@/src/components/admin/MediaSelectField';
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
  canPublish: boolean;
  canEditHistory?: boolean;
  canManageLegends?: boolean;
  canManageFixtures?: boolean;
  canPublishNews?: boolean;
  canManagePages?: boolean;
  history: HistoryMilestoneRecord[];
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
  canPublish,
  canEditHistory = true,
  canManageLegends = true,
  canManageFixtures = true,
  canPublishNews = false,
  canManagePages = true,
  history,
  hallOfFame,
  fixtures,
  lineups,
  news,
  mediaList,
  onRefresh,
}: HeritageAndMatchesPanelProps) {
  const canAccessNews = canPublish || canPublishNews || canManagePages;
  const canPublishNewsLive = canPublish || canPublishNews;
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
  const [histYear, setHistYear] = useState('2010');
  const [histDateLabel, setHistDateLabel] = useState('');
  const [histTitle, setHistTitle] = useState('');
  const [histStory, setHistStory] = useState('');
  const [histSummary, setHistSummary] = useState('');
  const [histMediaId, setHistMediaId] = useState('');
  const [histConf, setHistConf] = useState<ConfirmationStatus>('verified');
  const [histStatus, setHistStatus] = useState<PublicationStatus>(
    canPublish ? 'published' : 'pending_review',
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
  const [legendConf, setLegendConf] = useState<ConfirmationStatus>('verified');
  const [legendStatus, setLegendStatus] = useState<PublicationStatus>(
    canPublish ? 'published' : 'pending_review',
  );

  // Fixture State
  const [editFixId, setEditFixId] = useState<string | null>(null);
  const [fixComp, setFixComp] = useState('');
  const [fixOpp, setFixOpp] = useState('');
  const [fixVenue, setFixVenue] = useState('Benane Grounds');
  const [fixHome, setFixHome] = useState(true);
  const [fixDate, setFixDate] = useState('');
  const [fixTime, setFixTime] = useState('');
  const [fixSeason, setFixSeason] = useState('2026');
  const [fixState, setFixState] = useState<MatchStatus>('scheduled');
  const [fixWemaScore, setFixWemaScore] = useState('');
  const [fixOppScore, setFixOppScore] = useState('');
  const [fixReport, setFixReport] = useState('');
  const [fixMediaId, setFixMediaId] = useState('');
  const [fixLineupId, setFixLineupId] = useState('');
  const [fixStatus, setFixStatus] = useState<PublicationStatus>(
    canPublish ? 'published' : 'pending_review',
  );

  // News State
  const [editNewsId, setEditNewsId] = useState<string | null>(null);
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
      await saveHistoryMilestone(actorUid, actorEmail, canPublish, {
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
      await saveFixtureRecord(actorUid, actorEmail, canPublish, {
        id: editFixId || undefined,
        competitionName: fixComp,
        opponent: fixOpp,
        venue: fixVenue,
        isHome: fixHome,
        matchDate: combinedMatchDate,
        seasonYear: fixSeason || undefined,
        matchState: fixState,
        wemaScore: fixWemaScore !== '' ? Number(fixWemaScore) : undefined,
        opponentScore: fixOppScore !== '' ? Number(fixOppScore) : undefined,
        matchReport: fixReport || undefined,
        mediaId: fixMediaId || undefined,
        lineupId: fixLineupId || undefined,
        status: fixStatus,
      });
      setFeedback(`Saved match record WEMA FC vs ${fixOpp}.`);
      setEditFixId(null);
      setFixComp('');
      setFixOpp('');
      setFixDate('');
      setFixTime('');
      setFixWemaScore('');
      setFixOppScore('');
      setFixReport('');
      setFixMediaId('');
      setFixLineupId('');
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
              <MediaSelectField
                label="Historical Photograph"
                value={histMediaId}
                onChange={setHistMediaId}
                mediaList={mediaList}
              />
              <div>
                <label className="block font-sans text-xs font-semibold text-slate-700">
                  Confirmation
                </label>
                <select
                  disabled={!canPublish}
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
                  {canPublish && <option value="published">Published</option>}
                  {canPublish && <option value="archived">Archived</option>}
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

            <div className="grid gap-4 sm:grid-cols-3">
              <MediaSelectField
                label="Individual Portrait"
                value={legendMediaId}
                onChange={setLegendMediaId}
                mediaList={mediaList}
              />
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

            <div className="grid gap-4 sm:grid-cols-3">
              <MediaSelectField
                label="Matchday Cover Photo"
                value={fixMediaId}
                onChange={setFixMediaId}
                mediaList={mediaList}
              />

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
                  {canPublish && <option value="published">Published</option>}
                  {canPublish && <option value="archived">Archived</option>}
                </select>
              </div>
            </div>

            <label className="inline-flex items-center gap-2 font-sans text-sm text-slate-700">
              <input
                type="checkbox"
                checked={fixHome}
                onChange={(e) => setFixHome(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300"
              />
              <span>Home Match for WEMA FC</span>
            </label>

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
                    setFixComp('');
                    setFixOpp('');
                    setFixVenue('Benane Grounds');
                    setFixHome(true);
                    setFixDate('');
                    setFixTime('');
                    setFixSeason('2026');
                    setFixState('scheduled');
                    setFixWemaScore('');
                    setFixOppScore('');
                    setFixReport('');
                    setFixMediaId('');
                    setFixLineupId('');
                    setFixStatus(canPublish ? 'published' : 'pending_review');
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
                        {f.competitionName} · {formatMatchDateEAT(f.matchDate)}
                        {kickoff ? ` · ${kickoff}` : ''} · {f.matchState} · {f.status}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const split = splitMatchDateForAdmin(f.matchDate);
                        setEditFixId(f.id);
                        setFixComp(f.competitionName);
                        setFixOpp(f.opponent);
                        setFixVenue(f.venue);
                        setFixHome(f.isHome);
                        setFixDate(split.datePart);
                        setFixTime(split.timePart);
                        setFixSeason(f.seasonYear || '2026');
                        setFixState(f.matchState);
                        setFixWemaScore(f.wemaScore !== undefined ? String(f.wemaScore) : '');
                        setFixOppScore(
                          f.opponentScore !== undefined ? String(f.opponentScore) : '',
                        );
                        setFixReport(f.matchReport || '');
                        setFixMediaId(f.mediaId || '');
                        setFixLineupId(f.lineupId || '');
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
              <MediaSelectField
                label="Featured Article Photograph"
                value={newsMediaId}
                onChange={setNewsMediaId}
                mediaList={mediaList}
              />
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
