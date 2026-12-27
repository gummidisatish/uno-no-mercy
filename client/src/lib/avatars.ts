export const AVATAR_PRESETS = [
  { id: 'flame', label: 'Flame', emoji: '🔥' },
  { id: 'skull', label: 'Mercy', emoji: '💀' },
  { id: 'bolt', label: 'Volt', emoji: '⚡' },
  { id: 'crown', label: 'Crown', emoji: '👑' },
  { id: 'rocket', label: 'Rocket', emoji: '🚀' },
  { id: 'ghost', label: 'Ghost', emoji: '👻' },
  { id: 'tiger', label: 'Tiger', emoji: '🐯' },
  { id: 'star', label: 'Star', emoji: '🌟' },
  { id: 'bot', label: 'Bot', emoji: '🤖' },
] as const;

export const AVATAR_COLORS = [
  '#ef4444',
  '#f97316',
  '#eab308',
  '#22c55e',
  '#06b6d4',
  '#3b82f6',
  '#8b5cf6',
  '#ec4899',
] as const;

export function getAvatarEmoji(avatarId?: string): string {
  return AVATAR_PRESETS.find((a) => a.id === avatarId)?.emoji ?? '🔥';
}
