import { getAvatarEmoji } from '../lib/avatars';

interface AvatarProps {
  avatarId?: string;
  avatarColor?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const SIZES = {
  sm: 'w-8 h-8 text-base',
  md: 'w-10 h-10 text-xl',
  lg: 'w-14 h-14 text-2xl',
  xl: 'w-20 h-20 text-4xl',
};

export function Avatar({
  avatarId = 'flame',
  avatarColor = '#ef4444',
  size = 'md',
  className = '',
}: AvatarProps) {
  return (
    <div
      className={`inline-flex shrink-0 items-center justify-center rounded-2xl font-bold shadow-lg ring-2 ring-white/20 ${SIZES[size]} ${className}`}
      style={{ backgroundColor: avatarColor }}
    >
      <span className="drop-shadow-sm">{getAvatarEmoji(avatarId)}</span>
    </div>
  );
}
