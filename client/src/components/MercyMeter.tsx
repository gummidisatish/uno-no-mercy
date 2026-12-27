interface MercyMeterProps {
  count: number;
  threshold: number;
}

export function MercyMeter({ count, threshold }: MercyMeterProps) {
  const pct = Math.min(100, Math.round((count / threshold) * 100));
  const danger = pct >= 80;
  const warn = pct >= 55 && !danger;

  return (
    <div className="w-full space-y-0.5">
      <div className="flex items-center justify-between text-[10px] font-bold">
        <span
          className={
            danger
              ? 'animate-pulse text-red-400'
              : warn
                ? 'text-amber-300'
                : 'text-emerald-300'
          }
        >
          {count}/{threshold}
        </span>
        {danger && <span className="text-[9px] uppercase text-red-400">Danger!</span>}
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-black/50">
        <div
          className={`h-full rounded-full transition-all duration-300 ${
            danger ? 'bg-red-500' : warn ? 'bg-amber-400' : 'bg-emerald-400'
          }`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}
