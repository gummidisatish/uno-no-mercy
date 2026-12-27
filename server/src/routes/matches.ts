import { Router } from 'express';
import { db } from '../db.js';
import { requireAuth, type AuthedRequest } from '../middleware/auth.js';

export const matchesRouter = Router();

matchesRouter.get('/history', requireAuth, async (req: AuthedRequest, res) => {
  const userId = req.userId!;
  const limit = Math.min(50, Math.max(1, Number(req.query.limit || 20)));

  const participations = await db.matchParticipant.findMany({
    where: { userId },
    include: {
      match: {
        include: {
          participants: {
            include: {
              user: {
                select: {
                  id: true,
                  username: true,
                  displayName: true,
                  avatarId: true,
                  avatarColor: true,
                },
              },
            },
            orderBy: { placement: 'asc' },
          },
        },
      },
    },
    orderBy: { match: { endedAt: 'desc' } },
    take: limit,
  });

  const history = participations.map((p) => ({
    id: p.match.id,
    roomCode: p.match.roomCode,
    winReason: p.match.winReason,
    endedAt: p.match.endedAt,
    durationSeconds: p.match.durationSeconds,
    playerCount: p.match.playerCount,
    humanCount: p.match.humanCount,
    isPublic: p.match.isPublic,
    standardRules: p.match.standardRules,
    myPlacement: p.placement,
    myForfeited: p.forfeited,
    myKnockedOut: p.knockedOut,
    myKnockoutsCaused: p.knockoutsCaused,
    myCardsPlayed: p.cardsPlayed,
    myBiggestStackDealt: p.biggestStackDealt,
    myBiggestStackSurvived: p.biggestStackSurvived,
    participants: p.match.participants.map((mp) => ({
      userId: mp.userId,
      displayName: mp.isBot ? mp.botName || 'Bot' : mp.user?.displayName || 'Player',
      username: mp.isBot ? 'bot' : mp.user?.username || 'player',
      isBot: mp.isBot,
      placement: mp.placement,
      knockedOut: mp.knockedOut,
      forfeited: mp.forfeited,
      knockoutsCaused: mp.knockoutsCaused,
      finalCardCount: mp.finalCardCount,
    })),
  }));

  res.json({ history });
});
