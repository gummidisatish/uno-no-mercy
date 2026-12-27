# UNO Show ’em No Mercy Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a complete real-time online multiplayer **UNO Show ’em No Mercy** web app with persistent accounts, friends lists, lobbies, leaderboards, match history, authoritative server-side game rules, AI bot seats, and a responsive tactile tabletop UI.

**Architecture:** npm workspaces monorepo with three packages: `shared/` (types, 168-card deck builder, pure authoritative game engine, bot AI), `server/` (Express + Socket.IO + Prisma/SQLite handling auth, social/friends, lobbies, match persistence, timers, reconnects, and sanitized per-player game views), and `client/` (React + Vite + TypeScript + Tailwind CSS + Web Audio API sound synthesizer). Vite proxies `/api` and `/socket.io` to the server on a single origin in development.

**Tech Stack:** TypeScript, Node.js, npm workspaces, Vitest, Express, Socket.IO, Prisma (SQLite), bcryptjs, jsonwebtoken, zod, React 18+, Vite, Tailwind CSS, Lucide icons, Zustand (or React Context).

**Spec:** `docs/superpowers/specs/2026-12-27-uno-no-mercy-design.md`

## Global Constraints
- TypeScript end-to-end across `shared/`, `server/`, and `client/`.
- Runs completely locally with Node.js + npm + SQLite (no external cloud accounts or API keys).
- Server is strictly authoritative: `toPlayerView(state, viewerId)` must never expose opponents’ card faces or draw pile order.
- Original visual styling with distinct colors + colorblind-friendly icons/badges (no copyrighted Mattel artwork).
- Windows PowerShell friendly scripts (avoid bash-only syntax inside `package.json` scripts where possible).

## Review Focus
- **Draw pile exhaustion during large stacks or Color Roulette:** Reshuffling discards (keeping only the top discard) when drawing mid-stack or mid-roulette, and gracefully stopping roulette if both draw and discard piles have zero matching cards.
- **Wild Reverse Draw 4 in a 2-player game:** Reverses direction (still targeting the opponent in 2-player), adds +4 to `pendingDraw`, sets `activeColor`, and allows stacking with `>= 4` draw cards.
- **7–0 swap/rotate as final card & Mercy check:** Swapping/rotating executes first; if someone ends with 0 cards they win immediately; if someone receives 25+ cards they are knocked out immediately; if someone receives 1 card their UNO state resets with a fresh 3-second grace window.
- **Reconnect & reclaim seat race condition:** Player disconnecting holds seat for 60s, bot takes over at 60s, returning player can reclaim before match ends, and bot actions taken during absence never mutate the human’s stats or count as their forfeit loss if reclaimed.
- **Global vs Friends leaderboard filtering:** Solo bot matches and custom-rule lobbies (`Mercy !== 25`, stacking off, or 7–0 off) appear in Match History but are excluded from the Global Leaderboard.

---

### Task 1: Monorepo Workspace & Shared Types / Deck Builder

**Files:**
- Create: `package.json`
- Create: `tsconfig.base.json`
- Create: `shared/package.json`
- Create: `shared/tsconfig.json`
- Create: `shared/src/types.ts`
- Create: `shared/src/deck.ts`
- Create: `shared/src/index.ts`
- Test: `shared/src/deck.test.ts`

**Interfaces:**
- Produces:
  - Types in `shared/src/types.ts`: `CardColor`, `BaseColor`, `CardKind`, `Card`, `GameSettings`, `PlayerSlot`, `GameEvent`, `GameState`, `PlayerView`, `LobbySummary`, `LobbyState`, `BotDifficulty`, `WinReason`, `PendingAction`.
  - Functions in `shared/src/deck.ts`: `createNoMercyDeck(rng?: () => number): Card[]`, `shuffle<T>(items: T[], rng?: () => number): T[]`, `pickStartingDiscard(drawPile: Card[]): { card: Card; drawPile: Card[] }`, `isStandardRules(settings: GameSettings): boolean`.

