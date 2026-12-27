# UNO Show ’em No Mercy — Online Multiplayer Web App

A full-stack real-time multiplayer **UNO Show ’em No Mercy** web app with persistent accounts, friends lists, public & private lobbies, leaderboards, match history, AI bots, synthesized Web Audio sound effects, and an authoritative server-side game engine.

## Features
- **No Mercy Rule Engine** (server-authoritative — hidden hands never leak to clients)
  - **Stacking** — stack `+2`, `+4`, `Wild Reverse +4`, `Wild +6`, and `Wild +10` (equal or higher value)
  - **Mercy Rule** — hit 25+ cards and you’re immediately knocked out; last player standing wins
  - **7–0 Rule** — `7` swaps hands with a player of your choice; `0` rotates all active hands in turn order
  - **Action & Wild Cards** — `Skip`, `Reverse`, `Skip Everyone`, `Discard All`, `Wild Reverse Draw 4`, `Wild Draw 6`, `Wild Draw 10`, and `Wild Color Roulette`
  - **UNO! & Catch UNO** — 3-second grace window after dropping to 1 card; catch opponents for +2 cards
- **Accounts & Profiles** — sign up, sign in, customize display name, avatar icon, and color
- **Friends & Presence** — search users, send/accept/decline requests, live online/in-lobby/in-match status, and one-click lobby invites
- **Lobbies** — public lobby browser, private 6-character room codes, host rule controls, AI bot seats, ready checks, and table chat
- **Progression** — Match History (all games), Friends Leaderboard (human multiplayer), and Global Leaderboard (2+ human players with standard rules)
- **Resilience** — turn timers, 60-second reconnect grace window, automatic AI bot takeover, and seat reclaim

## Project Structure
- `shared/` — TypeScript types, 168-card deck builder, pure game engine, and bot AI (`@uno/shared`)
- `server/` — Express + Socket.IO + Prisma (SQLite) backend (`@uno/server`)
- `client/` — React + Vite + TypeScript + Tailwind CSS frontend (`@uno/client`)

## Running Locally

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Prepare the database & shared package:**
   ```bash
   npm run build:shared
   npm run prisma:generate --workspace=server
   npm run prisma:push --workspace=server
   ```

3. **Start the server and client (in two terminals):**
   ```bash
   npm run dev:server
   ```
   ```bash
   npm run dev:client
   ```

4. **Open the app:**  
   Visit `http://localhost:5173` (Vite proxies `/api` and `/socket.io` to `http://localhost:3001`).

## Running Tests & Production Builds
```bash
npm test
npm run build
```
