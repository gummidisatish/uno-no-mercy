import { Hash, Plus, RefreshCw, Users } from 'lucide-react';
import { useEffect, useState } from 'react';
import { CreateLobbyModal } from '../components/CreateLobbyModal';
import { api } from '../lib/api';
import { getSocket } from '../lib/socket';
import { useAppStore } from '../store/useAppStore';

export function LobbiesPage() {
  const { publicLobbies, setPublicLobbies, setCurrentLobby, setPage, addToast } = useAppStore();
  const [showCreate, setShowCreate] = useState(false);
  const [codeInput, setCodeInput] = useState('');
  const [loading, setLoading] = useState(false);

  const refresh = async () => {
    setLoading(true);
    try {
      const res = await api.getLobbies();
      setPublicLobbies(res.lobbies);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void refresh();
  }, []);

  const joinLobby = (code: string) => {
    const socket = getSocket();
    if (!socket) return;
    socket.emit('lobby:join', { code: code.toUpperCase() }, (res: { ok: boolean; error?: string }) => {
      if (!res?.ok) {
        addToast(res?.error || 'Could not join lobby', 'error');
        return;
      }
      setPage('lobby');
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-poster text-4xl leading-none text-white sm:text-5xl">
            PUBLIC <span className="text-amber-400">TABLES</span>
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Jump into an open table or create your own private room for friends.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => void refresh()}
            className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3.5 py-2.5 text-xs font-bold text-slate-200 hover:bg-white/10"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <button
            onClick={() => setShowCreate(true)}
            className="flex items-center gap-2 rounded-xl bg-amber-400 px-4 py-2.5 text-xs font-bold text-slate-950 hover:bg-amber-300"
          >
            <Plus className="h-4 w-4" />
            Create Lobby
          </button>
        </div>
      </div>

      {/* Join by Code Bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (codeInput.trim()) joinLobby(codeInput.trim());
        }}
        className="glass-panel flex items-center gap-3 rounded-2xl p-4"
      >
        <Hash className="h-5 w-5 text-amber-400" />
        <input
          type="text"
          maxLength={6}
          value={codeInput}
          onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
          placeholder="Have a private room code? Enter it here..."
          className="flex-1 bg-transparent font-mono text-sm font-bold tracking-widest text-white placeholder-slate-500 outline-none"
        />
        <button
          type="submit"
          className="rounded-xl bg-emerald-400 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-300"
        >
          Join Code
        </button>
      </form>

      {/* Lobby Grid */}
      {publicLobbies.length === 0 ? (
        <div className="glass-panel rounded-2xl border border-dashed border-white/15 py-16 text-center">
          <div className="font-display text-xl font-bold text-white">No open tables yet</div>
          <p className="mt-1 text-sm text-slate-400">
            Start a new lobby and invite your friends or add AI bots!
          </p>
          <button
            onClick={() => setShowCreate(true)}
            className="mt-5 rounded-xl bg-amber-400 px-5 py-2.5 text-sm font-bold text-slate-950 hover:bg-amber-300"
          >
            Create the First Table
          </button>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {publicLobbies.map((lobby) => (
            <div
              key={lobby.code}
              className="glass-panel glass-panel-hover flex flex-col justify-between gap-4 rounded-2xl p-5"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-display text-lg font-bold text-white">{lobby.name}</div>
                    <div className="text-xs text-slate-400">
                      Host: {lobby.hostName} •{' '}
                      <span className="font-mono text-amber-300">{lobby.code}</span>
                    </div>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                      lobby.status === 'WAITING'
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : 'bg-orange-500/20 text-orange-300'
                    }`}
                  >
                    {lobby.status === 'WAITING' ? 'Open' : 'In Game'}
                  </span>
                </div>

                <div className="mt-3 flex flex-wrap gap-1.5 text-[11px] font-semibold">
                  <span className="rounded-lg bg-white/10 px-2 py-0.5 text-slate-200">
                    KO: {lobby.settings.mercyThreshold}
                  </span>
                  {lobby.settings.stacking && (
                    <span className="rounded-lg bg-red-500/20 px-2 py-0.5 text-red-200">
                      Stacking
                    </span>
                  )}
                  {lobby.settings.sevenZero && (
                    <span className="rounded-lg bg-cyan-500/20 px-2 py-0.5 text-cyan-200">
                      7–0 Rule
                    </span>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-between border-t border-white/10 pt-3">
                <span className="flex items-center gap-1.5 text-xs font-bold text-slate-300">
                  <Users className="h-4 w-4 text-emerald-400" />
                  {lobby.playerCount}/{lobby.maxPlayers} seats
                </span>
                <button
                  disabled={lobby.status !== 'WAITING' || lobby.playerCount >= lobby.maxPlayers}
                  onClick={() => joinLobby(lobby.code)}
                  className="rounded-xl bg-amber-400 px-4 py-1.5 text-xs font-bold text-slate-950 transition hover:bg-amber-300 disabled:opacity-40"
                >
                  {lobby.status === 'WAITING' ? 'Join Table' : 'Playing'}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {showCreate && (
        <CreateLobbyModal
          onClose={() => setShowCreate(false)}
          onCreated={(lobby) => {
            setShowCreate(false);
            setCurrentLobby(lobby);
            getSocket()?.emit('lobby:join', { code: lobby.code }, () => setPage('lobby'));
          }}
        />
      )}
    </div>
  );
}
