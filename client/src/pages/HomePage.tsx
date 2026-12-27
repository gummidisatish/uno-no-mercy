import {
  Bot,
  ChevronRight,
  Clock,
  Flame,
  Hash,
  Plus,
  Shield,
  Skull,
  Swords,
  Trophy,
  Users,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Avatar } from '../components/Avatar';
import { CreateLobbyModal } from '../components/CreateLobbyModal';
import { GameCard } from '../components/GameCard';
import { api, type FriendEntry, type MatchHistoryItem } from '../lib/api';
import { computeArenaScore, getRankTier } from '../lib/ranks';
import { getSocket } from '../lib/socket';
import { useAppStore } from '../store/useAppStore';

export function HomePage() {
  const { user, setPage, setCurrentLobby, addToast, publicLobbies } = useAppStore();
  const [showCreate, setShowCreate] = useState(false);
  const [joinCode, setJoinCode] = useState('');
  const [friends, setFriends] = useState<FriendEntry[]>([]);
  const [recentMatches, setRecentMatches] = useState<MatchHistoryItem[]>([]);
  const [busyQuick, setBusyQuick] = useState(false);

  useEffect(() => {
    api
      .getFriends()
      .then((res) => setFriends(res.friends))
      .catch(() => {});
    api
      .getMatchHistory(4)
      .then((res) => setRecentMatches(res.history))
      .catch(() => {});
  }, []);

  const joinLobby = (code: string) => {
    const socket = getSocket();
    if (!socket) return;
    socket.emit('lobby:join', { code: code.toUpperCase() }, (res: { ok: boolean; error?: string }) => {
      if (!res?.ok) {
        addToast(res?.error || 'Could not join that room', 'error');
        return;
      }
      setJoinCode('');
      setPage('lobby');
    });
  };

  const handleJoinByCode = (e: React.FormEvent) => {
    e.preventDefault();
    const code = joinCode.trim().toUpperCase();
    if (!code) return;
    joinLobby(code);
  };

  const handleQuickBots = async () => {
    setBusyQuick(true);
    try {
      const { lobby } = await api.createLobby({
        name: `${user?.displayName || 'Player'} vs Bots`,
        isPublic: false,
        maxPlayers: 4,
        quickBots: 3,
      });
      setCurrentLobby(lobby);
      const socket = getSocket();
      socket?.emit('lobby:join', { code: lobby.code }, () => {
        setPage('lobby');
      });
    } catch (err) {
      addToast(err instanceof Error ? err.message : 'Failed to start quick match', 'error');
    } finally {
      setBusyQuick(false);
    }
  };

  const onlineFriends = friends.filter((f) => f.presence !== 'OFFLINE');
  const s = user?.stats;
  const gamesPlayed = s?.gamesPlayed ?? 0;
  const winRate = gamesPlayed > 0 ? Math.round(((s?.wins ?? 0) / gamesPlayed) * 100) : 0;
  const arenaScore = computeArenaScore(s?.wins ?? 0, s?.knockoutsCaused ?? 0, gamesPlayed);
  const { tier, progressPct, pointsToNext } = getRankTier(arenaScore);

  return (
    <div className="space-y-6">
      {/* Executive Player Hero Banner with Cinematic Artwork */}
      <section className="relative overflow-hidden rounded-3xl border border-amber-300/20 p-6 shadow-2xl sm:p-9">
        <img
          src="/hero-bg.jpg"
          alt=""
          className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-80"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#04080b]/95 via-[#071614]/75 to-[#1f090d]/70" />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#04080b]/80 via-transparent to-transparent" />

        {/* Subtle Rising Ember Sparks */}
        {[12, 28, 44, 61, 74, 86].map((left, idx) => (
          <span
            key={left}
            className="ember h-1.5 w-1.5 bg-amber-300/80 shadow-[0_0_8px_#fbbf24]"
            style={{
              left: `${left}%`,
              animationDuration: `${3.4 + (idx % 3) * 1.1}s`,
              animationDelay: `${idx * 0.55}s`,
            }}
          />
        ))}

        <div className="pointer-events-none absolute -right-3 top-4 hidden opacity-70 lg:flex lg:-space-x-6">
          <div className="-rotate-12 drop-shadow-2xl">
            <GameCard card={{ id: 'h1', color: 'RED', kind: 'DRAW_4', drawAmount: 4 }} size="sm" />
          </div>
          <div className="rotate-6 drop-shadow-2xl">
            <GameCard
              card={{ id: 'h2', color: 'WILD', kind: 'WILD_DRAW_10', drawAmount: 10 }}
              size="sm"
            />
          </div>
        </div>

        <div className="relative z-10 flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
          <div className="flex items-start gap-4 sm:items-center">
            <div className="relative hidden sm:block">
              <Avatar
                avatarId={user?.avatarId}
                avatarColor={user?.avatarColor}
                size="xl"
                className="ring-4 ring-amber-400/30"
              />
              <span className="absolute bottom-1 right-1 h-4 w-4 rounded-full border-2 border-slate-950 bg-emerald-400" />
            </div>
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-0.5 text-[11px] font-bold uppercase tracking-wider ${tier.ring} ${tier.color}`}
                >
                  <span>{tier.badge}</span>
                  {tier.name}
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/30 bg-amber-400/15 px-3 py-0.5 text-[11px] font-bold uppercase tracking-wider text-amber-300">
                  <Flame className="h-3.5 w-3.5" />
                  {s && s.currentStreak > 0 ? `${s.currentStreak} Win Streak` : `${arenaScore} XP`}
                </span>
              </div>
              <h1 className="font-poster text-4xl leading-none text-white drop-shadow-lg sm:text-6xl">
                {user?.displayName}
              </h1>
              <div className="max-w-sm space-y-1 pt-0.5">
                <div className="flex items-center justify-between text-[11px] font-semibold text-slate-300">
                  <span>{arenaScore} Arena XP</span>
                  <span>
                    {tier.nextScore ? `${pointsToNext} XP to next rank` : 'Max Rank Reached!'}
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-black/50 ring-1 ring-white/10">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-amber-400 via-orange-400 to-red-500 transition-all duration-500"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              onClick={() => setShowCreate(true)}
              className="btn-shimmer btn-tactile flex items-center gap-2 rounded-2xl bg-gradient-to-r from-red-500 via-orange-500 to-amber-400 px-6 py-3.5 text-sm font-extrabold uppercase tracking-wide text-slate-950 shadow-xl shadow-orange-500/30 hover:brightness-110"
            >
              <Plus className="h-5 w-5" />
              Create Lobby
            </button>
            <button
              onClick={handleQuickBots}
              disabled={busyQuick}
              className="btn-tactile flex items-center gap-2 rounded-2xl border border-white/15 bg-white/10 px-5 py-3.5 text-sm font-bold text-white hover:bg-white/20 disabled:opacity-60"
            >
              <Bot className="h-5 w-5 text-emerald-300" />
              Play vs Bots
            </button>
          </div>
        </div>
      </section>

      {/* 4-Column KPI Stat Strip */}
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        {[
          {
            label: 'Total Wins',
            value: s?.wins ?? 0,
            sub: `${winRate}% win rate`,
            icon: Trophy,
            accent: 'text-amber-300',
            bg: 'bg-amber-400/15',
            border: 'border-t-amber-400/70',
          },
          {
            label: 'Knockouts Dealt',
            value: s?.knockoutsCaused ?? 0,
            sub: `${s?.timesKnockedOut ?? 0} times KO’d`,
            icon: Skull,
            accent: 'text-red-400',
            bg: 'bg-red-500/15',
            border: 'border-t-red-500/70',
          },
          {
            label: 'Biggest Stack Dealt',
            value: `+${s?.biggestStackDealt ?? 0}`,
            sub: `Survived +${s?.biggestStackSurvived ?? 0}`,
            icon: Flame,
            accent: 'text-orange-300',
            bg: 'bg-orange-500/15',
            border: 'border-t-orange-400/70',
          },
          {
            label: 'Best Win Streak',
            value: s?.bestStreak ?? 0,
            sub: `Current: ${s?.currentStreak ?? 0}`,
            icon: Shield,
            accent: 'text-emerald-300',
            bg: 'bg-emerald-500/15',
            border: 'border-t-emerald-400/70',
          },
        ].map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className={`glass-panel glass-panel-hover rounded-2xl border-t-2 p-4 sm:p-5 ${card.border}`}
            >
              <div className="flex items-start justify-between">
                <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  {card.label}
                </div>
                <div className={`rounded-xl p-2 ${card.bg}`}>
                  <Icon className={`h-4 w-4 ${card.accent}`} />
                </div>
              </div>
              <div className={`mt-3 font-display text-3xl font-bold ${card.accent}`}>
                {card.value}
              </div>
              <div className="mt-0.5 text-xs font-medium text-slate-400">{card.sub}</div>
            </div>
          );
        })}
      </section>

      {/* Main 2-Column Dashboard Grid */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Left Column (2/3): Join Bar + Live Public Tables */}
        <div className="space-y-4 lg:col-span-2">
          {/* Quick Join by Code */}
          <form
            onSubmit={handleJoinByCode}
            className="glass-panel flex flex-col gap-3 rounded-2xl p-4 sm:flex-row sm:items-center"
          >
            <div className="flex items-center gap-2 text-sm font-bold text-white sm:shrink-0">
              <Hash className="h-4 w-4 text-amber-400" />
              Join Private Code
            </div>
            <div className="flex flex-1 gap-2">
              <input
                type="text"
                maxLength={6}
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                placeholder="Enter 6-character code (e.g. ABC123)"
                className="w-full rounded-xl border border-white/10 bg-black/45 px-3.5 py-2.5 font-mono text-sm font-bold tracking-widest text-white placeholder-slate-500 outline-none focus:border-amber-400"
              />
              <button
                type="submit"
                className="btn-tactile shrink-0 rounded-xl bg-amber-400 px-5 py-2.5 text-xs font-bold text-slate-950 hover:bg-amber-300"
              >
                Join
              </button>
            </div>
          </form>

          {/* Live Public Tables */}
          <div className="glass-panel rounded-2xl p-5">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Swords className="h-4 w-4 text-emerald-400" />
                <h2 className="font-display text-lg font-bold text-white">Live Public Tables</h2>
                <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-[11px] font-bold text-emerald-300">
                  {publicLobbies.length}
                </span>
              </div>
              <button
                onClick={() => setPage('lobbies')}
                className="flex items-center gap-0.5 text-xs font-semibold text-amber-300 hover:text-amber-200"
              >
                View All <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>

            {publicLobbies.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-white/10 bg-black/20 px-4 py-10 text-center">
                <div className="text-sm font-bold text-white">No open public tables right now</div>
                <p className="mt-1 text-xs text-slate-400">
                  Spin up a lobby and invite friends directly via WhatsApp or add AI bots.
                </p>
                <button
                  onClick={() => setShowCreate(true)}
                  className="btn-tactile mt-4 rounded-xl bg-amber-400 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-amber-300"
                >
                  Open a Table
                </button>
              </div>
            ) : (
              <div className="space-y-2.5">
                {publicLobbies.slice(0, 4).map((lobby) => {
                  const pct = Math.round((lobby.playerCount / lobby.maxPlayers) * 100);
                  const canJoin =
                    lobby.status === 'WAITING' && lobby.playerCount < lobby.maxPlayers;
                  return (
                    <div
                      key={lobby.code}
                      className="flex flex-col justify-between gap-3 rounded-2xl border border-white/10 bg-white/5 p-3.5 transition hover:border-amber-400/35 sm:flex-row sm:items-center"
                    >
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="truncate font-bold text-white">{lobby.name}</span>
                          <span className="font-mono text-[11px] font-bold text-amber-300">
                            {lobby.code}
                          </span>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                              lobby.status === 'WAITING'
                                ? 'bg-emerald-500/20 text-emerald-300'
                                : 'bg-orange-500/20 text-orange-300'
                            }`}
                          >
                            {lobby.status === 'WAITING' ? 'Open' : 'In Match'}
                          </span>
                        </div>
                        <div className="flex items-center gap-3 text-xs text-slate-400">
                          <span>Host: {lobby.hostName}</span>
                          <div className="flex items-center gap-1.5">
                            <div className="h-1.5 w-16 overflow-hidden rounded-full bg-black/50">
                              <div
                                className="h-full rounded-full bg-emerald-400"
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                            <span className="font-semibold text-slate-200">
                              {lobby.playerCount}/{lobby.maxPlayers}
                            </span>
                          </div>
                        </div>
                      </div>
                      <button
                        disabled={!canJoin}
                        onClick={() => joinLobby(lobby.code)}
                        className="btn-tactile shrink-0 rounded-xl bg-amber-400 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-amber-300 disabled:opacity-40"
                      >
                        {canJoin ? 'Join' : lobby.status === 'WAITING' ? 'Full' : 'Live'}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Right Column (1/3): Online Friends + Recent Matches */}
        <div className="space-y-4">
          {/* Online Friends */}
          <div className="glass-panel rounded-2xl p-5">
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-bold text-white">
                <Users className="h-4 w-4 text-emerald-400" />
                Online Squad ({onlineFriends.length})
              </div>
              <button
                onClick={() => setPage('friends')}
                className="text-xs font-semibold text-amber-300 hover:text-amber-200"
              >
                Manage
              </button>
            </div>
            {onlineFriends.length === 0 ? (
              <div className="rounded-xl border border-dashed border-white/10 bg-black/20 py-5 text-center text-xs text-slate-400">
                No friends online right now.
              </div>
            ) : (
              <div className="space-y-2">
                {onlineFriends.slice(0, 5).map((f) => (
                  <div
                    key={f.friendshipId}
                    className="flex items-center justify-between gap-2 rounded-xl bg-white/5 px-3 py-2"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <div className="relative">
                        <Avatar
                          avatarId={f.user.avatarId}
                          avatarColor={f.user.avatarColor}
                          size="sm"
                        />
                        <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-slate-900 bg-emerald-400" />
                      </div>
                      <div className="min-w-0">
                        <div className="truncate text-xs font-bold text-white">
                          {f.user.displayName}
                        </div>
                        <div className="text-[10px] font-semibold text-emerald-300">
                          {f.presence === 'IN_GAME'
                            ? 'In Match'
                            : f.presence === 'IN_LOBBY'
                              ? `Lobby ${f.lobbyCode || ''}`
                              : 'Online'}
                        </div>
                      </div>
                    </div>
                    {f.presence === 'IN_LOBBY' && f.lobbyCode && (
                      <button
                        onClick={() => joinLobby(f.lobbyCode!)}
                        className="rounded-lg bg-emerald-500/20 px-2.5 py-1 text-[10px] font-bold text-emerald-300 hover:bg-emerald-500/30"
                      >
                        Join
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Recent Matches */}
          <div className="glass-panel rounded-2xl p-5">
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-bold text-white">
                <Clock className="h-4 w-4 text-amber-400" />
                Recent Matches
              </div>
              <button
                onClick={() => setPage('profile')}
                className="text-xs font-semibold text-amber-300 hover:text-amber-200"
              >
                History
              </button>
            </div>
            {recentMatches.length === 0 ? (
              <div className="rounded-xl border border-dashed border-white/10 bg-black/20 py-5 text-center text-xs text-slate-400">
                Play your first match to track results here.
              </div>
            ) : (
              <div className="space-y-2">
                {recentMatches.map((m) => (
                  <div
                    key={m.id}
                    className="flex items-center justify-between rounded-xl bg-white/5 px-3 py-2 text-xs"
                  >
                    <div className="flex items-center gap-2.5">
                      <span
                        className={`flex h-7 w-7 items-center justify-center rounded-lg font-display font-bold ${
                          m.myPlacement === 1
                            ? 'bg-amber-400 text-slate-950'
                            : m.myKnockedOut
                              ? 'bg-red-500/20 text-red-300'
                              : 'bg-white/10 text-slate-200'
                        }`}
                      >
                        #{m.myPlacement}
                      </span>
                      <div>
                        <div className="font-bold text-white">
                          {m.myPlacement === 1
                            ? 'Victory'
                            : m.myKnockedOut
                              ? 'Knocked Out'
                              : `${m.myPlacement}th Place`}
                        </div>
                        <div className="text-[10px] text-slate-400">
                          {m.playerCount}p • {m.durationSeconds}s
                        </div>
                      </div>
                    </div>
                    <span className="font-semibold text-red-300">{m.myKnockoutsCaused} KO</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {showCreate && (
        <CreateLobbyModal
          onClose={() => setShowCreate(false)}
          onCreated={(lobby) => {
            setShowCreate(false);
            setCurrentLobby(lobby);
            const socket = getSocket();
            socket?.emit('lobby:join', { code: lobby.code }, () => {
              setPage('lobby');
            });
          }}
        />
      )}
    </div>
  );
}
