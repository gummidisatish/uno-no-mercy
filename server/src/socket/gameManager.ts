import {
  applyCallUno,
  applyCatchUno,
  applyDraw,
  applyPass,
  applyPlayCard,
  applyRouletteColor,
  chooseBotAction,
  createGame,
  isStandardRules,
  toPlayerView,
  type BaseColor,
  type GameEvent,
  type GameState,
  type LobbyState,
  type MatchOverParticipant,
  type MatchOverPayload,
} from '@uno/shared';
import type { Server } from 'socket.io';
import { recordCompletedMatch } from '../services/matchService.js';
import { lobbyManager } from './lobbyManager.js';
import { presence } from './presence.js';

const RECONNECT_GRACE_MS = 60_000;

interface ActiveGame {
  roomCode: string;
  isPublic: boolean;
  humanCount: number;
  state: GameState;
  turnTimer: NodeJS.Timeout | null;
  botTimer: NodeJS.Timeout | null;
  graceTimers: Map<string, NodeJS.Timeout>;
  connectedMap: Map<string, boolean>;
  botTakeoverSet: Set<string>;
  forfeitedSet: Set<string>;
  unoUnlockTimer: NodeJS.Timeout | null;
}

class GameManager {
  private io: Server | null = null;
  private games = new Map<string, ActiveGame>();

  attach(io: Server): void {
    this.io = io;
  }

  getGame(roomCode: string): ActiveGame | undefined {
    return this.games.get(roomCode.toUpperCase());
  }

  startMatch(lobby: LobbyState): ActiveGame {
    const code = lobby.code.toUpperCase();
    const state = createGame({
      id: `match_${code}_${Date.now()}`,
      roomCode: code,
      players: lobby.seats.map((s) => ({
        id: s.userId,
        username: s.username,
        displayName: s.displayName,
        avatarId: s.avatarId,
        avatarColor: s.avatarColor,
        isBot: s.isBot,
      })),
      settings: lobby.settings,
      now: Date.now(),
    });

    const connectedMap = new Map<string, boolean>();
    for (const s of lobby.seats) {
      connectedMap.set(s.userId, s.isBot || presence.isOnline(s.userId));
    }

    const active: ActiveGame = {
      roomCode: code,
      isPublic: lobby.isPublic,
      humanCount: lobby.seats.filter((s) => !s.isBot).length,
      state,
      turnTimer: null,
      botTimer: null,
      graceTimers: new Map(),
      connectedMap,
      botTakeoverSet: new Set(),
      forfeitedSet: new Set(),
      unoUnlockTimer: null,
    };

    this.games.set(code, active);
    lobbyManager.markGameStarted(code);

    const startEvent: GameEvent = {
      id: `evt_start_${Date.now()}`,
      type: 'GAME_STARTED',
      message: 'Game started! Show NO MERCY!',
      timestamp: Date.now(),
    };

    this.broadcastState(active, [startEvent]);
    this.scheduleTimers(active);
    return active;
  }

  handleReconnect(roomCode: string, userId: string): boolean {
    const active = this.games.get(roomCode.toUpperCase());
    if (!active) return false;
    const player = active.state.players.find((p) => p.id === userId && !p.isBot);
    if (!player) return false;

    const grace = active.graceTimers.get(userId);
    if (grace) {
      clearTimeout(grace);
      active.graceTimers.delete(userId);
    }

    const wasBotTakeover = active.botTakeoverSet.has(userId);
    active.connectedMap.set(userId, true);
    active.botTakeoverSet.delete(userId);
    active.forfeitedSet.delete(userId);

    const events: GameEvent[] = wasBotTakeover
      ? [
          {
            id: `evt_reclaim_${Date.now()}`,
            type: 'SYSTEM',
            message: `${player.displayName} reclaimed their seat from the bot!`,
            playerId: userId,
            timestamp: Date.now(),
          },
        ]
      : [];

    this.broadcastState(active, events);
    this.scheduleTimers(active);
    return true;
  }

