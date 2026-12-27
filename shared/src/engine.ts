import {
  createNoMercyDeck,
  isDrawCard,
  isWildCard,
  pickStartingDiscard,
  shuffle,
} from './deck.js';
import {
  DEFAULT_GAME_SETTINGS,
  STARTING_HAND_SIZE,
  UNO_GRACE_MS,
  type BaseColor,
  type Card,
  type GameEvent,
  type GameSettings,
  type GameState,
  type PlayerSlot,
  type PlayerView,
  type PublicPlayerView,
} from './types.js';

export interface CreateGamePlayerInput {
  id: string;
  username: string;
  displayName: string;
  avatarId: string;
  avatarColor: string;
  isBot: boolean;
}

export interface CreateGameParams {
  id: string;
  roomCode: string;
  players: CreateGamePlayerInput[];
  settings?: Partial<GameSettings>;
  now?: number;
  rng?: () => number;
}

export type EngineResult =
  | { ok: true; state: GameState; events: GameEvent[] }
  | { ok: false; error: string };

let eventCounter = 0;
function makeEvent(
  partial: Omit<GameEvent, 'id' | 'timestamp'>,
  now: number
): GameEvent {
  return {
    id: `evt_${now}_${++eventCounter}`,
    timestamp: now,
    ...partial,
  };
}

function cloneState(state: GameState): GameState {
  return {
    ...state,
    settings: { ...state.settings },
    players: state.players.map((p) => ({
      ...p,
      hand: [...p.hand],
      stats: { ...p.stats },
    })),
    drawPile: [...state.drawPile],
    discardPile: [...state.discardPile],
    pendingAction: { ...state.pendingAction },
  };
}

function computeTurnExpiresAt(settings: GameSettings, now: number): number | null {
  if (!settings.turnTimerSeconds || settings.turnTimerSeconds <= 0) {
    return null;
  }
  return now + settings.turnTimerSeconds * 1000;
}

function getActivePlayers(state: GameState): PlayerSlot[] {
  return state.players.filter((p) => !p.eliminated);
}

function getNextActiveIndex(
  state: GameState,
  fromIndex: number,
  steps = 1,
  directionOverride?: 1 | -1
): number {
  const n = state.players.length;
  const dir = directionOverride ?? state.direction;
  let idx = fromIndex;
  let moved = 0;
  let guard = 0;

  while (moved < steps && guard < n * steps + n) {
    idx = (idx + dir + n) % n;
    guard++;
    if (!state.players[idx].eliminated) {
      moved++;
    }
  }
  return idx;
}

function getTopCard(state: GameState): Card {
  return state.discardPile[state.discardPile.length - 1];
}

function drawOneFromPile(
  state: GameState,
  rng: () => number = Math.random
): Card | null {
  if (state.drawPile.length === 0) {
    if (state.discardPile.length <= 1) {
      return null;
    }
    const top = state.discardPile[state.discardPile.length - 1];
    const toShuffle = state.discardPile.slice(0, -1);
    state.drawPile = shuffle(toShuffle, rng);
    state.discardPile = [top];
  }
  return state.drawPile.pop() ?? null;
}

function drawMany(
  state: GameState,
  count: number,
  rng: () => number = Math.random
): Card[] {
  const drawn: Card[] = [];
  for (let i = 0; i < count; i++) {
    const card = drawOneFromPile(state, rng);
    if (!card) break;
    drawn.push(card);
  }
  return drawn;
}

function isCardPlayableAgainst(
  card: Card,
  topCard: Card,
  activeColor: BaseColor
): boolean {
  if (isWildCard(card)) return true;
  if (card.color === activeColor) return true;
  if (card.kind === 'NUMBER' && topCard.kind === 'NUMBER') {
    return card.value === topCard.value;
  }
  if (card.kind !== 'NUMBER' && card.kind === topCard.kind) {
    return true;
  }
  return false;
}

export function getPlayableCardIds(state: GameState, playerId: string): string[] {
  if (state.status !== 'ACTIVE') return [];
  if (state.pendingAction.type !== 'NONE') return [];

  const currentPlayer = state.players[state.currentTurnIndex];
  if (!currentPlayer || currentPlayer.id !== playerId || currentPlayer.eliminated) {
    return [];
  }

  // Must respond to active draw penalty stack
  if (state.pendingDraw > 0) {
    if (!state.settings.stacking) return [];
    return currentPlayer.hand
      .filter((c) => isDrawCard(c) && (c.drawAmount ?? 0) >= state.pendingDrawMinValue)
      .map((c) => c.id);
  }

  const topCard = getTopCard(state);

  // After drawing a playable card this turn, only that card may be played
  if (currentPlayer.hasDrawnThisTurn && currentPlayer.lastDrawnCardId) {
    const drawnCard = currentPlayer.hand.find((c) => c.id === currentPlayer.lastDrawnCardId);
    if (drawnCard && isCardPlayableAgainst(drawnCard, topCard, state.activeColor)) {
      return [drawnCard.id];
    }
    return [];
  }

  return currentPlayer.hand
    .filter((c) => isCardPlayableAgainst(c, topCard, state.activeColor))
    .map((c) => c.id);
}

