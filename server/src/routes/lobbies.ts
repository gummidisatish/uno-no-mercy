import { Router } from 'express';
import { z } from 'zod';
import { db } from '../db.js';
import { requireAuth, type AuthedRequest } from '../middleware/auth.js';
import { lobbyManager } from '../socket/lobbyManager.js';

export const lobbiesRouter = Router();

const createLobbySchema = z.object({
  name: z.string().trim().min(2).max(32).optional(),
  isPublic: z.boolean().optional(),
  maxPlayers: z.number().int().min(2).max(6).optional(),
  quickBots: z.number().int().min(0).max(5).optional(),
  settings: z
    .object({
      stacking: z.boolean().optional(),
      sevenZero: z.boolean().optional(),
      mercyThreshold: z.number().int().min(20).max(30).optional(),
      drawUntilPlayable: z.boolean().optional(),
      turnTimerSeconds: z.number().int().optional(),
      botDifficulty: z.enum(['EASY', 'NORMAL', 'RUTHLESS']).optional(),
    })
    .optional(),
});

lobbiesRouter.get('/', requireAuth, (_req, res) => {
  res.json({ lobbies: lobbyManager.listPublic() });
});

lobbiesRouter.post('/', requireAuth, async (req: AuthedRequest, res) => {
  const parsed = createLobbySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid lobby settings' });
    return;
  }

  const user = await db.user.findUnique({
    where: { id: req.userId },
    select: {
      id: true,
      username: true,
      displayName: true,
      avatarId: true,
      avatarColor: true,
    },
  });
  if (!user) {
    res.status(404).json({ error: 'User not found' });
    return;
  }

  const lobby = lobbyManager.createLobby(user, parsed.data);
  res.status(201).json({ lobby });
});

lobbiesRouter.get('/:code', requireAuth, (req, res) => {
  const lobby = lobbyManager.getLobby(String(req.params.code));
  if (!lobby) {
    res.status(404).json({ error: 'Lobby not found' });
    return;
  }
  res.json({ lobby });
});
