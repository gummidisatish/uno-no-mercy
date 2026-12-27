import { describe, expect, it } from 'vitest';
import { chooseBotAction } from './bot.js';
import { createGame } from './engine.js';

describe('chooseBotAction', () => {
  it('picks a valid roulette color when targeted', () => {
    const state = createGame({
      id: 'g1',
      roomCode: 'BOTTST',
      players: [
        { id: 'p1', username: 'a', displayName: 'A', avatarId: '1', avatarColor: '#fff', isBot: true },
        { id: 'p2', username: 'b', displayName: 'B', avatarId: '2', avatarColor: '#fff', isBot: false },
      ],
    });
    state.players[0].hand = [
      { id: 'g1', color: 'GREEN', kind: 'NUMBER', value: 1 },
      { id: 'g2', color: 'GREEN', kind: 'NUMBER', value: 2 },
      { id: 'r1', color: 'RED', kind: 'NUMBER', value: 3 },
    ];
    state.pendingAction = {
      type: 'ROULETTE_COLOR',
      targetPlayerId: 'p1',
      sourcePlayerId: 'p2',
    };

    const action = chooseBotAction(state, 'p1', 'RUTHLESS');
    expect(action).toEqual({ type: 'ROULETTE_COLOR', color: 'GREEN' });
  });

  it('calls UNO when about to play down to 1 card on Ruthless', () => {
    const state = createGame({
      id: 'g1',
      roomCode: 'BOTTST',
      players: [
        { id: 'p1', username: 'a', displayName: 'A', avatarId: '1', avatarColor: '#fff', isBot: true },
        { id: 'p2', username: 'b', displayName: 'B', avatarId: '2', avatarColor: '#fff', isBot: false },
      ],
    });
    state.discardPile = [{ id: 'top', color: 'RED', kind: 'NUMBER', value: 5 }];
    state.activeColor = 'RED';
    state.players[0].hand = [
      { id: 'r1', color: 'RED', kind: 'NUMBER', value: 1 },
      { id: 'b2', color: 'BLUE', kind: 'NUMBER', value: 2 },
    ];

    const action = chooseBotAction(state, 'p1', 'RUTHLESS');
    expect(action).toEqual({ type: 'CALL_UNO' });
  });
});
