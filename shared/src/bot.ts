import { BASE_COLORS, isDrawCard, isWildCard } from './deck.js';
import { getPlayableCardIds } from './engine.js';
import type { BaseColor, BotDifficulty, Card, GameState } from './types.js';

export type BotAction =
  | { type: 'CALL_UNO' }
  | { type: 'ROULETTE_COLOR'; color: BaseColor }
  | {
      type: 'PLAY';
      cardId: string;
      chosenColor?: BaseColor;
      targetPlayerId?: string;
    }
  | { type: 'DRAW' }
  | { type: 'PASS' };

function pickBestColor(hand: Card[], excludeCardId?: string): BaseColor {
  const counts: Record<BaseColor, number> = { RED: 0, YELLOW: 0, GREEN: 0, BLUE: 0 };
  for (const card of hand) {
    if (card.id === excludeCardId) continue;
    if (card.color !== 'WILD') {
      counts[card.color] += 1;
    }
  }
  let best: BaseColor = BASE_COLORS[0];
  let bestCount = -1;
  for (const color of BASE_COLORS) {
    if (counts[color] > bestCount) {
      bestCount = counts[color];
      best = color;
    }
  }
  return best;
}

function pickSwapTarget(
  state: GameState,
  botId: string,
  difficulty: BotDifficulty,
  rng: () => number
): string | undefined {
  const opponents = state.players.filter((p) => !p.eliminated && p.id !== botId);
  if (opponents.length === 0) return undefined;
  if (difficulty === 'EASY') {
    return opponents[Math.floor(rng() * opponents.length)].id;
  }
  // Normal & Ruthless target the opponent with the fewest cards
  opponents.sort((a, b) => a.hand.length - b.hand.length);
  return opponents[0].id;
}

function scoreCardForBot(
  card: Card,
  hand: Card[],
  state: GameState,
  difficulty: BotDifficulty
): number {
  let score = 0;

  // Discard All is massive value when holding matching colors
  if (card.kind === 'DISCARD_ALL' && card.color !== 'WILD') {
    const matching = hand.filter((c) => c.color === card.color && c.id !== card.id).length;
    score += matching * 15 + 10;
  }

  if (state.pendingDraw > 0 && isDrawCard(card)) {
    // Always prioritize surviving a draw stack
    score += difficulty === 'RUTHLESS' ? 100 - (card.drawAmount ?? 0) : 80;
    return score;
  }

  if (card.kind === 'SKIP_EVERYONE') score += 30;
  if (card.kind === 'SKIP' || card.kind === 'REVERSE') score += 20;

  if (difficulty === 'RUTHLESS') {
    const nextIdx =
      (state.currentTurnIndex + state.direction + state.players.length) %
      state.players.length;
    const nextOpponent = state.players[nextIdx];
    const threatBonus =
      nextOpponent && !nextOpponent.eliminated && nextOpponent.hand.length <= 3 ? 40 : 0;
    if (isDrawCard(card)) {
      score += 25 + threatBonus + (card.drawAmount ?? 0) * 2;
    }
    if (card.kind === 'WILD_COLOR_ROULETTE') {
      score += 35 + threatBonus;
    }
  } else {
    // Save huge wild draw cards slightly longer on Normal/Easy
    if (isWildCard(card)) score += 5;
    if (isDrawCard(card) && !isWildCard(card)) score += 18;
  }

  if (card.kind === 'NUMBER') {
    score += 12 + (card.value ?? 0) * 0.2;
  }

  return score;
}

export function chooseBotAction(
  state: GameState,
  botId: string,
  difficulty: BotDifficulty = 'NORMAL',
  rng: () => number = Math.random
): BotAction {
  const bot = state.players.find((p) => p.id === botId);
  if (!bot || bot.eliminated || state.status !== 'ACTIVE') {
    return { type: 'PASS' };
  }

  // Handle Color Roulette guess
  if (
    state.pendingAction.type === 'ROULETTE_COLOR' &&
    state.pendingAction.targetPlayerId === botId
  ) {
    const color =
      difficulty === 'EASY'
        ? BASE_COLORS[Math.floor(rng() * BASE_COLORS.length)]
        : pickBestColor(bot.hand);
    return { type: 'ROULETTE_COLOR', color };
  }

  const playableIds = getPlayableCardIds(state, botId);

  // Remember to call UNO before playing down to 1 card
  if (
    bot.hand.length === 2 &&
    !bot.unoCalled &&
    playableIds.length > 0 &&
    state.pendingDraw === 0
  ) {
    const callChance =
      difficulty === 'EASY' ? 0.55 : difficulty === 'NORMAL' ? 0.9 : 1.0;
    if (rng() < callChance) {
      return { type: 'CALL_UNO' };
    }
  }

  if (bot.hand.length === 1 && !bot.unoCalled) {
    return { type: 'CALL_UNO' };
  }

  if (playableIds.length === 0) {
    return bot.hasDrawnThisTurn && state.pendingDraw === 0
      ? { type: 'PASS' }
      : { type: 'DRAW' };
  }

  const playableCards = playableIds
    .map((id) => bot.hand.find((c) => c.id === id)!)
    .filter(Boolean);

  let chosen: Card;
  if (difficulty === 'EASY') {
    chosen = playableCards[Math.floor(rng() * playableCards.length)];
  } else {
    chosen = [...playableCards].sort(
      (a, b) =>
        scoreCardForBot(b, bot.hand, state, difficulty) -
        scoreCardForBot(a, bot.hand, state, difficulty)
    )[0];
  }

  const chosenColor =
    chosen.kind === 'WILD_REVERSE_DRAW_4' ||
    chosen.kind === 'WILD_DRAW_6' ||
    chosen.kind === 'WILD_DRAW_10'
      ? pickBestColor(bot.hand, chosen.id)
      : undefined;

  const targetPlayerId =
    chosen.kind === 'NUMBER' && chosen.value === 7 && state.settings.sevenZero
      ? pickSwapTarget(state, botId, difficulty, rng)
      : undefined;

  return {
    type: 'PLAY',
    cardId: chosen.id,
    chosenColor,
    targetPlayerId,
  };
}
