import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { z } from 'zod';
import { db } from '../db.js';
import {
  clearAuthCookie,
  requireAuth,
  setAuthCookie,
  signToken,
  type AuthedRequest,
} from '../middleware/auth.js';

export const authRouter = Router();

const registerSchema = z.object({
  username: z
    .string()
    .trim()
    .min(3, 'Username must be at least 3 characters')
    .max(20, 'Username must be at most 20 characters')
    .regex(/^[a-zA-Z0-9_]+$/, 'Username can only use letters, numbers, and _'),
  email: z.string().trim().email('Enter a valid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters').max(100),
  displayName: z.string().trim().min(2).max(24).optional(),
  avatarId: z.string().trim().min(1).max(24).optional(),
  avatarColor: z.string().trim().regex(/^#[0-9a-fA-F]{6}$/).optional(),
});

const loginSchema = z.object({
  identifier: z.string().trim().min(1, 'Username or email is required'),
  password: z.string().min(1, 'Password is required'),
});

const USER_PUBLIC_SELECT = {
  id: true,
  username: true,
  email: true,
  displayName: true,
  avatarId: true,
  avatarColor: true,
  createdAt: true,
  stats: true,
} as const;

authRouter.post('/register', async (req, res) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid input' });
    return;
  }

  const username = parsed.data.username.toLowerCase();
  const email = parsed.data.email.toLowerCase();

  const existing = await db.user.findFirst({
    where: { OR: [{ username }, { email }] },
    select: { username: true, email: true },
  });
  if (existing) {
    res.status(409).json({
      error:
        existing.username === username
          ? 'That username is already taken'
          : 'An account with that email already exists',
    });
    return;
  }

  const passwordHash = await bcrypt.hash(parsed.data.password, 10);
  const user = await db.user.create({
    data: {
      username,
      email,
      passwordHash,
      displayName: parsed.data.displayName || parsed.data.username,
      avatarId: parsed.data.avatarId || 'flame',
      avatarColor: parsed.data.avatarColor || '#ef4444',
      stats: { create: {} },
    },
    select: USER_PUBLIC_SELECT,
  });

  const token = signToken(user.id);
  setAuthCookie(res, token);
  res.status(201).json({ user, token });
});

authRouter.post('/login', async (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid input' });
    return;
  }

  const identifier = parsed.data.identifier.toLowerCase();
  const user = await db.user.findFirst({
    where: { OR: [{ username: identifier }, { email: identifier }] },
  });

  if (!user) {
    res.status(401).json({ error: 'Invalid credentials' });
    return;
  }

  const valid = await bcrypt.compare(parsed.data.password, user.passwordHash);
  if (!valid) {
    res.status(401).json({ error: 'Invalid credentials' });
    return;
  }

  await db.user.update({
    where: { id: user.id },
    data: { lastSeenAt: new Date() },
  });

  const safeUser = await db.user.findUnique({
    where: { id: user.id },
    select: USER_PUBLIC_SELECT,
  });

  const token = signToken(user.id);
  setAuthCookie(res, token);
  res.json({ user: safeUser, token });
});

authRouter.post('/logout', (_req, res) => {
  clearAuthCookie(res);
  res.json({ ok: true });
});

authRouter.get('/me', requireAuth, async (req: AuthedRequest, res) => {
  const user = await db.user.findUnique({
    where: { id: req.userId },
    select: USER_PUBLIC_SELECT,
  });
  if (!user) {
    res.status(404).json({ error: 'User not found' });
    return;
  }
  res.json({ user });
});