function checkAndEliminateMercy(
  state: GameState,
  player: PlayerSlot,
  attackerId: string | null,
  events: GameEvent[],
  now: number,
  rng: () => number = Math.random
): boolean {
  if (player.eliminated) return false;
  if (player.hand.length < state.settings.mercyThreshold) return false;

  const droppedCount = player.hand.length;
  // Return knocked-out player's cards back into draw pile
  state.drawPile = shuffle([...state.drawPile, ...player.hand], rng);
  player.hand = [];
  player.eliminated = true;
  player.eliminatedAt = now;
  player.eliminatedBy = attackerId && attackerId !== player.id ? attackerId : null;
  player.unoCalled = false;
  player.unoGraceUntil = null;
  player.hasDrawnThisTurn = false;
  player.lastDrawnCardId = null;

  let attackerName: string | undefined;
  if (player.eliminatedBy) {
    const attacker = state.players.find((p) => p.id === player.eliminatedBy);
    if (attacker) {
      attacker.stats.knockoutsCaused += 1;
      attackerName = attacker.displayName;
    }
  }

  events.push(
    makeEvent(
      {
        type: 'MERCY_KO',
        playerId: player.id,
        targetPlayerId: player.eliminatedBy ?? undefined,
        amount: droppedCount,
        message: attackerName
          ? `${player.displayName} hit ${droppedCount} cards and was KNOCKED OUT by ${attackerName}!`
          : `${player.displayName} hit ${droppedCount} cards and was KNOCKED OUT!`,
      },
      now
    )
  );
  return true;
}

function finishGame(
  state: GameState,
  winnerId: string,
  winReason: 'EMPTY_HAND' | 'LAST_STANDING',
  events: GameEvent[],
  now: number
): void {
  const winner = state.players.find((p) => p.id === winnerId)!;
  state.status = 'FINISHED';
  state.winnerId = winnerId;
  state.winReason = winReason;
  state.endedAt = now;
  state.turnExpiresAt = null;
  state.pendingAction = { type: 'NONE' };
  state.pendingDraw = 0;
  state.pendingDrawMinValue = 0;

  events.push(
    makeEvent(
      {
        type: 'GAME_OVER',
        playerId: winnerId,
        message:
          winReason === 'LAST_STANDING'
            ? `${winner.displayName} wins as the LAST PLAYER STANDING!`
            : `${winner.displayName} played their last card and WINS!`,
      },
      now
    )
  );
}

function checkLastStanding(state: GameState, events: GameEvent[], now: number): boolean {
  const active = getActivePlayers(state);
  if (active.length === 1 && state.status === 'ACTIVE') {
    finishGame(state, active[0].id, 'LAST_STANDING', events, now);
    return true;
  }
  return false;
}

function clearTurnFlags(player: PlayerSlot): void {
  player.hasDrawnThisTurn = false;
  player.lastDrawnCardId = null;
  if (player.hand.length > 1) {
    player.unoCalled = false;
    player.unoGraceUntil = null;
  }
}

function syncUnoAfterHandChange(player: PlayerSlot, now: number): void {
  if (player.eliminated) {
    player.unoCalled = false;
    player.unoGraceUntil = null;
    return;
  }
  if (player.hand.length === 1) {
    player.unoCalled = false;
    player.unoGraceUntil = now + UNO_GRACE_MS;
  } else {
    player.unoCalled = false;
    player.unoGraceUntil = null;
  }
}

function advanceTurn(state: GameState, nextIndex: number, now: number): void {
  state.currentTurnIndex = nextIndex;
  state.turnStartedAt = now;
  state.turnExpiresAt = computeTurnExpiresAt(state.settings, now);
  const nextPlayer = state.players[nextIndex];
  if (nextPlayer) {
    nextPlayer.hasDrawnThisTurn = false;
    nextPlayer.lastDrawnCardId = null;
  }
}

