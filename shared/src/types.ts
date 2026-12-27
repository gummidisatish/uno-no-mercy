export type BaseColor = 'RED' | 'YELLOW' | 'GREEN' | 'BLUE';
export type CardColor = BaseColor | 'WILD';

export type NumberCardKind = 'NUMBER';
export type ActionCardKind =
  | 'SKIP'
  | 'REVERSE'
  | 'DRAW_2'
  | 'DRAW_4'
  | 'SKIP_EVERYONE'
  | 'DISCARD_ALL';
export type WildCardKind =
  | 'WILD_REVERSE_DRAW_4'
  | 'WILD_DRAW_6'
  | 'WILD_DRAW_10'
  | 'WILD_COLOR_ROULETTE';

export type CardKind = NumberCardKind | ActionCardKind | WildCardKind;

export interface Card {
  id: string;
  color: CardColor;
  kind: CardKind;
  value?: number; // 0-9 for NUMBER cards
  drawAmount?: number; // 2, 4, 6, 10 for draw cards
}

export type BotDifficulty = 'EASY' | 'NORMAL' | 'RUTHLESS';
export type WinReason = 'EMPTY_HAND' | 'LAST_STANDING';
export type TurnDirection = 1 | -1;

export interface GameSettings {
  stacking: boolean;
  sevenZero: boolean;
  mercyThreshold: number; // default 25 (range 20-30)
  drawUntilPlayable: boolean;
  turnTimerSeconds: number; // 0 = off, 15, 25, 45
  botDifficulty: BotDifficulty;
}

export const DEFAULT_GAME_SETTINGS: GameSettings = {
  stacking: true,
  sevenZero: true,
  mercyThreshold: 25,
  drawUntilPlayable: false,
  turnTimerSeconds: 25,
  botDifficulty: 'NORMAL',
};

export const UNO_GRACE_MS = 3000;
export const STARTING_HAND_SIZE = 7;

export interface PlayerStatsDelta {
  knockoutsCaused: number;
  cardsPlayed: number;
  biggestStackDealt: number;
  biggestStackSurvived: number;
  unoCalls: number;
  unoCaught: number;
}

export interface PlayerSlot {
  id: string;
  displayName: string;
  username: string;
  avatarId: string;
  avatarColor: string;
  isBot: boolean;
  hand: Card[];
  eliminated: boolean;
  eliminatedAt?: number;
  eliminatedBy?: string | null;
  unoCalled: boolean;
  unoGraceUntil: number | null; // epoch ms when Catch UNO unlocks
  hasDrawnThisTurn: boolean;
  lastDrawnCardId: string | null;
  stats: PlayerStatsDelta;
}

export type PendingAction =
  | { type: 'NONE' }
  | {
      type: 'ROULETTE_COLOR';
      targetPlayerId: string;
      sourcePlayerId: string;
    };

export interface GameEvent {
  id: string;
  type:
    | 'GAME_STARTED'
    | 'CARD_PLAYED'
    | 'STACK_INCREASED'
    | 'DRAW_CARDS'
    | 'PASSED'
    | 'SKIP'
    | 'REVERSE'
    | 'SKIP_EVERYONE'
    | 'DISCARD_ALL'
    | 'SEVEN_SWAP'
    | 'ZERO_ROTATE'
    | 'ROULETTE_REQUESTED'
    | 'ROULETTE_RESOLVED'
    | 'UNO_CALLED'
    | 'UNO_CAUGHT'
    | 'MERCY_KO'
    | 'GAME_OVER'
    | 'REACTION'
    | 'SYSTEM';
  message: string;
  playerId?: string;
  targetPlayerId?: string;
  color?: BaseColor;
  amount?: number;
  cards?: Card[];
  emoji?: string;
  timestamp: number;
}

export interface GameState {
  id: string;
  roomCode: string;
  status: 'ACTIVE' | 'FINISHED';
  settings: GameSettings;
  players: PlayerSlot[];
  drawPile: Card[];
  discardPile: Card[];
  activeColor: BaseColor;
  direction: TurnDirection;
  currentTurnIndex: number;
  pendingDraw: number;
  pendingDrawMinValue: number;
  lastStackAttackerId: string | null;
  pendingAction: PendingAction;
  turnStartedAt: number;
  turnExpiresAt: number | null;
  startedAt: number;
  endedAt: number | null;
  winnerId: string | null;
  winReason: WinReason | null;
  seq: number;
}

export interface PublicPlayerView {
  id: string;
  displayName: string;
  username: string;
  avatarId: string;
  avatarColor: string;
  isBot: boolean;
  cardCount: number;
  eliminated: boolean;
  unoCalled: boolean;
  unoVulnerable: boolean; // cardCount === 1 && !unoCalled && past grace window
  unoGraceActive: boolean; // cardCount === 1 && !unoCalled && inside grace window
  hasDrawnThisTurn: boolean;
  connected?: boolean;
  botTakeover?: boolean;
  stats: PlayerStatsDelta;
}

export interface PlayerView {
  id: string;
  roomCode: string;
  status: 'ACTIVE' | 'FINISHED';
  settings: GameSettings;
  viewerId: string;
  myHand: Card[];
  playableCardIds: string[];
  players: PublicPlayerView[];
  topCard: Card;
  drawPileCount: number;
  discardPileCount: number;
  activeColor: BaseColor;
  direction: TurnDirection;
  currentTurnPlayerId: string;
  pendingDraw: number;
  pendingDrawMinValue: number;
  pendingAction: PendingAction;
  turnExpiresAt: number | null;
  startedAt: number;
  endedAt: number | null;
  winnerId: string | null;
  winReason: WinReason | null;
  canDraw: boolean;
  canPass: boolean;
  canCallUno: boolean;
  hasDrawnThisTurn: boolean;
  lastDrawnCardId: string | null;
  seq: number;
}

export type PresenceStatus = 'ONLINE' | 'IN_LOBBY' | 'IN_GAME' | 'OFFLINE';

export interface UserSummary {
  id: string;
  username: string;
  displayName: string;
  avatarId: string;
  avatarColor: string;
}

export interface LobbySeat {
  seatIndex: number;
  userId: string;
  username: string;
  displayName: string;
  avatarId: string;
  avatarColor: string;
  isBot: boolean;
  isHost: boolean;
  ready: boolean;
  connected: boolean;
}

export interface LobbyChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  text: string;
  timestamp: number;
  isSystem?: boolean;
}

export interface LobbySummary {
  code: string;
  name: string;
  hostId: string;
  hostName: string;
  playerCount: number;
  humanCount: number;
  maxPlayers: number;
  isPublic: boolean;
  status: 'WAITING' | 'IN_GAME';
  settings: GameSettings;
}

export interface LobbyState extends LobbySummary {
  seats: LobbySeat[];
  messages: LobbyChatMessage[];
  createdAt: number;
}

export interface MatchOverParticipant {
  userId: string;
  displayName: string;
  username: string;
  avatarId: string;
  avatarColor: string;
  isBot: boolean;
  placement: number;
  forfeited: boolean;
  knockedOut: boolean;
  knockoutsCaused: number;
  cardsPlayed: number;
  biggestStackDealt: number;
  biggestStackSurvived: number;
  finalCardCount: number;
  unoCalls: number;
  unoCaught: number;
}

export interface MatchOverPayload {
  roomCode: string;
  winnerId: string;
  winnerName: string;
  winReason: WinReason;
  durationSeconds: number;
  standardRules: boolean;
  humanCount: number;
  isPublic: boolean;
  participants: MatchOverParticipant[];
}
