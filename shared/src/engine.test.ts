import { describe, expect, it } from 'vitest';
import {
  applyCallUno,
  applyCatchUno,
  applyDraw,
  applyPass,
  applyPlayCard,
  applyRouletteColor,
  createGame,
  getPlayableCardIds,
  toPlayerView,
} from './engine.js';
import type { Card, GameState } from './types.js';
import { UNO_GRACE_MS } from './types.js';

function makePlayers(count = 3) {
  return Array.from({ length: count }, (_, i) => ({
    id: `p${i + 1}`,
    username: `player${i + 1}`,
    displayName: `Player ${i + 1}`,
    avatarId: 'flame',
    avatarColor: '#ef4444',
    isBot: false,
  }));
}

function makeBaseState(playerCount = 3): GameState {
  const state = createGame({
    id: 'g1',
    roomCode: 'ABCDEF',
    players: makePlayers(playerCount),
    now: 1000,
    rng: () => 0.2,
  });
  state.discardPile = [{ id: 'top', color: 'RED', kind: 'NUMBER', value: 5 }];
  state.activeColor = 'RED';
  state.currentTurnIndex = 0;
  return state;
}

describe('No Mercy Game Engine', () => {
  it('enforces stacking rules (+2 -> +4 -> +10 allowed, +6 -> +4 blocked)', () => {
    const state = makeBaseState(3);
    const d2: Card = { id: 'd2', color: 'RED', kind: 'DRAW_2', drawAmount: 2 };
    const d4: Card = { id: 'd4', color: 'BLUE', kind: 'DRAW_4', drawAmount: 4 };
    const wd6: Card = { id: 'wd6', color: 'WILD', kind: 'WILD_DRAW_6', drawAmount: 6 };
    const wd10: Card = { id: 'wd10', color: 'WILD', kind: 'WILD_DRAW_10', drawAmount: 10 };
    const r3: Card = { id: 'r3', color: 'RED', kind: 'NUMBER', value: 3 };

    state.players[0].hand = [d2, r3];
    state.players[1].hand = [d4, r3];
    state.players[2].hand = [wd6, r3];

    let res = applyPlayCard(state, 'p1', 'd2', {}, 1100);
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.state.pendingDraw).toBe(2);
    expect(getPlayableCardIds(res.state, 'p2')).toEqual(['d4']);

    res = applyPlayCard(res.state, 'p2', 'd4', {}, 1200);
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.state.pendingDraw).toBe(6);

    res = applyPlayCard(res.state, 'p3', 'wd6', { chosenColor: 'GREEN' }, 1300);
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.state.pendingDraw).toBe(12);
    expect(res.state.pendingDrawMinValue).toBe(6);

    // Give p1 a +4 and +10: only +10 should be playable
    res.state.players[0].hand = [
      { id: 'd4_low', color: 'GREEN', kind: 'DRAW_4', drawAmount: 4 },
      wd10,
    ];
    expect(getPlayableCardIds(res.state, 'p1')).toEqual(['wd10']);
  });

  it('triggers Mercy KO immediately when absorbing a stack puts hand >= 25', () => {
    const state = makeBaseState(3);
    state.pendingDraw = 10;
    state.pendingDrawMinValue = 10;
    state.lastStackAttackerId = 'p3';
    state.players[0].hand = Array.from({ length: 16 }, (_, i) => ({
      id: `h_${i}`,
      color: 'BLUE' as const,
      kind: 'NUMBER' as const,
      value: (i % 9) + 1,
    }));

    const res = applyDraw(state, 'p1', 2000);
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.state.players[0].eliminated).toBe(true);
    expect(res.state.players[0].eliminatedBy).toBe('p3');
    expect(res.state.players[2].stats.knockoutsCaused).toBe(1);
    expect(res.events.some((e) => e.type === 'MERCY_KO')).toBe(true);
  });

  it('handles Wild Reverse Draw 4 in 2-player game', () => {
    const state = makeBaseState(2);
    const wrd4: Card = {
      id: 'wrd4',
      color: 'WILD',
      kind: 'WILD_REVERSE_DRAW_4',
      drawAmount: 4,
    };
    state.players[0].hand = [wrd4, { id: 'x', color: 'RED', kind: 'NUMBER', value: 1 }];
    const res = applyPlayCard(state, 'p1', 'wrd4', { chosenColor: 'YELLOW' }, 1500);
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.state.direction).toBe(-1);
    expect(res.state.activeColor).toBe('YELLOW');
    expect(res.state.pendingDraw).toBe(4);
    expect(res.state.currentTurnIndex).toBe(1);
  });

  it('handles DISCARD_ALL dumping all matching color cards and winning if empty', () => {
    const state = makeBaseState(3);
    state.players[0].hand = [
      { id: 'da', color: 'RED', kind: 'DISCARD_ALL' },
      { id: 'r1', color: 'RED', kind: 'NUMBER', value: 1 },
      { id: 'r2', color: 'RED', kind: 'NUMBER', value: 2 },
    ];
    const res = applyPlayCard(state, 'p1', 'da', {}, 1500);
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.state.status).toBe('FINISHED');
    expect(res.state.winnerId).toBe('p1');
    expect(res.state.winReason).toBe('EMPTY_HAND');
    expect(res.state.discardPile[res.state.discardPile.length - 1].id).toBe('da');
  });

  it('handles SKIP_EVERYONE keeping the turn on the same player', () => {
    const state = makeBaseState(3);
    state.players[0].hand = [
      { id: 'se', color: 'RED', kind: 'SKIP_EVERYONE' },
      { id: 'r1', color: 'RED', kind: 'NUMBER', value: 1 },
    ];
    const res = applyPlayCard(state, 'p1', 'se', {}, 1500);
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.state.currentTurnIndex).toBe(0);
  });

  it('handles 7-swap as final card: recipient gets 0 cards and wins immediately', () => {
    const state = makeBaseState(3);
    state.players[0].hand = [{ id: 's7', color: 'RED', kind: 'NUMBER', value: 7 }];
    state.players[1].hand = [{ id: 'b2', color: 'BLUE', kind: 'NUMBER', value: 2 }];
    const res = applyPlayCard(state, 'p1', 's7', { targetPlayerId: 'p2' }, 1500);
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.state.status).toBe('FINISHED');
    expect(res.state.winnerId).toBe('p2');
    expect(res.state.winReason).toBe('EMPTY_HAND');
  });

  it('handles 0-rotate executing hand rotation and resetting UNO grace for 1-card recipients', () => {
    const state = makeBaseState(3);
    state.players[0].hand = [
      { id: 'z0', color: 'RED', kind: 'NUMBER', value: 0 },
      { id: 'a1', color: 'BLUE', kind: 'NUMBER', value: 1 },
    ];
    state.players[1].hand = [
      { id: 'b1', color: 'GREEN', kind: 'NUMBER', value: 2 },
      { id: 'b2', color: 'GREEN', kind: 'NUMBER', value: 3 },
    ];
    state.players[2].hand = [{ id: 'c1', color: 'YELLOW', kind: 'NUMBER', value: 4 }];
    state.players[2].unoCalled = true;

    const res = applyPlayCard(state, 'p1', 'z0', {}, 5000);
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    // Direction +1: p0->p1, p1->p2, p2->p0
    expect(res.state.players[0].hand.map((c) => c.id)).toEqual(['c1']);
    expect(res.state.players[0].unoCalled).toBe(false);
    expect(res.state.players[0].unoGraceUntil).toBe(5000 + UNO_GRACE_MS);
    expect(res.state.players[1].hand.map((c) => c.id)).toEqual(['a1']);
    expect(res.state.players[2].hand.map((c) => c.id)).toEqual(['b1', 'b2']);
  });

  it('enforces Wild Color Roulette where Wilds do not stop drawing', () => {
    const state = makeBaseState(3);
    state.players[0].hand = [
      { id: 'wcr', color: 'WILD', kind: 'WILD_COLOR_ROULETTE' },
      { id: 'r1', color: 'RED', kind: 'NUMBER', value: 1 },
    ];
    state.players[1].hand = [{ id: 'p2c', color: 'BLUE', kind: 'NUMBER', value: 2 }];
    // Top of draw pile is popped from end
    state.drawPile = [
      { id: 'stop', color: 'GREEN', kind: 'NUMBER', value: 4 },
      { id: 'wild_skip', color: 'WILD', kind: 'WILD_DRAW_6', drawAmount: 6 },
      { id: 'miss', color: 'RED', kind: 'NUMBER', value: 9 },
    ];

    const req = applyPlayCard(state, 'p1', 'wcr', {}, 2000);
    expect(req.ok).toBe(true);
    if (!req.ok) return;
    expect(req.state.pendingAction).toEqual({
      type: 'ROULETTE_COLOR',
      targetPlayerId: 'p2',
      sourcePlayerId: 'p1',
    });

    const resolved = applyRouletteColor(req.state, 'p2', 'GREEN', 2500);
    expect(resolved.ok).toBe(true);
    if (!resolved.ok) return;
    expect(resolved.state.players[1].hand).toHaveLength(4);
    expect(resolved.state.activeColor).toBe('GREEN');
    expect(resolved.state.currentTurnIndex).toBe(2); // skipped p2
  });

  it('enforces 3s UNO grace window and resets pre-call on draw', () => {
    const state = makeBaseState(3);
    state.players[0].hand = [
      { id: 'r1', color: 'RED', kind: 'NUMBER', value: 1 },
      { id: 'r2', color: 'BLUE', kind: 'NUMBER', value: 2 },
    ];

    const played = applyPlayCard(state, 'p1', 'r1', {}, 10000);
    expect(played.ok).toBe(true);
    if (!played.ok) return;

    // Blocked during grace window
    const tooEarly = applyCatchUno(played.state, 'p2', 'p1', 12000);
    expect(tooEarly.ok).toBe(false);

    // Allowed after 3s
    const caught = applyCatchUno(played.state, 'p2', 'p1', 13001);
    expect(caught.ok).toBe(true);
    if (!caught.ok) return;
    expect(caught.state.players[0].hand).toHaveLength(3);
    expect(caught.state.players[1].stats.unoCaught).toBe(1);

    // Pre-call UNO then draw resets it
    const state2 = makeBaseState(3);
    state2.players[0].hand = [
      { id: 'b1', color: 'BLUE', kind: 'NUMBER', value: 1 },
      { id: 'b2', color: 'BLUE', kind: 'NUMBER', value: 2 },
    ];
    state2.drawPile = [{ id: 'g1', color: 'GREEN', kind: 'NUMBER', value: 9 }];
    const preCalled = applyCallUno(state2, 'p1', 1000);
    expect(preCalled.ok).toBe(true);
    if (!preCalled.ok) return;
    const drew = applyDraw(preCalled.state, 'p1', 1200);
    expect(drew.ok).toBe(true);
    if (!drew.ok) return;
    expect(drew.state.players[0].unoCalled).toBe(false);
  });

  it('allows drawing 1 card and passing when drawn card is playable', () => {
    const state = makeBaseState(3);
    state.drawPile = [{ id: 'playable', color: 'RED', kind: 'NUMBER', value: 9 }];
    state.players[0].hand = [{ id: 'miss', color: 'BLUE', kind: 'NUMBER', value: 1 }];

    const drew = applyDraw(state, 'p1', 1000);
    expect(drew.ok).toBe(true);
    if (!drew.ok) return;
    expect(drew.state.currentTurnIndex).toBe(0);
    expect(drew.state.players[0].hasDrawnThisTurn).toBe(true);

    const passed = applyPass(drew.state, 'p1', 1500);
    expect(passed.ok).toBe(true);
    if (!passed.ok) return;
    expect(passed.state.currentTurnIndex).toBe(1);
  });

  it('hides opponents hands and draw pile in toPlayerView', () => {
    const state = makeBaseState(3);
    const view = toPlayerView(state, 'p1', 1500);
    expect(view.myHand).toEqual(state.players[0].hand);
    expect((view.players[1] as unknown as { hand?: Card[] }).hand).toBeUndefined();
    expect((view as unknown as { drawPile?: Card[] }).drawPile).toBeUndefined();
    expect(view.players[1].cardCount).toBe(state.players[1].hand.length);
  });
});