- [ ] **Step 1: Scaffold root workspace, `shared/` package, and TypeScript config**
  - Create root `package.json` with `"workspaces": ["shared", "server", "client"]` and scripts for `build`, `test`, `dev`.
  - Define exact `GameSettings` defaults: `stacking: true`, `sevenZero: true`, `mercyThreshold: 25`, `drawUntilPlayable: false`, `turnTimerSeconds: 25`, `botDifficulty: 'NORMAL'`.
- [ ] **Step 2: Write failing tests in `shared/src/deck.test.ts`**
  - Verify `createNoMercyDeck()` returns exactly 168 cards with valid unique IDs.
  - Verify deck includes colored numbers `0`–`9`, `SKIP`, `REVERSE`, `DRAW_2`, `DRAW_4`, `SKIP_EVERYONE`, `DISCARD_ALL`, and wild cards `WILD_REVERSE_DRAW_4`, `WILD_DRAW_6`, `WILD_DRAW_10`, `WILD_COLOR_ROULETTE`.
  - Verify `pickStartingDiscard()` never returns a Wild, Action card, or `0` (returns a number card `1`–`9` and puts skipped cards back into `drawPile`).
  - Verify `isStandardRules(settings)` returns `true` only when `stacking === true && sevenZero === true && mercyThreshold === 25`.
- [ ] **Step 3: Run Vitest to confirm failure**
  - Run: `npm test --workspace=shared`
- [ ] **Step 4: Implement `shared/src/types.ts`, `shared/src/deck.ts`, `shared/src/index.ts`**
  - Implement clean immutable deck builder with injectable `rng` for deterministic testing.
- [ ] **Step 5: Run Vitest and TypeScript build to confirm pass**
  - Run: `npm test --workspace=shared` and `npm run build --workspace=shared`

### Task 2: Pure Game Engine Core

**Files:**
- Create: `shared/src/engine.ts`
- Modify: `shared/src/index.ts`
- Test: `shared/src/engine.test.ts`

**Interfaces:**
- Consumes: `Card`, `BaseColor`, `GameSettings`, `GameState`, `PlayerView`, `GameEvent` from `shared/src/types.ts` and helpers from `shared/src/deck.ts`.
- Produces:
  - `createGame(params: CreateGameParams): GameState`
  - `getPlayableCardIds(state: GameState, playerId: string): string[]`
  - `applyPlayCard(state: GameState, playerId: string, cardId: string, options?: { chosenColor?: BaseColor; targetPlayerId?: string }, now?: number): EngineResult`
  - `applyDraw(state: GameState, playerId: string, now?: number): EngineResult`
  - `applyPass(state: GameState, playerId: string, now?: number): EngineResult`
  - `applyRouletteColor(state: GameState, playerId: string, color: BaseColor, now?: number): EngineResult`
  - `applyCallUno(state: GameState, playerId: string, now?: number): EngineResult`
  - `applyCatchUno(state: GameState, catcherId: string, targetId: string, now?: number): EngineResult`
  - `toPlayerView(state: GameState, viewerId: string): PlayerView`

- [ ] **Step 1: Write failing tests in `shared/src/engine.test.ts`**
  - Stacking rules: `+2` → `+2`/`+4`/`Wild Reverse +4`/`+6`/`+10` allowed; `+6` cannot be stacked with `+4`; drawing stack applies Mercy check immediately.
  - Wild Reverse Draw 4 in 2-player & 4-player games.
  - `DISCARD_ALL` dumps all cards of matching color from hand and leaves played card on top; triggers Empty Hand win if hand becomes empty.
  - `SKIP_EVERYONE` keeps the turn on the same player.
  - `WILD_COLOR_ROULETTE` sets `pendingAction: { type: 'ROULETTE_COLOR', targetPlayerId }`, drawn wilds do not stop roulette, stops cleanly if deck + discard run out of that color, and checks Mercy after draw.
  - `7` swap & `0` rotate: playing as final card executes swap/rotate first and awards win to whoever ends with `0` cards; receiving 1 card resets UNO state with 3s grace window; receiving 25+ triggers Mercy KO.
  - `UNO` 3-second grace window: `applyCatchUno` blocked before 3s, succeeds after 3s with +2 penalty and KO credit to catcher; pre-call resets if turn ends without dropping to 1.
  - Reshuffle when draw pile runs empty mid-stack / mid-roulette.
  - `toPlayerView()` hides all opponents’ card arrays and draw pile contents.
