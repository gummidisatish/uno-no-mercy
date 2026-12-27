import {
  DEFAULT_GAME_SETTINGS,
  type GameSettings,
  type LobbyChatMessage,
  type LobbySeat,
  type LobbyState,
  type LobbySummary,
  type UserSummary,
} from '@uno/shared';
import type { Server } from 'socket.io';
import { presence } from './presence.js';

const BOT_NAMES = [
  'Blaze Bot',
  'Mercy AI',
  'Stacker',
  'Roulette Rex',
  'Zero Hero',
  'Wild Nova',
];

const BOT_COLORS = ['#f97316', '#8b5cf6', '#06b6d4', '#ec4899', '#10b981', '#eab308'];

function generateCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

class LobbyManager {
  private io: Server | null = null;
  private lobbies = new Map<string, LobbyState>();
  private userToLobby = new Map<string, string>();
  private botCounter = 0;

  attach(io: Server): void {
    this.io = io;
  }

  listPublic(): LobbySummary[] {
    const out: LobbySummary[] = [];
    for (const lobby of this.lobbies.values()) {
      if (!lobby.isPublic) continue;
      out.push(this.toSummary(lobby));
    }
    out.sort((a, b) => {
      if (a.status !== b.status) return a.status === 'WAITING' ? -1 : 1;
      return b.humanCount - a.humanCount;
    });
    return out;
  }

  getLobby(code: string): LobbyState | undefined {
    return this.lobbies.get(code.toUpperCase());
  }

  getUserLobbyCode(userId: string): string | undefined {
    return this.userToLobby.get(userId);
  }

  createLobby(
    host: UserSummary,
    options: {
      name?: string;
      isPublic?: boolean;
      maxPlayers?: number;
      settings?: Partial<GameSettings>;
      quickBots?: number;
    } = {}
  ): LobbyState {
    // Leave previous lobby if any
    const prev = this.userToLobby.get(host.id);
    if (prev) this.leaveLobby(prev, host.id);

    let code = generateCode();
    while (this.lobbies.has(code)) {
      code = generateCode();
    }

    const maxPlayers = Math.min(6, Math.max(2, options.maxPlayers ?? 6));
    const settings: GameSettings = {
      ...DEFAULT_GAME_SETTINGS,
      ...options.settings,
    };

    const hostSeat: LobbySeat = {
      seatIndex: 0,
      userId: host.id,
      username: host.username,
      displayName: host.displayName,
      avatarId: host.avatarId,
      avatarColor: host.avatarColor,
      isBot: false,
      isHost: true,
      ready: true,
      connected: true,
    };

    const lobby: LobbyState = {
      code,
      name: options.name?.trim() || `${host.displayName}'s Table`,
      hostId: host.id,
      hostName: host.displayName,
      playerCount: 1,
      humanCount: 1,
      maxPlayers,
      isPublic: options.isPublic ?? true,
      status: 'WAITING',
      settings,
      seats: [hostSeat],
      messages: [
        {
          id: `sys_${Date.now()}`,
          senderId: 'system',
          senderName: 'System',
          text: `${host.displayName} created the lobby.`,
          timestamp: Date.now(),
          isSystem: true,
        },
      ],
      createdAt: Date.now(),
    };

    this.lobbies.set(code, lobby);
    this.userToLobby.set(host.id, code);
    presence.setActivity(host.id, 'IN_LOBBY', code);

    if (options.quickBots && options.quickBots > 0) {
      for (let i = 0; i < Math.min(options.quickBots, maxPlayers - 1); i++) {
        this.addBotInternal(lobby);
      }
    }

    this.syncCounts(lobby);
    this.emitLobby(lobby);
    return lobby;
  }

