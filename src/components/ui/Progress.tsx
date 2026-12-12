import { cn } from '@/lib/utils';

export function ProgressBar({
  value,
  color,
  className,
  thick,
  showLabel,
}: {
  value: number;
  color?: string;
  className?: string;
  thick?: boolean;
  showLabel?: boolean;
}) {
  const safe = Math.max(0, Math.min(100, Math.round(value || 0)));
  return (
    <div className={cn('flex items-center gap-3', className)}>
      <div
        className={cn('relative w-full overflow-hidden rounded-full bg-surface-hover', thick ? 'h-2.5' : 'h-1.5')}
        role="progressbar"
        aria-valuenow={safe}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div
          className="h-full rounded-full transition-[width] duration-700 ease-out"
          style={{
            width: `${safe}%`,
            background: color
              ? `linear-gradient(90deg, ${color}aa, ${color})`
              : 'linear-gradient(90deg,#7641e8,#3b82f6)',
          }}
        />
      </div>
      {showLabel ? (
        <span className="w-9 shrink-0 text-right text-xs font-semibold tabular-nums text-muted">
          {safe}%
        </span>
      ) : null}
    </div>
  );
}

export function RadialProgress({
  value,
  size = 128,
  stroke = 10,
  label,
  sublabel,
  color = '#8b5cf6',
}: {
  value: number;
  size?: number;
  stroke?: number;
  label?: string;
  sublabel?: string;
  color?: string;
}) {
  const safe = Math.max(0, Math.min(100, Math.round(value || 0)));
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (safe / 100) * circumference;
  const gradientId = `rp-${Math.round(size)}-${color.replace('#', '')}`;

  return (
    <div className="relative grid place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity="0.65" />
            <stop offset="100%" stopColor={color} />
          </linearGradient>
        </defs>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--surface-hover)"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={`url(#${gradientId})`}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          style={{ transition: 'stroke-dashoffset 900ms cubic-bezier(0.21,1,0.21,1)' }}
        />
      </svg>
      <div className="absolute flex flex-col items-center">
        <span className="font-display text-2xl font-semibold tabular-nums text-ink">
          {label ?? `${safe}%`}
        </span>
        {sublabel ? <span className="mt-0.5 text-[11px] text-muted">{sublabel}</span> : null}
      </div>
    </div>
  );
}