- [ ] **Step 2: Run Vitest to confirm failure**
- [ ] **Step 3: Implement `shared/src/engine.ts`**
  - Pure state transitions returning `{ ok: true, state, events } | { ok: false, error }`.
  - Track `unoGraceUntil`, `lastStackAttackerId`, `knockoutsCaused`, `biggestStackDealt`, `biggestStackSurvived`, `cardsPlayed`, `unoCalls`, `unoCaught` per player.
- [ ] **Step 4: Run Vitest and build to confirm pass**
  - Run: `npm test --workspace=shared` and `npm run build --workspace=shared`

### Task 3: Bot AI Module

**Files:**
- Create: `shared/src/bot.ts`
- Modify: `shared/src/index.ts`
- Test: `shared/src/bot.test.ts`

**Interfaces:**
- Consumes: `GameState`, `BotDifficulty`, `BaseColor` and `getPlayableCardIds` from `shared/src/engine.ts`.
- Produces:
  - `type BotAction = { type: 'CALL_UNO' } | { type: 'ROULETTE_COLOR'; color: BaseColor } | { type: 'PLAY'; cardId: string; chosenColor?: BaseColor; targetPlayerId?: string } | { type: 'DRAW' } | { type: 'PASS' }`
  - `chooseBotAction(state: GameState, botId: string, difficulty: BotDifficulty, rng?: () => number): BotAction`

- [ ] **Step 1: Write failing tests in `shared/src/bot.test.ts`**
  - Bot picks a valid roulette color when targeted by `ROULETTE_COLOR`.
  - Bot always returns a valid playable card when one exists (and prefers stacking when `pendingDraw > 0`).
  - Bot calls UNO when playing down to 1 card (high probability on Normal/Ruthless).
  - Ruthless bot targets player with fewest cards on a `7` swap and picks its most common color for Wilds.
- [ ] **Step 2: Run Vitest to confirm failure**
- [ ] **Step 3: Implement `shared/src/bot.ts`**
- [ ] **Step 4: Run Vitest and build to confirm pass**

### Task 4: Server Foundation, Prisma Schema & Auth API

**Files:**
- Create: `server/package.json`
- Create: `server/tsconfig.json`
- Create: `server/.env.example`
- Create: `server/prisma/schema.prisma`
- Create: `server/src/config.ts`
- Create: `server/src/db.ts`
- Create: `server/src/middleware/auth.ts`
- Create: `server/src/routes/auth.ts`
- Create: `server/src/routes/profile.ts`
- Create: `server/src/app.ts`
- Create: `server/src/index.ts`
- Test: `server/src/routes/auth.test.ts`

**Interfaces:**
- Produces:
  - Prisma models: `User`, `Friendship`, `Match`, `MatchParticipant`, `UserStats`.
  - Express endpoints: `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`, `PATCH /api/profile`, `GET /api/users/search?q=`.
  - Helper `verifyToken(token: string): { userId: string } | null` used by Socket.IO handshake.

- [ ] **Step 1: Create `server/` package, Prisma schema, and push SQLite DB**
  - Define exact fields from Spec §6.2 including `Match.humanCount`, `Match.isPublic`, `Match.standardRules`, `MatchParticipant.forfeited`, `MatchParticipant.biggestStackSurvived`, and `UserStats.biggestStackSurvived`.
- [ ] **Step 2: Write `server/src/routes/auth.test.ts` covering register, duplicate email/username rejection, login, `/me`, logout, profile update, and user search**
- [ ] **Step 3: Implement auth middleware, routes, Express app factory, and server entrypoint**
  - Hash passwords with `bcryptjs`; sign JWT with `jsonwebtoken`; set HTTP-only `uno_token` cookie and also accept `Authorization: Bearer`.
  - Validate payloads with `zod`.
- [ ] **Step 4: Run Prisma generate/db push, build, and auth tests**

### Task 5: Friends, Leaderboard & Match History API

**Files:**
- Create: `server/src/services/matchService.ts`
- Create: `server/src/routes/friends.ts`
- Create: `server/src/routes/leaderboard.ts`
- Create: `server/src/routes/matches.ts`
- Modify: `server/src/app.ts`
- Test: `server/src/services/matchService.test.ts`

