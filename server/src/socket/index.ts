import type { BaseColor, GameSettings } from '@uno/shared';
import type { Server, Socket } from 'socket.io';
import { config } from '../config.js';
import { db } from '../db.js';
import { verifyToken } from '../middleware/auth.js';
import { gameManager } from './gameManager.js';
import { lobbyManager } from './lobbyManager.js';
import { presence } from './presence.js';

function parseCookieToken(cookieHeader?: string): string | null {
  if (!cookieHeader) return null;
  const pairs = cookieHeader.split(';');
  for (const pair of pairs) {
    const [rawKey, ...rest] = pair.trim().split('=');
    if (rawKey === config.cookieName) {
      return decodeURIComponent(rest.join('='));
    }
  }
  return null;
}

export function initSocketServer(io: Server): void {
  presence.attach(io);
  lobbyManager.attach(io);
  gameManager.attach(io);

  io.use(async (socket, next) => {
    const authToken =
      (typeof socket.handshake.auth?.token === 'string' && socket.handshake.auth.token) ||
      parseCookieToken(socket.handshake.headers.cookie);

    if (!authToken) {
      next(new Error('Authentication required'));
      return;
    }

    const payload = verifyToken(authToken);
    if (!payload) {
      next(new Error('Invalid session token'));
      return;
    }

    const user = await db.user.findUnique({
      where: { id: payload.userId },
      select: {
        id: true,
        username: true,
        displayName: true,
        avatarId: true,
        avatarColor: true,
      },
    });
    if (!user) {
      next(new Error('User not found'));
      return;
    }

    socket.data.user = user;
    next();
  });

  io.on('connection', (socket: Socket) => {
    const user = socket.data.user as {
      id: string;
      username: string;
      displayName: string;
      avatarId: string;
      avatarColor: string;
    };

    presence.connect(user.id, socket.id);

    // Restore lobby / active game room on reconnect
    const existingCode = lobbyManager.getUserLobbyCode(user.id);
    if (existingCode) {
      socket.join(`lobby:${existingCode}`);
      const lobby = lobbyManager.getLobby(existingCode);
      if (lobby) {
        socket.emit('lobby:state', lobby);
        if (lobby.status === 'IN_GAME') {
          gameManager.handleReconnect(existingCode, user.id);
          presence.setActivity(user.id, 'IN_GAME', existingCode);
        } else {
          presence.setActivity(user.id, 'IN_LOBBY', existingCode);
        }
      }
    }

    socket.on('lobby:join', (data: { code: string }, cb?: (res: unknown) => void) => {
      const code = String(data?.code || '').trim().toUpperCase();
      const res = lobbyManager.joinLobby(code, user);
      if (!res.ok) {
        cb?.(res);
        return;
      }
      socket.join(`lobby:${res.lobby.code}`);
      if (res.lobby.status === 'IN_GAME') {
        gameManager.handleReconnect(res.lobby.code, user.id);
      }
      cb?.({ ok: true, lobby: res.lobby });
    });

    socket.on('lobby:leave', (data: { code: string }) => {
      const code = String(data?.code || '').trim().toUpperCase();
      const lobby = lobbyManager.getLobby(code);
      if (lobby?.status === 'IN_GAME') {
        gameManager.handleLeaveMidGame(code, user.id);
      }
      lobbyManager.leaveLobby(code, user.id);
      socket.leave(`lobby:${code}`);
    });

    socket.on('lobby:ready', (data: { code: string; ready: boolean }) => {
      lobbyManager.setReady(String(data?.code || ''), user.id, Boolean(data?.ready));
    });

    socket.on(
      'lobby:settings',
      (
        data: {
          code: string;
          patch: Partial<GameSettings> & { isPublic?: boolean; name?: string; maxPlayers?: number };
        },
        cb?: (res: unknown) => void
      ) => {
        const res = lobbyManager.updateSettings(String(data?.code || ''), user.id, data?.patch || {});
        cb?.(res);
      }
    );

    socket.on('lobby:addBot', (data: { code: string }, cb?: (res: unknown) => void) => {
      const res = lobbyManager.addBot(String(data?.code || ''), user.id);
      cb?.(res);
    });

    socket.on(
      'lobby:removeBot',
      (data: { code: string; botId: string }, cb?: (res: unknown) => void) => {
        const res = lobbyManager.removeBot(String(data?.code || ''), user.id, String(data?.botId || ''));
        cb?.(res);
      }
    );

    socket.on(
      'lobby:kick',
      (data: { code: string; targetUserId: string }, cb?: (res: unknown) => void) => {
        const res = lobbyManager.kickPlayer(
          String(data?.code || ''),
          user.id,
          String(data?.targetUserId || '')
        );
        cb?.(res);
      }
    );

    socket.on('lobby:chat', (data: { code: string; text: string }) => {
      lobbyManager.addChatMessage(String(data?.code || ''), user.id, String(data?.text || ''));
    });

    socket.on('lobby:invite', (data: { code: string; friendUserId: string }) => {
      const lobby = lobbyManager.getLobby(String(data?.code || ''));
      if (!lobby) return;
      presence.emitToUser(String(data.friendUserId || ''), 'lobby:invite', {
        code: lobby.code,
        lobbyName: lobby.name,
        fromUser: user,
      });
    });

    socket.on('lobby:start', (data: { code: string }, cb?: (res: unknown) => void) => {
      const code = String(data?.code || '').trim().toUpperCase();
      const lobby = lobbyManager.getLobby(code);
      if (!lobby) {
        cb?.({ ok: false, error: 'Lobby not found' });
        return;
      }
      if (lobby.hostId !== user.id) {
        cb?.({ ok: false, error: 'Only the host can start the match' });
        return;
      }
      if (lobby.seats.length < 2) {
        cb?.({ ok: false, error: 'Need at least 2 players or bots to start' });
        return;
      }
      if (lobby.status !== 'WAITING') {
        cb?.({ ok: false, error: 'Match already started' });
        return;
      }
      gameManager.startMatch(lobby);
      cb?.({ ok: true });
    });

    // Game actions
    socket.on(
      'game:playCard',
      (data: {
        code: string;
        cardId: string;
        chosenColor?: BaseColor;
        targetPlayerId?: string;
      }) => {
        gameManager.playCard(String(data?.code || ''), user.id, String(data?.cardId || ''), {
          chosenColor: data?.chosenColor,
          targetPlayerId: data?.targetPlayerId,
        });
      }
    );

    socket.on('game:draw', (data: { code: string }) => {
      gameManager.draw(String(data?.code || ''), user.id);
    });

    socket.on('game:pass', (data: { code: string }) => {
      gameManager.pass(String(data?.code || ''), user.id);
    });

    socket.on('game:selectRouletteColor', (data: { code: string; color: BaseColor }) => {
      gameManager.selectRouletteColor(String(data?.code || ''), user.id, data?.color);
    });

    socket.on('game:callUno', (data: { code: string }) => {
      gameManager.callUno(String(data?.code || ''), user.id);
    });

    socket.on('game:catchUno', (data: { code: string; targetPlayerId: string }) => {
      gameManager.catchUno(
        String(data?.code || ''),
        user.id,
        String(data?.targetPlayerId || '')
      );
    });

    socket.on('game:react', (data: { code: string; emoji: string }) => {
      gameManager.sendReaction(String(data?.code || ''), user.id, String(data?.emoji || ''));
    });

    socket.on('disconnect', () => {
      const fullyOffline = presence.disconnect(user.id, socket.id);
      if (fullyOffline) {
        const code = lobbyManager.getUserLobbyCode(user.id);
        if (code) {
          const lobby = lobbyManager.getLobby(code);
          if (lobby?.status === 'IN_GAME') {
            gameManager.handleDisconnect(code, user.id);
          } else if (lobby) {
            const seat = lobby.seats.find((s) => s.userId === user.id);
            if (seat) {
              seat.connected = false;
              lobbyManager.emitLobby(lobby);
            }
          }
        }
      }
    });
  });
}
