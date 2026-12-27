import type { BaseColor, Card } from '@uno/shared';
import {
  ArrowLeft,
  ArrowRight,
  HelpCircle,
  LogOut,
  RotateCcw,
  RotateCw,
  Skull,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Avatar } from '../components/Avatar';
import { ColorPickerModal } from '../components/ColorPickerModal';
import { BASE_COLOR_META, GameCard } from '../components/GameCard';
import { MatchOverModal } from '../components/MatchOverModal';
import { MercyMeter } from '../components/MercyMeter';
import { RulesSheetModal } from '../components/RulesSheetModal';
import { SwapTargetModal } from '../components/SwapTargetModal';
import { sound } from '../lib/audio';
import { getSocket } from '../lib/socket';
import { useAppStore } from '../store/useAppStore';

const REACTIONS = ['🔥', '😂', '😱', '💀', '👏', '😈', '😭', '🙏'];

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
  const [sortByColor, setSortByColor] = useState(true);
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);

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
    const id = setInterval(update, 300);
    return () => clearInterval(id);
  }, [gameView?.turnExpiresAt, gameView?.status]);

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
  };

  const handleLeaveGame = () => {
    socket?.emit('lobby:leave', { code: gameView.roomCode });
    setGameView(null);
    setMatchOver(null);
    clearGameEvents();
    setPage('home');
  };

  return (
    <div className="felt-bg flex min-h-screen flex-col justify-between overflow-hidden px-2 py-2 sm:px-4 sm:py-3">
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="glass-panel flex items-center gap-2 rounded-xl px-3 py-1.5 text-xs font-bold">
            <span className="font-mono text-amber-300">{gameView.roomCode}</span>
            <span className="text-slate-500">•</span>
            <span className="text-slate-300">KO {gameView.settings.mercyThreshold}</span>
          </div>
          {latestEvent && (
            <div
              key={latestEvent.id}
              className="animate-floatIn hidden max-w-md truncate rounded-xl border border-amber-400/25 bg-black/50 px-3 py-1.5 text-xs font-semibold text-amber-200 md:block"
            >
              {latestEvent.message}
            </div>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            onClick={() => setMuted(sound.toggleMute())}
            className="glass-panel rounded-xl p-2 text-slate-200 hover:bg-white/15"
            title="Toggle sound"
          >
            {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>
          <button
            onClick={() => setShowRules(true)}
            className="glass-panel rounded-xl p-2 text-slate-200 hover:bg-white/15"
            title="Rules"
          >
            <HelpCircle className="h-4 w-4" />
          </button>
          <button
            onClick={handleLeaveGame}
            className="glass-panel flex items-center gap-1 rounded-xl px-3 py-2 text-xs font-bold text-red-300 hover:bg-red-500/20"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Leave</span>
          </button>
        </div>
      </div>

      {/* Opponents Row */}
      <div className="mx-auto mt-2 flex w-full max-w-5xl flex-wrap items-center justify-center gap-2 sm:gap-4">
        {opponents.map((op) => {
          const active = gameView.currentTurnPlayerId === op.id && !op.eliminated;
          return (
            <div
              key={op.id}
              className={`glass-panel relative flex w-36 flex-col gap-1.5 rounded-2xl p-2.5 transition-all sm:w-44 sm:p-3 ${
                active
                  ? 'ring-2 ring-amber-400 shadow-lg shadow-amber-400/25'
                  : 'opacity-90'
              } ${op.eliminated ? 'opacity-40 grayscale' : ''}`}
            >
              <div className="flex items-center gap-2">
                <div className="relative">
                  <Avatar avatarId={op.avatarId} avatarColor={op.avatarColor} size="sm" />
                  {op.eliminated && (
                    <div className="absolute inset-0 flex items-center justify-center rounded-2xl bg-black/70">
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
                <MercyMeter count={op.cardCount} threshold={gameView.settings.mercyThreshold} />
              )}

              {op.unoCalled && !op.eliminated && op.cardCount === 1 && (
                <div className="rounded-lg bg-amber-400 py-0.5 text-center font-display text-[10px] font-bold text-slate-950">
                  UNO!
                </div>
              )}

              {op.unoVulnerable && (
                <button
                  onClick={() => handleCatchUno(op.id)}
                  className="animate-bounce rounded-lg bg-red-500 py-1 text-center font-display text-[11px] font-bold text-white shadow hover:bg-red-400"
                >
                  CATCH UNO! (+2)
                </button>
              )}
            </div>
          );
        })}
      </div>

      {/* Center Felt Table */}
      <div className="relative mx-auto my-3 flex w-full max-w-3xl flex-1 items-center justify-center px-2">
        <div className="table-surface relative flex min-h-[220px] w-full flex-col items-center justify-center gap-4 rounded-[3rem] px-6 py-6 sm:min-h-[260px] sm:rounded-[5rem]">
          {/* Direction Indicator Ring */}
          <div className="pointer-events-none flex items-center gap-2 rounded-full border border-white/15 bg-black/35 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-emerald-200">
            {gameView.direction === 1 ? (
              <>
                <RotateCw className="h-3.5 w-3.5" /> Clockwise <ArrowRight className="h-3 w-3" />
              </>
            ) : (
              <>
                <ArrowLeft className="h-3 w-3" /> <RotateCcw className="h-3.5 w-3.5" /> Counter-CW
              </>
            )}
          </div>

          {/* Draw + Discard Piles */}
          <div className="flex items-center gap-5 sm:gap-8">
            {/* Draw Pile */}
            <button
              type="button"
              onClick={handleDraw}
              disabled={!gameView.canDraw}
              className={`card-shadow relative flex h-36 w-24 flex-col items-center justify-center rounded-2xl border-[3px] border-white/40 bg-gradient-to-br from-slate-800 via-slate-900 to-black transition sm:h-44 sm:w-32 ${
                gameView.canDraw
                  ? 'cursor-pointer ring-4 ring-emerald-400/70 hover:-translate-y-1 hover:scale-105'
                  : 'cursor-default opacity-80'
              }`}
            >
              <div className="font-display text-lg font-bold tracking-wide text-amber-400 sm:text-2xl">
                NO
              </div>
              <div className="font-display text-lg font-bold leading-none text-red-500 sm:text-2xl">
                MERCY
              </div>
              <div className="mt-2 rounded-full bg-white/10 px-2.5 py-0.5 text-[10px] font-bold text-slate-300">
                {gameView.drawPileCount} left
              </div>
              {gameView.canDraw && (
                <div className="mt-1 text-[10px] font-bold uppercase text-emerald-300">
                  {gameView.pendingDraw > 0 ? `Draw +${gameView.pendingDraw}` : 'Draw 1'}
                </div>
              )}
            </button>

            {/* Active Discard Card */}
            <div className="relative">
              <GameCard card={gameView.topCard} size="lg" />
              <div
                className={`mt-2 flex items-center justify-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold shadow ${activeColorMeta.bg} ${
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
            <div className="animate-popPulse rounded-2xl border-2 border-red-300 bg-red-600 px-5 py-1.5 font-display text-lg font-bold text-white shadow-xl shadow-red-600/40 sm:text-xl">
              DRAW STACK +{gameView.pendingDraw}! (Min +{gameView.pendingDrawMinValue})
            </div>
          )}

          {/* Turn / Timer Banner */}
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider">
            {isMyTurn ? (
              <span className="rounded-full bg-amber-400 px-3.5 py-1 text-slate-950 shadow">
                Your Turn! {secondsLeft !== null ? `• ${secondsLeft}s` : ''}
              </span>
            ) : (
              <span className="rounded-full bg-black/40 px-3.5 py-1 text-slate-200">
                {gameView.players.find((p) => p.id === gameView.currentTurnPlayerId)?.displayName}’s
                Turn {secondsLeft !== null ? `• ${secondsLeft}s` : ''}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Player Controls + Hand */}
      <div className="mx-auto w-full max-w-6xl space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 px-1">
          <div className="flex items-center gap-3">
            {me && (
              <div className="glass-panel flex items-center gap-2.5 rounded-2xl px-3 py-1.5">
                <Avatar avatarId={me.avatarId} avatarColor={me.avatarColor} size="sm" />
                <div className="w-24 sm:w-28">
                  <div className="truncate text-xs font-bold text-white">You</div>
                  <MercyMeter count={me.cardCount} threshold={gameView.settings.mercyThreshold} />
                </div>
              </div>
            )}

            <button
              onClick={() => setSortByColor(!sortByColor)}
              className="glass-panel rounded-xl px-2.5 py-1.5 text-[11px] font-bold text-slate-300 hover:bg-white/10"
            >
              Sort: {sortByColor ? 'Color' : 'Order'}
            </button>
          </div>

          <div className="flex items-center gap-2">
            {/* Emoji Reactions */}
            <div className="hidden items-center gap-1 rounded-xl bg-black/35 px-2 py-1 lg:flex">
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

            {gameView.canPass && (
              <button
                onClick={handlePass}
                className="rounded-xl border border-white/20 bg-white/10 px-4 py-2 text-xs font-bold text-white hover:bg-white/20"
              >
                Pass Turn
              </button>
            )}

            <button
              onClick={handleCallUno}
              disabled={!gameView.canCallUno}
              className={`rounded-2xl px-5 py-2 font-display text-sm font-bold shadow-lg transition ${
                gameView.canCallUno
                  ? 'animate-popPulse bg-gradient-to-r from-red-500 to-amber-400 text-slate-950 hover:brightness-110'
                  : 'bg-white/10 text-slate-500 opacity-50'
              }`}
            >
              UNO!
            </button>
          </div>
        </div>

        {/* My Hand */}
        <div className="overflow-x-auto pb-2 pt-3">
          <div className="mx-auto flex w-max items-end justify-center gap-1.5 px-4 sm:gap-2">
            {sortedHand.map((card) => {
              const isPlayable = playableSet.has(card.id);
              return (
                <GameCard
                  key={card.id}
                  card={card}
                  size="md"
                  playable={isPlayable}
                  dimmed={isMyTurn && !isPlayable}
                  onClick={isPlayable ? () => handleCardClick(card) : undefined}
                />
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
