import type { BaseColor, Card } from '@uno/shared';
import {
  Ban,
  Flame,
  Layers,
  RefreshCw,
  Shuffle,
  SkipForward,
} from 'lucide-react';

interface GameCardProps {
  card: Card;
  size?: 'sm' | 'md' | 'lg';
  playable?: boolean;
  dimmed?: boolean;
  onClick?: () => void;
  className?: string;
}

const COLOR_STYLES: Record<string, { bg: string; ring: string; text: string; symbol: string }> = {
  RED: {
    bg: 'from-red-500 via-red-600 to-rose-700',
    ring: 'border-red-200/80',
    text: 'text-red-600',
    symbol: '♦',
  },
  YELLOW: {
    bg: 'from-amber-300 via-yellow-400 to-amber-500',
    ring: 'border-yellow-100/90',
    text: 'text-amber-600',
    symbol: '●',
  },
  GREEN: {
    bg: 'from-emerald-400 via-emerald-500 to-green-700',
    ring: 'border-emerald-200/80',
    text: 'text-emerald-600',
    symbol: '▲',
  },
  BLUE: {
    bg: 'from-sky-400 via-blue-500 to-indigo-700',
    ring: 'border-sky-200/80',
    text: 'text-blue-600',
    symbol: '■',
  },
  WILD: {
    bg: 'from-slate-900 via-zinc-900 to-black',
    ring: 'border-amber-300/80',
    text: 'text-slate-900',
    symbol: '★',
  },
};

export const BASE_COLOR_META: Record<BaseColor, { name: string; bg: string; dot: string; symbol: string }> = {
  RED: { name: 'Red', bg: 'bg-red-500', dot: '#ef4444', symbol: '♦' },
  YELLOW: { name: 'Yellow', bg: 'bg-amber-400', dot: '#facc15', symbol: '●' },
  GREEN: { name: 'Green', bg: 'bg-emerald-500', dot: '#10b981', symbol: '▲' },
  BLUE: { name: 'Blue', bg: 'bg-blue-500', dot: '#3b82f6', symbol: '■' },
};

const SIZE_CLASSES = {
  sm: 'h-24 w-16 rounded-xl text-xs',
  md: 'h-32 w-22 sm:h-36 sm:w-24 rounded-2xl text-sm',
  lg: 'h-40 w-28 sm:h-44 sm:w-32 rounded-2xl text-base',
};

function renderCenterGlyph(card: Card, size: 'sm' | 'md' | 'lg') {
  const iconCls = size === 'sm' ? 'h-5 w-5' : size === 'lg' ? 'h-9 w-9' : 'h-7 w-7';
  const numCls =
    size === 'sm' ? 'text-2xl' : size === 'lg' ? 'text-5xl' : 'text-4xl';

  switch (card.kind) {
    case 'NUMBER':
      return <span className={`font-display font-bold leading-none ${numCls}`}>{card.value}</span>;
    case 'SKIP':
      return <Ban className={iconCls} strokeWidth={2.75} />;
    case 'REVERSE':
      return <RefreshCw className={iconCls} strokeWidth={2.75} />;
    case 'DRAW_2':
      return <span className={`font-display font-bold ${numCls}`}>+2</span>;
    case 'DRAW_4':
      return <span className={`font-display font-bold ${numCls}`}>+4</span>;
    case 'SKIP_EVERYONE':
      return <SkipForward className={iconCls} strokeWidth={2.75} />;
    case 'DISCARD_ALL':
      return <Layers className={iconCls} strokeWidth={2.75} />;
    case 'WILD_REVERSE_DRAW_4':
      return (
        <div className="flex flex-col items-center leading-none">
          <RefreshCw className={size === 'sm' ? 'h-3.5 w-3.5' : 'h-5 w-5'} />
          <span className={`font-display font-bold ${size === 'sm' ? 'text-lg' : 'text-2xl'}`}>+4</span>
        </div>
      );
    case 'WILD_DRAW_6':
      return <span className={`font-display font-bold text-red-500 ${numCls}`}>+6</span>;
    case 'WILD_DRAW_10':
      return (
        <div className="flex flex-col items-center leading-none">
          <Flame className={size === 'sm' ? 'h-3.5 w-3.5 text-orange-500' : 'h-5 w-5 text-orange-500'} />
          <span className={`font-display font-bold text-red-600 ${size === 'sm' ? 'text-lg' : 'text-2xl'}`}>
            +10
          </span>
        </div>
      );
    case 'WILD_COLOR_ROULETTE':
      return <Shuffle className={`${iconCls} text-purple-600`} strokeWidth={2.75} />;
  }
}