**Interfaces:**
- Produces:
  - `recordCompletedMatch(input: CompletedMatchInput): Promise<string>` — writes `Match`, `MatchParticipant` rows, and updates `UserStats` respecting §6.2.1 eligibility rules.
  - Endpoints: `GET /api/friends`, `POST /api/friends/request`, `POST /api/friends/:id/respond`, `DELETE /api/friends/:id`, `GET /api/leaderboard?scope=global|friends&metric=wins|winRate|knockouts`, `GET /api/matches/history`.

- [ ] **Step 1: Write failing tests for `recordCompletedMatch` & leaderboard eligibility**
  - Verify solo bot match is saved in Match History but does not update Global Leaderboard stats/win streaks.
  - Verify custom-rule lobby (`mercyThreshold: 20`) appears in Match History and personal stats, excluded from Global Leaderboard.
  - Verify 2-human standard-rules match updates Global Leaderboard, Friends Leaderboard, and personal stats.
- [ ] **Step 2: Implement `matchService.ts` and REST routes (`friends`, `leaderboard`, `matches`)**
- [ ] **Step 3: Wire routes into `server/src/app.ts`**
- [ ] **Step 4: Run tests and build**

### Task 6: Real-Time Socket.IO Lobby & Game Server

**Files:**
- Create: `server/src/socket/presence.ts`
- Create: `server/src/socket/lobbyManager.ts`
- Create: `server/src/socket/gameManager.ts`
- Create: `server/src/socket/index.ts`
- Create: `server/src/routes/lobbies.ts`
- Modify: `server/src/app.ts`
- Modify: `server/src/index.ts`

**Interfaces:**
- Consumes: `shared` game engine & bot AI, `verifyToken`, `recordCompletedMatch`, `db`.
- Produces:
  - REST endpoints: `GET /api/lobbies`, `POST /api/lobbies`, `GET /api/lobbies/:code`.
  - Socket.IO events matching Spec §6.4: presence/friend invites, lobby join/leave/ready/settings/addBot/removeBot/kick/chat/start/state, game playCard/draw/pass/callUno/catchUno/selectRouletteColor/react/state/event/error/over.

- [ ] **Step 1: Implement `presence.ts` tracking online/in-lobby/in-game status per `userId` and active socket IDs**
- [ ] **Step 2: Implement `lobbyManager.ts` & `routes/lobbies.ts`**
  - 6-character alphanumeric room codes, 2–6 seat limit, host transfer on host leave, bot slots, ready checks, lobby chat, friend invite emission.
- [ ] **Step 3: Implement `gameManager.ts`**
  - Authoritative state per active room; broadcasts sanitized `toPlayerView(state, viewerId)` individually to each human socket.
  - Turn timer (`15` / `25` / `45` / `0`=Off) auto-draw/pass on expiry.
  - 60-second disconnect grace window → seamless AI bot takeover → human can reclaim seat if returning before match ends.
  - Bot loop with 750–1200ms human-readable turn delay.
  - On match end, calls `recordCompletedMatch()` and emits `game:over`.
- [ ] **Step 4: Wire Socket.IO into `server/src/index.ts` and verify server compiles and starts cleanly**

### Task 7: Client Shell, Design System, Auth & Navigation

**Files:**
- Create: `client/package.json`
- Create: `client/tsconfig.json`
- Create: `client/vite.config.ts`
- Create: `client/index.html`
- Create: `client/src/index.css`
- Create: `client/src/lib/api.ts`
- Create: `client/src/lib/socket.ts`
- Create: `client/src/lib/audio.ts`
- Create: `client/src/lib/avatars.ts`
- Create: `client/src/store/useAppStore.ts`
- Create: `client/src/components/Layout.tsx`
- Create: `client/src/pages/AuthPage.tsx`
- Create: `client/src/pages/HomePage.tsx`
- Create: `client/src/pages/FriendsPage.tsx`
- Create: `client/src/pages/LeaderboardPage.tsx`
- Create: `client/src/pages/ProfilePage.tsx`
- Create: `client/src/App.tsx`
- Create: `client/src/main.tsx`

