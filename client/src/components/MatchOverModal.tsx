import type { MatchOverPayload } from '@uno/shared';
import { Crown, Skull, Trophy } from 'lucide-react';
import { Avatar } from './Avatar';

interface MatchOverModalProps {
  payload: MatchOverPayload;
  myUserId: string;
  onReturnLobby: () => void;
  onLeaveHome: () => void;
}

const CONFETTI_COLORS = ['#fbbf24', '#ef4444', '#22c55e', '#3b82f6', '#f97316', '#e879f9'];

export function MatchOverModal({
  payload,
  myUserId,
  onReturnLobby,
  onLeaveHome,
}: MatchOverModalProps) {
  const iWon = payload.winnerId === myUserId;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-md">
      {/* Victory Confetti */}
      {iWon &&
        Array.from({ length: 28 }, (_, i) => (
          <div
            key={i}
            className="confetti-piece h-3 w-2 rounded-sm"
            style={{
              left: `${(i * 3.7) % 100}%`,
              backgroundColor: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
              animationDuration: `${2.4 + (i % 5) * 0.45}s`,
              animationDelay: `${(i % 7) * 0.18}s`,
            }}
          />
        ))}
      <div className="animate-floatIn glass-panel relative z-10 w-full max-w-lg rounded-3xl border border-amber-400/35 p-6 shadow-2xl sm:p-8">
        <div className="text-center">
          <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-300 to-orange-500 shadow-lg shadow-amber-500/30">
            {iWon ? (
              <Crown className="h-9 w-9 text-slate-950" />
            ) : (
              <Trophy className="h-9 w-9 text-slate-950" />
            )}
          </div>
          <h2 className="font-display text-3xl font-bold text-white">
            {iWon ? 'VICTORY!' : `${payload.winnerName} Wins!`}
          </h2>
          <p className="mt-1 text-xs font-semibold uppercase tracking-widest text-amber-300">
            {payload.winReason === 'LAST_STANDING'
              ? 'Last Player Standing (Mercy Rule)'
              : 'Empty Hand'}
            {' • '}
            {payload.durationSeconds}s
          </p>
        </div>

        <div className="mt-5 space-y-2">
          {payload.participants.map((p) => (
            <div
              key={p.userId}
              className={`flex items-center justify-between rounded-2xl border px-3.5 py-2.5 ${
                p.placement === 1
                  ? 'border-amber-400/50 bg-amber-400/15'
                  : 'border-white/10 bg-white/5'
              }`}
            >
              <div className="flex items-center gap-3">
                <span className="w-7 font-display text-base font-bold">
                  {p.placement === 1 ? '🥇' : p.placement === 2 ? '🥈' : p.placement === 3 ? '🥉' : `#${p.placement}`}
                </span>
                <Avatar avatarId={p.avatarId} avatarColor={p.avatarColor} size="sm" />
                <div>
                  <div className="text-sm font-bold text-white">
                    {p.displayName} {p.userId === myUserId && <span className="text-xs text-amber-300">(You)</span>}
                  </div>
                  <div className="flex items-center gap-2 text-[11px] text-slate-400">
                    {p.knockedOut && (
                      <span className="inline-flex items-center gap-0.5 text-red-400">
                        <Skull className="h-3 w-3" /> KO
                      </span>
                    )}
                    {p.forfeited && <span className="text-orange-300">Forfeit</span>}
                    <span>{p.finalCardCount} left</span>
                  </div>
                </div>
              </div>
              <div className="text-right text-[11px] font-semibold text-slate-300">
                <div>KOs: <span className="text-red-300">{p.knockoutsCaused}</span></div>
                <div>Max: <span className="text-orange-300">+{p.biggestStackDealt}</span></div>
              </div>
            </div>
          ))}
        </div>

        <div className="mt-6 flex gap-3">
          <button
            onClick={onReturnLobby}
            className="flex-1 rounded-2xl bg-gradient-to-r from-red-500 via-orange-500 to-amber-400 py-3 text-sm font-bold text-slate-950 shadow-lg hover:brightness-110"
          >
            Play Again / Lobby
          </button>
          <button
            onClick={onLeaveHome}
            className="rounded-2xl border border-white/15 bg-white/10 px-5 py-3 text-sm font-bold text-white hover:bg-white/20"
          >
            Hub
          </button>
        </div>
      </div>
    </div>
  );
}
