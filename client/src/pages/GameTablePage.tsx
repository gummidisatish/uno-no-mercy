import type { BaseColor, Card } from '@uno/shared';
import {
  ArrowLeft,
  ArrowRight,
  HelpCircle,
  LogOut,
  RotateCcw,
  RotateCw,
  Skull,
  Smile,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Avatar } from '../components/Avatar';
import { ColorPickerModal } from '../components/ColorPickerModal';
import { BASE_COLOR_META, GameCard, MiniCardFan } from '../components/GameCard';
import { MatchOverModal } from '../components/MatchOverModal';
import { MercyMeter } from '../components/MercyMeter';
import { RulesSheetModal } from '../components/RulesSheetModal';
import { SwapTargetModal } from '../components/SwapTargetModal';
import { sound } from '../lib/audio';
import { getSocket } from '../lib/socket';
import { useAppStore } from '../store/useAppStore';

const REACTIONS = ['🔥', '😂', '😱', '💀', '👏', '😈', '😭', '🙏'];

const DRAMATIC_TYPES = new Set([
  'STACK_INCREASED',
  'MERCY_KO',
  'UNO_CALLED',
  'UNO_CAUGHT',
  'SEVEN_SWAP',
  'ZERO_ROTATE',
  'SKIP_EVERYONE',
  'DISCARD_ALL',
  'ROULETTE_REQUESTED',
]);

