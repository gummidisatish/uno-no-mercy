import { Flame, Loader2, Shield, Sparkles, Swords, Users } from 'lucide-react';
import { useState } from 'react';
import { GameCard } from '../components/GameCard';
import { api, setStoredToken } from '../lib/api';
import { AVATAR_COLORS, AVATAR_PRESETS } from '../lib/avatars';
import { useAppStore } from '../store/useAppStore';

export function AuthPage() {
  const { setUser, addToast, pendingJoinCode } = useAppStore();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [identifier, setIdentifier] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [avatarId, setAvatarId] = useState<string>('flame');
  const [avatarColor, setAvatarColor] = useState<string>('#ef4444');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      if (mode === 'login') {
        const res = await api.login({ identifier, password });
        setStoredToken(res.token);
        setUser(res.user);
        addToast(`Welcome back, ${res.user.displayName}!`, 'success');
      } else {
        const res = await api.register({
          username,
          email,
          password,
          displayName: displayName || username,
          avatarId,
          avatarColor,
        });
        setStoredToken(res.token);
        setUser(res.user);
        addToast(`Account created! Ready to play, ${res.user.displayName}.`, 'success');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#04080b] px-4 py-10">
      {/* Full-Bleed Cinematic Arena Artwork */}
      <img
        src="/hero-bg.jpg"
        alt=""
        className="pointer-events-none fixed inset-0 h-full w-full object-cover opacity-55"
      />
      <div className="pointer-events-none fixed inset-0 bg-gradient-to-r from-[#04080b]/95 via-[#04080b]/70 to-[#04080b]/85" />
      <div className="pointer-events-none fixed inset-0 bg-gradient-to-t from-[#04080b] via-transparent to-[#04080b]/60" />

      <div className="relative z-10 grid w-full max-w-5xl gap-8 lg:grid-cols-2 lg:items-center">
        {/* Left Hero */}
        <div className="space-y-6 text-center lg:text-left">
          <div className="flex items-center justify-center gap-3 lg:justify-start">
            <img
              src="/icon-192.png"
              alt="NO MERCY"
              className="h-12 w-12 rounded-2xl object-cover shadow-xl shadow-orange-500/30 ring-2 ring-amber-300/50"
            />
            <div className="inline-flex items-center gap-2 rounded-full border border-amber-400/35 bg-amber-400/10 px-4 py-1.5 text-xs font-bold uppercase tracking-widest text-amber-300">
              <Flame className="h-4 w-4" />
              Show ’em No Mercy • Live
            </div>
          </div>

          <h1 className="font-poster text-6xl leading-[0.95] text-white drop-shadow-2xl sm:text-7xl lg:text-8xl">
            STACK. SWAP.
            <br />
            <span className="bg-gradient-to-r from-red-400 via-orange-400 to-amber-300 bg-clip-text text-transparent">
              KNOCK ’EM OUT.
            </span>
          </h1>

          <p className="mx-auto max-w-md text-base text-slate-300 lg:mx-0">
            Play real-time online matches with friends using ruthless stacking chains,
            the 25-card Mercy Rule, 7–0 hand swaps, Color Roulette, and live leaderboards.
          </p>

          {/* Showcase Fanned No Mercy Cards */}
          <div className="flex items-center justify-center pt-2 lg:justify-start">
            <div className="flex -space-x-6 py-2">
              <div className="-rotate-12 transition hover:-translate-y-2">
                <GameCard
                  card={{ id: 'demo1', color: 'BLUE', kind: 'SKIP_EVERYONE' }}
                  size="sm"
                />
              </div>
              <div className="-rotate-6 transition hover:-translate-y-2">
                <GameCard
                  card={{ id: 'demo2', color: 'RED', kind: 'DISCARD_ALL' }}
                  size="sm"
                />
              </div>
              <div className="z-10 -translate-y-2 scale-110 transition hover:-translate-y-4">
                <GameCard
                  card={{ id: 'demo3', color: 'WILD', kind: 'WILD_DRAW_10', drawAmount: 10 }}
                  size="sm"
                />
              </div>
              <div className="rotate-6 transition hover:-translate-y-2">
                <GameCard
                  card={{ id: 'demo4', color: 'WILD', kind: 'WILD_COLOR_ROULETTE' }}
                  size="sm"
                />
              </div>
              <div className="rotate-12 transition hover:-translate-y-2">
                <GameCard
                  card={{ id: 'demo5', color: 'YELLOW', kind: 'NUMBER', value: 7 }}
                  size="sm"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3 pt-1">
            {[
              { icon: Swords, label: 'Stack +10' },
              { icon: Users, label: 'Friends & Lobbies' },
              { icon: Shield, label: 'Fair Server Play' },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.label}
                  className="glass-panel flex flex-col items-center gap-1.5 rounded-2xl p-3 text-center"
                >
                  <Icon className="h-5 w-5 text-amber-400" />
                  <span className="text-xs font-semibold text-slate-200">{item.label}</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right Auth Card */}
        <div className="glass-panel mx-auto w-full max-w-md rounded-3xl p-6 shadow-2xl sm:p-8">
          {pendingJoinCode && (
            <div className="mb-4 rounded-2xl border border-emerald-400/40 bg-emerald-500/15 px-4 py-3 text-center text-xs font-semibold text-emerald-200">
              You’re invited to table{' '}
              <span className="font-mono font-bold text-amber-300">{pendingJoinCode}</span>!
              Sign in or create an account to join automatically.
            </div>
          )}
          <div className="mb-6 flex rounded-2xl bg-black/35 p-1">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError('');
              }}
              className={`flex-1 rounded-xl py-2.5 text-sm font-bold transition ${
                mode === 'login'
                  ? 'bg-amber-400 text-slate-950 shadow'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError('');
              }}
              className={`flex-1 rounded-xl py-2.5 text-sm font-bold transition ${
                mode === 'register'
                  ? 'bg-amber-400 text-slate-950 shadow'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              Create Account
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'login' ? (
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-300">
                  Username or Email
                </label>
                <input
                  required
                  type="text"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="player_one"
                  className="w-full rounded-xl border border-white/10 bg-black/40 px-4 py-3 text-sm text-white placeholder-slate-500 outline-none transition focus:border-amber-400"
                />
              </div>
            ) : (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-300">
                      Username
                    </label>
                    <input
                      required
                      type="text"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="card_shark"
                      className="w-full rounded-xl border border-white/10 bg-black/40 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 outline-none focus:border-amber-400"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-300">
                      Display Name
                    </label>
                    <input
                      type="text"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder="Shark"
                      className="w-full rounded-xl border border-white/10 bg-black/40 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 outline-none focus:border-amber-400"
                    />
                  </div>
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-300">
                    Email
                  </label>
                  <input
                    required
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full rounded-xl border border-white/10 bg-black/40 px-4 py-2.5 text-sm text-white placeholder-slate-500 outline-none focus:border-amber-400"
                  />
                </div>
              </>
            )}

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-300">
                Password
              </label>
              <input
                required
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-xl border border-white/10 bg-black/40 px-4 py-2.5 text-sm text-white placeholder-slate-500 outline-none focus:border-amber-400"
              />
            </div>

            {mode === 'register' && (
              <div className="space-y-2.5 rounded-2xl border border-white/10 bg-black/25 p-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                    Pick Your Avatar
                  </span>
                  <Sparkles className="h-3.5 w-3.5 text-amber-400" />
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {AVATAR_PRESETS.filter((a) => a.id !== 'bot').map((a) => (
                    <button
                      key={a.id}
                      type="button"
                      onClick={() => setAvatarId(a.id)}
                      className={`flex h-9 w-9 items-center justify-center rounded-xl text-lg transition ${
                        avatarId === a.id
                          ? 'scale-110 ring-2 ring-amber-400'
                          : 'bg-white/5 hover:bg-white/15'
                      }`}
                      style={avatarId === a.id ? { backgroundColor: avatarColor } : undefined}
                    >
                      {a.emoji}
                    </button>
                  ))}
                </div>
                <div className="flex gap-1.5">
                  {AVATAR_COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setAvatarColor(c)}
                      className={`h-6 w-6 rounded-full transition ${
                        avatarColor === c ? 'scale-110 ring-2 ring-white' : 'opacity-75 hover:opacity-100'
                      }`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
              </div>
            )}

            {error && (
              <div className="rounded-xl border border-red-500/40 bg-red-500/15 px-3.5 py-2.5 text-xs font-semibold text-red-200">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="btn-shimmer btn-tactile flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-red-500 via-orange-500 to-amber-400 py-3.5 text-sm font-extrabold uppercase tracking-wider text-slate-950 shadow-xl shadow-orange-500/30 hover:brightness-110 disabled:opacity-60"
            >
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              {mode === 'login' ? 'Sign In & Play' : 'Create Account'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
