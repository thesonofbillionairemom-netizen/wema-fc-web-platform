import { useMemo, useState } from 'react';
import { Archive, CheckCircle2, RotateCcw, Users } from 'lucide-react';
import {
  ConfirmationStatus,
  FormationCode,
  FORMATIONS,
  LineupRecord,
  LineupSlot,
  LineupType,
  MediaAsset,
  PlayerPosition,
  PlayerRecord,
  PublicationStatus,
  SquadStatus,
} from '@/src/types/club';
import { saveLineupRecord, savePlayerRecord } from '@/src/services/contentService';
import { MediaSelectField } from '@/src/components/admin/MediaSelectField';
import { LineupPitch } from '@/src/components/football/LineupPitch';

interface SquadAndLineupsPanelProps {
  actorUid: string;
  actorEmail: string;
  canPublish: boolean;
  canManagePlayers?: boolean;
  canManageLineups?: boolean;
  players: PlayerRecord[];
  lineups: LineupRecord[];
  mediaList: MediaAsset[];
  onRefresh: () => Promise<void>;
}

const POSITIONS: PlayerPosition[] = ['Goalkeeper', 'Defender', 'Midfielder', 'Forward'];
const SQUAD_STATUSES: SquadStatus[] = [
  'Active',
  'Youth / Academy',
  'Injured',
  'Loan',
  'Alumni',
  'Awaiting Confirmation',
];

function buildInitialSlots(formation: FormationCode): LineupSlot[] {
  return FORMATIONS[formation].map((tpl) => ({
    slotKey: tpl.slotKey,
    roleLabel: tpl.roleLabel,
    x: tpl.x,
    y: tpl.y,
  }));
}

