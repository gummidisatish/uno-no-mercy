import {
  Download,
  Flame,
  Home,
  LogOut,
  Trophy,
  User,
  Users,
  Volume2,
  VolumeX,
  Swords,
} from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { api, setStoredToken } from '../lib/api';
import { sound } from '../lib/audio';
import { disconnectSocket, getSocket } from '../lib/socket';
import { useAppStore, type AppPage } from '../store/useAppStore';
import { Avatar } from './Avatar';

interface LayoutProps {
  children: ReactNode;
}

const NAV_ITEMS: { id: AppPage; label: string; icon: typeof Home }[] = [
  { id: 'home', label: 'Play', icon: Home },
  { id: 'lobbies', label: 'Lobbies', icon: Swords },
  { id: 'friends', label: 'Friends', icon: Users },
  { id: 'leaderboard', label: 'Ranks', icon: Trophy },
  { id: 'profile', label: 'Profile', icon: User },
];

export function Layout({ children }: LayoutProps) {
  const {
    user,
    page,
    setPage,
    setUser,
    muted,
    setMuted,
    invites,
    dismissInvite,
    setCurrentLobby,
    addToast,
  } = useAppStore();

  const [installPrompt, setInstallPrompt] = useState<{
    prompt: () => Promise<void>;
    userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
  } | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);

  useEffect(() => {
    const standalone =
      window.matchMedia?.('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    setIsInstalled(Boolean(standalone));

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(
        e as unknown as {
          prompt: () => Promise<void>;
          userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
        }
      );
    };
    const onInstalled = () => {
      setIsInstalled(true);
      setInstallPrompt(null);
      addToast('NO MERCY installed to your home screen!', 'success');
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  const handleInstallClick = async () => {
    if (installPrompt) {
      await installPrompt.prompt();
      const choice = await installPrompt.userChoice;
      if (choice.outcome === 'accepted') {
        setInstallPrompt(null);
      }
      return;
    }
    const isIos = /iphone|ipad|ipod/i.test(navigator.userAgent);
    addToast(
      isIos
        ? 'On iPhone/iPad: tap Share → "Add to Home Screen" to install.'
        : 'Open your browser menu → "Install app" / "Add to Home Screen".',
      'info'
    );
  };

  const handleToggleMute = () => {
    const next = sound.toggleMute();
    setMuted(next);
  };

  const handleLogout = async () => {
    try {
      await api.logout();
    } catch {
      // ignore
    }
    setStoredToken(null);
    disconnectSocket();
    setCurrentLobby(null);
    setUser(null);
    setPage('home');
  };

  const handleAcceptInvite = (inviteId: string, code: string) => {
    dismissInvite(inviteId);
    const socket = getSocket();
    if (!socket) return;
    socket.emit('lobby:join', { code }, (res: { ok: boolean; error?: string; lobby?: unknown }) => {
      if (!res?.ok) {
        addToast(res?.error || 'Could not join lobby', 'error');
        return;
      }
      setPage('lobby');
    });
  };

  return (
    <div className="felt-bg flex min-h-screen flex-col">
      {/* Top Navbar */}
      <header className="glass-panel sticky top-0 z-30 border-b border-white/10">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
          <button
            onClick={() => setPage('home')}
            className="flex items-center gap-2.5 text-left transition hover:opacity-90"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-red-500 via-orange-500 to-amber-400 shadow-lg shadow-red-500/25">
              <Flame className="h-6 w-6 text-white" />
            </div>
            <div>
              <div className="font-display text-lg font-bold leading-none tracking-wide text-white">
                NO <span className="text-amber-400">MERCY</span>
              </div>
              <div className="text-[10px] font-semibold uppercase tracking-[0.2em] text-emerald-300/80">
                Online Card Arena
              </div>
            </div>
          </button>

          {/* Desktop Nav */}
          <nav className="hidden items-center gap-1 md:flex">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = page === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setPage(item.id)}
                  className={`flex items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-semibold transition ${
                    active
                      ? 'bg-amber-400 text-slate-950 shadow-md shadow-amber-400/20'
                      : 'text-slate-300 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Right User Controls */}
          <div className="flex items-center gap-2 sm:gap-3">
            {!isInstalled && (
              <button
                onClick={handleInstallClick}
                title="Install App"
                className="flex h-9 items-center gap-1.5 rounded-xl border border-amber-400/40 bg-amber-400/15 px-2.5 text-xs font-bold text-amber-200 transition hover:bg-amber-400/25"
              >
                <Download className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Install App</span>
              </button>
            )}

            <button
              onClick={handleToggleMute}
              title={muted ? 'Unmute SFX' : 'Mute SFX'}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-slate-200 transition hover:bg-white/15"
            >
              {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </button>

            {user && (
              <button
                onClick={() => setPage('profile')}
                className="flex items-center gap-2.5 rounded-xl border border-white/10 bg-white/5 py-1 pl-1 pr-3 transition hover:bg-white/10"
              >
                <div className="relative">
                  <Avatar avatarId={user.avatarId} avatarColor={user.avatarColor} size="sm" />
                  <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-slate-950 bg-emerald-400" />
                </div>
                <div className="hidden text-left sm:block">
                  <div className="text-xs font-bold leading-tight text-white">
                    {user.displayName}
                  </div>
                  <div className="text-[11px] leading-tight text-slate-400">
                    @{user.username}
                  </div>
                </div>
              </button>
            )}

            <button
              onClick={handleLogout}
              title="Log out"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-slate-300 transition hover:border-red-500/40 hover:bg-red-500/15 hover:text-red-300"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 pb-24 sm:px-6 md:pb-8">
        {children}
      </main>

      {/* Mobile Bottom Nav */}
      <nav className="glass-panel fixed bottom-0 left-0 right-0 z-30 flex items-center justify-around border-t border-white/10 py-2 md:hidden">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = page === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setPage(item.id)}
              className={`flex flex-col items-center gap-0.5 rounded-xl px-3 py-1.5 text-[11px] font-semibold transition ${
                active ? 'text-amber-400' : 'text-slate-400'
              }`}
            >
              <Icon className="h-5 w-5" />
              {item.label}
            </button>
          );
        })}
      </nav>

      {/* Live Friend Lobby Invites */}
      {invites.length > 0 && (
        <div className="fixed right-4 top-20 z-50 flex w-80 max-w-[calc(100vw-2rem)] flex-col gap-2">
          {invites.map((inv) => (
            <div
              key={inv.id}
              className="animate-floatIn glass-panel rounded-2xl border border-amber-400/40 p-3.5 shadow-2xl"
            >
              <div className="flex items-center gap-3">
                <Avatar
                  avatarId={inv.fromUser.avatarId}
                  avatarColor={inv.fromUser.avatarColor}
                  size="sm"
                />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-bold text-white">
                    {inv.fromUser.displayName} invited you!
                  </div>
                  <div className="truncate text-xs text-slate-300">
                    {inv.lobbyName} • <span className="font-mono text-amber-300">{inv.code}</span>
                  </div>
                </div>
              </div>
              <div className="mt-3 flex gap-2">
                <button
                  onClick={() => handleAcceptInvite(inv.id, inv.code)}
                  className="flex-1 rounded-xl bg-amber-400 py-1.5 text-xs font-bold text-slate-950 transition hover:bg-amber-300"
                >
                  Join Table
                </button>
                <button
                  onClick={() => dismissInvite(inv.id)}
                  className="rounded-xl border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-semibold text-slate-300 hover:bg-white/10"
                >
                  Later
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