export function createGame(params: CreateGameParams): GameState {
  const now = params.now ?? Date.now();
  const rng = params.rng ?? Math.random;
  const settings: GameSettings = {
    ...DEFAULT_GAME_SETTINGS,
    ...params.settings,
  };

  if (params.players.length < 2) {
    throw new Error('At least 2 players are required to start a game');
  }

  let drawPile = createNoMercyDeck(rng);
  const players: PlayerSlot[] = params.players.map((p) => {
    const hand: Card[] = [];
    for (let i = 0; i < STARTING_HAND_SIZE; i++) {
      hand.push(drawPile.pop()!);
    }
    return {
      ...p,
      hand,
      eliminated: false,
      unoCalled: false,
      unoGraceUntil: null,
      hasDrawnThisTurn: false,
      lastDrawnCardId: null,
      stats: {
        knockoutsCaused: 0,
        cardsPlayed: 0,
        biggestStackDealt: 0,
        biggestStackSurvived: 0,
        unoCalls: 0,
        unoCaught: 0,
      },
    };
  });

  const startPick = pickStartingDiscard(drawPile, rng);
  drawPile = startPick.drawPile;

  return {
    id: params.id,
    roomCode: params.roomCode,
    status: 'ACTIVE',
    settings,
    players,
    drawPile,
    discardPile: [startPick.card],
    activeColor: startPick.card.color as BaseColor,
    direction: 1,
    currentTurnIndex: 0,
    pendingDraw: 0,
    pendingDrawMinValue: 0,
    lastStackAttackerId: null,
    pendingAction: { type: 'NONE' },
    turnStartedAt: now,
    turnExpiresAt: computeTurnExpiresAt(settings, now),
    startedAt: now,
    endedAt: null,
    winnerId: null,
    winReason: null,
    seq: 1,
  };
}

