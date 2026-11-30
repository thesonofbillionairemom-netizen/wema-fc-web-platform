import { ShieldAlert, ShieldCheck, User } from 'lucide-react';
import { LineupRecord, MediaAsset, PlayerRecord } from '@/src/types/club';
import { ClubCrest } from '@/src/components/common/ClubCrest';

interface LineupPitchProps {
  lineup: LineupRecord;
  mediaMap?: Record<string, MediaAsset>;
  playerMap?: Record<string, PlayerRecord>;
}

const LINEUP_TYPE_LABELS: Record<LineupRecord['lineupType'], string> = {
  current: 'Current Squad XI',
  historical: 'Historical Lineup',
  legendary: 'Legendary XI',
  match: 'Matchday Starting XI',
};

export function LineupPitch({ lineup, mediaMap = {}, playerMap = {} }: LineupPitchProps) {
  const isAwaiting = lineup.confirmationStatus === 'awaiting_confirmation';

  return (
    <div className="overflow-hidden rounded-2xl border border-[#1E3256] bg-[#0B162C] text-white shadow-lg">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#1E3256] px-5 py-4 sm:px-6">
        <div className="flex items-center gap-3.5">
          <ClubCrest size={42} />
          <div>
            <div className="flex flex-wrap items-center gap-2 font-sans text-xs font-semibold text-[#C89B3C] uppercase">
              <span>{LINEUP_TYPE_LABELS[lineup.lineupType]}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{lineup.seasonYear}</span>
              <span aria-hidden="true">·</span>
              <span>Formation {lineup.formation}</span>
            </div>
            <h3 className="type-card-title mt-1 uppercase text-white">{lineup.title}</h3>
            {(lineup.opponent || lineup.matchDate) && (
              <p className="mt-0.5 font-sans text-xs text-slate-300">
                {lineup.opponent ? `vs ${lineup.opponent}` : ''}
                {lineup.opponent && lineup.matchDate ? ' · ' : ''}
                {lineup.matchDate || ''}
              </p>
            )}
          </div>
        </div>

        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-sans text-xs font-semibold ${
            isAwaiting
              ? 'border-amber-500/40 bg-amber-500/10 text-amber-300'
              : 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
          }`}
        >
          {isAwaiting ? (
            <>
              <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Awaiting Confirmation</span>
            </>
          ) : (
            <>
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Verified Lineup</span>
            </>
          )}
        </span>
      </div>

      {/* Responsive Tactical Pitch Board */}
      <div className="p-4 sm:p-6">
        <div
          className="relative mx-auto aspect-[3/4] w-full max-w-xl overflow-hidden rounded-xl border-2 border-emerald-400/30 sm:aspect-[4/4.3]"
          style={{
            background:
              'repeating-linear-gradient(180deg, #0E4D31 0%, #0E4D31 10%, #115A3A 10%, #115A3A 20%)',
          }}
        >
          {/* SVG Pitch Markings */}
          <svg
            viewBox="0 0 100 110"
            preserveAspectRatio="none"
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 h-full w-full opacity-45"
          >
            <rect
              x="4"
              y="4"
              width="92"
              height="102"
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="0.6"
            />
            <line x1="4" y1="55" x2="96" y2="55" stroke="#FFFFFF" strokeWidth="0.6" />
            <circle cx="50" cy="55" r="11" fill="none" stroke="#FFFFFF" strokeWidth="0.6" />
            <circle cx="50" cy="55" r="0.8" fill="#FFFFFF" />
            {/* Top attacking penalty box */}
            <rect
              x="24"
              y="4"
              width="52"
              height="17"
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="0.6"
            />
            <rect
              x="36"
              y="4"
              width="28"
              height="6"
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="0.6"
            />
            {/* Bottom defending penalty box */}
            <rect
              x="24"
              y="89"
              width="52"
              height="17"
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="0.6"
            />
            <rect
              x="36"
              y="100"
              width="28"
              height="6"
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="0.6"
            />
          </svg>

          {/* Player Nodes */}
          {lineup.slots.map((slot) => {
            const linkedPlayer = slot.playerId ? playerMap[slot.playerId] : undefined;
            const photoId = slot.mediaId || linkedPlayer?.mediaId;
            const photoUrl = photoId ? mediaMap[photoId]?.url : undefined;
            const playerLabel = linkedPlayer?.fullName || slot.playerName;
            const shirtNumber = linkedPlayer?.squadNumber ?? slot.shirtNumber;

            return (
              <div
                key={slot.slotKey}
                style={{ left: `${slot.x}%`, top: `${slot.y}%` }}
                className="absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center text-center"
              >
                <div className="relative h-10 w-10 overflow-hidden rounded-full border-2 border-[#C89B3C] bg-[#0B162C] shadow-md sm:h-12 sm:w-12">
                  {photoUrl ? (
                    <img
                      src={photoUrl}
                      alt={playerLabel || slot.roleLabel}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover object-top"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-[#C89B3C]">
                      {shirtNumber !== undefined ? (
                        <span className="font-display text-base font-extrabold tabular-nums">
                          {shirtNumber}
                        </span>
                      ) : (
                        <User className="h-4 w-4" aria-hidden="true" />
                      )}
                    </div>
                  )}
                </div>

                <div className="mt-1 max-w-[92px] rounded bg-[#0B162C]/90 px-1.5 py-0.5 shadow-sm backdrop-blur-xs sm:max-w-[110px]">
                  <p className="truncate font-sans text-[11px] font-semibold text-white">
                    {shirtNumber !== undefined ? `${shirtNumber} · ` : ''}
                    {playerLabel || 'Awaiting Name'}
                  </p>
                  <p className="font-sans text-[10px] font-semibold tracking-wider text-[#C89B3C] uppercase">
                    {slot.roleLabel}
                  </p>
                </div>
              </div>
            );
          })}
        </div>

        {lineup.notes && (
          <p className="mt-4 font-sans text-xs leading-relaxed text-slate-300 sm:text-sm">
            {lineup.notes}
          </p>
        )}
      </div>
    </div>
  );
}