  joinLobby(
    code: string,
    user: UserSummary
  ): { ok: true; lobby: LobbyState } | { ok: false; error: string } {
    const lobby = this.getLobby(code);
    if (!lobby) return { ok: false, error: 'Lobby not found' };

    const existing = lobby.seats.find((s) => s.userId === user.id);
    if (existing) {
      existing.connected = true;
      this.userToLobby.set(user.id, lobby.code);
      presence.setActivity(user.id, lobby.status === 'IN_GAME' ? 'IN_GAME' : 'IN_LOBBY', lobby.code);
      this.emitLobby(lobby);
      return { ok: true, lobby };
    }

    if (lobby.status !== 'WAITING') {
      return { ok: false, error: 'Match already in progress' };
    }
    if (lobby.seats.length >= lobby.maxPlayers) {
      return { ok: false, error: 'Lobby is full' };
    }

    const prev = this.userToLobby.get(user.id);
    if (prev && prev !== lobby.code) {
      this.leaveLobby(prev, user.id);
    }

    lobby.seats.push({
      seatIndex: lobby.seats.length,
      userId: user.id,
      username: user.username,
      displayName: user.displayName,
      avatarId: user.avatarId,
      avatarColor: user.avatarColor,
      isBot: false,
      isHost: false,
      ready: false,
      connected: true,
    });
    this.addSystemMessage(lobby, `${user.displayName} joined the table.`);
    this.userToLobby.set(user.id, lobby.code);
    presence.setActivity(user.id, 'IN_LOBBY', lobby.code);
    this.syncCounts(lobby);
    this.emitLobby(lobby);
    return { ok: true, lobby };
  }

  leaveLobby(code: string, userId: string): LobbyState | null {
    const lobby = this.getLobby(code);
    if (!lobby) return null;

    const idx = lobby.seats.findIndex((s) => s.userId === userId);
    if (idx === -1) return null;

    const leaving = lobby.seats[idx];
    this.userToLobby.delete(userId);
    presence.setActivity(userId, presence.isOnline(userId) ? 'ONLINE' : 'OFFLINE', null);

    // During IN_GAME, keep seat until game finishes (gameManager handles bot takeover)
    if (lobby.status === 'IN_GAME') {
      leaving.connected = false;
      this.emitLobby(lobby);
      return lobby;
    }

    lobby.seats.splice(idx, 1);
    this.reindexSeats(lobby);
    this.addSystemMessage(lobby, `${leaving.displayName} left the lobby.`);

    const remainingHumans = lobby.seats.filter((s) => !s.isBot);
    if (remainingHumans.length === 0) {
      this.lobbies.delete(lobby.code);
      this.emitLobbyList();
      return null;
    }

    if (leaving.isHost) {
      const nextHost = remainingHumans[0];
      nextHost.isHost = true;
      nextHost.ready = true;
      lobby.hostId = nextHost.userId;
      lobby.hostName = nextHost.displayName;
      this.addSystemMessage(lobby, `${nextHost.displayName} is now the host.`);
    }

    this.syncCounts(lobby);
    this.emitLobby(lobby);
    return lobby;
  }

  setReady(code: string, userId: string, ready: boolean): LobbyState | null {
    const lobby = this.getLobby(code);
    if (!lobby || lobby.status !== 'WAITING') return null;
    const seat = lobby.seats.find((s) => s.userId === userId);
    if (!seat || seat.isHost) return null;
    seat.ready = ready;
    this.emitLobby(lobby);
    return lobby;
  }

