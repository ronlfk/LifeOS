import {
  BarChart3,
  CalendarCheck,
  LayoutDashboard,
  ListChecks,
  Settings,
  Target,
  Trophy,
  Wallet,
  Languages,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

export interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  group: 'main' | 'insight' | 'system';
}

export const NAV_ITEMS: NavItem[] = [
  { to: '/', label: 'לוח בקרה', icon: LayoutDashboard, group: 'main' },
  { to: '/goals', label: 'יעדים', icon: Target, group: 'main' },
  { to: '/tasks', label: 'משימות ויומן', icon: ListChecks, group: 'main' },
  { to: '/habits', label: 'הרגלים והתפתחות', icon: CalendarCheck, group: 'main' },
  { to: '/finance', label: 'כספים', icon: Wallet, group: 'main' },
  { to: '/vocabulary', label: 'אוצר מילים', icon: Languages, group: 'main' },
  { to: '/analytics', label: 'ניתוחים', icon: BarChart3, group: 'insight' },
  { to: '/achievements', label: 'הישגים', icon: Trophy, group: 'insight' },
  { to: '/settings', label: 'הגדרות', icon: Settings, group: 'system' },
];

export const GROUP_LABEL: Record<NavItem['group'], string> = {
  main: 'סביבת עבודה',
  insight: 'תובנות',
  system: 'חשבון',
};
