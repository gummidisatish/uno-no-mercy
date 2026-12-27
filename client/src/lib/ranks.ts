export interface RankTier {
  name: string;
  badge: string;
  color: string;
  ring: string;
  minScore: number;
  nextScore: number | null;
}

const TIERS: RankTier[] = [
  {
    name: 'Rookie',
    badge: '🃏',
    color: 'text-slate-300',
    ring: 'border-slate-400/40 bg-slate-500/15',
    minScore: 0,
    nextScore: 100,
  },
  {
    name: 'Bronze Striker',
    badge: '🥉',
    color: 'text-orange-300',
    ring: 'border-orange-400/45 bg-orange-500/15',
    minScore: 100,
    nextScore: 300,
  },
  {
    name: 'Silver Shark',
    badge: '🥈',
    color: 'text-slate-100',
    ring: 'border-slate-200/50 bg-slate-300/15',
    minScore: 300,
    nextScore: 700,
  },
  {
    name: 'Gold Enforcer',
    badge: '🥇',
    color: 'text-amber-300',
    ring: 'border-amber-400/55 bg-amber-400/20',
    minScore: 700,
    nextScore: 1400,
  },
  {
    name: 'Crimson Reaper',
    badge: '💀',
    color: 'text-red-300',
    ring: 'border-red-400/60 bg-red-500/20',
    minScore: 1400,
    nextScore: 2500,
  },
  {
    name: 'No Mercy Legend',
    badge: '👑',
    color: 'text-yellow-200',
    ring: 'border-yellow-300/75 bg-gradient-to-r from-amber-400/30 to-red-500/30',
    minScore: 2500,
    nextScore: null,
  },
];

export function computeArenaScore(wins = 0, knockouts = 0, games = 0): number {
  return wins * 60 + knockouts * 25 + games * 10;
}

export function getRankTier(score: number): {
  tier: RankTier;
  progressPct: number;
  pointsToNext: number;
} {
  let current = TIERS[0];
  for (const t of TIERS) {
    if (score >= t.minScore) current = t;
  }
  if (current.nextScore === null) {
    return { tier: current, progressPct: 100, pointsToNext: 0 };
  }
  const span = current.nextScore - current.minScore;
  const gained = score - current.minScore;
  return {
    tier: current,
    progressPct: Math.min(100, Math.max(4, Math.round((gained / span) * 100))),
    pointsToNext: Math.max(0, current.nextScore - score),
  };
}
