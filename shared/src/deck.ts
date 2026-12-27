import type { BaseColor, Card, GameSettings } from './types.js';

export const BASE_COLORS: BaseColor[] = ['RED', 'YELLOW', 'GREEN', 'BLUE'];

export function shuffle<T>(items: T[], rng: () => number = Math.random): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Creates the 168-card UNO Show 'em No Mercy inspired deck:
 * - Per color (x4 = 144 cards):
 *   1x 0, 2x 1-9 (18), 3x Skip, 3x Reverse, 4x Draw 2,
 *   2x Draw 4, 2x Skip Everyone, 3x Discard All = 36 cards/color
 * - Wild cards (24 cards):
 *   8x Wild Reverse Draw 4, 4x Wild Draw 6, 4x Wild Draw 10, 8x Wild Color Roulette
 */
export function createNoMercyDeck(rng: () => number = Math.random): Card[] {
  const cards: Card[] = [];
  let seq = 0;
  const nextId = (prefix: string) => `c_${prefix}_${++seq}`;

  for (const color of BASE_COLORS) {
    // 0 (1x)
    cards.push({ id: nextId(`${color}_0`), color, kind: 'NUMBER', value: 0 });

    // 1-9 (2x each)
    for (let v = 1; v <= 9; v++) {
      for (let i = 0; i < 2; i++) {
        cards.push({ id: nextId(`${color}_${v}`), color, kind: 'NUMBER', value: v });
      }
    }

    // Colored action cards
    for (let i = 0; i < 3; i++) {
      cards.push({ id: nextId(`${color}_SKIP`), color, kind: 'SKIP' });
    }
    for (let i = 0; i < 3; i++) {
      cards.push({ id: nextId(`${color}_REV`), color, kind: 'REVERSE' });
    }
    for (let i = 0; i < 4; i++) {
      cards.push({ id: nextId(`${color}_D2`), color, kind: 'DRAW_2', drawAmount: 2 });
    }
    for (let i = 0; i < 2; i++) {
      cards.push({ id: nextId(`${color}_D4`), color, kind: 'DRAW_4', drawAmount: 4 });
    }
    for (let i = 0; i < 2; i++) {
      cards.push({ id: nextId(`${color}_SE`), color, kind: 'SKIP_EVERYONE' });
    }
    for (let i = 0; i < 3; i++) {
      cards.push({ id: nextId(`${color}_DA`), color, kind: 'DISCARD_ALL' });
    }
  }

  // Wild cards (24 total)
  for (let i = 0; i < 8; i++) {
    cards.push({
      id: nextId('WRD4'),
      color: 'WILD',
      kind: 'WILD_REVERSE_DRAW_4',
      drawAmount: 4,
    });
  }
  for (let i = 0; i < 4; i++) {
    cards.push({
      id: nextId('WD6'),
      color: 'WILD',
      kind: 'WILD_DRAW_6',
      drawAmount: 6,
    });
  }
  for (let i = 0; i < 4; i++) {
    cards.push({
      id: nextId('WD10'),
      color: 'WILD',
      kind: 'WILD_DRAW_10',
      drawAmount: 10,
    });
  }
  for (let i = 0; i < 8; i++) {
    cards.push({
      id: nextId('WCR'),
      color: 'WILD',
      kind: 'WILD_COLOR_ROULETTE',
    });
  }

  return shuffle(cards, rng);
}

/**
 * Picks a safe starting discard card: must be a colored number 1-9
 * (never Wild, Action, or 0) to avoid unfair turn-1 penalties or forced swaps.
 */
export function pickStartingDiscard(
  drawPile: Card[],
  rng: () => number = Math.random
): { card: Card; drawPile: Card[] } {
  const pool = [...drawPile];
  const skipped: Card[] = [];

  while (pool.length > 0) {
    const candidate = pool.pop()!;
    if (candidate.kind === 'NUMBER' && candidate.value !== undefined && candidate.value >= 1 && candidate.value <= 9) {
      const remaining = shuffle([...skipped, ...pool], rng);
      return { card: candidate, drawPile: remaining };
    }
    skipped.push(candidate);
  }

  throw new Error('Deck does not contain a valid starting number card (1-9)');
}

export function isStandardRules(settings: GameSettings): boolean {
  return (
    settings.stacking === true &&
    settings.sevenZero === true &&
    settings.mercyThreshold === 25
  );
}

export function isWildCard(card: Card): boolean {
  return card.color === 'WILD';
}

export function isDrawCard(card: Card): boolean {
  return typeof card.drawAmount === 'number' && card.drawAmount > 0;
}

export function getCardLabel(card: Card): string {
  switch (card.kind) {
    case 'NUMBER':
      return String(card.value ?? 0);
    case 'SKIP':
      return 'Skip';
    case 'REVERSE':
      return 'Reverse';
    case 'DRAW_2':
      return '+2';
    case 'DRAW_4':
      return '+4';
    case 'SKIP_EVERYONE':
      return 'Skip All';
    case 'DISCARD_ALL':
      return 'Discard All';
    case 'WILD_REVERSE_DRAW_4':
      return 'Rev +4';
    case 'WILD_DRAW_6':
      return '+6';
    case 'WILD_DRAW_10':
      return '+10';
    case 'WILD_COLOR_ROULETTE':
      return 'Roulette';
  }
}