  handleDisconnect(roomCode: string, userId: string): void {
    const active = this.games.get(roomCode.toUpperCase());
    if (!active || active.state.status !== 'ACTIVE') return;
    const player = active.state.players.find((p) => p.id === userId && !p.isBot);
    if (!player || player.eliminated) return;

    active.connectedMap.set(userId, false);
    this.broadcastState(active, []);

    if (active.graceTimers.has(userId)) return;
    const timer = setTimeout(() => {
      active.graceTimers.delete(userId);
      if (active.state.status !== 'ACTIVE') return;
      active.botTakeoverSet.add(userId);
      active.forfeitedSet.add(userId);
      this.broadcastState(active, [
        {
          id: `evt_takeover_${Date.now()}`,
          type: 'SYSTEM',
          message: `Bot took over for ${player.displayName} (disconnected).`,
          playerId: userId,
          timestamp: Date.now(),
        },
      ]);
      this.scheduleTimers(active);
    }, RECONNECT_GRACE_MS);

    active.graceTimers.set(userId, timer);
  }

  handleLeaveMidGame(roomCode: string, userId: string): void {
    const active = this.games.get(roomCode.toUpperCase());
    if (!active || active.state.status !== 'ACTIVE') return;
    const player = active.state.players.find((p) => p.id === userId && !p.isBot);
    if (!player) return;

    const grace = active.graceTimers.get(userId);
    if (grace) {
      clearTimeout(grace);
      active.graceTimers.delete(userId);
    }
    active.connectedMap.set(userId, false);
    active.botTakeoverSet.add(userId);
    active.forfeitedSet.add(userId);

    this.broadcastState(active, [
      {
        id: `evt_left_${Date.now()}`,
        type: 'SYSTEM',
        message: `${player.displayName} left — bot is finishing their seat.`,
        playerId: userId,
        timestamp: Date.now(),
      },
    ]);
    this.scheduleTimers(active);
  }

  playCard(
    roomCode: string,
    userId: string,
    cardId: string,
    options: { chosenColor?: BaseColor; targetPlayerId?: string }
  ): void {
    const active = this.games.get(roomCode.toUpperCase());
    if (!active) return;
    const res = applyPlayCard(active.state, userId, cardId, options, Date.now());
    if (!res.ok) {
      presence.emitToUser(userId, 'game:error', { error: res.error });
      return;
    }
    this.commitState(active, res.state, res.events);
  }

  draw(roomCode: string, userId: string): void {
    const active = this.games.get(roomCode.toUpperCase());
    if (!active) return;
    const res = applyDraw(active.state, userId, Date.now());
    if (!res.ok) {
      presence.emitToUser(userId, 'game:error', { error: res.error });
      return;
    }
    this.commitState(active, res.state, res.events);
  }

  pass(roomCode: string, userId: string): void {
    const active = this.games.get(roomCode.toUpperCase());
    if (!active) return;
    const res = applyPass(active.state, userId, Date.now());
    if (!res.ok) {
      presence.emitToUser(userId, 'game:error', { error: res.error });
      return;
    }
    this.commitState(active, res.state, res.events);
  }

  selectRouletteColor(roomCode: string, userId: string, color: BaseColor): void {
    const active = this.games.get(roomCode.toUpperCase());
    if (!active) return;
    const res = applyRouletteColor(active.state, userId, color, Date.now());
    if (!res.ok) {
      presence.emitToUser(userId, 'game:error', { error: res.error });
      return;
    }
    this.commitState(active, res.state, res.events);
  }

  callUno(roomCode: string, userId: string): void {
    const active = this.games.get(roomCode.toUpperCase());
    if (!active) return;
    const res = applyCallUno(active.state, userId, Date.now());
    if (!res.ok) {
      presence.emitToUser(userId, 'game:error', { error: res.error });
      return;
    }
    this.commitState(active, res.state, res.events);
  }

  catchUno(roomCode: string, userId: string, targetPlayerId: string): void {
    const active = this.games.get(roomCode.toUpperCase());
    if (!active) return;
    const res = applyCatchUno(active.state, userId, targetPlayerId, Date.now());
    if (!res.ok) {
      presence.emitToUser(userId, 'game:error', { error: res.error });
      return;
    }
    this.commitState(active, res.state, res.events);
  }

