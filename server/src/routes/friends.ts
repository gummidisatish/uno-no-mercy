import { Router } from 'express';
import { z } from 'zod';
import { db } from '../db.js';
import { requireAuth, type AuthedRequest } from '../middleware/auth.js';
import { presence } from '../socket/presence.js';

export const friendsRouter = Router();

const requestSchema = z.object({
  username: z.string().trim().min(1).optional(),
  userId: z.string().trim().min(1).optional(),
});

const respondSchema = z.object({
  action: z.enum(['ACCEPT', 'DECLINE']),
});

friendsRouter.get('/', requireAuth, async (req: AuthedRequest, res) => {
  const userId = req.userId!;
  const rows = await db.friendship.findMany({
    where: {
      OR: [{ requesterId: userId }, { addresseeId: userId }],
    },
    include: {
      requester: {
        select: {
          id: true,
          username: true,
          displayName: true,
          avatarId: true,
          avatarColor: true,
        },
      },
      addressee: {
        select: {
          id: true,
          username: true,
          displayName: true,
          avatarId: true,
          avatarColor: true,
        },
      },
    },
    orderBy: { updatedAt: 'desc' },
  });

  const friends = [];
  const incoming = [];
  const outgoing = [];

  for (const row of rows) {
    const isRequester = row.requesterId === userId;
    const other = isRequester ? row.addressee : row.requester;
    const statusInfo = presence.getStatus(other.id);

    const entry = {
      friendshipId: row.id,
      user: other,
      presence: statusInfo.status,
      lobbyCode: statusInfo.lobbyCode,
    };

    if (row.status === 'ACCEPTED') {
      friends.push(entry);
    } else if (row.status === 'PENDING') {
      if (isRequester) {
        outgoing.push(entry);
      } else {
        incoming.push(entry);
      }
    }
  }

  res.json({ friends, incoming, outgoing });
});

friendsRouter.post('/request', requireAuth, async (req: AuthedRequest, res) => {
  const parsed = requestSchema.safeParse(req.body);
  if (!parsed.success || (!parsed.data.userId && !parsed.data.username)) {
    res.status(400).json({ error: 'Specify a username or userId' });
    return;
  }

  const userId = req.userId!;
  const target = parsed.data.userId
    ? await db.user.findUnique({ where: { id: parsed.data.userId } })
    : await db.user.findUnique({
        where: { username: parsed.data.username!.toLowerCase() },
      });

  if (!target) {
    res.status(404).json({ error: 'Player not found' });
    return;
  }
  if (target.id === userId) {
    res.status(400).json({ error: 'You cannot add yourself as a friend' });
    return;
  }

  const existing = await db.friendship.findFirst({
    where: {
      OR: [
        { requesterId: userId, addresseeId: target.id },
        { requesterId: target.id, addresseeId: userId },
      ],
    },
  });

  if (existing) {
    if (existing.status === 'ACCEPTED') {
      res.status(409).json({ error: 'You are already friends' });
      return;
    }
    if (existing.status === 'PENDING') {
      res.status(409).json({ error: 'A friend request is already pending' });
      return;
    }
    const updated = await db.friendship.update({
      where: { id: existing.id },
      data: { requesterId: userId, addresseeId: target.id, status: 'PENDING' },
    });
    res.status(201).json({ friendship: updated });
    return;
  }

  const friendship = await db.friendship.create({
    data: { requesterId: userId, addresseeId: target.id, status: 'PENDING' },
  });

  presence.emitToUser(target.id, 'friend:request', { friendshipId: friendship.id });
  res.status(201).json({ friendship });
});

friendsRouter.post('/:id/respond', requireAuth, async (req: AuthedRequest, res) => {
  const parsed = respondSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid action' });
    return;
  }

  const friendship = await db.friendship.findUnique({
    where: { id: String(req.params.id) },
  });
  if (!friendship || friendship.addresseeId !== req.userId) {
    res.status(404).json({ error: 'Friend request not found' });
    return;
  }

  const status = parsed.data.action === 'ACCEPT' ? 'ACCEPTED' : 'DECLINED';
  const updated = await db.friendship.update({
    where: { id: friendship.id },
    data: { status },
  });

  presence.emitToUser(friendship.requesterId, 'friend:updated', { friendshipId: updated.id, status });
  presence.emitToUser(friendship.addresseeId, 'friend:updated', { friendshipId: updated.id, status });
  res.json({ friendship: updated });
});

friendsRouter.delete('/:id', requireAuth, async (req: AuthedRequest, res) => {
  const friendship = await db.friendship.findUnique({
    where: { id: String(req.params.id) },
  });
  if (
    !friendship ||
    (friendship.requesterId !== req.userId && friendship.addresseeId !== req.userId)
  ) {
    res.status(404).json({ error: 'Friendship not found' });
    return;
  }

  await db.friendship.delete({ where: { id: friendship.id } });
  presence.emitToUser(friendship.requesterId, 'friend:updated', { friendshipId: friendship.id });
  presence.emitToUser(friendship.addresseeId, 'friend:updated', { friendshipId: friendship.id });
  res.json({ ok: true });
});