export function applyPlayCard(
  inputState: GameState,
  playerId: string,
  cardId: string,
  options: { chosenColor?: BaseColor; targetPlayerId?: string } = {},
  now: number = Date.now(),
  rng: () => number = Math.random
): EngineResult {
  if (inputState.status !== 'ACTIVE') {
    return { ok: false, error: 'Game is already finished' };
  }
  if (inputState.pendingAction.type !== 'NONE') {
    return { ok: false, error: 'Waiting for Color Roulette selection' };
  }

  const state = cloneState(inputState);
  const playerIdx = state.currentTurnIndex;
  const player = state.players[playerIdx];
  if (!player || player.id !== playerId || player.eliminated) {
    return { ok: false, error: 'It is not your turn' };
  }

  const cardIdx = player.hand.findIndex((c) => c.id === cardId);
  if (cardIdx === -1) {
    return { ok: false, error: 'Card not found in hand' };
  }

  const playableIds = getPlayableCardIds(state, playerId);
  if (!playableIds.includes(cardId)) {
    return { ok: false, error: 'That card cannot be played right now' };
  }

  const card = player.hand[cardIdx];

  // Validate required options before mutating
  const needsColorChoice =
    card.kind === 'WILD_REVERSE_DRAW_4' ||
    card.kind === 'WILD_DRAW_6' ||
    card.kind === 'WILD_DRAW_10';
  if (needsColorChoice && !options.chosenColor) {
    return { ok: false, error: 'Choose a color for this Wild card' };
  }

  const isSevenSwap =
    card.kind === 'NUMBER' && card.value === 7 && state.settings.sevenZero;
  let swapTarget: PlayerSlot | undefined;
  if (isSevenSwap) {
    const validTargets = state.players.filter((p) => !p.eliminated && p.id !== player.id);
    if (validTargets.length > 0) {
      swapTarget = validTargets.find((p) => p.id === options.targetPlayerId);
      if (!swapTarget) {
        return { ok: false, error: 'Choose an active player to swap hands with' };
      }
    }
  }

  const events: GameEvent[] = [];

  // Remove card from hand & place on discard pile
  player.hand.splice(cardIdx, 1);
  state.discardPile.push(card);
  player.stats.cardsPlayed += 1;

  // Handle Discard All: dump all matching-color cards beneath played card
  if (card.kind === 'DISCARD_ALL' && card.color !== 'WILD') {
    const matching = player.hand.filter((c) => c.color === card.color);
    if (matching.length > 0) {
      player.hand = player.hand.filter((c) => c.color !== card.color);
      const topPlayed = state.discardPile.pop()!;
      state.discardPile.push(...matching, topPlayed);
      player.stats.cardsPlayed += matching.length;
      events.push(
        makeEvent(
          {
            type: 'DISCARD_ALL',
            playerId: player.id,
            color: card.color,
            amount: matching.length + 1,
            message: `${player.displayName} dumped ${matching.length + 1} ${card.color} cards!`,
          },
          now
        )
      );
    }
  }

  // Update active color
  if (card.color !== 'WILD') {
    state.activeColor = card.color;
  } else if (needsColorChoice && options.chosenColor) {
    state.activeColor = options.chosenColor;
  }

  // Reset turn draw flags
  player.hasDrawnThisTurn = false;
  player.lastDrawnCardId = null;

  // Check UNO state right after dropping card (before 7/0 swap alters hands)
  if (player.hand.length === 1) {
    if (player.unoCalled) {
      player.unoGraceUntil = null;
    } else {
      player.unoGraceUntil = now + UNO_GRACE_MS;
    }
  } else if (player.hand.length > 1) {
    player.unoCalled = false;
    player.unoGraceUntil = null;
  }

  events.push(
    makeEvent(
      {
        type: 'CARD_PLAYED',
        playerId: player.id,
        color: state.activeColor,
        cards: [card],
        message: `${player.displayName} played ${card.kind === 'NUMBER' ? `${card.color} ${card.value}` : card.kind.replace(/_/g, ' ')}`,
      },
      now
    )
  );

  const activeCount = getActivePlayers(state).length;

  // 7-Swap executes BEFORE win check (per design)
  if (isSevenSwap && swapTarget) {
    const temp = player.hand;
    player.hand = swapTarget.hand;
    swapTarget.hand = temp;
    syncUnoAfterHandChange(player, now);
    syncUnoAfterHandChange(swapTarget, now);

    events.push(
      makeEvent(
        {
          type: 'SEVEN_SWAP',
          playerId: player.id,
          targetPlayerId: swapTarget.id,
          message: `${player.displayName} swapped hands with ${swapTarget.displayName}!`,
        },
        now
      )
    );

    checkAndEliminateMercy(state, player, player.id, events, now, rng);
    checkAndEliminateMercy(state, swapTarget, player.id, events, now, rng);

    if (checkLastStanding(state, events, now)) {
      state.seq++;
      return { ok: true, state, events };
    }

    const zeroWinner = state.players.find((p) => !p.eliminated && p.hand.length === 0);
    if (zeroWinner) {
      finishGame(state, zeroWinner.id, 'EMPTY_HAND', events, now);
      state.seq++;
      return { ok: true, state, events };
    }

    const nextIdx = getNextActiveIndex(state, playerIdx, 1);
    advanceTurn(state, nextIdx, now);
    state.seq++;
    return { ok: true, state, events };
  }

  // 0-Rotate executes BEFORE win check (per design)
  if (card.kind === 'NUMBER' && card.value === 0 && state.settings.sevenZero) {
    const activeIndices: number[] = [];
    for (let i = 0; i < state.players.length; i++) {
      if (!state.players[i].eliminated) activeIndices.push(i);
    }
    if (activeIndices.length >= 2) {
      const hands = activeIndices.map((idx) => state.players[idx].hand);
      for (let i = 0; i < activeIndices.length; i++) {
        const targetPos = (i + state.direction + activeIndices.length) % activeIndices.length;
        const targetPlayer = state.players[activeIndices[targetPos]];
        targetPlayer.hand = hands[i];
        syncUnoAfterHandChange(targetPlayer, now);
      }

      events.push(
        makeEvent(
          {
            type: 'ZERO_ROTATE',
            playerId: player.id,
            message: `${player.displayName} played 0 — everyone rotates hands!`,
          },
          now
        )
      );

      for (const idx of activeIndices) {
        checkAndEliminateMercy(state, state.players[idx], player.id, events, now, rng);
      }

      if (checkLastStanding(state, events, now)) {
        state.seq++;
        return { ok: true, state, events };
      }

      const zeroWinner = state.players.find((p) => !p.eliminated && p.hand.length === 0);
      if (zeroWinner) {
        finishGame(state, zeroWinner.id, 'EMPTY_HAND', events, now);
        state.seq++;
        return { ok: true, state, events };
      }
    }

    const nextIdx = getNextActiveIndex(state, playerIdx, 1);
    advanceTurn(state, nextIdx, now);
    state.seq++;
    return { ok: true, state, events };
  }

  // Standard empty-hand win check
  if (player.hand.length === 0) {
    finishGame(state, player.id, 'EMPTY_HAND', events, now);
    state.seq++;
    return { ok: true, state, events };
  }

  // Handle card action effects
  switch (card.kind) {
    case 'DRAW_2':
    case 'DRAW_4':
    case 'WILD_DRAW_6':
    case 'WILD_DRAW_10': {
      const amount = card.drawAmount ?? 0;
      state.pendingDraw += amount;
      state.pendingDrawMinValue = Math.max(state.pendingDrawMinValue, amount);
      state.lastStackAttackerId = player.id;
      player.stats.biggestStackDealt = Math.max(
        player.stats.biggestStackDealt,
        state.pendingDraw
      );
      events.push(
        makeEvent(
          {
            type: 'STACK_INCREASED',
            playerId: player.id,
            amount: state.pendingDraw,
            color: state.activeColor,
            message: `Draw stack is now +${state.pendingDraw}!`,
          },
          now
        )
      );
      advanceTurn(state, getNextActiveIndex(state, playerIdx, 1), now);
      break;
    }

    case 'WILD_REVERSE_DRAW_4': {
      state.direction = state.direction === 1 ? -1 : 1;
      const amount = card.drawAmount ?? 4;
      state.pendingDraw += amount;
      state.pendingDrawMinValue = Math.max(state.pendingDrawMinValue, amount);
      state.lastStackAttackerId = player.id;
      player.stats.biggestStackDealt = Math.max(
        player.stats.biggestStackDealt,
        state.pendingDraw
      );
      events.push(
        makeEvent(
          {
            type: 'REVERSE',
            playerId: player.id,
            message: `${player.displayName} reversed play!`,
          },
          now
        )
      );
      events.push(
        makeEvent(
          {
            type: 'STACK_INCREASED',
            playerId: player.id,
            amount: state.pendingDraw,
            color: state.activeColor,
            message: `Draw stack is now +${state.pendingDraw}!`,
          },
          now
        )
      );
      advanceTurn(state, getNextActiveIndex(state, playerIdx, 1), now);
      break;
    }

    case 'WILD_COLOR_ROULETTE': {
      const targetIdx = getNextActiveIndex(state, playerIdx, 1);
      const target = state.players[targetIdx];
      state.pendingAction = {
        type: 'ROULETTE_COLOR',
        targetPlayerId: target.id,
        sourcePlayerId: player.id,
      };
      advanceTurn(state, targetIdx, now);
      events.push(
        makeEvent(
          {
            type: 'ROULETTE_REQUESTED',
            playerId: player.id,
            targetPlayerId: target.id,
            message: `${player.displayName} hit ${target.displayName} with COLOR ROULETTE!`,
          },
          now
        )
      );
      break;
    }

    case 'SKIP': {
      const skippedIdx = getNextActiveIndex(state, playerIdx, 1);
      const skippedPlayer = state.players[skippedIdx];
      events.push(
        makeEvent(
          {
            type: 'SKIP',
            playerId: player.id,
            targetPlayerId: skippedPlayer.id,
            message: `${skippedPlayer.displayName} was skipped!`,
          },
          now
        )
      );
      advanceTurn(state, getNextActiveIndex(state, playerIdx, 2), now);
      break;
    }

    case 'REVERSE': {
      state.direction = state.direction === 1 ? -1 : 1;
      events.push(
        makeEvent(
          {
            type: 'REVERSE',
            playerId: player.id,
            message: `${player.displayName} reversed play direction!`,
          },
          now
        )
      );
      if (activeCount === 2) {
        // In 2-player, Reverse acts like Skip
        advanceTurn(state, playerIdx, now);
      } else {
        advanceTurn(state, getNextActiveIndex(state, playerIdx, 1), now);
      }
      break;
    }

    case 'SKIP_EVERYONE': {
      events.push(
        makeEvent(
          {
            type: 'SKIP_EVERYONE',
            playerId: player.id,
            message: `${player.displayName} skipped EVERYONE and goes again!`,
          },
          now
        )
      );
      advanceTurn(state, playerIdx, now);
      break;
    }

    default: {
      advanceTurn(state, getNextActiveIndex(state, playerIdx, 1), now);
      break;
    }
  }

  state.seq++;
  return { ok: true, state, events };
}

