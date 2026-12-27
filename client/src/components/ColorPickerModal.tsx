import type { BaseColor } from '@uno/shared';
import { BASE_COLOR_META } from './GameCard';

interface ColorPickerModalProps {
  title: string;
  subtitle: string;
  onSelect: (color: BaseColor) => void;
  onCancel?: () => void;
}

const COLORS: BaseColor[] = ['RED', 'YELLOW', 'GREEN', 'BLUE'];

export function ColorPickerModal({
  title,
  subtitle,
  onSelect,
  onCancel,
}: ColorPickerModalProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="animate-floatIn glass-panel w-full max-w-sm rounded-3xl p-6 text-center shadow-2xl">
        <h3 className="font-display text-2xl font-bold text-white">{title}</h3>
        <p className="mt-1 text-xs text-slate-300">{subtitle}</p>

        <div className="mt-5 grid grid-cols-2 gap-3">
          {COLORS.map((color) => {
            const meta = BASE_COLOR_META[color];
            return (
              <button
                key={color}
                onClick={() => onSelect(color)}
                className={`${meta.bg} flex flex-col items-center justify-center gap-1 rounded-2xl py-5 font-display text-lg font-bold shadow-lg transition hover:scale-105 ${
                  color === 'YELLOW' ? 'text-slate-950' : 'text-white'
                }`}
              >
                <span className="text-2xl">{meta.symbol}</span>
                <span>{meta.name}</span>
              </button>
            );
          })}
        </div>

        {onCancel && (
          <button
            onClick={onCancel}
            className="mt-4 text-xs font-semibold text-slate-400 hover:text-white"
          >
            Cancel
          </button>
        )}
      </div>
    </div>
  );
}