export function GameTablePage() {
  const {
    user,
    gameView,
    gameEvents,
    matchOver,
    setMatchOver,
    setGameView,
    setPage,
    clearGameEvents,
    muted,
    setMuted,
  } = useAppStore();

  const [pendingWildCard, setPendingWildCard] = useState<Card | null>(null);
  const [pendingSevenCard, setPendingSevenCard] = useState<Card | null>(null);
  const [showRules, setShowRules] = useState(false);
  const [showMobileReactions, setShowMobileReactions] = useState(false);
  const [sortByColor, setSortByColor] = useState(true);
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
  const [bannerEvent, setBannerEvent] = useState<{ id: string; text: string; tone: string } | null>(null);
  const [floatingReactions, setFloatingReactions] = useState<
    { id: string; emoji: string; name: string }[]
  >([]);

  // Countdown tick
  useEffect(() => {
    if (!gameView?.turnExpiresAt || gameView.status !== 'ACTIVE') {
      setSecondsLeft(null);
      return;
    }
    const update = () => {
      const left = Math.max(0, Math.ceil((gameView.turnExpiresAt! - Date.now()) / 1000));
      setSecondsLeft(left);
    };
    update();
    const id = setInterval(update, 250);
    return () => clearInterval(id);
  }, [gameView?.turnExpiresAt, gameView?.status]);

  // Dramatic banners & floating emoji reactions on latest event
  useEffect(() => {
    const latest = gameEvents[gameEvents.length - 1];
    if (!latest) return;

    if (latest.type === 'REACTION' && latest.emoji) {
      const name = latest.message.split(' reacted ')[0] || 'Player';
      setFloatingReactions((prev) => [
        ...prev.slice(-3),
        { id: latest.id, emoji: latest.emoji!, name },
      ]);
      const t = setTimeout(() => {
        setFloatingReactions((prev) => prev.filter((r) => r.id !== latest.id));
      }, 2100);
      return () => clearTimeout(t);
    }

    if (DRAMATIC_TYPES.has(latest.type)) {
      const tone =
        latest.type === 'MERCY_KO' || latest.type === 'STACK_INCREASED'
          ? 'from-red-600 via-orange-600 to-red-700 border-red-300/70'
          : latest.type === 'UNO_CALLED'
            ? 'from-amber-400 via-orange-500 to-red-500 border-yellow-200/80'
            : latest.type === 'ROULETTE_REQUESTED'
              ? 'from-purple-600 via-fuchsia-600 to-pink-600 border-purple-200/70'
              : 'from-emerald-600 via-teal-600 to-cyan-600 border-emerald-200/70';
      setBannerEvent({ id: latest.id, text: latest.message, tone });
      const t = setTimeout(() => {
        setBannerEvent((cur) => (cur?.id === latest.id ? null : cur));
      }, 2400);
      return () => clearTimeout(t);
    }
  }, [gameEvents.length]);

  const sortedHand = useMemo(() => {
    if (!gameView) return [];
    const hand = [...gameView.myHand];
    if (!sortByColor) return hand;
    const colorOrder: Record<string, number> = { RED: 0, YELLOW: 1, GREEN: 2, BLUE: 3, WILD: 4 };
    return hand.sort((a, b) => {
      if (colorOrder[a.color] !== colorOrder[b.color]) {
        return colorOrder[a.color] - colorOrder[b.color];
      }
      return (a.value ?? 99) - (b.value ?? 99);
    });
  }, [gameView?.myHand, sortByColor]);

  if (!gameView || !user) {
    return (
      <div className="felt-bg flex min-h-screen items-center justify-center p-6 text-center">
        <div className="glass-panel rounded-3xl p-8">
          <div className="font-display text-xl font-bold text-white">Loading table...</div>
          <button
            onClick={() => setPage('home')}
            className="mt-4 rounded-xl bg-amber-400 px-4 py-2 text-xs font-bold text-slate-950"
          >
            Back to Hub
          </button>
        </div>
      </div>
    );
  }

  const socket = getSocket();
  const me = gameView.players.find((p) => p.id === user.id);
  const opponents = gameView.players.filter((p) => p.id !== user.id);
  const isMyTurn = gameView.currentTurnPlayerId === user.id;
  const playableSet = new Set(gameView.playableCardIds);
  const isRouletteTarget =
    gameView.pendingAction.type === 'ROULETTE_COLOR' &&
    gameView.pendingAction.targetPlayerId === user.id;
  const activeColorMeta = BASE_COLOR_META[gameView.activeColor];
  const latestEvent = gameEvents[gameEvents.length - 1];
  const turnTotal = gameView.settings.turnTimerSeconds || 0;
  const timerPct =
    secondsLeft !== null && turnTotal > 0
      ? Math.max(0, Math.min(100, (secondsLeft / turnTotal) * 100))
      : 0;
  const timerUrgent = secondsLeft !== null && secondsLeft <= 5;

  const handleCardClick = (card: Card) => {
    if (!playableSet.has(card.id)) return;

    const needsColor =
      card.kind === 'WILD_REVERSE_DRAW_4' ||
      card.kind === 'WILD_DRAW_6' ||
      card.kind === 'WILD_DRAW_10';
    if (needsColor) {
      setPendingWildCard(card);
      return;
    }

    const isSeven =
      card.kind === 'NUMBER' && card.value === 7 && gameView.settings.sevenZero;
    const activeOpponents = opponents.filter((o) => !o.eliminated);
    if (isSeven && activeOpponents.length > 0) {
      setPendingSevenCard(card);
      return;
    }

    sound.playCardFlick();
    socket?.emit('game:playCard', { code: gameView.roomCode, cardId: card.id });
  };

  const handleWildColorChosen = (color: BaseColor) => {
    if (!pendingWildCard) return;
    sound.playCardFlick();
    socket?.emit('game:playCard', {
      code: gameView.roomCode,
      cardId: pendingWildCard.id,
      chosenColor: color,
    });
    setPendingWildCard(null);
  };

  const handleSevenTargetChosen = (targetPlayerId: string) => {
    if (!pendingSevenCard) return;
    sound.playCardFlick();
    socket?.emit('game:playCard', {
      code: gameView.roomCode,
      cardId: pendingSevenCard.id,
      targetPlayerId,
    });
    setPendingSevenCard(null);
  };

  const handleDraw = () => {
    if (!gameView.canDraw) return;
    sound.playDraw();
    socket?.emit('game:draw', { code: gameView.roomCode });
  };

  const handlePass = () => {
    if (!gameView.canPass) return;
    socket?.emit('game:pass', { code: gameView.roomCode });
  };

  const handleCallUno = () => {
    sound.playUno();
    socket?.emit('game:callUno', { code: gameView.roomCode });
  };

  const handleCatchUno = (targetPlayerId: string) => {
    socket?.emit('game:catchUno', { code: gameView.roomCode, targetPlayerId });
  };

  const handleReact = (emoji: string) => {
    socket?.emit('game:react', { code: gameView.roomCode, emoji });
    setShowMobileReactions(false);
  };

  const handleLeaveGame = () => {
    socket?.emit('lobby:leave', { code: gameView.roomCode });
    setGameView(null);
    setMatchOver(null);
    clearGameEvents();
    setPage('home');
  };

  const ambientColorGlow: Record<BaseColor, string> = {
    RED: 'rgba(239, 68, 68, 0.24)',
    YELLOW: 'rgba(250, 204, 21, 0.2)',
    GREEN: 'rgba(16, 185, 129, 0.24)',
    BLUE: 'rgba(59, 130, 246, 0.26)',
  };
  const activeOrbitRing: Record<BaseColor, string> = {
    RED: 'border-red-500/50 shadow-[0_0_50px_rgba(239,68,68,0.28)]',
    YELLOW: 'border-amber-400/55 shadow-[0_0_50px_rgba(250,204,21,0.26)]',
    GREEN: 'border-emerald-400/50 shadow-[0_0_50px_rgba(16,185,129,0.28)]',
    BLUE: 'border-blue-400/50 shadow-[0_0_50px_rgba(59,130,246,0.28)]',
  };
  const nearMercy =
    Boolean(me && !me.eliminated && me.cardCount / gameView.settings.mercyThreshold >= 0.76);

  return (
    <div
      className={`felt-bg relative flex h-[100dvh] flex-col justify-between overflow-hidden px-2 py-1.5 sm:px-4 sm:py-2.5 ${
        nearMercy ? 'mercy-vignette' : ''
      }`}
    >
      {/* Active-color reactive spotlight */}
      <div
        className="pointer-events-none fixed inset-0 transition-colors duration-700"
        style={{
          background: `radial-gradient(circle at 50% 48%, ${ambientColorGlow[gameView.activeColor]} 0%, transparent 58%)`,
        }}
      />
      {/* Top Bar */}
      <div className="relative z-20 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="glass-panel flex items-center gap-2 rounded-xl px-3 py-1.5 text-xs font-bold">
            <span className="font-mono tracking-wider text-amber-300">{gameView.roomCode}</span>
            <span className="text-slate-500">•</span>
            <span className="text-slate-300">KO {gameView.settings.mercyThreshold}</span>
          </div>
          {latestEvent && (
            <div
              key={latestEvent.id}
              className="animate-floatIn hidden max-w-md truncate rounded-xl border border-amber-400/20 bg-black/55 px-3 py-1.5 text-xs font-semibold text-amber-200 md:block"
            >
              {latestEvent.message}
            </div>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            onClick={() => setMuted(sound.toggleMute())}
            className="glass-panel btn-tactile rounded-xl p-2 text-slate-200 hover:bg-white/15"
            title="Toggle sound"
          >
            {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>
          <button
            onClick={() => setShowRules(true)}
            className="glass-panel btn-tactile rounded-xl p-2 text-slate-200 hover:bg-white/15"
            title="Rules"
          >
            <HelpCircle className="h-4 w-4" />
          </button>
          <button
            onClick={handleLeaveGame}
            className="glass-panel btn-tactile flex items-center gap-1 rounded-xl px-3 py-2 text-xs font-bold text-red-300 hover:bg-red-500/20"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Leave</span>
          </button>
        </div>
      </div>

      {/* Opponents Row (single compact row pinned at top) */}
      <div className="relative z-10 mx-auto mt-1 flex w-full max-w-6xl shrink-0 flex-nowrap items-stretch justify-start gap-1.5 overflow-x-auto pb-1 sm:justify-center sm:gap-3">
        {opponents.map((op) => {
          const active = gameView.currentTurnPlayerId === op.id && !op.eliminated;
          return (
            <div
              key={op.id}
              className={`glass-panel relative flex w-28 shrink-0 flex-col gap-1 rounded-2xl p-1.5 transition-all duration-200 sm:w-40 sm:gap-1.5 sm:p-2.5 ${
                active
                  ? 'scale-[1.04] ring-2 ring-amber-400 shadow-[0_0_26px_rgba(251,191,36,0.35)]'
                  : 'opacity-90'
              } ${op.eliminated ? 'opacity-35 grayscale' : ''}`}
            >
              {active && secondsLeft !== null && turnTotal > 0 && (
                <div className="absolute inset-x-2 top-0 h-1 overflow-hidden rounded-full bg-black/50">
                  <div
                    className={`h-full transition-all duration-200 ${
                      timerUrgent ? 'bg-red-500' : 'bg-amber-400'
                    }`}
                    style={{ width: `${timerPct}%` }}
                  />
                </div>
              )}
              <div className="flex items-center gap-2">
                <div className="relative">
                  <Avatar avatarId={op.avatarId} avatarColor={op.avatarColor} size="sm" />
                  {op.eliminated && (
                    <div className="absolute inset-0 flex items-center justify-center rounded-2xl bg-black/75">
                      <Skull className="h-5 w-5 text-red-400" />
                    </div>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-xs font-bold text-white">{op.displayName}</div>
                  <div className="text-[10px] font-semibold text-slate-400">
                    {op.eliminated
                      ? 'KNOCKED OUT'
                      : op.botTakeover
                        ? 'Bot Takeover'
                        : op.isBot
                          ? 'AI Bot'
                          : op.connected === false
                            ? 'Reconnecting...'
                            : active
                              ? 'Thinking...'
                              : 'Waiting'}
                  </div>
                </div>
              </div>

              {!op.eliminated && (
                <>
                  <MiniCardFan count={op.cardCount} />
                  <MercyMeter count={op.cardCount} threshold={gameView.settings.mercyThreshold} />
                </>
              )}

              {op.unoCalled && !op.eliminated && op.cardCount === 1 && (
                <div className="rounded-lg bg-gradient-to-r from-amber-300 to-orange-400 py-0.5 text-center font-display text-[10px] font-bold text-slate-950 shadow">
                  UNO!
                </div>
              )}

              {op.unoVulnerable && (
                <button
                  onClick={() => handleCatchUno(op.id)}
                  className="btn-tactile animate-bounce rounded-lg bg-red-500 py-1 text-center font-display text-[11px] font-bold text-white shadow-lg shadow-red-500/40 hover:bg-red-400"
                >
                  CATCH UNO! (+2)
                </button>
              )}
            </div>
          );
        })}
      </div>

      {/* Center Felt Table */}
      <div className="relative mx-auto my-1 flex min-h-0 w-full max-w-3xl flex-1 items-center justify-center px-1 sm:my-2 sm:px-2">
        <div
          className={`table-surface relative flex h-full max-h-full w-full flex-col items-center justify-center gap-1.5 overflow-hidden rounded-[2rem] px-3 py-2 transition-all duration-300 sm:min-h-[230px] sm:gap-3 sm:rounded-[5rem] sm:px-5 sm:py-4 ${
            gameView.pendingDraw > 0 ? 'table-stack-danger' : ''
          }`}
        >
          {/* Center Felt Spotlight Ring matching Active Color */}
          <div
            className={`pointer-events-none absolute h-56 w-56 rounded-full border-2 transition-all duration-500 sm:h-72 sm:w-72 ${activeOrbitRing[gameView.activeColor]}`}
          />

          {/* Etched Felt Arena Watermark */}
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center opacity-[0.06] select-none">
            <span className="font-poster text-6xl tracking-[0.18em] text-amber-200 sm:text-8xl">
              NO MERCY
            </span>
          </div>
          {/* Dramatic Action Banner Overlay */}
          {bannerEvent && (
            <div
              key={bannerEvent.id}
              className="pointer-events-none absolute left-1/2 top-4 z-30 -translate-x-1/2"
            >
              <div
                className={`animate-banner-slam whitespace-nowrap rounded-2xl border-2 bg-gradient-to-r px-5 py-1.5 font-display text-sm font-bold text-white shadow-2xl sm:text-base ${bannerEvent.tone}`}
              >
                {bannerEvent.text}
              </div>
            </div>
          )}

          {/* Floating Emoji Reactions */}
          {floatingReactions.map((r) => (
            <div
              key={r.id}
              className="animate-float-up pointer-events-none absolute left-1/2 top-1/2 z-40 flex flex-col items-center"
            >
              <span className="text-5xl drop-shadow-[0_4px_12px_rgba(0,0,0,0.65)]">{r.emoji}</span>
              <span className="rounded-full bg-black/70 px-2 py-0.5 text-[10px] font-bold text-amber-200">
                {r.name}
              </span>
            </div>
          ))}

          {/* Direction Indicator Ring */}
          <div className="pointer-events-none flex items-center gap-2 rounded-full border border-white/15 bg-black/40 px-3.5 py-1 text-[11px] font-bold uppercase tracking-wider text-emerald-200 shadow-inner">
            {gameView.direction === 1 ? (
              <>
                <RotateCw className="h-3.5 w-3.5 text-amber-300" /> Clockwise <ArrowRight className="h-3 w-3" />
              </>
            ) : (
              <>
                <ArrowLeft className="h-3 w-3" /> <RotateCcw className="h-3.5 w-3.5 text-amber-300" /> Counter-CW
              </>
            )}
          </div>

          {/* Draw + Discard Piles */}
          <div className="flex items-center gap-4 sm:gap-10">
            {/* Layered Draw Pile */}
            <div className="relative">
              <div className="pointer-events-none absolute -left-1 top-1 h-24 w-16 rounded-xl border border-white/15 bg-slate-950/90 sm:h-40 sm:w-28 sm:rounded-2xl md:h-44 md:w-32" />
              <button
                type="button"
                onClick={handleDraw}
                disabled={!gameView.canDraw}
                className={`card-shadow card-gloss btn-tactile relative flex h-24 w-16 flex-col items-center justify-center overflow-hidden rounded-xl border-[3px] border-amber-200/60 bg-gradient-to-br from-slate-800 via-slate-900 to-black transition sm:h-40 sm:w-28 sm:rounded-2xl md:h-44 md:w-32 ${
                  gameView.canDraw
                    ? 'cursor-pointer ring-4 ring-emerald-400/80 hover:-translate-y-1.5 hover:scale-105'
                    : 'cursor-default opacity-85'
                }`}
              >
                <div className="font-display text-sm font-bold tracking-wide text-amber-400 drop-shadow sm:text-2xl">
                  NO
                </div>
                <div className="font-display text-sm font-bold leading-none text-red-500 drop-shadow sm:text-2xl">
                  MERCY
                </div>
                <div className="mt-1 rounded-full bg-white/10 px-2 py-0.5 text-[9px] font-bold text-slate-200 sm:mt-2 sm:px-2.5 sm:text-[10px]">
                  {gameView.drawPileCount} left
                </div>
                {gameView.canDraw && (
                  <div className="mt-0.5 rounded-full bg-emerald-400/20 px-1.5 py-0.5 text-[9px] font-bold uppercase text-emerald-300 sm:mt-1 sm:px-2 sm:text-[10px]">
                    {gameView.pendingDraw > 0 ? `Draw +${gameView.pendingDraw}` : 'Draw 1'}
                  </div>
                )}
              </button>
            </div>

            {/* Layered Physical Discard Stack */}
            <div className="relative flex flex-col items-center">
              <div className="relative">
                {gameView.discardPileCount > 1 && (
                  <div className="pointer-events-none absolute inset-0 -rotate-6 rounded-2xl border-2 border-white/25 bg-slate-900/90 shadow-lg" />
                )}
                {gameView.discardPileCount > 2 && (
                  <div className="pointer-events-none absolute inset-0 rotate-6 rounded-2xl border-2 border-white/20 bg-slate-800/80 shadow-md" />
                )}
                <div
                  className={`relative z-10 transition-transform duration-200 ${
                    gameView.pendingDraw > 0 ? 'animate-shake' : ''
                  }`}
                >
                  <GameCard card={gameView.topCard} size="lg" />
                </div>
              </div>
              <div
                className={`mt-2.5 flex items-center justify-center gap-1.5 rounded-full px-4 py-1 text-xs font-extrabold uppercase tracking-wider shadow-lg ring-1 ring-white/30 ${activeColorMeta.bg} ${
                  gameView.activeColor === 'YELLOW' ? 'text-slate-950' : 'text-white'
                }`}
              >
                <span>{activeColorMeta.symbol}</span>
                <span>{activeColorMeta.name}</span>
              </div>
            </div>
          </div>

          {/* Pulsing Stack Penalty Badge */}
          {gameView.pendingDraw > 0 && (
            <div className="animate-popPulse rounded-2xl border-2 border-red-200 bg-gradient-to-r from-red-600 via-orange-600 to-red-600 px-5 py-1.5 font-display text-lg font-bold text-white shadow-[0_0_30px_rgba(239,68,68,0.65)] sm:text-xl">
              DRAW STACK +{gameView.pendingDraw}! (Min +{gameView.pendingDrawMinValue})
            </div>
          )}

          {/* Turn / Timer Banner with Progress Bar */}
          <div className="flex flex-col items-center gap-1.5">
            {isMyTurn ? (
              <span
                className={`rounded-full px-4 py-1 text-xs font-extrabold uppercase tracking-wider shadow-lg ${
                  timerUrgent
                    ? 'animate-pulse bg-red-500 text-white'
                    : 'bg-amber-400 text-slate-950'
                }`}
              >
                Your Turn! {secondsLeft !== null ? `• ${secondsLeft}s` : ''}
              </span>
            ) : (
              <span className="rounded-full bg-black/45 px-4 py-1 text-xs font-bold uppercase tracking-wider text-slate-200">
                {gameView.players.find((p) => p.id === gameView.currentTurnPlayerId)?.displayName}’s
                Turn {secondsLeft !== null ? `• ${secondsLeft}s` : ''}
              </span>
            )}
            {secondsLeft !== null && turnTotal > 0 && (
              <div className="h-1 w-36 overflow-hidden rounded-full bg-black/50">
                <div
                  className={`h-full rounded-full transition-all duration-200 ${
                    timerUrgent ? 'bg-red-500' : isMyTurn ? 'bg-amber-400' : 'bg-emerald-400'
                  }`}
                  style={{ width: `${timerPct}%` }}
                />
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Player Controls + Hand (always pinned at bottom of screen) */}
      <div className="relative z-20 mx-auto w-full max-w-6xl shrink-0 space-y-1 pb-[max(0.35rem,env(safe-area-inset-bottom))]">
        <div className="flex flex-wrap items-center justify-between gap-2 px-1">
          <div className="flex items-center gap-2">
            {me && (
              <div
                className={`glass-panel flex items-center gap-2.5 rounded-2xl px-3 py-1.5 ${
                  isMyTurn ? 'ring-2 ring-amber-400/80' : ''
                }`}
              >
                <Avatar avatarId={me.avatarId} avatarColor={me.avatarColor} size="sm" />
                <div className="w-24 sm:w-28">
                  <div className="truncate text-xs font-bold text-white">
                    You {me.unoCalled && me.cardCount === 1 ? '• UNO!' : ''}
                  </div>
                  <MercyMeter count={me.cardCount} threshold={gameView.settings.mercyThreshold} />
                </div>
              </div>
            )}

            <button
              onClick={() => setSortByColor(!sortByColor)}
              className="glass-panel btn-tactile rounded-xl px-2.5 py-2 text-[11px] font-bold text-slate-300 hover:bg-white/10"
            >
              Sort: {sortByColor ? 'Color' : 'Order'}
            </button>
          </div>

          <div className="relative flex items-center gap-2">
            {/* Desktop Emoji Reactions */}
            <div className="glass-panel hidden items-center gap-0.5 rounded-xl px-2 py-1 lg:flex">
              {REACTIONS.map((emoji) => (
                <button
                  key={emoji}
                  onClick={() => handleReact(emoji)}
                  className="rounded-lg p-1 text-base transition hover:scale-125 hover:bg-white/10"
                >
                  {emoji}
                </button>
              ))}
            </div>

            {/* Mobile Reaction Toggle */}
            <button
              onClick={() => setShowMobileReactions(!showMobileReactions)}
              className="glass-panel btn-tactile rounded-xl p-2 text-amber-300 lg:hidden"
              title="Reactions"
            >
              <Smile className="h-5 w-5" />
            </button>

            {showMobileReactions && (
              <div className="glass-panel animate-floatIn absolute bottom-12 right-0 z-40 flex gap-1 rounded-2xl p-2 lg:hidden">
                {REACTIONS.map((emoji) => (
                  <button
                    key={emoji}
                    onClick={() => handleReact(emoji)}
                    className="rounded-lg p-1.5 text-xl hover:bg-white/10"
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            )}

            {gameView.canPass && (
              <button
                onClick={handlePass}
                className="btn-tactile rounded-xl border border-white/25 bg-white/10 px-4 py-2 text-xs font-bold text-white hover:bg-white/20"
              >
                Pass Turn
              </button>
            )}

            <button
              onClick={handleCallUno}
              disabled={!gameView.canCallUno}
              className={`btn-tactile rounded-2xl px-6 py-2 font-display text-sm font-bold shadow-lg transition ${
                gameView.canCallUno
                  ? 'animate-popPulse bg-gradient-to-r from-red-500 via-orange-500 to-amber-300 text-slate-950 shadow-amber-400/40 hover:brightness-110'
                  : 'bg-white/10 text-slate-500 opacity-50'
              }`}
            >
              UNO!
            </button>
          </div>
        </div>

        {/* My Hand (gentle arc fan on larger hands) */}
        <div className="overflow-x-auto pb-1.5 pt-2.5 sm:pb-2 sm:pt-4">
          <div className="mx-auto flex w-max items-end justify-center gap-1 px-3 sm:-space-x-2 sm:px-4">
            {sortedHand.map((card, idx) => {
              const isPlayable = playableSet.has(card.id);
              const mid = (sortedHand.length - 1) / 2;
              const angle = sortedHand.length <= 12 ? (idx - mid) * 1.4 : 0;
              const drop =
                (sortedHand.length <= 12 ? Math.abs(idx - mid) * 1.6 : 0) -
                (isPlayable ? 8 : 0);
              return (
                <div
                  key={card.id}
                  style={{
                    transform: `rotate(${angle}deg) translateY(${drop}px)`,
                    zIndex: isPlayable ? 10 : 1,
                  }}
                  className="transition-transform duration-150 hover:z-30"
                >
                  <GameCard
                    card={card}
                    size="md"
                    playable={isPlayable}
                    dimmed={isMyTurn && !isPlayable}
                    onClick={isPlayable ? () => handleCardClick(card) : undefined}
                  />
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Contextual Modals */}
      {pendingWildCard && (
        <ColorPickerModal
          title="Choose Active Color"
          subtitle={`Select the color for your ${pendingWildCard.kind.replace(/_/g, ' ')}`}
          onSelect={handleWildColorChosen}
          onCancel={() => setPendingWildCard(null)}
        />
      )}

      {isRouletteTarget && (
        <ColorPickerModal
          title="COLOR ROULETTE!"
          subtitle="Name a color — you'll draw until you hit that exact color (Wilds don't stop it!)."
          onSelect={(color) => {
            sound.playRoulette();
            socket?.emit('game:selectRouletteColor', { code: gameView.roomCode, color });
          }}
        />
      )}

      {pendingSevenCard && (
        <SwapTargetModal
          opponents={opponents.filter((o) => !o.eliminated)}
          onSelect={handleSevenTargetChosen}
          onCancel={() => setPendingSevenCard(null)}
        />
      )}

      {showRules && <RulesSheetModal onClose={() => setShowRules(false)} />}

      {matchOver && (
        <MatchOverModal
          payload={matchOver}
          myUserId={user.id}
          onReturnLobby={() => {
            setMatchOver(null);
            setGameView(null);
            clearGameEvents();
            setPage('lobby');
          }}
          onLeaveHome={handleLeaveGame}
        />
      )}
    </div>
  );
}
