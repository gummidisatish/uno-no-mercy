import {
  Bot,
  Flame,
  Hash,
  Plus,
  Skull,
  Swords,
  Trophy,
  Users,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Avatar } from '../components/Avatar';
import { CreateLobbyModal } from '../components/CreateLobbyModal';
import { GameCard } from '../components/GameCard';
import { api, type FriendEntry } from '../lib/api';
import { getSocket } from '../lib/socket';
import { useAppStore } from '../store/useAppStore';

export function HomePage() {
  const { user, setPage, setCurrentLobby, addToast, publicLobbies } = useAppStore();
  const [showCreate, setShowCreate] = useState(false);
  const [joinCode, setJoinCode] = useState('');
  const [friends, setFriends] = useState<FriendEntry[]>([]);
  const [busyQuick, setBusyQuick] = useState(false);

  useEffect(() => {
    api
      .getFriends()
      .then((res) => setFriends(res.friends))
      .catch(() => {});
  }, []);

  const handleJoinByCode = (e: React.FormEvent) => {
    e.preventDefault();
    const code = joinCode.trim().toUpperCase();
    if (!code) return;
    const socket = getSocket();
    if (!socket) return;
    socket.emit('lobby:join', { code }, (res: { ok: boolean; error?: string }) => {
      if (!res?.ok) {
        addToast(res?.error || 'Could not join that room', 'error');
        return;
      }
      setJoinCode('');
      setPage('lobby');
    });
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
  const stats = user?.stats;

  return (
    <div className="space-y-6">
      {/* Hero Banner */}
      <div className="relative overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-emerald-900/75 via-slate-900/95 to-red-950/80 p-6 shadow-2xl sm:p-8">
        <div className="pointer-events-none absolute -right-4 -top-6 hidden opacity-35 lg:flex lg:-space-x-6">
          <div className="-rotate-12">
            <GameCard card={{ id: 'h1', color: 'RED', kind: 'DRAW_4', drawAmount: 4 }} size="sm" />
          </div>
          <div className="rotate-6">
            <GameCard
              card={{ id: 'h2', color: 'WILD', kind: 'WILD_DRAW_10', drawAmount: 10 }}
              size="sm"
            />
          </div>
        </div>
        <div className="relative z-10 flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
          <div className="space-y-3">
            <div className="inline-flex items-center gap-2 rounded-full border border-amber-400/30 bg-amber-400/15 px-3 py-1 text-xs font-bold uppercase tracking-wider text-amber-300">
              <Flame className="h-3.5 w-3.5" />
              Ready to stack some pain?
            </div>
            <h1 className="font-display text-3xl font-bold text-white sm:text-4xl">
              Welcome back, <span className="text-amber-300">{user?.displayName}</span>
            </h1>
            <p className="max-w-xl text-sm text-slate-300">
              Host a private table for friends, jump into a live public lobby, or sharpen
              your stacking combos against ruthless AI bots.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              onClick={() => setShowCreate(true)}
              className="flex items-center gap-2 rounded-2xl bg-gradient-to-r from-red-500 via-orange-500 to-amber-400 px-5 py-3.5 text-sm font-bold text-slate-950 shadow-lg shadow-orange-500/25 transition hover:brightness-110"
            >
              <Plus className="h-5 w-5" />
              Create Lobby
            </button>
            <button
              onClick={handleQuickBots}
              disabled={busyQuick}
              className="flex items-center gap-2 rounded-2xl border border-white/15 bg-white/10 px-5 py-3.5 text-sm font-bold text-white transition hover:bg-white/20 disabled:opacity-60"
            >
              <Bot className="h-5 w-5 text-emerald-300" />
              Quick Play vs Bots
            </button>
          </div>
        </div>
      </div>

      {/* Action Row */}
      <div className="grid gap-4 md:grid-cols-3">
        {/* Join by Code */}
        <form onSubmit={handleJoinByCode} className="glass-panel rounded-2xl p-5">
          <div className="mb-3 flex items-center gap-2 text-sm font-bold text-white">
            <Hash className="h-4 w-4 text-amber-400" />
            Join by Room Code
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              maxLength={6}
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
              placeholder="ABC123"
              className="w-full rounded-xl border border-white/10 bg-black/40 px-3.5 py-2.5 font-mono text-sm font-bold tracking-widest text-white placeholder-slate-500 outline-none focus:border-amber-400"
            />
            <button
              type="submit"
              className="shrink-0 rounded-xl bg-amber-400 px-4 py-2.5 text-sm font-bold text-slate-950 transition hover:bg-amber-300"
            >
              Join
            </button>
          </div>
        </form>

        {/* Browse Public Lobbies */}
        <button
          onClick={() => setPage('lobbies')}
          className="glass-panel flex items-center justify-between rounded-2xl p-5 text-left transition hover:border-amber-400/40"
        >
          <div>
            <div className="flex items-center gap-2 text-sm font-bold text-white">
              <Swords className="h-4 w-4 text-emerald-400" />
              Public Lobbies
            </div>
            <div className="mt-1 text-2xl font-bold text-emerald-300">
              {publicLobbies.length}
            </div>
            <div className="text-xs text-slate-400">Open tables right now</div>
          </div>
          <div className="rounded-xl bg-emerald-500/15 px-3 py-1.5 text-xs font-bold text-emerald-300">
            Browse →
          </div>
        </button>

        {/* Quick Stats Snapshot */}
        <button
          onClick={() => setPage('profile')}
          className="glass-panel flex items-center justify-between rounded-2xl p-5 text-left transition hover:border-amber-400/40"
        >
          <div className="grid w-full grid-cols-3 gap-2">
            <div>
              <div className="text-xs font-semibold text-slate-400">Wins</div>
              <div className="mt-0.5 flex items-center gap-1 text-xl font-bold text-amber-300">
                <Trophy className="h-4 w-4" />
                {stats?.wins ?? 0}
              </div>
            </div>
            <div>
              <div className="text-xs font-semibold text-slate-400">KOs</div>
              <div className="mt-0.5 flex items-center gap-1 text-xl font-bold text-red-400">
                <Skull className="h-4 w-4" />
                {stats?.knockoutsCaused ?? 0}
              </div>
            </div>
            <div>
              <div className="text-xs font-semibold text-slate-400">Max Stack</div>
              <div className="mt-0.5 text-xl font-bold text-orange-300">
                +{stats?.biggestStackDealt ?? 0}
              </div>
            </div>
          </div>
        </button>
      </div>

      {/* Online Friends Strip */}
      <div className="glass-panel rounded-2xl p-5">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-bold text-white">
            <Users className="h-4 w-4 text-emerald-400" />
            Online Friends ({onlineFriends.length})
          </div>
          <button
            onClick={() => setPage('friends')}
            className="text-xs font-semibold text-amber-300 hover:text-amber-200"
          >
            Manage Friends →
          </button>
        </div>
        {onlineFriends.length === 0 ? (
          <div className="rounded-xl border border-dashed border-white/10 py-6 text-center text-sm text-slate-400">
            No friends online yet. Add friends by username to invite them straight to your table!
          </div>
        ) : (
          <div className="flex gap-3 overflow-x-auto pb-1">
            {onlineFriends.map((f) => (
              <div
                key={f.friendshipId}
                className="flex shrink-0 items-center gap-2.5 rounded-2xl border border-white/10 bg-white/5 px-3 py-2"
              >
                <div className="relative">
                  <Avatar
                    avatarId={f.user.avatarId}
                    avatarColor={f.user.avatarColor}
                    size="sm"
                  />
                  <span className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-slate-900 bg-emerald-400" />
                </div>
                <div>
                  <div className="text-xs font-bold text-white">{f.user.displayName}</div>
                  <div className="text-[11px] text-emerald-300">
                    {f.presence === 'IN_GAME'
                      ? 'In Match'
                      : f.presence === 'IN_LOBBY'
                        ? 'In Lobby'
                        : 'Online'}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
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
