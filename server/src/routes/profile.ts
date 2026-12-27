import { Router } from 'express';
import { z } from 'zod';
import { db } from '../db.js';
import { requireAuth, type AuthedRequest } from '../middleware/auth.js';

export const profileRouter = Router();

const updateProfileSchema = z.object({
  displayName: z.string().trim().min(2).max(24).optional(),
  avatarId: z.string().trim().min(1).max(24).optional(),
  avatarColor: z.string().trim().regex(/^#[0-9a-fA-F]{6}$/).optional(),
});

profileRouter.patch('/profile', requireAuth, async (req: AuthedRequest, res) => {
  const parsed = updateProfileSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid profile data' });
    return;
  }

  const user = await db.user.update({
    where: { id: req.userId },
    data: {
      ...(parsed.data.displayName !== undefined ? { displayName: parsed.data.displayName } : {}),
      ...(parsed.data.avatarId !== undefined ? { avatarId: parsed.data.avatarId } : {}),
      ...(parsed.data.avatarColor !== undefined ? { avatarColor: parsed.data.avatarColor } : {}),
    },
    select: {
      id: true,
      username: true,
      email: true,
      displayName: true,
      avatarId: true,
      avatarColor: true,
      createdAt: true,
      stats: true,
    },
  });

  res.json({ user });
});

profileRouter.get('/users/search', requireAuth, async (req: AuthedRequest, res) => {
  const q = String(req.query.q || '').trim().toLowerCase();
  if (q.length < 2) {
    res.json({ users: [] });
    return;
  }

  const users = await db.user.findMany({
    where: {
      id: { not: req.userId },
      OR: [
        { username: { contains: q } },
        { displayName: { contains: q } },
      ],
    },
    take: 15,
    select: {
      id: true,
      username: true,
      displayName: true,
      avatarId: true,
      avatarColor: true,
    },
  });

  res.json({ users });
});
