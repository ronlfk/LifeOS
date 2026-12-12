import type { ReactNode } from 'react';
import { Loader2, TriangleAlert } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Card } from './Card';

export function Spinner({ className, size = 20 }: { className?: string; size?: number }) {
  return <Loader2 size={size} className={cn('animate-spin text-brand-400', className)} />;
}

export function FullScreenLoader({ label = 'Loading your workspace' }: { label?: string }) {
  return (
    <div className="aurora grid min-h-screen place-items-center bg-bg">
      <div className="relative z-10 flex flex-col items-center gap-4">
        <div className="relative grid size-14 place-items-center">
          <span className="absolute inset-0 animate-ping rounded-2xl bg-brand-500/25" />
          <span className="relative grid size-14 place-items-center rounded-2xl bg-[linear-gradient(135deg,#7641e8,#3b82f6)] text-white shadow-2xl">
            <Loader2 className="animate-spin" size={22} />
          </span>
        </div>
        <p className="text-sm text-muted">{label}...</p>
      </div>
    </div>
  );
}

export function SkeletonBlock({ className }: { className?: string }) {
  return <div className={cn('skeleton rounded-xl', className)} />;
}

export function EmptyState({
  icon,
  title,
  message,
  action,
  compact,
}: {
  icon?: ReactNode;
  title: string;
  message?: string;
  action?: ReactNode;
  compact?: boolean;
}) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center text-center',
        compact ? 'py-8' : 'py-14',
      )}
    >
      {icon ? (
        <span className="mb-4 grid size-14 place-items-center rounded-2xl border border-line bg-surface-2 text-brand-400">
          {icon}
        </span>
      ) : null}
      <p className="text-[15px] font-semibold text-ink">{title}</p>
      {message ? (
        <p className="mt-1.5 max-w-sm text-sm leading-relaxed text-muted">{message}</p>
      ) : null}
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}

export function ErrorBanner({ message }: { message: string }) {
  return (
    <Card className="mb-5 flex items-start gap-3 border-rose-bad/35 bg-rose-bad/5">
      <span className="mt-0.5 text-rose-bad">
        <TriangleAlert size={18} />
      </span>
      <div>
        <p className="text-sm font-semibold text-ink">Something needs your attention</p>
        <p className="mt-0.5 text-xs leading-relaxed text-muted">{message}</p>
      </div>
    </Card>
  );
}