  updateSettings(
    code: string,
    hostId: string,
    patch: Partial<GameSettings> & { isPublic?: boolean; name?: string; maxPlayers?: number }
  ): { ok: true; lobby: LobbyState } | { ok: false; error: string } {
    const lobby = this.getLobby(code);
    if (!lobby) return { ok: false, error: 'Lobby not found' };
    if (lobby.hostId !== hostId) return { ok: false, error: 'Only the host can change settings' };
    if (lobby.status !== 'WAITING') return { ok: false, error: 'Cannot change settings mid-game' };

    if (patch.name !== undefined) lobby.name = patch.name.trim().slice(0, 32) || lobby.name;
    if (patch.isPublic !== undefined) lobby.isPublic = Boolean(patch.isPublic);
    if (patch.maxPlayers !== undefined) {
      lobby.maxPlayers = Math.min(6, Math.max(Math.max(2, lobby.seats.length), patch.maxPlayers));
    }

    lobby.settings = {
      ...lobby.settings,
      ...(patch.stacking !== undefined ? { stacking: Boolean(patch.stacking) } : {}),
      ...(patch.sevenZero !== undefined ? { sevenZero: Boolean(patch.sevenZero) } : {}),
      ...(patch.drawUntilPlayable !== undefined
        ? { drawUntilPlayable: Boolean(patch.drawUntilPlayable) }
        : {}),
      ...(patch.mercyThreshold !== undefined
        ? { mercyThreshold: Math.min(30, Math.max(20, Math.round(patch.mercyThreshold))) }
        : {}),
      ...(patch.turnTimerSeconds !== undefined
        ? {
            turnTimerSeconds: [0, 15, 25, 45].includes(patch.turnTimerSeconds)
              ? patch.turnTimerSeconds
              : 25,
          }
        : {}),
      ...(patch.botDifficulty !== undefined ? { botDifficulty: patch.botDifficulty } : {}),
    };

    this.emitLobby(lobby);
    return { ok: true, lobby };
  }

  addBot(
    code: string,
    hostId: string
  ): { ok: true; lobby: LobbyState } | { ok: false; error: string } {
    const lobby = this.getLobby(code);
    if (!lobby) return { ok: false, error: 'Lobby not found' };
    if (lobby.hostId !== hostId) return { ok: false, error: 'Only the host can add bots' };
    if (lobby.status !== 'WAITING') return { ok: false, error: 'Match already in progress' };
    if (lobby.seats.length >= lobby.maxPlayers) return { ok: false, error: 'Lobby is full' };

    const bot = this.addBotInternal(lobby);
    this.addSystemMessage(lobby, `${bot.displayName} joined the table.`);
    this.syncCounts(lobby);
    this.emitLobby(lobby);
    return { ok: true, lobby };
  }

  removeBot(
    code: string,
    hostId: string,
    botId: string
  ): { ok: true; lobby: LobbyState } | { ok: false; error: string } {
    const lobby = this.getLobby(code);
    if (!lobby) return { ok: false, error: 'Lobby not found' };
    if (lobby.hostId !== hostId) return { ok: false, error: 'Only the host can remove bots' };
    const idx = lobby.seats.findIndex((s) => s.userId === botId && s.isBot);
    if (idx === -1) return { ok: false, error: 'Bot not found' };

    const [removed] = lobby.seats.splice(idx, 1);
    this.reindexSeats(lobby);
    this.addSystemMessage(lobby, `${removed.displayName} was removed.`);
    this.syncCounts(lobby);
    this.emitLobby(lobby);
    return { ok: true, lobby };
  }

  kickPlayer(
    code: string,
    hostId: string,
    targetUserId: string
  ): { ok: true; lobby: LobbyState } | { ok: false; error: string } {
    const lobby = this.getLobby(code);
    if (!lobby) return { ok: false, error: 'Lobby not found' };
    if (lobby.hostId !== hostId) return { ok: false, error: 'Only the host can kick players' };
    if (targetUserId === hostId) return { ok: false, error: 'You cannot kick yourself' };

    const idx = lobby.seats.findIndex((s) => s.userId === targetUserId);
    if (idx === -1) return { ok: false, error: 'Player not in lobby' };
    const [removed] = lobby.seats.splice(idx, 1);
    this.reindexSeats(lobby);
    if (!removed.isBot) {
      this.userToLobby.delete(removed.userId);
      presence.setActivity(removed.userId, presence.isOnline(removed.userId) ? 'ONLINE' : 'OFFLINE', null);
      presence.emitToUser(removed.userId, 'lobby:kicked', { code: lobby.code });
    }
    this.addSystemMessage(lobby, `${removed.displayName} was kicked from the lobby.`);
    this.syncCounts(lobby);
    this.emitLobby(lobby);
    return { ok: true, lobby };
  }

