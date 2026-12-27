import { io, type Socket } from 'socket.io-client';
import { getStoredToken } from './api';

let socketInstance: Socket | null = null;

export function connectSocket(): Socket {
  if (socketInstance) {
    socketInstance.auth = { token: getStoredToken() };
    if (!socketInstance.connected) {
      socketInstance.connect();
    }
    return socketInstance;
  }

  socketInstance = io({
    autoConnect: true,
    withCredentials: true,
    auth: { token: getStoredToken() },
    transports: ['websocket', 'polling'],
  });

  return socketInstance;
}

export function getSocket(): Socket | null {
  return socketInstance;
}

export function disconnectSocket(): void {
  if (socketInstance) {
    socketInstance.disconnect();
    socketInstance = null;
  }
}
