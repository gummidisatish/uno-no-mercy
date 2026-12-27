import { Router } from 'express';
import { db } from '../db.js';
import { requireAuth, type AuthedRequest } from '../middleware/auth.js';

export const leaderboardRouter = Router();

leaderboardRouter.get('/', requireAuth, async (req: AuthedRequest, res) => {
  const scope = req.query.scope === 'friends' ? 'friends' : 'global';
  const metric =
    req.query.metric === 'winRate' || req.query.metric === 'knockouts'
      ? req.query.metric
      : 'wins';

  let allowedUserIds: string[] | undefined;
  if (scope === 'friends') {
    const userId = req.userId!;
    const friendships = await db.friendship.findMany({
      where: {
        status: 'ACCEPTED',
        OR: [{ requesterId: userId }, { addresseeId: userId }],
      },
      select: { requesterId: true, addresseeId: true },
    });
    const ids = new Set<string>([userId]);
    for (const f of friendships) {
      ids.add(f.requesterId);
      ids.add(f.addresseeId);
    }
    allowedUserIds = [...ids];
  }

  const rows = await db.userStats.findMany({
    where: {
      ...(allowedUserIds ? { userId: { in: allowedUserIds } } : {}),
      ...(scope === 'global'
        ? { globalGamesPlayed: { gt: 0 } }
        : { gamesPlayed: { gt: 0 } }),
    },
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
  });

  const mapped = rows.map((r) => {
    const gamesPlayed = scope === 'global' ? r.globalGamesPlayed : r.gamesPlayed;
    const wins = scope === 'global' ? r.globalWins : r.wins;
    const knockouts = scope === 'global' ? r.globalKnockouts : r.knockoutsCaused;
    const winRate = gamesPlayed > 0 ? Math.round((wins / gamesPlayed) * 1000) / 10 : 0;

    return {
      user: r.user,
      gamesPlayed,
      wins,
      winRate,
      knockouts,
      biggestStackDealt: r.biggestStackDealt,
      biggestStackSurvived: r.biggestStackSurvived,
      currentStreak: r.currentStreak,
      bestStreak: r.bestStreak,
    };
  });

  const filtered =
    metric === 'winRate' ? mapped.filter((m) => m.gamesPlayed >= 3) : mapped;

  filtered.sort((a, b) => {
    if (metric === 'winRate') {
      if (b.winRate !== a.winRate) return b.winRate - a.winRate;
      return b.wins - a.wins;
    }
    if (metric === 'knockouts') {
      if (b.knockouts !== a.knockouts) return b.knockouts - a.knockouts;
      return b.wins - a.wins;
    }
    if (b.wins !== a.wins) return b.wins - a.wins;
    return b.winRate - a.winRate;
  });

  const leaderboard = filtered.slice(0, 50).map((entry, idx) => ({
    rank: idx + 1,
    ...entry,
  }));

  res.json({ scope, metric, leaderboard });
});
