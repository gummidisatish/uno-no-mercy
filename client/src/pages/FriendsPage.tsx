import { Check, Search, Trash2, UserPlus, Users, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { UserSummary } from '@uno/shared';
import { Avatar } from '../components/Avatar';
import { api, type FriendEntry } from '../lib/api';
import { getSocket } from '../lib/socket';
import { useAppStore } from '../store/useAppStore';

export function FriendsPage() {
  const { currentLobby, addToast, setPage } = useAppStore();
  const [friends, setFriends] = useState<FriendEntry[]>([]);
  const [incoming, setIncoming] = useState<FriendEntry[]>([]);
  const [outgoing, setOutgoing] = useState<FriendEntry[]>([]);
  const [search, setSearch] = useState('');
  const [results, setResults] = useState<UserSummary[]>([]);

  const loadFriends = async () => {
    try {
      const data = await api.getFriends();
      setFriends(data.friends);
      setIncoming(data.incoming);
      setOutgoing(data.outgoing);
    } catch (err) {
      addToast(err instanceof Error ? err.message : 'Failed to load friends', 'error');
    }
  };

  useEffect(() => {
    void loadFriends();
    const socket = getSocket();
    const onUpdate = () => void loadFriends();
    socket?.on('friend:request', onUpdate);
    socket?.on('friend:updated', onUpdate);
    socket?.on('presence:update', onUpdate);
    return () => {
      socket?.off('friend:request', onUpdate);
      socket?.off('friend:updated', onUpdate);
      socket?.off('presence:update', onUpdate);
    };
  }, []);

  useEffect(() => {
    if (search.trim().length < 2) {
      setResults([]);
      return;
    }
    const timer = setTimeout(() => {
      api
        .searchUsers(search.trim())
        .then((res) => setResults(res.users))
        .catch(() => {});
    }, 250);
    return () => clearTimeout(timer);
  }, [search]);

  const handleSendRequest = async (userId: string) => {
    try {
      await api.sendFriendRequest({ userId });
      addToast('Friend request sent!', 'success');
      await loadFriends();
    } catch (err) {
      addToast(err instanceof Error ? err.message : 'Could not send request', 'error');
    }
  };

  const handleRespond = async (id: string, action: 'ACCEPT' | 'DECLINE') => {
    try {
      await api.respondFriendRequest(id, action);
      addToast(action === 'ACCEPT' ? 'Friend added!' : 'Request declined', 'info');
      await loadFriends();
    } catch (err) {
      addToast(err instanceof Error ? err.message : 'Failed to update request', 'error');
    }
  };

  const handleRemove = async (id: string) => {
    try {
      await api.removeFriend(id);
      addToast('Friend removed', 'info');
      await loadFriends();
    } catch (err) {
      addToast(err instanceof Error ? err.message : 'Failed to remove friend', 'error');
    }
  };

  const handleInvite = (friendUserId: string, name: string) => {
    if (!currentLobby) return;
    getSocket()?.emit('lobby:invite', { code: currentLobby.code, friendUserId });
    addToast(`Invited ${name} to ${currentLobby.code}`, 'success');
  };

  const handleJoinFriend = (code: string) => {
    getSocket()?.emit('lobby:join', { code }, (res: { ok: boolean; error?: string }) => {
      if (!res?.ok) {
        addToast(res?.error || 'Could not join friend lobby', 'error');
        return;
      }
      setPage('lobby');
    });
  };

  const statusBadge = (status: FriendEntry['presence']) => {
    if (status === 'IN_GAME') return { label: 'In Match', cls: 'bg-orange-500/20 text-orange-300' };
    if (status === 'IN_LOBBY') return { label: 'In Lobby', cls: 'bg-amber-500/20 text-amber-300' };
    if (status === 'ONLINE') return { label: 'Online', cls: 'bg-emerald-500/20 text-emerald-300' };
    return { label: 'Offline', cls: 'bg-slate-500/20 text-slate-400' };
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-poster text-4xl leading-none text-white sm:text-5xl">
            YOUR <span className="text-emerald-400">SQUAD</span>
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Add players, track who’s online, and invite friends straight into your lobby.
          </p>
        </div>
      </div>

      {/* Search Users */}
      <div className="glass-panel rounded-2xl p-5">
        <div className="relative">
          <Search className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search players by username or display name..."
            className="w-full rounded-xl border border-white/10 bg-black/40 py-2.5 pl-10 pr-4 text-sm text-white placeholder-slate-500 outline-none focus:border-amber-400"
          />
        </div>

        {results.length > 0 && (
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {results.map((u) => (
              <div
                key={u.id}
                className="flex items-center justify-between rounded-xl border border-white/10 bg-white/5 p-3"
              >
                <div className="flex items-center gap-3">
                  <Avatar avatarId={u.avatarId} avatarColor={u.avatarColor} size="sm" />
                  <div>
                    <div className="text-sm font-bold text-white">{u.displayName}</div>
                    <div className="text-xs text-slate-400">@{u.username}</div>
                  </div>
                </div>
                <button
                  onClick={() => handleSendRequest(u.id)}
                  className="flex items-center gap-1.5 rounded-xl bg-amber-400 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-amber-300"
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  Add
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Incoming Requests */}
      {incoming.length > 0 && (
        <div className="glass-panel rounded-2xl border border-amber-400/30 p-5">
          <h2 className="mb-3 text-sm font-bold uppercase tracking-wider text-amber-300">
            Incoming Requests ({incoming.length})
          </h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {incoming.map((req) => (
              <div
                key={req.friendshipId}
                className="flex items-center justify-between rounded-xl bg-white/5 p-3"
              >
                <div className="flex items-center gap-3">
                  <Avatar
                    avatarId={req.user.avatarId}
                    avatarColor={req.user.avatarColor}
                    size="sm"
                  />
                  <div>
                    <div className="text-sm font-bold text-white">{req.user.displayName}</div>
                    <div className="text-xs text-slate-400">@{req.user.username}</div>
                  </div>
                </div>
                <div className="flex gap-1.5">
                  <button
                    onClick={() => handleRespond(req.friendshipId, 'ACCEPT')}
                    className="rounded-lg bg-emerald-500 p-2 text-slate-950 hover:bg-emerald-400"
                  >
                    <Check className="h-4 w-4" />
                  </button>
                  <button
                    onClick={() => handleRespond(req.friendshipId, 'DECLINE')}
                    className="rounded-lg bg-white/10 p-2 text-slate-300 hover:bg-red-500/25 hover:text-red-300"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Friends List */}
      <div className="glass-panel rounded-2xl p-5">
        <div className="mb-4 flex items-center gap-2 text-sm font-bold text-white">
          <Users className="h-4 w-4 text-emerald-400" />
          Your Friends ({friends.length})
        </div>

        {friends.length === 0 ? (
          <div className="rounded-xl border border-dashed border-white/10 py-10 text-center text-sm text-slate-400">
            Search for your friends above to build your squad.
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {friends.map((f) => {
              const badge = statusBadge(f.presence);
              return (
                <div
                  key={f.friendshipId}
                  className="glass-panel-hover flex flex-col justify-between gap-3 rounded-2xl border border-white/10 bg-white/5 p-4"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <Avatar
                        avatarId={f.user.avatarId}
                        avatarColor={f.user.avatarColor}
                        size="md"
                      />
                      <div>
                        <div className="text-sm font-bold text-white">
                          {f.user.displayName}
                        </div>
                        <div className="text-xs text-slate-400">@{f.user.username}</div>
                      </div>
                    </div>
                    <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${badge.cls}`}>
                      {badge.label}
                    </span>
                  </div>

                  <div className="flex gap-2">
                    {currentLobby && f.presence !== 'OFFLINE' && (
                      <button
                        onClick={() => handleInvite(f.user.id, f.user.displayName)}
                        className="flex-1 rounded-xl bg-amber-400 py-1.5 text-xs font-bold text-slate-950 hover:bg-amber-300"
                      >
                        Invite to {currentLobby.code}
                      </button>
                    )}
                    {f.presence === 'IN_LOBBY' && f.lobbyCode && (
                      <button
                        onClick={() => handleJoinFriend(f.lobbyCode!)}
                        className="flex-1 rounded-xl bg-emerald-500/20 py-1.5 text-xs font-bold text-emerald-300 hover:bg-emerald-500/30"
                      >
                        Join {f.lobbyCode}
                      </button>
                    )}
                    <button
                      onClick={() => handleRemove(f.friendshipId)}
                      title="Remove friend"
                      className="ml-auto rounded-xl border border-white/10 bg-white/5 px-2.5 py-1.5 text-slate-400 hover:border-red-500/40 hover:text-red-300"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {outgoing.length > 0 && (
        <div className="glass-panel rounded-2xl p-4">
          <div className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-400">
            Pending Sent ({outgoing.length})
          </div>
          <div className="flex flex-wrap gap-2">
            {outgoing.map((o) => (
              <div
                key={o.friendshipId}
                className="flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs text-slate-300"
              >
                <span>{o.user.displayName}</span>
                <span className="text-slate-500">@{o.user.username}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