function cornerTag(card: Card): string {
  switch (card.kind) {
    case 'NUMBER':
      return String(card.value ?? 0);
    case 'SKIP':
      return '⊘';
    case 'REVERSE':
      return '⇄';
    case 'DRAW_2':
      return '+2';
    case 'DRAW_4':
      return '+4';
    case 'SKIP_EVERYONE':
      return 'ALL';
    case 'DISCARD_ALL':
      return 'DUMP';
    case 'WILD_REVERSE_DRAW_4':
      return 'R+4';
    case 'WILD_DRAW_6':
      return '+6';
    case 'WILD_DRAW_10':
      return '+10';
    case 'WILD_COLOR_ROULETTE':
      return 'RLT';
  }
}

export function GameCard({
  card,
  size = 'md',
  playable = false,
  dimmed = false,
  onClick,
  className = '',
}: GameCardProps) {
  const style = COLOR_STYLES[card.color] ?? COLOR_STYLES.WILD;
  const tag = cornerTag(card);
  const isWild = card.color === 'WILD';
  const isLight = card.color === 'YELLOW';

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={!onClick}
      className={`card-shadow relative flex select-none flex-col items-center justify-center overflow-hidden border-[3px] bg-gradient-to-br p-1.5 transition-all duration-150 ${SIZE_CLASSES[size]} ${style.bg} ${style.ring} ${
        playable
          ? 'cursor-pointer ring-4 ring-amber-300/90 hover:-translate-y-4 hover:scale-105'
          : onClick
            ? 'cursor-pointer hover:-translate-y-1'
            : 'cursor-default'
      } ${dimmed ? 'opacity-50 grayscale-[35%]' : ''} ${className}`}
      style={{ width: size === 'md' ? '5.5rem' : undefined }}
    >
      {/* Wild 4-color accent ring */}
      {isWild && (
        <div
          className="pointer-events-none absolute inset-1 rounded-xl opacity-90"
          style={{
            background:
              'conic-gradient(#ef4444 0deg 90deg, #facc15 90deg 180deg, #22c55e 180deg 270deg, #3b82f6 270deg 360deg)',
          }}
        />
      )}
      {isWild && <div className="pointer-events-none absolute inset-2.5 rounded-lg bg-slate-950" />}

      {/* Corner Top-Left */}
      <div
        className={`absolute left-1.5 top-1 z-10 flex items-center gap-0.5 font-display text-[10px] font-bold leading-none sm:text-xs ${
          isLight ? 'text-slate-900' : 'text-white'
        }`}
      >
        <span>{tag}</span>
        <span className="opacity-80">{style.symbol}</span>
      </div>

      {/* Center White Oval */}
      <div
        className={`relative z-10 flex h-[64%] w-[78%] -rotate-12 items-center justify-center rounded-[50%] bg-white/95 shadow-inner ${style.text}`}
      >
        <div className="rotate-12">{renderCenterGlyph(card, size)}</div>
      </div>

      {/* Sub-label for special action cards */}
      {(card.kind === 'DISCARD_ALL' ||
        card.kind === 'SKIP_EVERYONE' ||
        card.kind === 'WILD_COLOR_ROULETTE') && (
        <div
          className={`absolute bottom-1 z-10 text-center text-[8px] font-extrabold uppercase tracking-wider sm:text-[9px] ${
            isLight ? 'text-slate-900' : 'text-white'
          }`}
        >
          {card.kind === 'DISCARD_ALL'
            ? 'DUMP COLOR'
            : card.kind === 'SKIP_EVERYONE'
              ? 'SKIP ALL'
              : 'ROULETTE'}
        </div>
      )}

      {/* Corner Bottom-Right */}
      <div
        className={`absolute bottom-1 right-1.5 z-10 rotate-180 font-display text-[10px] font-bold leading-none sm:text-xs ${
          isLight ? 'text-slate-900' : 'text-white'
        }`}
      >
        {tag}
      </div>
    </button>
  );
}
