import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { format } from 'date-fns';
import { LogOut, Menu, Moon, Plus, Settings as SettingsIcon, Sun, User } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useData } from '@/context/DataContext';
import { Button } from '@/components/ui';
import { cn, initialsOf } from '@/lib/utils';
import { NAV_ITEMS } from './nav';

export function Topbar({ onOpenNav }: { onOpenNav: () => void }) {
  const { user, profile, logout, savePreferences } = useAuth();
  const { summary } = useData();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const active = NAV_ITEMS.find((i) => (i.to === '/' ? pathname === '/' : pathname.startsWith(i.to)));
  const theme = profile?.theme ?? 'dark';

  useEffect(() => {
    if (!menuOpen) return;
    const onClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false);
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, [menuOpen]);

  const name = profile?.displayName || user?.displayName || user?.email?.split('@')[0] || 'there';

  return (
    <header className="glass sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-line px-4 sm:px-6">
      <button
        onClick={onOpenNav}
        aria-label="Open navigation"
        className="rounded-xl p-2 text-muted transition hover:bg-surface-hover hover:text-ink lg:hidden"
      >
        <Menu size={20} />
      </button>

      <div className="min-w-0 flex-1">
        <h2 className="truncate font-display text-[15px] font-semibold tracking-tight text-ink">
          {active?.label ?? 'LifeOS'}
        </h2>
        <p className="hidden text-[11px] text-faint sm:block">{format(new Date(), 'EEEE, d MMMM yyyy')}</p>
      </div>

      <div className="hidden items-center gap-2 rounded-xl border border-line bg-surface-2 px-3 py-1.5 md:flex">
        <span className="text-[11px] font-semibold tracking-wide text-faint uppercase">Today</span>
        <span className="font-display text-sm font-semibold tabular-nums text-ink">
          {summary.dailyCompletion}%
        </span>
      </div>

      <Button size="sm" icon={<Plus size={16} />} onClick={() => navigate('/tasks?new=task')}>
        <span className="hidden sm:inline">New task</span>
      </Button>

      <div className="relative" ref={menuRef}>
        <button
          onClick={() => setMenuOpen((v) => !v)}
          aria-label="Account menu"
          aria-expanded={menuOpen}
          className="flex items-center gap-2 rounded-xl p-1 transition hover:bg-surface-hover"
        >
          {profile?.photoURL ? (
            <img
              src={profile.photoURL}
              alt=""
              referrerPolicy="no-referrer"
              className="size-9 rounded-xl object-cover"
            />
          ) : (
            <span className="grid size-9 place-items-center rounded-xl bg-[linear-gradient(135deg,#7641e8,#3b82f6)] text-xs font-bold text-white">
              {initialsOf(name, user?.email ?? undefined)}
            </span>
          )}
        </button>

        <div
          className={cn(
            'card absolute right-0 mt-2 w-56 origin-top-right p-1.5 transition-all duration-200',
            menuOpen ? 'visible scale-100 opacity-100' : 'invisible scale-95 opacity-0',
          )}
        >
          <div className="border-b border-line px-3 py-2.5">
            <p className="truncate text-sm font-semibold text-ink">{name}</p>
            <p className="truncate text-[11px] text-faint">{user?.email}</p>
          </div>
          <Link
            to="/settings"
            onClick={() => setMenuOpen(false)}
            className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-muted transition hover:bg-surface-hover hover:text-ink"
          >
            <User size={15} /> Profile
          </Link>
          <Link
            to="/settings?tab=preferences"
            onClick={() => setMenuOpen(false)}
            className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-muted transition hover:bg-surface-hover hover:text-ink"
          >
            <SettingsIcon size={15} /> Preferences
          </Link>
          <button
            onClick={() => {
              void savePreferences({ theme: theme === 'dark' ? 'light' : 'dark' });
              setMenuOpen(false);
            }}
            className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-muted transition hover:bg-surface-hover hover:text-ink"
          >
            {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
            {theme === 'dark' ? 'Light theme' : 'Dark theme'}
          </button>
          <button
            onClick={() => {
              setMenuOpen(false);
              void logout();
            }}
            className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-rose-bad transition hover:bg-rose-bad/10"
          >
            <LogOut size={15} /> Log out
          </button>
        </div>
      </div>
    </header>
  );
}