  addChatMessage(code: string, userId: string, text: string): void {
    const lobby = this.getLobby(code);
    if (!lobby) return;
    const seat = lobby.seats.find((s) => s.userId === userId);
    if (!seat) return;
    const clean = text.trim().slice(0, 200);
    if (!clean) return;
    const msg: LobbyChatMessage = {
      id: `msg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      senderId: userId,
      senderName: seat.displayName,
      text: clean,
      timestamp: Date.now(),
    };
    lobby.messages.push(msg);
    if (lobby.messages.length > 50) {
      lobby.messages.shift();
    }
    this.emitLobby(lobby);
  }

  markGameStarted(code: string): void {
    const lobby = this.getLobby(code);
    if (!lobby) return;
    lobby.status = 'IN_GAME';
    for (const seat of lobby.seats) {
      if (!seat.isBot) {
        presence.setActivity(seat.userId, 'IN_GAME', lobby.code);
      }
    }
    this.emitLobby(lobby);
  }

  markGameEnded(code: string): void {
    const lobby = this.getLobby(code);
    if (!lobby) return;
    lobby.status = 'WAITING';
    for (const seat of lobby.seats) {
      if (!seat.isBot) {
        seat.ready = seat.isHost;
        if (presence.isOnline(seat.userId)) {
          presence.setActivity(seat.userId, 'IN_LOBBY', lobby.code);
        }
      }
    }
    // Remove disconnected humans on return to lobby
    lobby.seats = lobby.seats.filter((s) => s.isBot || presence.isOnline(s.userId));
    this.reindexSeats(lobby);
    const remainingHumans = lobby.seats.filter((s) => !s.isBot);
    if (remainingHumans.length === 0) {
      this.lobbies.delete(lobby.code);
      this.emitLobbyList();
      return;
    }
    if (!remainingHumans.some((s) => s.isHost)) {
      remainingHumans[0].isHost = true;
      remainingHumans[0].ready = true;
      lobby.hostId = remainingHumans[0].userId;
      lobby.hostName = remainingHumans[0].displayName;
    }
    this.syncCounts(lobby);
    this.emitLobby(lobby);
  }

  private addBotInternal(lobby: LobbyState): LobbySeat {
    this.botCounter++;
    const idx = this.botCounter % BOT_NAMES.length;
    const botSeat: LobbySeat = {
      seatIndex: lobby.seats.length,
      userId: `bot_${this.botCounter}_${Date.now()}`,
      username: `bot_${this.botCounter}`,
      displayName: BOT_NAMES[idx],
      avatarId: 'bot',
      avatarColor: BOT_COLORS[idx % BOT_COLORS.length],
      isBot: true,
      isHost: false,
      ready: true,
      connected: true,
    };
    lobby.seats.push(botSeat);
    return botSeat;
  }

  private reindexSeats(lobby: LobbyState): void {
    lobby.seats.forEach((s, i) => {
      s.seatIndex = i;
    });
  }

  private syncCounts(lobby: LobbyState): void {
    lobby.playerCount = lobby.seats.length;
    lobby.humanCount = lobby.seats.filter((s) => !s.isBot).length;
  }

  private addSystemMessage(lobby: LobbyState, text: string): void {
    lobby.messages.push({
      id: `sys_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      senderId: 'system',
      senderName: 'System',
      text,
      timestamp: Date.now(),
      isSystem: true,
    });
    if (lobby.messages.length > 50) {
      lobby.messages.shift();
    }
  }

  toSummary(lobby: LobbyState): LobbySummary {
    return {
      code: lobby.code,
      name: lobby.name,
      hostId: lobby.hostId,
      hostName: lobby.hostName,
      playerCount: lobby.seats.length,
      humanCount: lobby.seats.filter((s) => !s.isBot).length,
      maxPlayers: lobby.maxPlayers,
      isPublic: lobby.isPublic,
      status: lobby.status,
      settings: lobby.settings,
    };
  }

  emitLobby(lobby: LobbyState): void {
    if (!this.io) return;
    this.io.to(`lobby:${lobby.code}`).emit('lobby:state', lobby);
    this.emitLobbyList();
  }

  emitLobbyList(): void {
    if (!this.io) return;
    this.io.emit('lobbies:updated', this.listPublic());
  }
}

export const lobbyManager = new LobbyManager();
