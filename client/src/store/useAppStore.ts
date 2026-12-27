import type {
  GameEvent,
  LobbyState,
  LobbySummary,
  MatchOverPayload,
  PlayerView,
  UserSummary,
} from '@uno/shared';
import { create } from 'zustand';
import type { AuthUser } from '../lib/api';

export type AppPage = 'home' | 'lobbies' | 'friends' | 'leaderboard' | 'profile' | 'lobby' | 'game';

export interface InviteToast {
  id: string;
  code: string;
  lobbyName: string;
  fromUser: UserSummary;
}

export interface ToastNotice {
  id: string;
  message: string;
  tone: 'info' | 'success' | 'error';
}

interface AppState {
  user: AuthUser | null;
  authChecked: boolean;
  page: AppPage;
  publicLobbies: LobbySummary[];
  currentLobby: LobbyState | null;
  gameView: PlayerView | null;
  gameEvents: GameEvent[];
  matchOver: MatchOverPayload | null;
  invites: InviteToast[];
  toasts: ToastNotice[];
  muted: boolean;
  pendingJoinCode: string | null;

  setUser: (user: AuthUser | null) => void;
  setAuthChecked: (checked: boolean) => void;
  setPage: (page: AppPage) => void;
  setPublicLobbies: (lobbies: LobbySummary[]) => void;
  setCurrentLobby: (lobby: LobbyState | null) => void;
  setGameView: (view: PlayerView | null) => void;
  pushGameEvent: (evt: GameEvent) => void;
  clearGameEvents: () => void;
  setMatchOver: (payload: MatchOverPayload | null) => void;
  addInvite: (invite: InviteToast) => void;
  dismissInvite: (id: string) => void;
  addToast: (message: string, tone?: 'info' | 'success' | 'error') => void;
  dismissToast: (id: string) => void;
  setMuted: (muted: boolean) => void;
  setPendingJoinCode: (code: string | null) => void;
}

export const useAppStore = create<AppState>((set) => ({
  user: null,
  authChecked: false,
  page: 'home',
  publicLobbies: [],
  currentLobby: null,
  gameView: null,
  gameEvents: [],
  matchOver: null,
  invites: [],
  toasts: [],
  muted: (() => {
    try {
      return localStorage.getItem('uno_muted') === '1';
    } catch {
      return false;
    }
  })(),
  pendingJoinCode: (() => {
    try {
      const fromUrl = new URLSearchParams(window.location.search).get('join');
      if (fromUrl) {
        const clean = fromUrl.trim().toUpperCase();
        sessionStorage.setItem('uno_pending_join', clean);
        return clean;
      }
      return sessionStorage.getItem('uno_pending_join');
    } catch {
      return null;
    }
  })(),

  setUser: (user) => set({ user }),
  setAuthChecked: (authChecked) => set({ authChecked }),
  setPage: (page) => set({ page }),
  setPublicLobbies: (publicLobbies) => set({ publicLobbies }),
  setCurrentLobby: (currentLobby) => set({ currentLobby }),
  setGameView: (gameView) => set({ gameView }),
  pushGameEvent: (evt) =>
    set((s) => ({ gameEvents: [...s.gameEvents.slice(-24), evt] })),
  clearGameEvents: () => set({ gameEvents: [] }),
  setMatchOver: (matchOver) => set({ matchOver }),
  addInvite: (invite) =>
    set((s) => ({
      invites: [invite, ...s.invites.filter((i) => i.code !== invite.code)].slice(0, 3),
    })),
  dismissInvite: (id) =>
    set((s) => ({ invites: s.invites.filter((i) => i.id !== id) })),
  addToast: (message, tone = 'info') => {
    const id = `t_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    set((s) => ({ toasts: [...s.toasts.slice(-3), { id, message, tone }] }));
    setTimeout(() => {
      set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }));
    }, 3600);
  },
  dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
  setMuted: (muted) => set({ muted }),
  setPendingJoinCode: (pendingJoinCode) => {
    try {
      if (pendingJoinCode) sessionStorage.setItem('uno_pending_join', pendingJoinCode);
      else sessionStorage.removeItem('uno_pending_join');
    } catch {
      // ignore storage errors
    }
    set({ pendingJoinCode });
  },
}));
