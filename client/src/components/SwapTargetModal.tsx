import type { PublicPlayerView } from '@uno/shared';
import { Avatar } from './Avatar';

interface SwapTargetModalProps {
  opponents: PublicPlayerView[];
  onSelect: (targetPlayerId: string) => void;
  onCancel: () => void;
}

export function SwapTargetModal({ opponents, onSelect, onCancel }: SwapTargetModalProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="animate-floatIn glass-panel w-full max-w-sm rounded-3xl p-6 text-center shadow-2xl">
        <h3 className="font-display text-2xl font-bold text-white">7 — Swap Hands!</h3>
        <p className="mt-1 text-xs text-slate-300">
          Pick an active player to trade your entire hand with.
        </p>

        <div className="mt-4 space-y-2">
          {opponents.map((op) => (
            <button
              key={op.id}
              onClick={() => onSelect(op.id)}
              className="flex w-full items-center justify-between rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-left transition hover:border-amber-400 hover:bg-amber-400/15"
            >
              <div className="flex items-center gap-3">
                <Avatar avatarId={op.avatarId} avatarColor={op.avatarColor} size="sm" />
                <div>
                  <div className="text-sm font-bold text-white">{op.displayName}</div>
                  <div className="text-[11px] text-slate-400">
                    {op.isBot ? 'AI Bot' : `@${op.username}`}
                  </div>
                </div>
              </div>
              <span className="rounded-full bg-white/10 px-2.5 py-1 text-xs font-bold text-amber-300">
                {op.cardCount} cards
              </span>
            </button>
          ))}
        </div>

        <button
          onClick={onCancel}
          className="mt-4 text-xs font-semibold text-slate-400 hover:text-white"
        >
          Cancel
        </button>
      </div>
    </div>
  );
}