  sendReaction(roomCode: string, userId: string, emoji: string): void {
    const active = this.games.get(roomCode.toUpperCase());
    if (!active || !this.io) return;
    const player = active.state.players.find((p) => p.id === userId);
    if (!player) return;
    const allowed = ['🔥', '😂', '😱', '💀', '👏', '😈', '😭', '🙏'];
    if (!allowed.includes(emoji)) return;

    this.io.to(`lobby:${active.roomCode}`).emit('game:event', {
      id: `evt_react_${Date.now()}`,
      type: 'REACTION',
      playerId: userId,
      emoji,
      message: `${player.displayName} reacted ${emoji}`,
      timestamp: Date.now(),
    } satisfies GameEvent);
  }

  private commitState(active: ActiveGame, nextState: GameState, events: GameEvent[]): void {
    active.state = nextState;
    this.broadcastState(active, events);

    if (nextState.status === 'FINISHED') {
      this.cleanupTimers(active);
      void this.finalizeMatch(active);
      return;
    }

    this.scheduleTimers(active);
  }

  private scheduleTimers(active: ActiveGame): void {
    if (active.turnTimer) {
      clearTimeout(active.turnTimer);
      active.turnTimer = null;
    }
    if (active.botTimer) {
      clearTimeout(active.botTimer);
      active.botTimer = null;
    }
    if (active.unoUnlockTimer) {
      clearTimeout(active.unoUnlockTimer);
      active.unoUnlockTimer = null;
    }

    if (active.state.status !== 'ACTIVE') return;

    // Schedule refresh when any player's 3s UNO grace window expires
    const now = Date.now();
    let soonestUnlock: number | null = null;
    for (const p of active.state.players) {
      if (!p.eliminated && p.hand.length === 1 && !p.unoCalled && p.unoGraceUntil && p.unoGraceUntil > now) {
        if (soonestUnlock === null || p.unoGraceUntil < soonestUnlock) {
          soonestUnlock = p.unoGraceUntil;
        }
      }
    }
    if (soonestUnlock !== null) {
      active.unoUnlockTimer = setTimeout(() => {
        active.unoUnlockTimer = null;
        if (active.state.status === 'ACTIVE') {
          this.broadcastState(active, []);
        }
      }, Math.max(50, soonestUnlock - now + 40));
    }

    // Determine who needs to act next
    const actingPlayerId =
      active.state.pendingAction.type === 'ROULETTE_COLOR'
        ? active.state.pendingAction.targetPlayerId
        : active.state.players[active.state.currentTurnIndex]?.id;

    const actingPlayer = active.state.players.find((p) => p.id === actingPlayerId);
    if (!actingPlayer) return;

    const isBotControlled =
      actingPlayer.isBot || active.botTakeoverSet.has(actingPlayer.id);

    if (isBotControlled) {
      const delay = 750 + Math.floor(Math.random() * 550);
      active.botTimer = setTimeout(() => {
        this.runBotStep(active, actingPlayer.id);
      }, delay);
      return;
    }

    // Human turn timer auto-action on expiry
    if (active.state.turnExpiresAt) {
      const ms = Math.max(100, active.state.turnExpiresAt - Date.now());
      active.turnTimer = setTimeout(() => {
        if (active.state.status !== 'ACTIVE') return;
        if (active.state.pendingAction.type === 'ROULETTE_COLOR') {
          const colors: BaseColor[] = ['RED', 'YELLOW', 'GREEN', 'BLUE'];
          this.selectRouletteColor(
            active.roomCode,
            actingPlayer.id,
            colors[Math.floor(Math.random() * colors.length)]
          );
          return;
        }
        if (actingPlayer.hasDrawnThisTurn && active.state.pendingDraw === 0) {
          this.pass(active.roomCode, actingPlayer.id);
        } else {
          this.draw(active.roomCode, actingPlayer.id);
        }
      }, ms);
    }
  }

  private runBotStep(active: ActiveGame, botId: string): void {
    if (active.state.status !== 'ACTIVE') return;
    const action = chooseBotAction(
      active.state,
      botId,
      active.state.settings.botDifficulty
    );

    if (action.type === 'CALL_UNO') {
      this.callUno(active.roomCode, botId);
    } else if (action.type === 'ROULETTE_COLOR') {
      this.selectRouletteColor(active.roomCode, botId, action.color);
    } else if (action.type === 'PLAY') {
      this.playCard(active.roomCode, botId, action.cardId, {
        chosenColor: action.chosenColor,
        targetPlayerId: action.targetPlayerId,
      });
    } else if (action.type === 'DRAW') {
      this.draw(active.roomCode, botId);
    } else if (action.type === 'PASS') {
      this.pass(active.roomCode, botId);
    }
  }