export function applyDraw(
  inputState: GameState,
  playerId: string,
  now: number = Date.now(),
  rng: () => number = Math.random
): EngineResult {
  if (inputState.status !== 'ACTIVE') {
    return { ok: false, error: 'Game is already finished' };
  }
  if (inputState.pendingAction.type !== 'NONE') {
    return { ok: false, error: 'Waiting for Color Roulette selection' };
  }

  const state = cloneState(inputState);
  const playerIdx = state.currentTurnIndex;
  const player = state.players[playerIdx];
  if (!player || player.id !== playerId || player.eliminated) {
    return { ok: false, error: 'It is not your turn' };
  }

  const events: GameEvent[] = [];

  // Absorb pending draw stack
  if (state.pendingDraw > 0) {
    const stackTotal = state.pendingDraw;
    const attackerId = state.lastStackAttackerId;
    const drawn = drawMany(state, stackTotal, rng);
    player.hand.push(...drawn);
    player.unoCalled = false;
    player.unoGraceUntil = null;
    player.hasDrawnThisTurn = false;
    player.lastDrawnCardId = null;

    state.pendingDraw = 0;
    state.pendingDrawMinValue = 0;
    state.lastStackAttackerId = null;

    events.push(
      makeEvent(
        {
          type: 'DRAW_CARDS',
          playerId: player.id,
          amount: drawn.length,
          message: `${player.displayName} drew ${drawn.length} cards from the stack!`,
        },
        now
      )
    );

    const knockedOut = checkAndEliminateMercy(state, player, attackerId, events, now, rng);
    if (!knockedOut) {
      player.stats.biggestStackSurvived = Math.max(
        player.stats.biggestStackSurvived,
        stackTotal
      );
    }

    if (!checkLastStanding(state, events, now)) {
      advanceTurn(state, getNextActiveIndex(state, playerIdx, 1), now);
    }

    state.seq++;
    return { ok: true, state, events };
  }

  if (player.hasDrawnThisTurn) {
    return { ok: false, error: 'You already drew this turn' };
  }

  // Voluntary draw resets pre-called UNO
  player.unoCalled = false;
  player.unoGraceUntil = null;

  const topCard = getTopCard(state);

  if (state.settings.drawUntilPlayable) {
    let drawnCount = 0;
    let lastCard: Card | null = null;
    while (drawnCount < 60) {
      const card = drawOneFromPile(state, rng);
      if (!card) break;
      player.hand.push(card);
      drawnCount++;
      lastCard = card;

      if (player.hand.length >= state.settings.mercyThreshold) {
        events.push(
          makeEvent(
            {
              type: 'DRAW_CARDS',
              playerId: player.id,
              amount: drawnCount,
              message: `${player.displayName} drew ${drawnCount} card${drawnCount === 1 ? '' : 's'}`,
            },
            now
          )
        );
        checkAndEliminateMercy(state, player, null, events, now, rng);
        if (!checkLastStanding(state, events, now)) {
          advanceTurn(state, getNextActiveIndex(state, playerIdx, 1), now);
        }
        state.seq++;
        return { ok: true, state, events };
      }

      if (isCardPlayableAgainst(card, topCard, state.activeColor)) {
        break;
      }
    }

    events.push(
      makeEvent(
        {
          type: 'DRAW_CARDS',
          playerId: player.id,
          amount: drawnCount,
          message: `${player.displayName} drew ${drawnCount} card${drawnCount === 1 ? '' : 's'}`,
        },
        now
      )
    );

    if (lastCard && isCardPlayableAgainst(lastCard, topCard, state.activeColor)) {
      player.hasDrawnThisTurn = true;
      player.lastDrawnCardId = lastCard.id;
    } else {
      advanceTurn(state, getNextActiveIndex(state, playerIdx, 1), now);
    }

    state.seq++;
    return { ok: true, state, events };
  }

  // Standard draw-1 mode
  const drawn = drawOneFromPile(state, rng);
  if (!drawn) {
    advanceTurn(state, getNextActiveIndex(state, playerIdx, 1), now);
    state.seq++;
    return { ok: true, state, events };
  }

  player.hand.push(drawn);
  events.push(
    makeEvent(
      {
        type: 'DRAW_CARDS',
        playerId: player.id,
        amount: 1,
        message: `${player.displayName} drew a card`,
      },
      now
    )
  );

  const knockedOut = checkAndEliminateMercy(state, player, null, events, now, rng);
  if (knockedOut) {
    if (!checkLastStanding(state, events, now)) {
      advanceTurn(state, getNextActiveIndex(state, playerIdx, 1), now);
    }
    state.seq++;
    return { ok: true, state, events };
  }

  if (isCardPlayableAgainst(drawn, topCard, state.activeColor)) {
    player.hasDrawnThisTurn = true;
    player.lastDrawnCardId = drawn.id;
  } else {
    advanceTurn(state, getNextActiveIndex(state, playerIdx, 1), now);
  }

  state.seq++;
  return { ok: true, state, events };
}

