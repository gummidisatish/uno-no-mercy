# UNO Show ’em No Mercy — Online Multiplayer Web App Design

**Date:** 2026-12-27  
**Size:** Full project (full-stack real-time multiplayer web application)

## 1. Intent & Why

Build a polished, real-time online multiplayer web app for **UNO Show ’em No Mercy** that feels like a real commercial game app rather than a quick browser toy. Players can create persistent accounts, add friends, browse or create lobbies, invite friends into private or public rooms, play authentic No Mercy rules with crisp animations and sound effects, and track their stats, match history, and leaderboard rank.

## 2. Goals, Non-Goals, and Anti-Goals

### Goals
- **Authentic UNO Show ’em No Mercy gameplay** with strict server-side rule enforcement: stacking draw cards, Mercy Rule (25+ cards = knocked out), 7–0 hand swap/rotate, Discard All, Skip Everyone, Wild Reverse Draw 4, Wild Draw 6, Wild Draw 10, and Wild Color Roulette.
- **Real-time online multiplayer** for 2–6 players per match (with optional AI bots to fill empty seats or test solo).
- **Full account system**: registration, login, logout, persistent sessions, customizable profile (username, display name, avatar preset/color).
- **Persistent social & lobby system**: friends list (send/accept/decline/remove requests, online presence), public & private lobbies with shareable room codes/invite links, host controls, ready states, and direct friend invites.
- **Progression & history**: player stats (games played, wins, knockouts caused, knocked out count, biggest stack survived/dealt, win streak), match history list, and global/friends leaderboard.
- **Responsive, tactile UI**: works smoothly on desktop and mobile browsers, with card animations, danger meter near 25 cards, quick reactions/chat, and synthesized Web Audio sound effects (with mute toggle).
- **Local-first dev experience**: runs completely locally out of the box with SQLite (no external cloud accounts or API keys required), while remaining easy to swap to PostgreSQL for deployment.

### Non-Goals
- Native iOS/Android app store builds (responsive web app / PWA-ready only).
- Real-money wagering, microtransactions, cosmetics shop, or ad integrations.
- Voice/video chat (quick chat / emoji reactions + text lobby chat only).
- Automated ranked ELO matchmaking queues (public lobby browser + leaderboard covers discovery and competition).
- OAuth social logins (email/username + password auth only for v1).

### Anti-Goals
- **Never trust the client with hidden information.** Sending opponents’ card faces over WebSockets or letting clients validate their own plays makes the app trivially cheatable.
- **Never leave a match stuck** when a player disconnects or goes AFK — turn timers, disconnect grace windows, and automatic bot takeover keep matches moving.
- **Never feel sluggish or sterile** — clunky page reloads, plain unstyled lists, or confusing stacking states would ruin the chaotic fun of No Mercy.

## 3. Constraints
- **Stack:** TypeScript end-to-end.
- **Local run:** Must work locally with standard Node.js + npm without external services.
- **Database:** SQLite via Prisma in development; Prisma schema kept clean and portable to PostgreSQL.
- **Brand note:** Use clean, original visual styling inspired by classic vibrant tabletop card games (distinct colors, crisp icons/badges for colorblind clarity) rather than ripping copyrighted Mattel artwork assets.

## 4. Approaches Considered

1. **React + TypeScript frontend + Node.js / Express / Socket.IO authoritative game server + Prisma / SQLite *(Chosen)***
   - Dedicated stateful game server owns every lobby and active match, strictly projects per-player state (hiding opponents’ hands), validates every move, and handles tight race conditions (stacking, UNO calls, turn timers, reconnects). REST API + Prisma handle accounts, friends, stats, and match history.
   - *Trade-offs:* Runs a Node server alongside the frontend and requires a WebSocket-capable host in production (Railway, Render, Fly.io), but gives us the snappiest, fairest real-time card game architecture and runs locally with zero external setup.
2. **React / Next.js + Supabase (Auth, Postgres, Realtime)**
   - Less auth boilerplate, but true hidden-hand server-authoritative card logic still requires Edge Functions or a separate game server, plus external Supabase project setup before running locally.
3. **React / Next.js + Firebase (Auth, Firestore, Cloud Functions)**
   - Easy basic sync, but Cloud Functions introduce latency/cold-start friction for fast stacking and UNO-call windows, plus external Firebase project setup first.

**Why Approach 1:** Best fit for a fast, fair, hidden-hand multiplayer card game with zero external setup blockers during development.

## 5. Product Design (What Users See & Do)

