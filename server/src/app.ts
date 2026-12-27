import path from 'node:path';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import { config } from './config.js';
import { authRouter } from './routes/auth.js';
import { friendsRouter } from './routes/friends.js';
import { leaderboardRouter } from './routes/leaderboard.js';
import { lobbiesRouter } from './routes/lobbies.js';
import { matchesRouter } from './routes/matches.js';
import { profileRouter } from './routes/profile.js';

export function createApp() {
  const app = express();

  app.use(
    cors({
      origin: config.clientOrigin,
      credentials: true,
    })
  );
  app.use(express.json());
  app.use(cookieParser());

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'uno-no-mercy-server' });
  });

  app.use('/api/auth', authRouter);
  app.use('/api', profileRouter);
  app.use('/api/friends', friendsRouter);
  app.use('/api/lobbies', lobbiesRouter);
  app.use('/api/leaderboard', leaderboardRouter);
  app.use('/api/matches', matchesRouter);

  // Serve built React client in production (single-service deploy)
  const __dirname = path.dirname(fileURLToPath(import.meta.url));
  const clientDist = path.resolve(__dirname, '../../client/dist');
  if (existsSync(clientDist)) {
    app.use(express.static(clientDist));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api') || req.path.startsWith('/socket.io')) {
        next();
        return;
      }
      res.sendFile(path.join(clientDist, 'index.html'));
    });
  }

  return app;
}
