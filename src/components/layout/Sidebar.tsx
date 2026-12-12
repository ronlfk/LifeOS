import { NavLink } from 'react-router-dom';
import { Flame, X } from 'lucide-react';
import { useData } from '@/context/DataContext';
import { cn } from '@/lib/utils';
import { GROUP_LABEL, NAV_ITEMS, type NavItem } from './nav';

function NavRow({ item, onNavigate }: { item: NavItem; onNavigate?: () => void }) {
  const Icon = item.icon;
  return (
    <NavLink
      to={item.to}
      end={item.to === '/'}
      onClick={onNavigate}
      className={({ isActive }) =>
        cn(
          'group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-200',
          isActive
            ? 'bg-[linear-gradient(100deg,rgba(118,65,232,0.22),rgba(59,130,246,0.14))] text-ink'
            : 'text-muted hover:bg-surface-hover hover:text-ink',
        )
      }
    >
      {({ isActive }) => (
        <>
          <span
            className={cn(
              'absolute top-1/2 left-0 h-6 w-[3px] -translate-y-1/2 rounded-r-full transition-all duration-300',
              isActive ? 'bg-[linear-gradient(180deg,#a186fb,#3b82f6)] opacity-100' : 'opacity-0',
            )}
          />
          <Icon size={18} className={cn('shrink-0 transition-colors', isActive && 'text-brand-300')} />
          <span className="truncate">{item.label}</span>
        </>
      )}
    </NavLink>
  );
}

export function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const { summary } = useData();
  const groups: Array<NavItem['group']> = ['main', 'insight', 'system'];

  return (
    <div className="flex h-full flex-col gap-6 p-4">
      <div className="flex items-center gap-3 px-2 pt-1">
        <span className="grid size-9 place-items-center rounded-xl bg-[linear-gradient(135deg,#7641e8,#3b82f6)] font-display text-sm font-bold text-white shadow-lg">
          L
        </span>
        <div className="leading-tight">
          <p className="font-display text-[15px] font-semibold tracking-tight text-ink">LifeOS</p>
          <p className="text-[11px] text-faint">Personal operating system</p>
        </div>
      </div>

      <nav className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto">
        {groups.map((group) => (
          <div key={group}>
            <p className="mb-1.5 px-3 text-[10px] font-bold tracking-[0.12em] text-faint uppercase">
              {GROUP_LABEL[group]}
            </p>
            <div className="flex flex-col gap-0.5">
              {NAV_ITEMS.filter((i) => i.group === group).map((item) => (
                <NavRow key={item.to} item={item} onNavigate={onNavigate} />
              ))}
            </div>
          </div>
        ))}
      </nav>

      <div className="rounded-2xl border border-line bg-[linear-gradient(145deg,rgba(118,65,232,0.16),rgba(59,130,246,0.07))] p-4">
        <div className="flex items-center gap-2">
          <Flame size={16} className="text-amber-ok" />
          <p className="text-xs font-semibold tracking-wide text-ink uppercase">Current streak</p>
        </div>
        <p className="mt-2 font-display text-2xl font-semibold tabular-nums text-ink">
          {summary.currentStreak}
          <span className="ml-1 text-sm font-medium text-muted">
            {summary.currentStreak === 1 ? 'day' : 'days'}
          </span>
        </p>
        <p className="mt-1 text-[11px] leading-relaxed text-muted">
          {summary.currentStreak > 0
            ? 'Keep today above 50% to extend it.'
            : 'Complete tasks or habits today to start one.'}
        </p>
      </div>
    </div>
  );
}

export function Sidebar() {
  return (
    <aside className="fixed inset-y-0 left-0 z-40 hidden w-66 border-r border-line bg-bg-elevated/80 backdrop-blur-xl lg:block">
      <SidebarContent />
    </aside>
  );
}

export function MobileSidebar({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <div className={cn('fixed inset-0 z-50 lg:hidden', open ? 'pointer-events-auto' : 'pointer-events-none')}>
      <div
        className={cn(
          'absolute inset-0 bg-black/65 backdrop-blur-sm transition-opacity duration-300',
          open ? 'opacity-100' : 'opacity-0',
        )}
        onClick={onClose}
        aria-hidden
      />
      <div
        className={cn(
          'absolute inset-y-0 left-0 w-72 border-r border-line bg-bg-elevated transition-transform duration-300 ease-out',
          open ? 'translate-x-0' : '-translate-x-full',
        )}
      >
        <button
          onClick={onClose}
          aria-label="Close navigation"
          className="absolute top-4 right-4 rounded-lg p-1.5 text-muted transition hover:bg-surface-hover hover:text-ink"
        >
          <X size={18} />
        </button>
        <SidebarContent onNavigate={onClose} />
      </div>
    </div>
  );
}
