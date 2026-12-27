import { describe, expect, it } from 'vitest';
import {
  BASE_COLORS,
  createNoMercyDeck,
  isStandardRules,
  pickStartingDiscard,
} from './deck.js';
import { DEFAULT_GAME_SETTINGS } from './types.js';

describe('createNoMercyDeck', () => {
  it('builds a 168-card deck with unique IDs', () => {
    const deck = createNoMercyDeck();
    expect(deck).toHaveLength(168);
    expect(new Set(deck.map((c) => c.id)).size).toBe(168);
  });

  it('includes all required No Mercy card kinds', () => {
    const deck = createNoMercyDeck();
    const count = (kind: string) => deck.filter((c) => c.kind === kind).length;

    expect(count('NUMBER')).toBe(76);
    expect(count('SKIP')).toBe(12);
    expect(count('REVERSE')).toBe(12);
    expect(count('DRAW_2')).toBe(16);
    expect(count('DRAW_4')).toBe(8);
    expect(count('SKIP_EVERYONE')).toBe(8);
    expect(count('DISCARD_ALL')).toBe(12);
    expect(count('WILD_REVERSE_DRAW_4')).toBe(8);
    expect(count('WILD_DRAW_6')).toBe(4);
    expect(count('WILD_DRAW_10')).toBe(4);
    expect(count('WILD_COLOR_ROULETTE')).toBe(8);

    for (const color of BASE_COLORS) {
      expect(deck.filter((c) => c.color === color)).toHaveLength(36);
    }
  });
});

describe('pickStartingDiscard', () => {
  it('always selects a number card between 1 and 9 and preserves deck size', () => {
    const deck = createNoMercyDeck();
    const { card, drawPile } = pickStartingDiscard(deck);

    expect(card.kind).toBe('NUMBER');
    expect(card.value).toBeGreaterThanOrEqual(1);
    expect(card.value).toBeLessThanOrEqual(9);
    expect(card.color).not.toBe('WILD');
    expect(drawPile).toHaveLength(167);
  });
});

describe('isStandardRules', () => {
  it('returns true only for default standard rules', () => {
    expect(isStandardRules(DEFAULT_GAME_SETTINGS)).toBe(true);
    expect(isStandardRules({ ...DEFAULT_GAME_SETTINGS, stacking: false })).toBe(false);
    expect(isStandardRules({ ...DEFAULT_GAME_SETTINGS, sevenZero: false })).toBe(false);
    expect(isStandardRules({ ...DEFAULT_GAME_SETTINGS, mercyThreshold: 20 })).toBe(false);
    expect(isStandardRules({ ...DEFAULT_GAME_SETTINGS, drawUntilPlayable: true })).toBe(true);
  });
});
