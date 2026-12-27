import { Clock, Flame, Save, Shield, Skull, Trophy } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Avatar } from '../components/Avatar';
import { api, type MatchHistoryItem } from '../lib/api';
import { AVATAR_COLORS, AVATAR_PRESETS } from '../lib/avatars';
import { useAppStore } from '../store/useAppStore';

export function ProfilePage() {
  const { user, setUser, addToast } = useAppStore();
  const [displayName, setDisplayName] = useState(user?.displayName || '');
  const [avatarId, setAvatarId] = useState(user?.avatarId || 'flame');
  const [avatarColor, setAvatarColor] = useState(user?.avatarColor || '#ef4444');
  const [saving, setSaving] = useState(false);
  const [history, setHistory] = useState<MatchHistoryItem[]>([]);

  useEffect(() => {
    api
      .getMatchHistory(20)
      .then((res) => setHistory(res.history))
      .catch(() => {});
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await api.updateProfile({ displayName, avatarId, avatarColor });
      setUser(res.user);
      addToast('Profile updated!', 'success');
    } catch (err) {
      addToast(err instanceof Error ? err.message : 'Update failed', 'error');
    } finally {
      setSaving(false);
    }
  };

  const s = user?.stats;
  const winRate =
    s && s.gamesPlayed > 0 ? Math.round((s.wins / s.gamesPlayed) * 100) : 0;

  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Edit Profile */}
        <form onSubmit={handleSave} className="glass-panel space-y-4 rounded-2xl p-6">
          <div className="flex items-center gap-4">
            <Avatar avatarId={avatarId} avatarColor={avatarColor} size="xl" />
            <div>
              <h1 className="font-display text-2xl font-bold text-white">
                {user?.displayName}
              </h1>
              <div className="text-sm text-slate-400">@{user?.username}</div>
              <div className="text-xs text-slate-500">{user?.email}</div>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-300">
              Display Name
            </label>
            <input
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-black/40 px-3.5 py-2.5 text-sm text-white outline-none focus:border-amber-400"
            />
          </div>

          <div>
            <div className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-slate-300">
              Avatar Icon
            </div>
            <div className="flex flex-wrap gap-1.5">
              {AVATAR_PRESETS.filter((a) => a.id !== 'bot').map((a) => (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => setAvatarId(a.id)}
                  className={`flex h-9 w-9 items-center justify-center rounded-xl text-lg ${
                    avatarId === a.id
                      ? 'ring-2 ring-amber-400'
                      : 'bg-white/5 hover:bg-white/15'
                  }`}
                  style={avatarId === a.id ? { backgroundColor: avatarColor } : undefined}
                >
                  {a.emoji}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-slate-300">
              Color Theme
            </div>
            <div className="flex gap-2">
              {AVATAR_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setAvatarColor(c)}
                  className={`h-7 w-7 rounded-full ${
                    avatarColor === c ? 'ring-2 ring-white scale-110' : 'opacity-75'
                  }`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-amber-400 py-2.5 text-sm font-bold text-slate-950 transition hover:bg-amber-300 disabled:opacity-60"
          >
            <Save className="h-4 w-4" />
            Save Profile
          </button>
        </form>

        {/* Stats Grid */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:col-span-2">
          {[
            { icon: Trophy, label: 'Wins', value: s?.wins ?? 0, color: 'text-amber-300' },
            { icon: Flame, label: 'Win Rate', value: `${winRate}%`, color: 'text-emerald-300' },
            { icon: Skull, label: 'Knockouts Dealt', value: s?.knockoutsCaused ?? 0, color: 'text-red-400' },
            { icon: Shield, label: 'Biggest Stack Survived', value: `+${s?.biggestStackSurvived ?? 0}`, color: 'text-cyan-300' },
            { icon: Flame, label: 'Biggest Stack Dealt', value: `+${s?.biggestStackDealt ?? 0}`, color: 'text-orange-300' },
            { icon: Trophy, label: 'Best Win Streak', value: s?.bestStreak ?? 0, color: 'text-purple-300' },
          ].map((stat) => {
            const Icon = stat.icon;
            return (
              <div
                key={stat.label}
                className="glass-panel glass-panel-hover flex flex-col justify-between rounded-2xl p-5"
              >
                <Icon className={`h-6 w-6 ${stat.color}`} />
                <div className="mt-4">
                  <div className={`font-display text-3xl font-bold ${stat.color}`}>
                    {stat.value}
                  </div>
                  <div className="text-xs font-semibold text-slate-400">{stat.label}</div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Match History */}
      <div className="glass-panel rounded-2xl p-6">
        <div className="mb-4 flex items-center gap-2 text-lg font-bold text-white">
          <Clock className="h-5 w-5 text-amber-400" />
          Recent Match History
        </div>

        {history.length === 0 ? (
          <div className="rounded-xl border border-dashed border-white/10 py-10 text-center text-sm text-slate-400">
            No completed matches yet. Play your first game!
          </div>
        ) : (
          <div className="space-y-2.5">
            {history.map((m) => (
              <div
                key={m.id}
                className="flex flex-col justify-between gap-3 rounded-2xl border border-white/10 bg-white/5 p-4 sm:flex-row sm:items-center"
              >
                <div className="flex items-center gap-3">
                  <div
                    className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl font-display text-lg font-bold ${
                      m.myPlacement === 1
                        ? 'bg-amber-400 text-slate-950'
                        : m.myKnockedOut
                          ? 'bg-red-500/20 text-red-300'
                          : 'bg-white/10 text-slate-200'
                    }`}
                  >
                    #{m.myPlacement}
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-sm font-bold text-white">
                      <span>
                        {m.myPlacement === 1
                          ? 'Victory'
                          : m.myForfeited
                            ? 'Forfeit'
                            : m.myKnockedOut
                              ? 'Knocked Out'
                              : `${m.myPlacement}th Place`}
                      </span>
                      <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-semibold uppercase text-slate-300">
                        {m.winReason === 'LAST_STANDING' ? 'Last Standing' : 'Empty Hand'}
                      </span>
                      {m.humanCount === 1 && (
                        <span className="rounded-full bg-cyan-500/20 px-2 py-0.5 text-[10px] font-semibold text-cyan-300">
                          Solo Bots
                        </span>
                      )}
                      {!m.standardRules && (
                        <span className="rounded-full bg-purple-500/20 px-2 py-0.5 text-[10px] font-semibold text-purple-300">
                          Custom Rules
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5 text-xs text-slate-400">
                      Room {m.roomCode} • {m.playerCount} players • {m.durationSeconds}s •{' '}
                      {new Date(m.endedAt).toLocaleDateString()}
                    </div>
                  </div>
                </div>

                <div className="flex gap-4 text-xs font-semibold text-slate-300">
                  <span>KOs: <strong className="text-red-300">{m.myKnockoutsCaused}</strong></span>
                  <span>Cards: <strong className="text-white">{m.myCardsPlayed}</strong></span>
                  <span>Max Stack: <strong className="text-orange-300">+{m.myBiggestStackDealt}</strong></span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
