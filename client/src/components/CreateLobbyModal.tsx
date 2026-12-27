import type { BotDifficulty, LobbyState } from '@uno/shared';
import { Globe, Lock, X } from 'lucide-react';
import { useState } from 'react';
import { api } from '../lib/api';
import { useAppStore } from '../store/useAppStore';

interface CreateLobbyModalProps {
  onClose: () => void;
  onCreated: (lobby: LobbyState) => void;
}

export function CreateLobbyModal({ onClose, onCreated }: CreateLobbyModalProps) {
  const { user, addToast } = useAppStore();
  const [name, setName] = useState(`${user?.displayName || 'Player'}'s Table`);
  const [isPublic, setIsPublic] = useState(true);
  const [maxPlayers, setMaxPlayers] = useState(6);
  const [stacking, setStacking] = useState(true);
  const [sevenZero, setSevenZero] = useState(true);
  const [drawUntilPlayable, setDrawUntilPlayable] = useState(false);
  const [mercyThreshold, setMercyThreshold] = useState(25);
  const [turnTimerSeconds, setTurnTimerSeconds] = useState(25);
  const [botDifficulty, setBotDifficulty] = useState<BotDifficulty>('NORMAL');
  const [creating, setCreating] = useState(false);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    try {
      const res = await api.createLobby({
        name,
        isPublic,
        maxPlayers,
        settings: {
          stacking,
          sevenZero,
          drawUntilPlayable,
          mercyThreshold,
          turnTimerSeconds,
          botDifficulty,
        },
      });
      onCreated(res.lobby);
    } catch (err) {
      addToast(err instanceof Error ? err.message : 'Could not create lobby', 'error');
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
      <div className="animate-floatIn glass-panel w-full max-w-lg rounded-3xl p-6 shadow-2xl">
        <div className="mb-5 flex items-center justify-between">
          <h2 className="font-display text-2xl font-bold text-white">Create Lobby</h2>
          <button
            onClick={onClose}
            className="rounded-xl p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-300">
              Table Name
            </label>
            <input
              type="text"
              maxLength={32}
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-black/40 px-4 py-2.5 text-sm text-white outline-none focus:border-amber-400"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setIsPublic(true)}
              className={`flex items-center justify-center gap-2 rounded-xl border py-2.5 text-xs font-bold transition ${
                isPublic
                  ? 'border-emerald-400/50 bg-emerald-500/20 text-emerald-200'
                  : 'border-white/10 bg-white/5 text-slate-400'
              }`}
            >
              <Globe className="h-4 w-4" /> Public
            </button>
            <button
              type="button"
              onClick={() => setIsPublic(false)}
              className={`flex items-center justify-center gap-2 rounded-xl border py-2.5 text-xs font-bold transition ${
                !isPublic
                  ? 'border-amber-400/50 bg-amber-500/20 text-amber-200'
                  : 'border-white/10 bg-white/5 text-slate-400'
              }`}
            >
              <Lock className="h-4 w-4" /> Private (Code)
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-300">
                Max Players: {maxPlayers}
              </label>
              <input
                type="range"
                min={2}
                max={6}
                value={maxPlayers}
                onChange={(e) => setMaxPlayers(Number(e.target.value))}
                className="w-full accent-amber-400"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-300">
                Mercy KO: {mercyThreshold} cards
              </label>
              <input
                type="range"
                min={20}
                max={30}
                value={mercyThreshold}
                onChange={(e) => setMercyThreshold(Number(e.target.value))}
                className="w-full accent-red-400"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-300">
                Turn Timer
              </label>
              <select
                value={turnTimerSeconds}
                onChange={(e) => setTurnTimerSeconds(Number(e.target.value))}
                className="w-full rounded-xl border border-white/10 bg-black/50 px-3 py-2 text-sm text-white outline-none"
              >
                <option value={15}>15 seconds</option>
                <option value={25}>25 seconds</option>
                <option value={45}>45 seconds</option>
                <option value={0}>Off</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-300">
                Bot Difficulty
              </label>
              <select
                value={botDifficulty}
                onChange={(e) => setBotDifficulty(e.target.value as BotDifficulty)}
                className="w-full rounded-xl border border-white/10 bg-black/50 px-3 py-2 text-sm text-white outline-none"
              >
                <option value="EASY">Easy</option>
                <option value="NORMAL">Normal</option>
                <option value="RUTHLESS">Ruthless</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2">
            {[
              { label: 'Stacking', val: stacking, set: setStacking },
              { label: '7–0 Rule', val: sevenZero, set: setSevenZero },
              { label: 'Draw Until Play', val: drawUntilPlayable, set: setDrawUntilPlayable },
            ].map((t) => (
              <button
                key={t.label}
                type="button"
                onClick={() => t.set(!t.val)}
                className={`rounded-xl border px-2.5 py-2 text-xs font-bold transition ${
                  t.val
                    ? 'border-amber-400/50 bg-amber-400/20 text-amber-200'
                    : 'border-white/10 bg-white/5 text-slate-400'
                }`}
              >
                {t.label}: {t.val ? 'ON' : 'OFF'}
              </button>
            ))}
          </div>

          <button
            type="submit"
            disabled={creating}
            className="w-full rounded-xl bg-gradient-to-r from-red-500 via-orange-500 to-amber-400 py-3 text-sm font-bold text-slate-950 shadow-lg hover:brightness-110 disabled:opacity-60"
          >
            {creating ? 'Creating...' : 'Open Table'}
          </button>
        </form>
      </div>
    </div>
  );
}