export function applyPass(
  inputState: GameState,
  playerId: string,
  now: number = Date.now()
): EngineResult {
  if (inputState.status !== 'ACTIVE') {
    return { ok: false, error: 'Game is already finished' };
  }
  if (inputState.pendingAction.type !== 'NONE') {
    return { ok: false, error: 'Waiting for Color Roulette selection' };
  }

  const state = cloneState(inputState);
  const playerIdx = state.currentTurnIndex;
  const player = state.players[playerIdx];
  if (!player || player.id !== playerId || player.eliminated) {
    return { ok: false, error: 'It is not your turn' };
  }
  if (state.pendingDraw > 0) {
    return { ok: false, error: 'You must stack or draw the penalty cards' };
  }
  if (!player.hasDrawnThisTurn) {
    return { ok: false, error: 'Draw a card before passing' };
  }

  clearTurnFlags(player);
  const events: GameEvent[] = [
    makeEvent(
      {
        type: 'PASSED',
        playerId: player.id,
        message: `${player.displayName} passed`,
      },
      now
    ),
  ];

  advanceTurn(state, getNextActiveIndex(state, playerIdx, 1), now);
  state.seq++;
  return { ok: true, state, events };
}

export function applyRouletteColor(
  inputState: GameState,
  playerId: string,
  color: BaseColor,
  now: number = Date.now(),
  rng: () => number = Math.random
): EngineResult {
  if (inputState.status !== 'ACTIVE') {
    return { ok: false, error: 'Game is already finished' };
  }
  if (inputState.pendingAction.type !== 'ROULETTE_COLOR') {
    return { ok: false, error: 'No Color Roulette is active' };
  }
  if (inputState.pendingAction.targetPlayerId !== playerId) {
    return { ok: false, error: 'You are not the target of Color Roulette' };
  }

  const state = cloneState(inputState);
  const targetIdx = state.players.findIndex((p) => p.id === playerId);
  const target = state.players[targetIdx];
  const sourceId =
    inputState.pendingAction.type === 'ROULETTE_COLOR'
      ? inputState.pendingAction.sourcePlayerId
      : null;

  state.activeColor = color;
  state.pendingAction = { type: 'NONE' };

  const drawnCards: Card[] = [];
  let matched = false;
  while (true) {
    const card = drawOneFromPile(state, rng);
    if (!card) break;
    drawnCards.push(card);
    target.hand.push(card);
    // Only exact matching colored cards stop roulette (Wilds do NOT count)
    if (card.color === color) {
      matched = true;
      break;
    }
  }

  target.unoCalled = false;
  target.unoGraceUntil = null;
  target.hasDrawnThisTurn = false;
  target.lastDrawnCardId = null;

  const events: GameEvent[] = [
    makeEvent(
      {
        type: 'ROULETTE_RESOLVED',
        playerId: target.id,
        color,
        amount: drawnCards.length,
        message: matched
          ? `${target.displayName} called ${color} and drew ${drawnCards.length} card${drawnCards.length === 1 ? '' : 's'}!`
          : `${target.displayName} called ${color}, exhausted the deck after ${drawnCards.length} card${drawnCards.length === 1 ? '' : 's'}!`,
      },
      now
    ),
  ];

  checkAndEliminateMercy(state, target, sourceId, events, now, rng);

  if (!checkLastStanding(state, events, now)) {
    // Target's turn is skipped after resolving roulette
    advanceTurn(state, getNextActiveIndex(state, targetIdx, 1), now);
  }

  state.seq++;
  return { ok: true, state, events };
}