### 5.1 Screens & Navigation
- **Auth Screen** — Sign up / Sign in tabs with username, email, password, inline validation, and clean tabletop-themed backdrop.
- **Home / Hub** — Persistent navigation (Play / Lobbies, Friends, Leaderboard, Profile/History). Quick actions: *Create Lobby*, *Join by Code*, *Quick Play vs Bots*, and live online friends strip.
- **Lobby Browser** — Filterable list of open public lobbies showing host name, player count (e.g., `3/6`), rule toggles summary, and status (*Waiting* / *In Game*).
- **Lobby Room (Pre-Game)** — Shareable 6-character room code + copy link button, seat grid (2–6 seats) with player avatars, host crown, ready badges, *Add Bot* / *Remove Bot* / *Kick* controls for host, match settings panel (turn timer, stacking enabled, 7–0 rule, Mercy threshold defaulting to 25, private/public toggle, bot difficulty), invite-friend drawer, lobby chat, and *Start Match* button (host only, requires ≥ 2 players/bots).
- **Live Game Table** —
  - Responsive oval felt table layout: current player’s fanned hand at the bottom (grouped/sortable by color or value, scrollable/wrapped cleanly on mobile), opponents positioned around the top and sides.
  - Center area: draw pile, discard pile, active color badge (with shape/icon for accessibility), direction-of-play ring/arrow, and a pulsing **Stack Counter badge** (e.g., `DRAW +14!`) whenever a draw chain is active.
  - Per-player card count badge with a **Mercy Danger Meter** that shifts green → amber → pulsing red as hand size approaches 25.
  - Action controls: prominent **UNO!** button (active when down to 2 cards before playing or 1 card after), **Catch UNO** button on vulnerable opponents, **Draw / Pass** button, **Emoji Reaction** pop-up button, and **Mute / Leave / Rules Cheat-Sheet** icons.
  - Contextual modals: **Choose Color** (for Wilds), **Swap Hand Target** (for playing a 7), **Color Roulette Guess** (for target of Wild Color Roulette), and **Match Over Summary** (winner, knockouts, final standings, MVP/stats deltas, *Play Again / Return to Lobby*).
- **Friends Page** — Search users by username, send/accept/decline friend requests, see online/in-lobby/in-game status, one-click *Invite to Lobby* (when in a lobby) or *Join Lobby*.
- **Leaderboard Page** — Tabs for *Global* and *Friends*; rank by Wins, Win Rate (min 3 games), or Total Knockouts.
- **Profile & Match History Page** — Edit display name & avatar color/icon, view lifetime stats cards, and browse recent matches with placements, player list, win method (*Empty Hand* vs *Last Standing*), duration, and date.

### 5.2 Complete UNO Show ’em No Mercy Rule Engine
All game logic lives in a shared, pure TypeScript engine (`shared/game-engine`) executed authoritatively on the server and reused for client-side preview/highlighting (e.g., highlighting playable cards).

- **Colors:** Red, Yellow, Green, Blue (plus Wild / colorless).
- **Deck Composition (No Mercy inspired, 168 cards total):**
  - Numbers `0`–`9` across all 4 colors (standard No Mercy distribution with generous action/draw density).
  - Colored Actions:
    - **Skip** (skips next player)
    - **Reverse** (reverses direction; in 2-player play acts like Skip)
    - **Draw 2** (`+2`)
    - **Draw 4** (`+4`, colored)
    - **Skip Everyone** (all other players skipped; player goes again)
    - **Discard All** (discards all cards in hand matching that card’s color together; the played card remains on top)
  - Wild Cards:
    - **Wild Reverse Draw 4** (reverses direction, adds +4 to stack, chooser picks color)
    - **Wild Draw 6** (+6 to stack, chooser picks color)
    - **Wild Draw 10** (+10 to stack, chooser picks color)
    - **Wild Color Roulette** (next player chooses a color, then draws cards one by one until they draw a card of that color; all drawn cards go into their hand and their turn is skipped — Note: cannot be stacked on top of pending draws, and cannot be deflected once triggered. *Builder call:* drawn Wild cards do not match the guessed color; only cards of the exact named color stop the roulette.)
- **Stacking Rule (on by default):**
  - While a draw penalty stack is active (`pendingDraw > 0`), the next player may **only** play a draw card whose draw value is **greater than or equal to** the top draw card’s value (e.g., `+2` can be stacked with `+2`, `+4`, `Wild Reverse +4`, `Wild +6`, `Wild +10`; `+6` can only be stacked with `+6` or `+10`).
  - Playing a draw card resets the color choice if it’s Wild, adds its value to `pendingDraw`, and passes to the next player (or reverses first for `Wild Reverse +4`).
  - If the player cannot or chooses not to stack, they draw `pendingDraw` cards at once, lose their turn, and the stack resets.
  - **Mercy Check runs immediately after drawing** — if the drawn total puts them at `>= 25` cards, they are knocked out.
