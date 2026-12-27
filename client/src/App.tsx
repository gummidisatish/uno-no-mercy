import type { GameEvent, LobbyState, LobbySummary, MatchOverPayload, PlayerView } from '@uno/shared';
import { Loader2 } from 'lucide-react';
import { useEffect } from 'react';
import { Layout } from './components/Layout';
import { api, setStoredToken } from './lib/api';
import { sound } from './lib/audio';
import { connectSocket } from './lib/socket';
import { AuthPage } from './pages/AuthPage';
import { FriendsPage } from './pages/FriendsPage';
import { GameTablePage } from './pages/GameTablePage';
import { HomePage } from './pages/HomePage';
import { LeaderboardPage } from './pages/LeaderboardPage';
import { LobbiesPage } from './pages/LobbiesPage';
import { LobbyRoomPage } from './pages/LobbyRoomPage';
import { ProfilePage } from './pages/ProfilePage';
import { useAppStore } from './store/useAppStore';

export function App() {
  const {
    user,
    authChecked,
    page,
    toasts,
    setUser,
    setAuthChecked,
    setPage,
    setPublicLobbies,
    setCurrentLobby,
    setGameView,
    pushGameEvent,
    setMatchOver,
    addInvite,
    addToast,
    pendingJoinCode,
    setPendingJoinCode,
  } = useAppStore();

  // Check existing session on load
  useEffect(() => {
    api
      .me()
      .then((res) => {
        setUser(res.user);
      })
      .catch(() => {
        setStoredToken(null);
        setUser(null);
      })
      .finally(() => {
        setAuthChecked(true);
      });
  }, []);

  // Wire Socket.IO events when authenticated
  useEffect(() => {
    if (!user) return;
    const socket = connectSocket();

    const onLobbies = (lobbies: LobbySummary[]) => setPublicLobbies(lobbies);
    const onLobbyState = (lobby: LobbyState) => {
      setCurrentLobby(lobby);
      if (lobby.status === 'WAITING' && useAppStore.getState().page === 'game' && !useAppStore.getState().matchOver) {
        setPage('lobby');
      }
    };
    const onLobbyKicked = () => {
      setCurrentLobby(null);
      setPage('lobbies');
      addToast('You were removed from the lobby.', 'error');
    };
    const onGameState = (view: PlayerView) => {
      setGameView(view);
      if (view.status === 'ACTIVE') {
        setPage('game');
      }
    };
    const onGameEvent = (evt: GameEvent) => {
      pushGameEvent(evt);
      if (evt.type === 'STACK_INCREASED') sound.playStackHit(evt.amount ?? 2);
      else if (evt.type === 'UNO_CALLED') sound.playUno();
      else if (evt.type === 'UNO_CAUGHT') sound.playCaught();
      else if (evt.type === 'MERCY_KO') sound.playKnockout();
      else if (evt.type === 'ROULETTE_RESOLVED') sound.playRoulette();
      else if (evt.type === 'GAME_OVER') sound.playVictory();
    };
    const onGameError = (data: { error: string }) => {
      addToast(data.error, 'error');
    };
    const onGameOver = (payload: MatchOverPayload) => {
      setMatchOver(payload);
      // Refresh user stats after match completes
      api.me().then((r) => setUser(r.user)).catch(() => {});
    };
    const onInvite = (inv: { code: string; lobbyName: string; fromUser: { id: string; username: string; displayName: string; avatarId: string; avatarColor: string } }) => {
      addInvite({
        id: `inv_${Date.now()}_${inv.code}`,
        code: inv.code,
        lobbyName: inv.lobbyName,
        fromUser: inv.fromUser,
      });
    };

    socket.on('lobbies:updated', onLobbies);
    socket.on('lobby:state', onLobbyState);
    socket.on('lobby:kicked', onLobbyKicked);
    socket.on('game:state', onGameState);
    socket.on('game:event', onGameEvent);
    socket.on('game:error', onGameError);
    socket.on('game:over', onGameOver);
    socket.on('lobby:invite', onInvite);

    api.getLobbies().then((res) => setPublicLobbies(res.lobbies)).catch(() => {});

    // Auto-join lobby if user opened an invite link (?join=CODE)
    if (pendingJoinCode) {
      const codeToJoin = pendingJoinCode;
      setPendingJoinCode(null);
      if (window.location.search.includes('join=')) {
        const cleanUrl = window.location.pathname + window.location.hash;
        window.history.replaceState({}, '', cleanUrl);
      }
      socket.emit(
        'lobby:join',
        { code: codeToJoin },
        (res: { ok: boolean; error?: string; lobby?: LobbyState }) => {
          if (!res?.ok) {
            addToast(res?.error || `Could not join room ${codeToJoin}`, 'error');
            return;
          }
          if (res.lobby) setCurrentLobby(res.lobby);
          setPage(res.lobby?.status === 'IN_GAME' ? 'game' : 'lobby');
          addToast(`Joined table ${codeToJoin}!`, 'success');
        }
      );
    }

    return () => {
      socket.off('lobbies:updated', onLobbies);
      socket.off('lobby:state', onLobbyState);
      socket.off('lobby:kicked', onLobbyKicked);
      socket.off('game:state', onGameState);
      socket.off('game:event', onGameEvent);
      socket.off('game:error', onGameError);
      socket.off('game:over', onGameOver);
      socket.off('lobby:invite', onInvite);
    };
  }, [user?.id]);

  if (!authChecked) {
    return (
      <div className="felt-bg flex min-h-screen items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-amber-400" />
      </div>
    );
  }

  const toastLayer = toasts.length > 0 && (
    <div className="fixed bottom-20 left-1/2 z-50 flex -translate-x-1/2 flex-col gap-2 md:bottom-6">
      {toasts.map((t) => (
        <div
          key={t.id}
          className={`animate-floatIn rounded-2xl border px-4 py-2.5 text-xs font-bold shadow-2xl ${
            t.tone === 'error'
              ? 'border-red-400/50 bg-red-950/90 text-red-200'
              : t.tone === 'success'
                ? 'border-emerald-400/50 bg-emerald-950/90 text-emerald-200'
                : 'border-white/15 bg-slate-900/90 text-white'
          }`}
        >
          {t.message}
        </div>
      ))}
    </div>
  );

  if (!user) {
    return (
      <>
        <AuthPage />
        {toastLayer}
      </>
    );
  }

  if (page === 'game') {
    return (
      <>
        <GameTablePage />
        {toastLayer}
      </>
    );
  }

  return (
    <Layout>
      {page === 'home' && <HomePage />}
      {page === 'lobbies' && <LobbiesPage />}
      {page === 'friends' && <FriendsPage />}
      {page === 'leaderboard' && <LeaderboardPage />}
      {page === 'profile' && <ProfilePage />}
      {page === 'lobby' && <LobbyRoomPage />}
      {toastLayer}
    </Layout>
  );
}