export function applyCallUno(
  inputState: GameState,
  playerId: string,
  now: number = Date.now()
): EngineResult {
  if (inputState.status !== 'ACTIVE') {
    return { ok: false, error: 'Game is already finished' };
  }

  const state = cloneState(inputState);
  const player = state.players.find((p) => p.id === playerId && !p.eliminated);
  if (!player) {
    return { ok: false, error: 'Player not found' };
  }

  const isMyTurn = state.players[state.currentTurnIndex]?.id === playerId;
  const canCall =
    player.hand.length === 1 || (isMyTurn && player.hand.length === 2);

  if (!canCall) {
    return { ok: false, error: 'You can only call UNO with 1 card (or 2 on your turn)' };
  }
  if (player.unoCalled) {
    return { ok: false, error: 'You already called UNO' };
  }

  player.unoCalled = true;
  player.unoGraceUntil = null;
  player.stats.unoCalls += 1;
  state.seq++;

  return {
    ok: true,
    state,
    events: [
      makeEvent(
        {
          type: 'UNO_CALLED',
          playerId: player.id,
          message: `${player.displayName} shouted UNO!`,
        },
        now
      ),
    ],
  };
}

export function applyCatchUno(
  inputState: GameState,
  catcherId: string,
  targetId: string,
  now: number = Date.now(),
  rng: () => number = Math.random
): EngineResult {
  if (inputState.status !== 'ACTIVE') {
    return { ok: false, error: 'Game is already finished' };
  }
  if (catcherId === targetId) {
    return { ok: false, error: 'You cannot catch yourself' };
  }

  const state = cloneState(inputState);
  const catcher = state.players.find((p) => p.id === catcherId && !p.eliminated);
  const target = state.players.find((p) => p.id === targetId && !p.eliminated);
  if (!catcher || !target) {
    return { ok: false, error: 'Player not found' };
  }
  if (target.hand.length !== 1 || target.unoCalled) {
    return { ok: false, error: 'That player is not vulnerable to Catch UNO' };
  }
  if (target.unoGraceUntil !== null && now < target.unoGraceUntil) {
    return { ok: false, error: 'Grace window is still active' };
  }

  const drawn = drawMany(state, 2, rng);
  target.hand.push(...drawn);
  target.unoCalled = false;
  target.unoGraceUntil = null;
  catcher.stats.unoCaught += 1;

  const events: GameEvent[] = [
    makeEvent(
      {
        type: 'UNO_CAUGHT',
        playerId: catcher.id,
        targetPlayerId: target.id,
        amount: drawn.length,
        message: `${catcher.displayName} caught ${target.displayName}! +${drawn.length} penalty cards!`,
      },
      now
    ),
  ];

  checkAndEliminateMercy(state, target, catcher.id, events, now, rng);
  checkLastStanding(state, events, now);

  state.seq++;
  return { ok: true, state, events };
}