- **Mercy Rule (default threshold: 25, configurable in lobby 20–30):**
  - Any player whose hand reaches the Mercy threshold at any point (normal draw, stack penalty, roulette, UNO penalty, or hand swap receiving 25+) is immediately **eliminated (knocked out)**.
  - Their cards are placed aside/shuffled back into the draw pile as needed; turn advances cleanly to the next active player.
  - The player who caused the draw/elimination receives a **Knockout** credit in match stats.
- **First Flipped Discard Card:** Re-shuffle/bury any Wild or Action card (and `0` when 7–0 is enabled) until a number card `1`–`9` starts the discard pile, avoiding unfair turn-1 draw penalties or forced roulette.
- **7–0 Rule (on by default, configurable in lobby):**
  - Playing a **7** requires choosing another active player and swapping entire hands with them.
  - Playing a **0** rotates every active player’s hand one seat in the current direction of play.
  - Playing a **7** or **0** as your final card still executes the swap/rotation; whoever ends up with `0` cards after the swap/rotation resolves wins immediately.
  - Any player receiving a 1-card hand via `7` or `0` resets to uncalled UNO with a fresh 3-second grace window.
- **Normal Draw Behavior:**
  - On your turn (when no draw stack is active), if you draw instead of playing: you draw **1 card** (or optionally "draw until playable" — *Builder call:* default to **draw 1 card** with a lobby toggle for *Draw Until Playable* so pacing stays snappy in online play). If the drawn card is playable, you may play it immediately or pass.
- **UNO Call & Penalty:**
  - When playing down to **1 card**, a player should press **UNO!** (either right before playing from 2 cards, or within a **3-second grace window** after playing down to 1 card).
  - During the 3-second grace window, `Catch UNO` is blocked. Once it expires, any active opponent can press **Catch UNO** until the player calls UNO or their hand size changes.
  - Pre-calling UNO with 2 cards lasts only through that player’s current turn and resets if they draw or are skipped instead of dropping to 1 card.
  - Caught players immediately draw **2 penalty cards** (subject to the Mercy Rule check, with KO credit to the catcher).
- **Win Conditions:**
  - **Empty Hand:** First active player to play their last card (after resolving any 7/0 swap or Discard All) wins.
  - **Last Standing:** If Mercy Rule eliminations leave only 1 active player, that player wins immediately.
- **Deck Reshuffle:** Whenever the draw pile runs empty, shuffle all discard cards except the top card back into the draw pile.

## 6. Technical Architecture

### 6.1 Workspace Layout
Single repository using npm workspaces:
- `shared/` — Shared TypeScript types, card definitions, constants, and pure deterministic `game-engine` functions (deck builder, rule validator, playable card checker, turn resolver, Mercy checker, bot move selector).
- `server/` — Node.js + Express + Socket.IO + Prisma (SQLite) backend.
  - Auth via `bcryptjs` password hashing + `jsonwebtoken` (JWT stored in HTTP-only cookie + passed cleanly to Socket.IO handshake via cookie or auth token).
  - In-memory active room/match registry synced to Socket.IO rooms; finalized matches persisted to SQLite via Prisma.
  - Strict server-side state sanitizer (`toPlayerView(gameState, viewerId)`) so each client only receives their own full hand, opponents’ card counts, discard top, and public metadata.
- `client/` — React + Vite + TypeScript + Tailwind CSS frontend.
  - State management with clean React Context/Zustand stores for auth, social/presence, lobby, and active game state.
  - Web Audio API sound synthesizer module (card flick, shuffle, stack escalate, UNO alert, roulette spin, knockout boom, victory fanfare).
  - Socket.IO client wrapper with automatic reconnect and token refresh.

### 6.2 Database Schema (Prisma / SQLite)
- `User`: `id`, `username` (unique), `email` (unique), `passwordHash`, `displayName`, `avatarId`, `avatarColor`, `createdAt`, `lastSeenAt`.
- `Friendship`: `id`, `requesterId`, `addresseeId`, `status` (`PENDING` | `ACCEPTED` | `DECLINED`), `createdAt`, `updatedAt`. Unique pair constraint.
- `Match`: `id`, `roomCode`, `winReason` (`EMPTY_HAND` | `LAST_STANDING`), `winnerId`, `startedAt`, `endedAt`, `durationSeconds`, `settingsJson`, `playerCount`, `humanCount`, `isPublic`, `standardRules`.
- `MatchParticipant`: `id`, `matchId`, `userId` (nullable for bots), `isBot`, `botName`, `placement`, `forfeited`, `knockedOut`, `knockoutsCaused`, `cardsPlayed`, `biggestStackDealt`, `biggestStackSurvived`, `finalCardCount`, `unoCalls`, `unoCaught`.
- `UserStats` (or aggregated query/cached fields on `User`): `gamesPlayed`, `wins`, `knockoutsCaused`, `timesKnockedOut`, `biggestStackDealt`, `biggestStackSurvived`, `currentStreak`, `bestStreak`.