  private async finalizeMatch(active: ActiveGame): Promise<void> {
    const state = active.state;
    const winner = state.players.find((p) => p.id === state.winnerId);
    const endedAt = new Date(state.endedAt ?? Date.now());
    const startedAt = new Date(state.startedAt);
    const durationSeconds = Math.max(
      1,
      Math.round((endedAt.getTime() - startedAt.getTime()) / 1000)
    );

    // Rank placements: winner=1, active players by fewest cards, eliminated by latest elimination first
    const ranked = [...state.players].sort((a, b) => {
      if (a.id === state.winnerId) return -1;
      if (b.id === state.winnerId) return 1;
      if (a.eliminated !== b.eliminated) return a.eliminated ? 1 : -1;
      if (a.eliminated && b.eliminated) {
        return (b.eliminatedAt ?? 0) - (a.eliminatedAt ?? 0);
      }
      return a.hand.length - b.hand.length;
    });

    const participants: MatchOverParticipant[] = ranked.map((p, idx) => ({
      userId: p.id,
      displayName: p.displayName,
      username: p.username,
      avatarId: p.avatarId,
      avatarColor: p.avatarColor,
      isBot: p.isBot,
      placement: idx + 1,
      forfeited: active.forfeitedSet.has(p.id),
      knockedOut: p.eliminated,
      knockoutsCaused: p.stats.knockoutsCaused,
      cardsPlayed: p.stats.cardsPlayed,
      biggestStackDealt: p.stats.biggestStackDealt,
      biggestStackSurvived: p.stats.biggestStackSurvived,
      finalCardCount: p.hand.length,
      unoCalls: p.stats.unoCalls,
      unoCaught: p.stats.unoCaught,
    }));

    const standardRules = isStandardRules(state.settings);

    const payload: MatchOverPayload = {
      roomCode: active.roomCode,
      winnerId: state.winnerId ?? '',
      winnerName: winner?.displayName ?? 'Unknown',
      winReason: state.winReason ?? 'EMPTY_HAND',
      durationSeconds,
      standardRules,
      humanCount: active.humanCount,
      isPublic: active.isPublic,
      participants,
    };

    try {
      await recordCompletedMatch({
        roomCode: active.roomCode,
        winReason: payload.winReason,
        winnerId: winner?.id ?? null,
        winnerIsBot: Boolean(winner?.isBot),
        startedAt,
        endedAt,
        settings: state.settings,
        isPublic: active.isPublic,
        standardRules,
        humanCount: active.humanCount,
        participants,
      });
    } catch (err) {
      console.error('Failed to persist completed match:', err);
    }

    if (this.io) {
      this.io.to(`lobby:${active.roomCode}`).emit('game:over', payload);
    }

    this.games.delete(active.roomCode);
    lobbyManager.markGameEnded(active.roomCode);
  }

  private cleanupTimers(active: ActiveGame): void {
    if (active.turnTimer) clearTimeout(active.turnTimer);
    if (active.botTimer) clearTimeout(active.botTimer);
    if (active.unoUnlockTimer) clearTimeout(active.unoUnlockTimer);
    for (const timer of active.graceTimers.values()) {
      clearTimeout(timer);
    }
    active.graceTimers.clear();
  }

  private broadcastState(active: ActiveGame, events: GameEvent[]): void {
    if (!this.io) return;
    const now = Date.now();
    for (const player of active.state.players) {
      if (player.isBot) continue;
      const view = toPlayerView(active.state, player.id, now, {
        connectedMap: active.connectedMap,
        botTakeoverSet: active.botTakeoverSet,
      });
      presence.emitToUser(player.id, 'game:state', view);
    }
    for (const evt of events) {
      this.io.to(`lobby:${active.roomCode}`).emit('game:event', evt);
    }
  }
}

export const gameManager = new GameManager();