**Interfaces:**
- Consumes: Server REST API & Socket.IO events via Vite proxy (`/api` and `/socket.io`).
- Produces: Complete authenticated web app shell with routing/views, persistent socket connection, synthesized Web Audio SFX (`playCardFlick`, `playStackHit`, `playUno`, `playRoulette`, `playKnockout`, `playVictory`, `playTick`, with mute toggle), invite toast notifications, Friends, Leaderboard, and Profile/Match History pages.

- [ ] **Step 1: Scaffold `client/` with Vite, React, TypeScript, Tailwind CSS, Lucide icons, and `socket.io-client`**
- [ ] **Step 2: Build API client, Socket singleton, Web Audio synthesizer, avatar presets, and Zustand store**
- [ ] **Step 3: Build vibrant dark-felt aesthetic tokens in `index.css` and `Layout.tsx` shell**
- [ ] **Step 4: Build `AuthPage`, `HomePage`, `FriendsPage`, `LeaderboardPage`, `ProfilePage`, and `App.tsx`**
- [ ] **Step 5: Run `npm run build --workspace=client` to verify zero TS/Vite errors**

### Task 8: Lobby Browser & Pre-Game Lobby Room UI

**Files:**
- Create: `client/src/components/CreateLobbyModal.tsx`
- Create: `client/src/pages/LobbiesPage.tsx`
- Create: `client/src/pages/LobbyRoomPage.tsx`
- Modify: `client/src/App.tsx`

**Interfaces:**
- Consumes: `useAppStore`, `api`, `socket`, `LobbySummary`, `LobbyState`, `GameSettings`.
- Produces: Public lobby browser, join-by-code, create lobby modal, 6-seat pre-game lobby room with copyable code/link, ready toggle, host settings panel, Add/Remove Bot, Kick, Friend Invite drawer, Lobby Chat, and *Start Match* trigger.

- [ ] **Step 1: Build `CreateLobbyModal` and `LobbiesPage` (filterable public list + join by code)**
- [ ] **Step 2: Build `LobbyRoomPage` with seat grid, host controls, live rule toggles, invite drawer, and chat**
- [ ] **Step 3: Verify client build passes**

### Task 9: Live Game Table UI & Interactions

**Files:**
- Create: `client/src/components/GameCard.tsx`
- Create: `client/src/components/MercyMeter.tsx`
- Create: `client/src/components/ColorPickerModal.tsx`
- Create: `client/src/components/SwapTargetModal.tsx`
- Create: `client/src/components/MatchOverModal.tsx`
- Create: `client/src/components/RulesSheetModal.tsx`
- Create: `client/src/pages/GameTablePage.tsx`
- Modify: `client/src/App.tsx`

**Interfaces:**
- Consumes: `PlayerView`, `GameEvent`, `Card`, `BaseColor`, `socket`, `audio`.
- Produces: Full interactive responsive felt-table game UI with colorblind-friendly card glyphs, fanned sortable hand with playable-card glow, center draw/discard + direction arrow + pulsing `DRAW +N!` stack badge, opponent ring with Mercy danger meters & `Catch UNO` buttons, `UNO!` button, Color/Swap/Roulette modals, quick emoji reactions, floating event toasts, sound mute, turn countdown ring, and Match Over summary.

- [ ] **Step 1: Build `GameCard` (crisp tactile styling for all 10+ card types with colorblind icons) and `MercyMeter`**
- [ ] **Step 2: Build contextual modals (`ColorPickerModal`, `SwapTargetModal`, `MatchOverModal`, `RulesSheetModal`)**
- [ ] **Step 3: Build `GameTablePage` wiring every server event, sound effect, animation toast, reaction pop, and reclaim/leave flow**
- [ ] **Step 4: Run `npm run build --workspace=client` to confirm clean build**

### Task 10: End-to-End Verification & Smoke Test

- [ ] **Step 1: Run full test suite across all workspaces (`shared` + `server`)**
- [ ] **Step 2: Run full production builds (`shared` + `server` + `client`)**
- [ ] **Step 3: Smoke test starting the server and probing `/api/auth/me` and `/api/lobbies` (in the same command, shutting down cleanly afterward)**
- [ ] **Step 4: Add a concise `README.md` explaining local setup & how to play**