### 6.2.1 Stats & Leaderboard Eligibility
- **Match History** records every completed match (including solo *Quick Play vs Bots* and private custom-rule lobbies).
- **Global Leaderboard** only includes matches with **`humanCount >= 2`** and **`standardRules === true`** (Stacking ON, 7–0 Rule ON, Mercy Threshold = 25).
- **Friends Leaderboard & Personal Stats** include all human multiplayer matches (including private friend lobbies and custom rules), excluding solo bot-only games from win streaks/leaderboard totals.
- **Knockout & Stack Credit:** When a player hits the Mercy threshold, KO credit goes to the last player whose action (draw card, roulette, 7-swap, 0-rotate, or `Catch UNO`) pushed them to `>= threshold`. Voluntary self-draws award no attacker KO credit. `biggestStackDealt` tracks the largest `pendingDraw` total on a stack the player contributed to; `biggestStackSurvived` tracks the largest `pendingDraw` the player absorbed without being knocked out.

### 6.3 REST API Surface
- `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`
- `PATCH /api/profile` (displayName, avatarId, avatarColor)
- `GET /api/users/search?q=`
- `GET /api/friends`, `POST /api/friends/request`, `POST /api/friends/:id/respond`, `DELETE /api/friends/:id`
- `GET /api/lobbies` (public waiting/in-game lobbies), `POST /api/lobbies`, `GET /api/lobbies/:code`
- `GET /api/leaderboard?scope=global|friends&metric=wins|winRate|knockouts`
- `GET /api/matches/history` (paginated recent matches for current user)

### 6.4 Socket.IO Events
- **Presence & Social:** `presence:update`, `friend:request`, `friend:updated`, `lobby:invite`
- **Lobby:** `lobby:join`, `lobby:leave`, `lobby:ready`, `lobby:settings`, `lobby:addBot`, `lobby:removeBot`, `lobby:kick`, `lobby:chat`, `lobby:start`, `lobby:state`
- **Game:**
  - Client → Server: `game:playCard` (cardId, chosenColor?, targetPlayerId?), `game:draw`, `game:pass`, `game:callUno`, `game:catchUno` (targetPlayerId), `game:selectRouletteColor` (color), `game:react` (emoji)
  - Server → Client: `game:state` (per-player sanitized view), `game:event` (animation/toast feed: stack increased, knockout, 7-swap, 0-rotate, UNO called/caught, roulette draw sequence), `game:error`, `game:over`

### 6.5 Disconnects, Turn Timers & Bots
- **Turn Timer:** Default 25s (configurable in lobby: 15s / 25s / 45s / Off). On timeout: if drawing is required, auto-draw; otherwise draw 1 and pass.
- **Reconnect Grace:** If a player disconnects during an active match, they hold their seat for 60 seconds with automatic reconnect restoration on page reload. After 60s (or if they explicitly leave), an AI bot seamlessly takes over their seat so the match keeps moving. A disconnected player who returns before the match ends can **reclaim their seat** from the bot; otherwise they receive a **forfeit** finish and the bot’s subsequent stats do not count as the human’s.
- **Bot AI:** Easy/Normal/Ruthless difficulty levels. Evaluates stacking priority (prefers saving biggest wilds when hand is safe, dumps +10 when targeted), targets the leader with 7-swaps and danger-level players for knockouts, remembers to call UNO, and plays cleanly on human-readable delays (700–1300ms) so turns feel lively and followable.

## 7. Builder Calls & Minor Defaults
- Default deck uses the 168-card No Mercy style composition with clear colorblind-friendly icons on every card.
- Default match settings: Stacking ON, 7–0 Rule ON, Mercy Threshold = 25, Draw 1 (with optional Draw Until Playable toggle), Turn Timer = 25s.
- Wild cards drawn during **Wild Color Roulette** do not satisfy the guessed color; only cards matching the named color stop the roulette draw.
- Auth uses HTTP-only JWT cookie + bearer fallback for seamless Socket.IO + REST auth on localhost.
- Vite dev server proxies `/api` and `/socket.io` to the Express/Socket.IO backend so everything works on a single origin in development.
- Rate/input validation using `zod` on REST endpoints and Socket payloads.

## 8. What’s Left to the Builder
- Exact CSS/Tailwind visual design tokens, card layout polish, micro-animations, and responsive breakpoints (aim for crisp, vibrant tabletop feel with dark-felt table surface and high-contrast cards).
- Exact sound synthesis envelopes in Web Audio API.
- Automated test suite structure for the `shared/game-engine` (recommended: Vitest covering stacking, Mercy KO, 7–0 swaps, Discard All, Skip Everyone, Color Roulette, UNO penalty, and win conditions).