export function toPlayerView(
  state: GameState,
  viewerId: string,
  now: number = Date.now(),
  meta?: { connectedMap?: Map<string, boolean>; botTakeoverSet?: Set<string> }
): PlayerView {
  const viewer = state.players.find((p) => p.id === viewerId);
  const myHand = viewer ? [...viewer.hand] : [];
  const playableCardIds = viewer ? getPlayableCardIds(state, viewerId) : [];
  const currentPlayer = state.players[state.currentTurnIndex];
  const isViewerTurn = Boolean(
    state.status === 'ACTIVE' &&
      currentPlayer &&
      currentPlayer.id === viewerId &&
      !currentPlayer.eliminated
  );

  const players: PublicPlayerView[] = state.players.map((p) => {
    const unoGraceActive = Boolean(
      !p.eliminated &&
        p.hand.length === 1 &&
        !p.unoCalled &&
        p.unoGraceUntil !== null &&
        now < p.unoGraceUntil
    );
    const unoVulnerable = Boolean(
      !p.eliminated &&
        p.hand.length === 1 &&
        !p.unoCalled &&
        (p.unoGraceUntil === null || now >= p.unoGraceUntil)
    );
    return {
      id: p.id,
      displayName: p.displayName,
      username: p.username,
      avatarId: p.avatarId,
      avatarColor: p.avatarColor,
      isBot: p.isBot,
      cardCount: p.hand.length,
      eliminated: p.eliminated,
      unoCalled: p.unoCalled,
      unoVulnerable,
      unoGraceActive,
      hasDrawnThisTurn: p.hasDrawnThisTurn,
      connected: meta?.connectedMap?.get(p.id) ?? true,
      botTakeover: meta?.botTakeoverSet?.has(p.id) ?? false,
      stats: { ...p.stats },
    };
  });

  const canDraw = Boolean(
    isViewerTurn &&
      state.pendingAction.type === 'NONE' &&
      (state.pendingDraw > 0 || !viewer?.hasDrawnThisTurn)
  );
  const canPass = Boolean(
    isViewerTurn &&
      state.pendingAction.type === 'NONE' &&
      state.pendingDraw === 0 &&
      viewer?.hasDrawnThisTurn
  );
  const canCallUno = Boolean(
    state.status === 'ACTIVE' &&
      viewer &&
      !viewer.eliminated &&
      !viewer.unoCalled &&
      (viewer.hand.length === 1 || (isViewerTurn && viewer.hand.length === 2))
  );

  return {
    id: state.id,
    roomCode: state.roomCode,
    status: state.status,
    settings: { ...state.settings },
    viewerId,
    myHand,
    playableCardIds,
    players,
    topCard: getTopCard(state),
    drawPileCount: state.drawPile.length,
    discardPileCount: state.discardPile.length,
    activeColor: state.activeColor,
    direction: state.direction,
    currentTurnPlayerId: currentPlayer?.id ?? '',
    pendingDraw: state.pendingDraw,
    pendingDrawMinValue: state.pendingDrawMinValue,
    pendingAction: { ...state.pendingAction },
    turnExpiresAt: state.turnExpiresAt,
    startedAt: state.startedAt,
    endedAt: state.endedAt,
    winnerId: state.winnerId,
    winReason: state.winReason,
    canDraw,
    canPass,
    canCallUno,
    hasDrawnThisTurn: viewer?.hasDrawnThisTurn ?? false,
    lastDrawnCardId: viewer?.lastDrawnCardId ?? null,
    seq: state.seq,
  };
}
