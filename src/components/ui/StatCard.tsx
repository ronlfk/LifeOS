import type { ReactNode } from 'react';
import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react';
import { cn } from '@/lib/utils';

export function StatCard({
  label,
  value,
  icon,
  accent = '#8b5cf6',
  delta,
  deltaLabel,
  footer,
  className,
}: {
  label: string;
  value: ReactNode;
  icon?: ReactNode;
  accent?: string;
  delta?: number | null;
  deltaLabel?: string;
  footer?: ReactNode;
  className?: string;
}) {
  const trend = delta === null || delta === undefined ? null : delta > 0 ? 'up' : delta < 0 ? 'down' : 'flat';
  const TrendIcon = trend === 'up' ? ArrowUpRight : trend === 'down' ? ArrowDownRight : Minus;
  const trendColor = trend === 'up' ? '#10b981' : trend === 'down' ? '#f43f5e' : '#8f8fa8';

  return (
    <div
      className={cn(
        'card group relative p-5 transition-all duration-300 hover:-translate-y-0.5 hover:border-line-strong',
        className,
      )}
    >
      <div
        className="pointer-events-none absolute -top-16 -right-12 size-40 rounded-full opacity-25 blur-3xl transition-opacity duration-500 group-hover:opacity-45"
        style={{ background: accent }}
      />
      <div className="relative flex items-start justify-between gap-3">
        <p className="text-xs font-semibold tracking-wide text-muted uppercase">{label}</p>
        {icon ? (
          <span
            className="grid size-9 shrink-0 place-items-center rounded-xl"
            style={{ background: `${accent}1f`, color: accent }}
          >
            {icon}
          </span>
        ) : null}
      </div>
      <p className="relative mt-3 font-display text-[26px] leading-none font-semibold tracking-tight tabular-nums text-ink">
        {value}
      </p>
      {trend ? (
        <div className="relative mt-2.5 flex items-center gap-1.5 text-xs">
          <span className="inline-flex items-center gap-0.5 font-semibold" style={{ color: trendColor }}>
            <TrendIcon size={14} />
            {Math.abs(delta as number)}%
          </span>
          {deltaLabel ? <span className="text-faint">{deltaLabel}</span> : null}
        </div>
      ) : deltaLabel ? (
        <p className="relative mt-2.5 text-xs text-faint">{deltaLabel}</p>
      ) : null}
      {footer ? <div className="relative mt-3">{footer}</div> : null}
    </div>
  );
}
