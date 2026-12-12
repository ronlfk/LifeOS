import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

export function Badge({
  children,
  color,
  tint,
  className,
  dot,
}: {
  children: ReactNode;
  color?: string;
  tint?: string;
  className?: string;
  dot?: boolean;
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold tracking-wide whitespace-nowrap',
        !color && 'bg-surface-2 text-muted',
        className,
      )}
      style={color ? { background: tint ?? `${color}1f`, color } : undefined}
    >
      {dot ? <span className="size-1.5 rounded-full" style={{ background: color ?? 'currentColor' }} /> : null}
      {children}
    </span>
  );
}
