import {
  BarChart3,
  CalendarCheck,
  LayoutDashboard,
  ListChecks,
  Settings,
  Target,
  Trophy,
  Wallet,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

export interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  group: 'main' | 'insight' | 'system';
}

export const NAV_ITEMS: NavItem[] = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, group: 'main' },
  { to: '/goals', label: 'Goals', icon: Target, group: 'main' },
  { to: '/tasks', label: 'Tasks & Planner', icon: ListChecks, group: 'main' },
  { to: '/habits', label: 'Habits & Growth', icon: CalendarCheck, group: 'main' },
  { to: '/finance', label: 'Finance', icon: Wallet, group: 'main' },
  { to: '/analytics', label: 'Analytics', icon: BarChart3, group: 'insight' },
  { to: '/achievements', label: 'Achievements', icon: Trophy, group: 'insight' },
  { to: '/settings', label: 'Settings', icon: Settings, group: 'system' },
];

export const GROUP_LABEL: Record<NavItem['group'], string> = {
  main: 'Workspace',
  insight: 'Insights',
  system: 'Account',
};
