import type { PresenceStatus } from '@uno/shared';
import type { Server } from 'socket.io';

interface UserPresenceRecord {
  socketIds: Set<string>;
  status: PresenceStatus;
  lobbyCode: string | null;
}

class PresenceManager {
  private io: Server | null = null;
  private users = new Map<string, UserPresenceRecord>();

  attach(io: Server): void {
    this.io = io;
  }

  connect(userId: string, socketId: string): void {
    let rec = this.users.get(userId);
    if (!rec) {
      rec = { socketIds: new Set(), status: 'ONLINE', lobbyCode: null };
      this.users.set(userId, rec);
    }
    rec.socketIds.add(socketId);
    if (rec.status === 'OFFLINE') {
      rec.status = 'ONLINE';
    }
    this.broadcastUpdate(userId);
  }

  disconnect(userId: string, socketId: string): boolean {
    const rec = this.users.get(userId);
    if (!rec) return false;
    rec.socketIds.delete(socketId);
    if (rec.socketIds.size === 0) {
      rec.status = 'OFFLINE';
      rec.lobbyCode = null;
      this.broadcastUpdate(userId);
      return true;
    }
    return false;
  }

  setActivity(userId: string, status: PresenceStatus, lobbyCode: string | null): void {
    const rec = this.users.get(userId);
    if (!rec) return;
    rec.status = rec.socketIds.size > 0 ? status : 'OFFLINE';
    rec.lobbyCode = lobbyCode;
    this.broadcastUpdate(userId);
  }

  getStatus(userId: string): { status: PresenceStatus; lobbyCode: string | null } {
    const rec = this.users.get(userId);
    if (!rec || rec.socketIds.size === 0) {
      return { status: 'OFFLINE', lobbyCode: null };
    }
    return { status: rec.status, lobbyCode: rec.lobbyCode };
  }

  isOnline(userId: string): boolean {
    const rec = this.users.get(userId);
    return Boolean(rec && rec.socketIds.size > 0);
  }

  emitToUser(userId: string, event: string, payload: unknown): void {
    if (!this.io) return;
    const rec = this.users.get(userId);
    if (!rec) return;
    for (const socketId of rec.socketIds) {
      this.io.to(socketId).emit(event, payload);
    }
  }

  private broadcastUpdate(userId: string): void {
    if (!this.io) return;
    const info = this.getStatus(userId);
    this.io.emit('presence:update', {
      userId,
      status: info.status,
      lobbyCode: info.lobbyCode,
    });
  }
}

export const presence = new PresenceManager();
