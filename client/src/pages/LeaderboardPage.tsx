import { Flame, Skull, Trophy } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Avatar } from '../components/Avatar';
import { api, type LeaderboardEntry } from '../lib/api';
import { useAppStore } from '../store/useAppStore';

export function LeaderboardPage() {
  const { user } = useAppStore();
  const [scope, setScope] = useState<'global' | 'friends'>('global');
  const [metric, setMetric] = useState<'wins' | 'winRate' | 'knockouts'>('wins');
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    api
      .getLeaderboard(scope, metric)
      .then((res) => setEntries(res.leaderboard))
      .finally(() => setLoading(false));
  }, [scope, metric]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-3xl font-bold text-white">Leaderboard</h1>
          <p className="text-sm text-slate-400">
            {scope === 'global'
              ? 'Global rankings count standard-rules matches with 2+ human players.'
              : 'Friends rankings include all human multiplayer matches with your squad.'}
          </p>
        </div>

        <div className="flex gap-2">
          <div className="flex rounded-xl bg-black/35 p-1">
            {(['global', 'friends'] as const).map((s) => (
              <button
                key={s}
                onClick={() => setScope(s)}
                className={`rounded-lg px-4 py-1.5 text-xs font-bold capitalize transition ${
                  scope === s ? 'bg-amber-400 text-slate-950' : 'text-slate-300 hover:text-white'
                }`}
              >
                {s}
              </button>
            ))}
          </div>
          <div className="flex rounded-xl bg-black/35 p-1">
            {[
              { id: 'wins', label: 'Wins' },
              { id: 'winRate', label: 'Win %' },
              { id: 'knockouts', label: 'KOs' },
            ].map((m) => (
              <button
                key={m.id}
                onClick={() => setMetric(m.id as 'wins' | 'winRate' | 'knockouts')}
                className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                  metric === m.id
                    ? 'bg-emerald-400 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="glass-panel overflow-hidden rounded-2xl">
        {loading ? (
          <div className="py-12 text-center text-sm text-slate-400">Loading rankings...</div>
        ) : entries.length === 0 ? (
          <div className="py-12 text-center text-sm text-slate-400">
            No ranked matches yet for this filter. Play a match with friends to claim #1!
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-white/10 bg-black/25 text-xs uppercase tracking-wider text-slate-400">
                <tr>
                  <th className="px-4 py-3">Rank</th>
                  <th className="px-4 py-3">Player</th>
                  <th className="px-4 py-3 text-right">Wins</th>
                  <th className="px-4 py-3 text-right">Games</th>
                  <th className="px-4 py-3 text-right">Win %</th>
                  <th className="px-4 py-3 text-right">KOs</th>
                  <th className="px-4 py-3 text-right">Max Stack</th>
                  <th className="px-4 py-3 text-right">Streak</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {entries.map((entry) => {
                  const isMe = entry.user.id === user?.id;
                  return (
                    <tr
                      key={entry.user.id}
                      className={isMe ? 'bg-amber-400/10' : 'hover:bg-white/5'}
                    >
                      <td className="px-4 py-3 font-display font-bold">
                        {entry.rank === 1 ? (
                          <span className="text-amber-300">🥇 #1</span>
                        ) : entry.rank === 2 ? (
                          <span className="text-slate-200">🥈 #2</span>
                        ) : entry.rank === 3 ? (
                          <span className="text-orange-300">🥉 #3</span>
                        ) : (
                          <span className="text-slate-400">#{entry.rank}</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2.5">
                          <Avatar
                            avatarId={entry.user.avatarId}
                            avatarColor={entry.user.avatarColor}
                            size="sm"
                          />
                          <div>
                            <div className="font-bold text-white">
                              {entry.user.displayName}{' '}
                              {isMe && <span className="text-xs text-amber-300">(You)</span>}
                            </div>
                            <div className="text-xs text-slate-400">@{entry.user.username}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right font-bold text-amber-300">
                        <span className="inline-flex items-center gap-1">
                          <Trophy className="h-3.5 w-3.5" />
                          {entry.wins}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right text-slate-300">{entry.gamesPlayed}</td>
                      <td className="px-4 py-3 text-right font-semibold text-emerald-300">
                        {entry.winRate}%
                      </td>
                      <td className="px-4 py-3 text-right font-semibold text-red-400">
                        <span className="inline-flex items-center gap-1">
                          <Skull className="h-3.5 w-3.5" />
                          {entry.knockouts}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right font-semibold text-orange-300">
                        +{entry.biggestStackDealt}
                      </td>
                      <td className="px-4 py-3 text-right text-slate-300">
                        <span className="inline-flex items-center gap-1">
                          <Flame className="h-3.5 w-3.5 text-amber-400" />
                          {entry.bestStreak}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
