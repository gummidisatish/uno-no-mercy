import {
  Download,
  Home,
  LogOut,
  Swords,
  Trophy,
  User,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { api, setStoredToken } from '../lib/api';
import { sound } from '../lib/audio';
import { computeArenaScore, getRankTier } from '../lib/ranks';
import { disconnectSocket, getSocket } from '../lib/socket';
import { useAppStore, type AppPage } from '../store/useAppStore';
import { Avatar } from './Avatar';

interface LayoutProps {
  children: ReactNode;
}

const NAV_ITEMS: { id: AppPage; label: string; icon: typeof Home }[] = [
  { id: 'home', label: 'Dashboard', icon: Home },
  { id: 'lobbies', label: 'Lobbies', icon: Swords },
  { id: 'friends', label: 'Friends', icon: Users },
  { id: 'leaderboard', label: 'Rankings', icon: Trophy },
  { id: 'profile', label: 'Profile', icon: User },
];

export function Layout({ children }: LayoutProps) {
  const {
    user,
    page,
    publicLobbies,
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
      if (choice.outcome === 'accepted') setInstallPrompt(null);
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

  const handleToggleMute = () => setMuted(sound.toggleMute());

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
    socket.emit('lobby:join', { code }, (res: { ok: boolean; error?: string }) => {
      if (!res?.ok) {
        addToast(res?.error || 'Could not join lobby', 'error');
        return;
      }
      setPage('lobby');
    });
  };

  const streak = user?.stats?.currentStreak ?? 0;
  const rankInfo = getRankTier(
    computeArenaScore(
      user?.stats?.wins ?? 0,
      user?.stats?.knockoutsCaused ?? 0,
      user?.stats?.gamesPlayed ?? 0
    )
  );

  return (
    <div className="felt-bg flex min-h-screen overflow-x-hidden">
      {/* Subtle Ambient Drift Orbs + Grid */}
      <div className="felt-grid pointer-events-none fixed inset-0 z-0" />
      <div className="orb-drift pointer-events-none fixed -left-24 top-16 z-0 h-80 w-80 rounded-full bg-emerald-500/10 blur-[100px]" />
      <div className="orb-drift-slow pointer-events-none fixed -right-24 top-1/3 z-0 h-96 w-96 rounded-full bg-red-600/10 blur-[110px]" />
      <div className="orb-drift pointer-events-none fixed bottom-0 left-1/3 z-0 h-72 w-72 rounded-full bg-amber-500/8 blur-[100px]" />

      {/* Desktop Floating Sidebar Rail */}
      <aside className="fixed inset-y-4 left-4 z-30 hidden w-60 flex-col justify-between rounded-3xl p-4 lg:flex glass-panel">
        <div className="space-y-6">
          {/* Brand */}
          <button
            onClick={() => setPage('home')}
            className="flex w-full items-center gap-3 rounded-2xl p-1.5 text-left transition hover:bg-white/5"
          >
            <img
              src="/icon-192.png"
              alt="NO MERCY"
              className="h-11 w-11 rounded-xl object-cover shadow-lg shadow-orange-500/25 ring-1 ring-amber-300/40"
            />
            <div>
              <div className="font-poster text-2xl leading-none text-white">
                NO <span className="bg-gradient-to-r from-amber-300 to-orange-500 bg-clip-text text-transparent">MERCY</span>
              </div>
              <div className="text-[10px] font-bold uppercase tracking-[0.22em] text-emerald-300/80">
                Card Arena
              </div>
            </div>
          </button>

          {/* Nav Links */}
          <nav className="space-y-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = page === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setPage(item.id)}
                  className={`btn-tactile relative flex w-full items-center justify-between rounded-2xl px-3.5 py-2.5 text-sm font-semibold transition ${
                    active
                      ? 'bg-gradient-to-r from-amber-400/25 via-orange-400/15 to-transparent text-amber-200 ring-1 ring-amber-400/40 shadow-[0_0_20px_rgba(251,191,36,0.12)]'
                      : 'text-slate-400 hover:bg-white/5 hover:text-white'
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <Icon className={`h-4 w-4 ${active ? 'text-amber-300' : ''}`} />
                    {item.label}
                  </span>
                  {item.id === 'lobbies' && publicLobbies.length > 0 && (
                    <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                      {publicLobbies.length}
                    </span>
                  )}
                  {active && (
                    <span className="absolute left-0 top-1/2 h-5 w-1 -translate-y-1/2 rounded-r-full bg-amber-400" />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Install CTA */}
          {!isInstalled && (
            <button
              onClick={handleInstallClick}
              className="btn-tactile btn-shimmer flex w-full items-center justify-center gap-2 rounded-2xl border border-amber-400/35 bg-gradient-to-r from-amber-400/15 to-orange-500/15 py-2.5 text-xs font-bold text-amber-200 hover:border-amber-300/60"
            >
              <Download className="h-3.5 w-3.5" />
              Install App
            </button>
          )}
        </div>

        {/* Bottom Player Card */}
        <div className="space-y-2 border-t border-white/10 pt-4">
          {user && (
            <button
              onClick={() => setPage('profile')}
              className="flex w-full items-center gap-2.5 rounded-2xl border border-white/10 bg-black/35 p-2.5 text-left transition hover:border-amber-400/30"
            >
              <div className="relative">
                <Avatar avatarId={user.avatarId} avatarColor={user.avatarColor} size="sm" />
                <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-slate-950 bg-emerald-400" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="truncate text-xs font-bold text-white">{user.displayName}</div>
                <div className={`flex items-center gap-1 text-[10px] font-semibold ${rankInfo.tier.color}`}>
                  <span>{rankInfo.tier.badge}</span>
                  <span className="truncate">
                    {rankInfo.tier.name}
                    {streak > 0 ? ` • 🔥${streak}` : ''}
                  </span>
                </div>
              </div>
            </button>
          )}

          <div className="grid grid-cols-2 gap-1.5">
            <button
              onClick={handleToggleMute}
              className="flex items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-white/5 py-2 text-[11px] font-semibold text-slate-300 hover:bg-white/10"
            >
              {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
              {muted ? 'Muted' : 'Sound'}
            </button>
            <button
              onClick={handleLogout}
              className="flex items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-white/5 py-2 text-[11px] font-semibold text-slate-300 hover:border-red-500/40 hover:bg-red-500/15 hover:text-red-300"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign Out
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="relative z-10 flex min-h-screen w-full flex-1 flex-col lg:pl-[17rem]">
        {/* Mobile/Tablet Header */}
        <header className="glass-panel sticky top-0 z-30 flex h-16 items-center justify-between border-b border-white/10 px-4 lg:hidden">
          <button onClick={() => setPage('home')} className="flex items-center gap-2.5">
            <img
              src="/icon-192.png"
              alt="NO MERCY"
              className="h-9 w-9 rounded-xl object-cover shadow ring-1 ring-amber-300/40"
            />
            <span className="font-poster text-2xl leading-none text-white">
              NO <span className="text-amber-400">MERCY</span>
            </span>
          </button>

          <div className="flex items-center gap-2">
            {!isInstalled && (
              <button
                onClick={handleInstallClick}
                className="flex h-9 items-center gap-1 rounded-xl border border-amber-400/40 bg-amber-400/15 px-2.5 text-[11px] font-bold text-amber-200"
              >
                <Download className="h-3.5 w-3.5" />
              </button>
            )}
            <button
              onClick={handleToggleMute}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-slate-200"
            >
              {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </button>
            <button
              onClick={handleLogout}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-slate-300"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 pb-28 sm:px-6 lg:py-7 lg:pb-10">
          {children}
        </main>
      </div>

      {/* Mobile Floating Dock */}
      <nav className="glass-panel fixed bottom-3 left-3 right-3 z-30 flex items-center justify-around rounded-2xl border border-white/15 py-2 shadow-2xl lg:hidden">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = page === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setPage(item.id)}
              className={`flex flex-col items-center gap-0.5 rounded-xl px-3 py-1 text-[10px] font-bold transition ${
                active ? 'text-amber-300' : 'text-slate-400'
              }`}
            >
              <Icon className={`h-5 w-5 ${active ? 'scale-110' : ''}`} />
              {item.label}
            </button>
          );
        })}
      </nav>

      {/* Live Friend Lobby Invites */}
      {invites.length > 0 && (
        <div className="fixed right-4 top-20 z-50 flex w-80 max-w-[calc(100vw-2rem)] flex-col gap-2 lg:top-6">
          {invites.map((inv) => (
            <div
              key={inv.id}
              className="animate-floatIn glass-panel rounded-2xl border border-amber-400/45 p-3.5 shadow-2xl"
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
                  className="btn-shimmer flex-1 rounded-xl bg-amber-400 py-1.5 text-xs font-bold text-slate-950 hover:bg-amber-300"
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
