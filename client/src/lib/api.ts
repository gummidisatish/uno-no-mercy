import type { GameSettings, LobbyState, LobbySummary, UserSummary } from '@uno/shared';

export interface AuthUser extends UserSummary {
  email: string;
  createdAt: string;
  stats: {
    gamesPlayed: number;
    wins: number;
    knockoutsCaused: number;
    timesKnockedOut: number;
    biggestStackDealt: number;
    biggestStackSurvived: number;
    currentStreak: number;
    bestStreak: number;
    globalGamesPlayed: number;
    globalWins: number;
    globalKnockouts: number;
  } | null;
}

export interface FriendEntry {
  friendshipId: string;
  user: UserSummary;
  presence: 'ONLINE' | 'IN_LOBBY' | 'IN_GAME' | 'OFFLINE';
  lobbyCode: string | null;
}

export interface LeaderboardEntry {
  rank: number;
  user: UserSummary;
  gamesPlayed: number;
  wins: number;
  winRate: number;
  knockouts: number;
  biggestStackDealt: number;
  biggestStackSurvived: number;
  currentStreak: number;
  bestStreak: number;
}

export interface MatchHistoryItem {
  id: string;
  roomCode: string;
  winReason: 'EMPTY_HAND' | 'LAST_STANDING';
  endedAt: string;
  durationSeconds: number;
  playerCount: number;
  humanCount: number;
  isPublic: boolean;
  standardRules: boolean;
  myPlacement: number;
  myForfeited: boolean;
  myKnockedOut: boolean;
  myKnockoutsCaused: number;
  myCardsPlayed: number;
  myBiggestStackDealt: number;
  myBiggestStackSurvived: number;
  participants: {
    userId: string | null;
    displayName: string;
    username: string;
    isBot: boolean;
    placement: number;
    knockedOut: boolean;
    forfeited: boolean;
    knockoutsCaused: number;
    finalCardCount: number;
  }[];
}

const TOKEN_KEY = 'uno_auth_token';

export function getStoredToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token: string | null): void {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    // ignore
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`/api${path}`, {
    ...options,
    credentials: 'include',
    headers,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export const api = {
  register: (body: {
    username: string;
    email: string;
    password: string;
    displayName?: string;
    avatarId?: string;
    avatarColor?: string;
  }) => request<{ user: AuthUser; token: string }>('/auth/register', { method: 'POST', body: JSON.stringify(body) }),

  login: (body: { identifier: string; password: string }) =>
    request<{ user: AuthUser; token: string }>('/auth/login', { method: 'POST', body: JSON.stringify(body) }),

  logout: () => request<{ ok: boolean }>('/auth/logout', { method: 'POST' }),

  me: () => request<{ user: AuthUser }>('/auth/me'),

  updateProfile: (body: { displayName?: string; avatarId?: string; avatarColor?: string }) =>
    request<{ user: AuthUser }>('/profile', { method: 'PATCH', body: JSON.stringify(body) }),

  searchUsers: (q: string) =>
    request<{ users: UserSummary[] }>(`/users/search?q=${encodeURIComponent(q)}`),

  getFriends: () =>
    request<{ friends: FriendEntry[]; incoming: FriendEntry[]; outgoing: FriendEntry[] }>('/friends'),

  sendFriendRequest: (body: { username?: string; userId?: string }) =>
    request('/friends/request', { method: 'POST', body: JSON.stringify(body) }),

  respondFriendRequest: (id: string, action: 'ACCEPT' | 'DECLINE') =>
    request(`/friends/${id}/respond`, { method: 'POST', body: JSON.stringify({ action }) }),

  removeFriend: (id: string) => request(`/friends/${id}`, { method: 'DELETE' }),

  getLobbies: () => request<{ lobbies: LobbySummary[] }>('/lobbies'),

  createLobby: (body: {
    name?: string;
    isPublic?: boolean;
    maxPlayers?: number;
    quickBots?: number;
    settings?: Partial<GameSettings>;
  }) => request<{ lobby: LobbyState }>('/lobbies', { method: 'POST', body: JSON.stringify(body) }),

  getLobby: (code: string) => request<{ lobby: LobbyState }>(`/lobbies/${code}`),

  getLeaderboard: (scope: 'global' | 'friends', metric: 'wins' | 'winRate' | 'knockouts') =>
    request<{ leaderboard: LeaderboardEntry[] }>(
      `/leaderboard?scope=${scope}&metric=${metric}`
    ),

  getMatchHistory: (limit = 20) =>
    request<{ history: MatchHistoryItem[] }>(`/matches/history?limit=${limit}`),
};
