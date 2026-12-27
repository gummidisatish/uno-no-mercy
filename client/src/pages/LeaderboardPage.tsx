import { Crown, Flame, Skull, Trophy } from 'lucide-react';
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

  const top3 = entries.slice(0, 3);
  const podiumOrder = [top3[1], top3[0], top3[2]].filter(Boolean) as LeaderboardEntry[];

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-poster text-4xl leading-none text-white sm:text-5xl">
            HALL OF <span className="text-amber-400">MERCY</span>
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            {scope === 'global'
              ? 'Global rankings count standard-rules matches with 2+ human players.'
              : 'Friends rankings include all human multiplayer matches with your squad.'}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <div className="glass-panel flex rounded-xl p-1">
            {(['global', 'friends'] as const).map((s) => (
              <button
                key={s}
                onClick={() => setScope(s)}
                className={`rounded-lg px-4 py-1.5 text-xs font-bold capitalize transition ${
                  scope === s
                    ? 'bg-amber-400 text-slate-950 shadow'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {s}
              </button>
            ))}
          </div>
          <div className="glass-panel flex rounded-xl p-1">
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
                    ? 'bg-emerald-400 text-slate-950 shadow'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Top 3 Champions Podium */}
      {!loading && top3.length > 0 && (
        <div className="grid gap-4 md:grid-cols-3 md:items-end">
          {podiumOrder.map((entry) => {
            const isFirst = entry.rank === 1;
            const isSecond = entry.rank === 2;
            const cls = isFirst
              ? 'podium-gold md:-translate-y-2'
              : isSecond
                ? 'podium-silver'
                : 'podium-bronze';
            return (
              <div
                key={entry.user.id}
                className={`relative flex flex-col items-center rounded-3xl p-5 text-center backdrop-blur-xl transition ${cls}`}
              >
                {isFirst && (
                  <Crown className="mb-1 h-7 w-7 text-amber-300 drop-shadow-[0_0_12px_rgba(251,191,36,0.7)]" />
                )}
                <div className="mb-2 text-2xl">
                  {isFirst ? '🥇' : isSecond ? '🥈' : '🥉'}
                </div>
                <Avatar
                  avatarId={entry.user.avatarId}
                  avatarColor={entry.user.avatarColor}
                  size={isFirst ? 'xl' : 'lg'}
                  className={isFirst ? 'ring-4 ring-amber-300/60' : ''}
                />
                <div className="mt-3 font-display text-lg font-bold text-white">
                  {entry.user.displayName}
                </div>
                <div className="text-xs text-slate-400">@{entry.user.username}</div>

                <div className="mt-4 grid w-full grid-cols-3 gap-2 rounded-2xl bg-black/35 p-2.5 text-xs">
                  <div>
                    <div className="text-[10px] uppercase text-slate-400">Wins</div>
                    <div className="font-bold text-amber-300">{entry.wins}</div>
                  </div>
                  <div>
                    <div className="text-[10px] uppercase text-slate-400">Win %</div>
                    <div className="font-bold text-emerald-300">{entry.winRate}%</div>
                  </div>
                  <div>
                    <div className="text-[10px] uppercase text-slate-400">KOs</div>
                    <div className="font-bold text-red-400">{entry.knockouts}</div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Full Table */}
      <div className="glass-panel overflow-hidden rounded-3xl">
        {loading ? (
          <div className="py-12 text-center text-sm text-slate-400">Loading rankings...</div>
        ) : entries.length === 0 ? (
          <div className="py-12 text-center text-sm text-slate-400">
            No ranked matches yet for this filter. Play a match with friends to claim #1!
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-white/10 bg-black/30 text-xs uppercase tracking-wider text-slate-400">
                <tr>
                  <th className="px-5 py-3.5">Rank</th>
                  <th className="px-5 py-3.5">Player</th>
                  <th className="px-5 py-3.5 text-right">Wins</th>
                  <th className="px-5 py-3.5 text-right">Games</th>
                  <th className="px-5 py-3.5 text-right">Win %</th>
                  <th className="px-5 py-3.5 text-right">KOs</th>
                  <th className="px-5 py-3.5 text-right">Max Stack</th>
                  <th className="px-5 py-3.5 text-right">Streak</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {entries.map((entry) => {
                  const isMe = entry.user.id === user?.id;
                  return (
                    <tr
                      key={entry.user.id}
                      className={`transition ${
                        isMe ? 'bg-amber-400/12' : 'hover:bg-white/5'
                      }`}
                    >
                      <td className="px-5 py-3.5 font-display font-bold">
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
                      <td className="px-5 py-3.5">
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
                      <td className="px-5 py-3.5 text-right font-bold text-amber-300">
                        <span className="inline-flex items-center gap-1">
                          <Trophy className="h-3.5 w-3.5" />
                          {entry.wins}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-right text-slate-300">
                        {entry.gamesPlayed}
                      </td>
                      <td className="px-5 py-3.5 text-right font-semibold text-emerald-300">
                        {entry.winRate}%
                      </td>
                      <td className="px-5 py-3.5 text-right font-semibold text-red-400">
                        <span className="inline-flex items-center gap-1">
                          <Skull className="h-3.5 w-3.5" />
                          {entry.knockouts}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-right font-semibold text-orange-300">
                        +{entry.biggestStackDealt}
                      </td>
                      <td className="px-5 py-3.5 text-right text-slate-300">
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
