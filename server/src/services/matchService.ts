import type { GameSettings, MatchOverParticipant, WinReason } from '@uno/shared';
import { db } from '../db.js';

export interface CompletedMatchInput {
  roomCode: string;
  winReason: WinReason;
  winnerId: string | null;
  winnerIsBot: boolean;
  startedAt: Date;
  endedAt: Date;
  settings: GameSettings;
  isPublic: boolean;
  standardRules: boolean;
  humanCount: number;
  participants: MatchOverParticipant[];
}

/**
 * Persists a finished match and updates UserStats according to eligibility rules:
 * - Match History: ALWAYS recorded for all matches.
 * - Personal Stats & Friends Leaderboard: human multiplayer matches (humanCount >= 2).
 * - Global Leaderboard: human multiplayer + standardRules (humanCount >= 2 && standardRules).
 */
export async function recordCompletedMatch(input: CompletedMatchInput): Promise<string> {
  const durationSeconds = Math.max(
    1,
    Math.round((input.endedAt.getTime() - input.startedAt.getTime()) / 1000)
  );

  const match = await db.match.create({
    data: {
      roomCode: input.roomCode,
      winReason: input.winReason,
      winnerId: input.winnerIsBot ? null : input.winnerId,
      startedAt: input.startedAt,
      endedAt: input.endedAt,
      durationSeconds,
      settingsJson: JSON.stringify(input.settings),
      playerCount: input.participants.length,
      humanCount: input.humanCount,
      isPublic: input.isPublic,
      standardRules: input.standardRules,
      participants: {
        create: input.participants.map((p) => ({
          userId: p.isBot ? null : p.userId,
          isBot: p.isBot,
          botName: p.isBot ? p.displayName : null,
          placement: p.placement,
          forfeited: p.forfeited,
          knockedOut: p.knockedOut,
          knockoutsCaused: p.knockoutsCaused,
          cardsPlayed: p.cardsPlayed,
          biggestStackDealt: p.biggestStackDealt,
          biggestStackSurvived: p.biggestStackSurvived,
          finalCardCount: p.finalCardCount,
          unoCalls: p.unoCalls,
          unoCaught: p.unoCaught,
        })),
      },
    },
  });

  // Update stats only for human multiplayer matches (solo bot games are Match History only)
  if (input.humanCount >= 2) {
    const globalEligible = input.standardRules;

    for (const p of input.participants) {
      if (p.isBot) continue;

      const existing = await db.userStats.findUnique({ where: { userId: p.userId } });
      const won = p.placement === 1 && !p.forfeited;
      const newStreak = won ? (existing?.currentStreak ?? 0) + 1 : 0;
      const newBestStreak = Math.max(existing?.bestStreak ?? 0, newStreak);

      await db.userStats.upsert({
        where: { userId: p.userId },
        create: {
          userId: p.userId,
          gamesPlayed: 1,
          wins: won ? 1 : 0,
          knockoutsCaused: p.knockoutsCaused,
          timesKnockedOut: p.knockedOut ? 1 : 0,
          biggestStackDealt: p.biggestStackDealt,
          biggestStackSurvived: p.biggestStackSurvived,
          currentStreak: newStreak,
          bestStreak: newBestStreak,
          globalGamesPlayed: globalEligible ? 1 : 0,
          globalWins: globalEligible && won ? 1 : 0,
          globalKnockouts: globalEligible ? p.knockoutsCaused : 0,
        },
        update: {
          gamesPlayed: { increment: 1 },
          wins: { increment: won ? 1 : 0 },
          knockoutsCaused: { increment: p.knockoutsCaused },
          timesKnockedOut: { increment: p.knockedOut ? 1 : 0 },
          biggestStackDealt: Math.max(existing?.biggestStackDealt ?? 0, p.biggestStackDealt),
          biggestStackSurvived: Math.max(
            existing?.biggestStackSurvived ?? 0,
            p.biggestStackSurvived
          ),
          currentStreak: newStreak,
          bestStreak: newBestStreak,
          ...(globalEligible
            ? {
                globalGamesPlayed: { increment: 1 },
                globalWins: { increment: won ? 1 : 0 },
                globalKnockouts: { increment: p.knockoutsCaused },
              }
            : {}),
        },
      });
    }
  }

  return match.id;
}