export function SquadAndLineupsPanel({
  actorUid,
  actorEmail,
  canPublish,
  canManagePlayers = true,
  canManageLineups = true,
  players,
  lineups,
  mediaList,
  onRefresh,
}: SquadAndLineupsPanelProps) {
  const [subTab, setSubTab] = useState<'players' | 'lineups'>(
    canManagePlayers ? 'players' : 'lineups',
  );
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Player form state
  const [editingPlayerId, setEditingPlayerId] = useState<string | null>(null);
  const [fullName, setFullName] = useState('');
  const [position, setPosition] = useState<PlayerPosition>('Midfielder');
  const [squadNumber, setSquadNumber] = useState('');
  const [teamName, setTeamName] = useState('Senior First Team');
  const [seasonYear, setSeasonYear] = useState('2026');
  const [nationality, setNationality] = useState('');
  const [squadStatus, setSquadStatus] = useState<SquadStatus>('Active');
  const [biography, setBiography] = useState('');
  const [careerHistory, setCareerHistory] = useState('');
  const [appearances, setAppearances] = useState('');
  const [goals, setGoals] = useState('');
  const [assists, setAssists] = useState('');
  const [cleanSheets, setCleanSheets] = useState('');
  const [playerMediaId, setPlayerMediaId] = useState('');
  const [playerConf, setPlayerConf] = useState<ConfirmationStatus>('verified');
  const [playerPubStatus, setPlayerPubStatus] = useState<PublicationStatus>(
    canPublish ? 'published' : 'pending_review',
  );

  // Lineup form state
  const [editingLineupId, setEditingLineupId] = useState<string | null>(null);
  const [lineupTitle, setLineupTitle] = useState('');
  const [lineupType, setLineupType] = useState<LineupType>('current');
  const [formation, setFormation] = useState<FormationCode>('4-3-3');
  const [lineupSeason, setLineupSeason] = useState('2026');
  const [lineupOpponent, setLineupOpponent] = useState('');
  const [lineupMatchDate, setLineupMatchDate] = useState('');
  const [lineupNotes, setLineupNotes] = useState('');
  const [slots, setSlots] = useState<LineupSlot[]>(() => buildInitialSlots('4-3-3'));
  const [lineupConf, setLineupConf] = useState<ConfirmationStatus>('verified');
  const [lineupPubStatus, setLineupPubStatus] = useState<PublicationStatus>(
    canPublish ? 'published' : 'pending_review',
  );

  const mediaMap = useMemo(() => {
    const map: Record<string, MediaAsset> = {};
    for (const m of mediaList) map[m.id] = m;
    return map;
  }, [mediaList]);

  const playerMap = useMemo(() => {
    const map: Record<string, PlayerRecord> = {};
    for (const p of players) map[p.id] = p;
    return map;
  }, [players]);

  const resetPlayerForm = () => {
    setEditingPlayerId(null);
    setFullName('');
    setPosition('Midfielder');
    setSquadNumber('');
    setTeamName('Senior First Team');
    setSeasonYear('2026');
    setNationality('');
    setSquadStatus('Active');
    setBiography('');
    setCareerHistory('');
    setAppearances('');
    setGoals('');
    setAssists('');
    setCleanSheets('');
    setPlayerMediaId('');
    setPlayerConf('verified');
    setPlayerPubStatus(canPublish ? 'published' : 'pending_review');
  };

  const handleEditPlayer = (p: PlayerRecord) => {
    setEditingPlayerId(p.id);
    setFullName(p.fullName);
    setPosition(p.position);
    setSquadNumber(p.squadNumber !== undefined ? String(p.squadNumber) : '');
    setTeamName(p.teamName);
    setSeasonYear(p.seasonYear);
    setNationality(p.nationality || '');
    setSquadStatus(p.squadStatus || 'Active');
    setBiography(p.biography || '');
    setCareerHistory(p.careerHistory || '');
    setAppearances(p.appearances !== undefined ? String(p.appearances) : '');
    setGoals(p.goals !== undefined ? String(p.goals) : '');
    setAssists(p.assists !== undefined ? String(p.assists) : '');
    setCleanSheets(p.cleanSheets !== undefined ? String(p.cleanSheets) : '');
    setPlayerMediaId(p.mediaId || '');
    setPlayerConf(p.confirmationStatus || 'verified');
    setPlayerPubStatus(p.status);
  };

  const handleSavePlayer = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    setErrorMsg(null);
    try {
      await savePlayerRecord(actorUid, actorEmail, canPublish, {
        id: editingPlayerId || undefined,
        fullName,
        position,
        squadNumber: squadNumber ? Number(squadNumber) : undefined,
        teamName,
        seasonYear,
        nationality: nationality || undefined,
        squadStatus,
        biography: biography || undefined,
        careerHistory: careerHistory || undefined,
        appearances: appearances !== '' ? Number(appearances) : undefined,
        goals: goals !== '' ? Number(goals) : undefined,
        assists: assists !== '' ? Number(assists) : undefined,
        cleanSheets: cleanSheets !== '' ? Number(cleanSheets) : undefined,
        mediaId: playerMediaId || undefined,
        confirmationStatus: playerConf,
        status: playerPubStatus,
      });
      setFeedback(`Saved player profile "${fullName}".`);
      resetPlayerForm();
      await onRefresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save player profile.');
    } finally {
      setSaving(false);
    }
  };

  const handleArchiveRestorePlayer = async (p: PlayerRecord, nextStatus: PublicationStatus) => {
    setSaving(true);
    try {
      await savePlayerRecord(actorUid, actorEmail, canPublish, {
        ...p,
        status: nextStatus,
      });
      setFeedback(`${nextStatus === 'archived' ? 'Archived' : 'Restored'} ${p.fullName}.`);
      await onRefresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to update player status.');
    } finally {
      setSaving(false);
    }
  };

  const handleFormationChange = (nextFormation: FormationCode) => {
    setFormation(nextFormation);
    const tplSlots = buildInitialSlots(nextFormation);
    setSlots((prev) =>
      tplSlots.map((tpl, idx) => ({
        ...tpl,
        playerId: prev[idx]?.playerId,
        playerName: prev[idx]?.playerName,
        shirtNumber: prev[idx]?.shirtNumber,
        mediaId: prev[idx]?.mediaId,
      })),
    );
  };

  const updateSlotField = (index: number, patch: Partial<LineupSlot>) => {
    setSlots((prev) => prev.map((s, idx) => (idx === index ? { ...s, ...patch } : s)));
  };

  const handleSaveLineup = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    setErrorMsg(null);
    try {
      await saveLineupRecord(actorUid, actorEmail, canPublish, {
        id: editingLineupId || undefined,
        title: lineupTitle,
        lineupType,
        formation,
        seasonYear: lineupSeason,
        opponent: lineupOpponent || undefined,
        matchDate: lineupMatchDate || undefined,
        notes: lineupNotes || undefined,
        slots,
        confirmationStatus: lineupConf,
        status: lineupPubStatus,
      });
      setFeedback(`Saved tactical lineup "${lineupTitle}" (${formation}).`);
      setEditingLineupId(null);
      setLineupTitle('');
      setLineupOpponent('');
      setLineupMatchDate('');
      setLineupNotes('');
      setSlots(buildInitialSlots('4-3-3'));
      await onRefresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save tactical lineup.');
    } finally {
      setSaving(false);
    }
  };

  const previewLineup: LineupRecord = {
    id: editingLineupId || 'preview',
    title: lineupTitle || 'Lineup Preview',
    lineupType,
    formation,
    seasonYear: lineupSeason || '2026',
    opponent: lineupOpponent || undefined,
    matchDate: lineupMatchDate || undefined,
    notes: lineupNotes || undefined,
    slots,
    confirmationStatus: lineupConf,
    status: lineupPubStatus,
  };

  return (
    <div className="space-y-6">
      {/* Sub-navigation */}
      <div className="flex flex-wrap gap-2">
        {canManagePlayers && (
          <button
            type="button"
            onClick={() => setSubTab('players')}
            className={`min-h-[42px] rounded-lg px-4 py-2 font-sans text-sm font-semibold ${
              subTab === 'players'
                ? 'bg-[#0B162C] text-white'
                : 'border border-slate-300 bg-white text-slate-700 hover:border-[#0B162C]'
            }`}
          >
            Squad Directory ({players.length})
          </button>
        )}
        {canManageLineups && (
          <button
            type="button"
            onClick={() => setSubTab('lineups')}
            className={`min-h-[42px] rounded-lg px-4 py-2 font-sans text-sm font-semibold ${
              subTab === 'lineups'
                ? 'bg-[#0B162C] text-white'
                : 'border border-slate-300 bg-white text-slate-700 hover:border-[#0B162C]'
            }`}
          >
            Tactical Team Lineups ({lineups.length})
          </button>
        )}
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

      {subTab === 'players' ? (
        <div className="space-y-8">
          <form
            onSubmit={handleSavePlayer}
            className="space-y-5 rounded-xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8"
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-4">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#0B162C] text-[#C89B3C]">
                  <Users className="h-5 w-5" aria-hidden="true" />
                </div>
                <div>
                  <p className="font-sans text-xs font-semibold text-[#9A7220] uppercase">
                    Verified Squad Registry
                  </p>
                  <h2 className="type-card-title uppercase text-[#0B162C]">
                    {editingPlayerId ? `Edit Player: ${fullName}` : 'Add Player Profile'}
                  </h2>
                </div>
              </div>
              {editingPlayerId && (
                <button
                  type="button"
                  onClick={resetPlayerForm}
                  className="font-sans text-xs font-semibold text-slate-600 underline"
                >
                  Cancel Edit
                </button>
              )}
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label className="block font-sans text-xs font-semibold text-slate-700">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 px-3 py-2 font-sans text-sm"
                />
              </div>

              <div>
                <label className="block font-sans text-xs font-semibold text-slate-700">
                  Shirt Number (1–99)
                </label>
                <input
                  type="number"
                  min={1}
                  max={99}
                  value={squadNumber}
                  onChange={(e) => setSquadNumber(e.target.value)}
                  className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 px-3 py-2 font-sans text-sm"
                />
              </div>

              <div>
                <label className="block font-sans text-xs font-semibold text-slate-700">
                  Position *
                </label>
                <select
                  value={position}
                  onChange={(e) => setPosition(e.target.value as PlayerPosition)}
                  className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-sans text-sm"
                >
                  {POSITIONS.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-sans text-xs font-semibold text-slate-700">
                  Team / Squad *
                </label>
                <input
                  type="text"
                  required
                  value={teamName}
                  onChange={(e) => setTeamName(e.target.value)}
                  className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 px-3 py-2 font-sans text-sm"
                />
              </div>

              <div>
                <label className="block font-sans text-xs font-semibold text-slate-700">
                  Season Year *
                </label>
                <input
                  type="text"
                  required
                  value={seasonYear}
                  onChange={(e) => setSeasonYear(e.target.value)}
                  className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 px-3 py-2 font-sans text-sm"
                />
              </div>

              <div>
                <label className="block font-sans text-xs font-semibold text-slate-700">
                  Nationality (Only when confirmed)
                </label>
                <input
                  type="text"
                  value={nationality}
                  onChange={(e) => setNationality(e.target.value)}
                  placeholder="Leave blank if unconfirmed"
                  className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 px-3 py-2 font-sans text-sm"
                />
              </div>

              <div>
                <label className="block font-sans text-xs font-semibold text-slate-700">
                  Squad Status
                </label>
                <select
                  value={squadStatus}
                  onChange={(e) => setSquadStatus(e.target.value as SquadStatus)}
                  className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-sans text-sm"
                >
                  {SQUAD_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-sans text-xs font-semibold text-slate-700">
                  Publication Status
                </label>
                <select
                  value={playerPubStatus}
                  onChange={(e) => setPlayerPubStatus(e.target.value as PublicationStatus)}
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
              <MediaSelectField
                label="Player Portrait Photograph"
                value={playerMediaId}
                onChange={setPlayerMediaId}
                mediaList={mediaList}
              />

              <div>
                <label className="block font-sans text-xs font-semibold text-slate-700">
                  Verification Status
                </label>
                <select
                  disabled={!canPublish}
                  value={playerConf}
                  onChange={(e) => setPlayerConf(e.target.value as ConfirmationStatus)}
                  className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-sans text-sm disabled:bg-slate-100"
                >
                  <option value="verified">Verified</option>
                  <option value="awaiting_confirmation">Awaiting Confirmation</option>
                </select>
              </div>
            </div>

            {/* Verified Stats Only */}
            <div className="grid grid-cols-2 gap-3 rounded-lg border border-slate-200 bg-[#F8FAFC] p-4 sm:grid-cols-4">
              <div>
                <label className="block font-sans text-xs font-semibold text-slate-700">
                  Appearances
                </label>
                <input
                  type="number"
                  min={0}
                  value={appearances}
                  onChange={(e) => setAppearances(e.target.value)}
                  placeholder="Optional"
                  className="mt-1 min-h-[40px] w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 font-sans text-sm"
                />
              </div>
              <div>
                <label className="block font-sans text-xs font-semibold text-slate-700">Goals</label>
                <input
                  type="number"
                  min={0}
                  value={goals}
                  onChange={(e) => setGoals(e.target.value)}
                  placeholder="Optional"
                  className="mt-1 min-h-[40px] w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 font-sans text-sm"
                />
              </div>
              <div>
                <label className="block font-sans text-xs font-semibold text-slate-700">
                  Assists
                </label>
                <input
                  type="number"
                  min={0}
                  value={assists}
                  onChange={(e) => setAssists(e.target.value)}
                  placeholder="Optional"
                  className="mt-1 min-h-[40px] w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 font-sans text-sm"
                />
              </div>
              <div>
                <label className="block font-sans text-xs font-semibold text-slate-700">
                  Clean Sheets
                </label>
                <input
                  type="number"
                  min={0}
                  value={cleanSheets}
                  onChange={(e) => setCleanSheets(e.target.value)}
                  placeholder="Optional"
                  className="mt-1 min-h-[40px] w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 font-sans text-sm"
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block font-sans text-xs font-semibold text-slate-700">
                  Player Biography (Publicly Safe)
                </label>
                <textarea
                  rows={3}
                  value={biography}
                  onChange={(e) => setBiography(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-sans text-sm"
                />
              </div>
              <div>
                <label className="block font-sans text-xs font-semibold text-slate-700">
                  Career History (Where Available)
                </label>
                <textarea
                  rows={3}
                  value={careerHistory}
                  onChange={(e) => setCareerHistory(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-sans text-sm"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={saving}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#0B162C] px-5 py-2.5 font-sans text-sm font-semibold text-white hover:bg-[#132240]"
            >
              <CheckCircle2 className="h-4 w-4 text-[#C89B3C]" aria-hidden="true" />
              <span>{editingPlayerId ? 'Update Player Profile' : 'Add Player Profile'}</span>
            </button>
          </form>

          {/* Existing Players List */}
          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <h3 className="type-card-title uppercase text-[#0B162C]">
              All Squad Records ({players.length})
            </h3>
            {players.length === 0 ? (
              <p className="mt-4 font-sans text-sm text-slate-600">
                No player records stored yet. Add verified players using the form above.
              </p>
            ) : (
              <div className="mt-4 grid gap-4 md:grid-cols-2">
                {players.map((p) => {
                  const photo = p.mediaId ? mediaMap[p.mediaId] : undefined;
                  return (
                    <div
                      key={p.id}
                      className="flex items-center justify-between gap-4 rounded-xl border border-slate-200 bg-[#F8FAFC] p-4"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {photo?.url && (
                          <img
                            src={photo.url}
                            alt={p.fullName}
                            referrerPolicy="no-referrer"
                            className="h-12 w-12 shrink-0 rounded-full object-cover object-top"
                          />
                        )}
                        <div className="min-w-0">
                          <p className="truncate font-sans text-sm font-semibold text-[#0B162C]">
                            {p.squadNumber ? `#${p.squadNumber} ` : ''}
                            {p.fullName}
                          </p>
                          <p className="font-sans text-xs text-slate-600">
                            {p.position} · {p.seasonYear} · {p.status}
                          </p>
                        </div>
                      </div>
                      <div className="flex shrink-0 gap-2">
                        <button
                          type="button"
                          onClick={() => handleEditPlayer(p)}
                          className="min-h-[36px] rounded-md border border-slate-300 bg-white px-2.5 py-1 font-sans text-xs font-semibold text-[#0B162C]"
                        >
                          Edit
                        </button>
                        {canPublish &&
                          (p.status === 'archived' ? (
                            <button
                              type="button"
                              onClick={() => void handleArchiveRestorePlayer(p, 'published')}
                              className="inline-flex min-h-[36px] items-center gap-1 rounded-md border border-emerald-200 bg-white px-2.5 py-1 font-sans text-xs font-semibold text-emerald-700"
                            >
                              <RotateCcw className="h-3 w-3" />
                              <span>Restore</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => void handleArchiveRestorePlayer(p, 'archived')}
                              className="inline-flex min-h-[36px] items-center gap-1 rounded-md border border-red-200 bg-white px-2.5 py-1 font-sans text-xs font-semibold text-red-700"
                            >
                              <Archive className="h-3 w-3" />
                              <span>Archive</span>
                            </button>
                          ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="grid gap-8 lg:grid-cols-12">
          {/* Lineup Form */}
          <form
            onSubmit={handleSaveLineup}
            className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-7"
          >
            <h2 className="type-card-title uppercase text-[#0B162C]">
              {editingLineupId ? 'Edit Tactical Lineup' : 'Build Tactical Starting XI'}
            </h2>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="block font-sans text-xs font-semibold text-slate-700">
                  Lineup Title *
                </label>
                <input
                  type="text"
                  required
                  value={lineupTitle}
                  onChange={(e) => setLineupTitle(e.target.value)}
                  placeholder="e.g. 2026 First Team Starting XI"
                  className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 px-3 py-2 font-sans text-sm"
                />
              </div>

              <div>
                <label className="block font-sans text-xs font-semibold text-slate-700">
                  Lineup Type
                </label>
                <select
                  value={lineupType}
                  onChange={(e) => setLineupType(e.target.value as LineupType)}
                  className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-sans text-sm"
                >
                  <option value="current">Current Squad</option>
                  <option value="historical">Historical Lineup</option>
                  <option value="legendary">Legendary XI</option>
                  <option value="match">Individual Match Lineup</option>
                </select>
              </div>

              <div>
                <label className="block font-sans text-xs font-semibold text-slate-700">
                  Formation
                </label>
                <select
                  value={formation}
                  onChange={(e) => handleFormationChange(e.target.value as FormationCode)}
                  className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-sans text-sm"
                >
                  <option value="4-3-3">4-3-3</option>
                  <option value="4-4-2">4-4-2</option>
                  <option value="4-2-3-1">4-2-3-1</option>
                </select>
              </div>

              <div>
                <label className="block font-sans text-xs font-semibold text-slate-700">
                  Season Year *
                </label>
                <input
                  type="text"
                  required
                  value={lineupSeason}
                  onChange={(e) => setLineupSeason(e.target.value)}
                  className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 px-3 py-2 font-sans text-sm"
                />
              </div>

              <div>
                <label className="block font-sans text-xs font-semibold text-slate-700">
                  Publish Status
                </label>
                <select
                  value={lineupPubStatus}
                  onChange={(e) => setLineupPubStatus(e.target.value as PublicationStatus)}
                  className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-sans text-sm"
                >
                  <option value="draft">Draft</option>
                  <option value="pending_review">Pending Review</option>
                  {canPublish && <option value="published">Published</option>}
                  {canPublish && <option value="archived">Archived</option>}
                </select>
              </div>

              <div>
                <label className="block font-sans text-xs font-semibold text-slate-700">
                  Opponent (Optional)
                </label>
                <input
                  type="text"
                  value={lineupOpponent}
                  onChange={(e) => setLineupOpponent(e.target.value)}
                  className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 px-3 py-2 font-sans text-sm"
                />
              </div>

              <div>
                <label className="block font-sans text-xs font-semibold text-slate-700">
                  Verification Status
                </label>
                <select
                  disabled={!canPublish}
                  value={lineupConf}
                  onChange={(e) => setLineupConf(e.target.value as ConfirmationStatus)}
                  className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-sans text-sm"
                >
                  <option value="verified">Verified</option>
                  <option value="awaiting_confirmation">Awaiting Confirmation</option>
                </select>
              </div>
            </div>

            {/* 11 Tactical Slots */}
            <div className="space-y-2 border-t border-slate-200 pt-4">
              <p className="font-sans text-xs font-semibold text-[#0B162C] uppercase">
                Assign Starting Positions ({formation})
              </p>
              {slots.map((slot, idx) => (
                <div
                  key={slot.slotKey}
                  className="grid grid-cols-12 items-center gap-2 rounded-lg border border-slate-200 bg-[#F8FAFC] p-2"
                >
                  <span className="col-span-2 font-display text-sm font-bold text-[#9A7220]">
                    {slot.roleLabel}
                  </span>
                  <select
                    value={slot.playerId || ''}
                    onChange={(e) => {
                      const p = players.find((item) => item.id === e.target.value);
                      updateSlotField(idx, {
                        playerId: p?.id || undefined,
                        playerName: p ? p.fullName : slot.playerName,
                        shirtNumber: p?.squadNumber ?? slot.shirtNumber,
                        mediaId: p?.mediaId ?? slot.mediaId,
                      });
                    }}
                    className="col-span-4 min-h-[38px] rounded border border-slate-300 bg-white px-2 font-sans text-xs"
                  >
                    <option value="">Select Squad Player...</option>
                    {players.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.squadNumber ? `#${p.squadNumber} ` : ''}
                        {p.fullName}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={slot.playerName || ''}
                    onChange={(e) => updateSlotField(idx, { playerName: e.target.value })}
                    placeholder="Or verified name"
                    className="col-span-4 min-h-[38px] rounded border border-slate-300 bg-white px-2 font-sans text-xs"
                  />
                  <input
                    type="number"
                    min={1}
                    max={99}
                    value={slot.shirtNumber ?? ''}
                    onChange={(e) =>
                      updateSlotField(idx, {
                        shirtNumber: e.target.value ? Number(e.target.value) : undefined,
                      })
                    }
                    placeholder="#"
                    className="col-span-2 min-h-[38px] rounded border border-slate-300 bg-white px-2 font-sans text-xs"
                  />
                </div>
              ))}
            </div>

            <div>
              <label className="block font-sans text-xs font-semibold text-slate-700">
                Tactical / Historical Notes
              </label>
              <textarea
                rows={2}
                value={lineupNotes}
                onChange={(e) => setLineupNotes(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-sans text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={saving}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#0B162C] px-5 py-2.5 font-sans text-sm font-semibold text-white hover:bg-[#132240]"
            >
              <CheckCircle2 className="h-4 w-4 text-[#C89B3C]" aria-hidden="true" />
              <span>{editingLineupId ? 'Update Tactical Lineup' : 'Save Tactical Lineup'}</span>
            </button>
          </form>

          {/* Right: Live Pitch Preview & Existing Lineups */}
          <div className="space-y-6 lg:col-span-5">
            <LineupPitch lineup={previewLineup} mediaMap={mediaMap} playerMap={playerMap} />

            {lineups.length > 0 && (
              <div className="space-y-2 rounded-xl border border-slate-200 bg-white p-4">
                <h3 className="font-sans text-xs font-semibold text-[#9A7220] uppercase">
                  Saved Lineups
                </h3>
                {lineups.map((lu) => (
                  <div
                    key={lu.id}
                    className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 p-3"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-sans text-sm font-semibold text-[#0B162C]">
                        {lu.title}
                      </p>
                      <p className="font-sans text-xs text-slate-500">
                        {lu.formation} · {lu.seasonYear} · {lu.status}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingLineupId(lu.id);
                        setLineupTitle(lu.title);
                        setLineupType(lu.lineupType);
                        setFormation(lu.formation);
                        setLineupSeason(lu.seasonYear);
                        setLineupOpponent(lu.opponent || '');
                        setLineupMatchDate(lu.matchDate || '');
                        setLineupNotes(lu.notes || '');
                        setSlots(lu.slots.length ? lu.slots : buildInitialSlots(lu.formation));
                        setLineupConf(lu.confirmationStatus);
                        setLineupPubStatus(lu.status);
                      }}
                      className="rounded-md border border-slate-300 px-3 py-1 font-sans text-xs font-semibold text-[#0B162C]"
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
    </div>
  );
}
