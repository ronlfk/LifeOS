import {
  addDays,
  addMonths,
  addWeeks,
  differenceInCalendarDays,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  parseISO,
  startOfMonth,
  startOfWeek,
  subMonths,
} from 'date-fns';
import type { Currency, GoalCategory, Priority, RepeatRule, WordCategory } from './types';

export function cn(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(' ');
}

/* ----------------------------- dates ----------------------------- */

export const ISO = 'yyyy-MM-dd';
export const todayKey = () => format(new Date(), ISO);
export const dayKey = (d: Date) => format(d, ISO);
export const parseKey = (key: string) => parseISO(key);

export const monthKey = (d: Date = new Date()) => format(d, 'yyyy-MM');
export const monthLabel = (d: Date = new Date()) => format(d, 'MMM yyyy');

export function monthRange(offset = 0) {
  const base = offset === 0 ? new Date() : subMonths(new Date(), offset);
  return { start: startOfMonth(base), end: endOfMonth(base), base };
}

export function weekRange(d: Date = new Date()) {
  return { start: startOfWeek(d, { weekStartsOn: 0 }), end: endOfWeek(d, { weekStartsOn: 0 }) };
}

export function lastNDays(n: number): string[] {
  const end = new Date();
  const start = addDays(end, -(n - 1));
  return eachDayOfInterval({ start, end }).map(dayKey);
}

export function daysLeft(targetDate: string): number {
  if (!targetDate) return 0;
  return differenceInCalendarDays(parseISO(targetDate), new Date());
}

export function nextOccurrence(dueDate: string, repeat: RepeatRule): string | null {
  if (repeat === 'none' || !dueDate) return null;
  const d = parseISO(dueDate);
  if (repeat === 'daily') return dayKey(addDays(d, 1));
  if (repeat === 'weekly') return dayKey(addWeeks(d, 1));
  return dayKey(addMonths(d, 1));
}

export function friendlyDate(key: string): string {
  if (!key) return '-';
  const diff = differenceInCalendarDays(parseISO(key), new Date());
  if (diff === 0) return 'היום';
  if (diff === 1) return 'מחר';
  if (diff === -1) return 'אתמול';
  return format(parseISO(key), 'd MMM yyyy');
}

/* ---------------------------- numbers ---------------------------- */

export const CURRENCIES: Record<Currency, { symbol: string; locale: string; label: string }> = {
  ILS: { symbol: '₪', locale: 'he-IL', label: 'שקל חדש' },
  USD: { symbol: '$', locale: 'en-US', label: 'דולר אמריקאי' },
  EUR: { symbol: '€', locale: 'de-DE', label: 'אירו' },
};

export function formatMoney(value: number, currency: Currency = 'ILS', compact = false): string {
  const meta = CURRENCIES[currency] ?? CURRENCIES.ILS;
  try {
    return new Intl.NumberFormat(meta.locale, {
      style: 'currency',
      currency,
      maximumFractionDigits: compact ? 1 : Number.isInteger(value) ? 0 : 2,
      notation: compact ? 'compact' : 'standard',
    }).format(value || 0);
  } catch {
    return `${meta.symbol}${Math.round(value || 0).toLocaleString()}`;
  }
}

export function formatNumber(value: number, digits = 0): string {
  return new Intl.NumberFormat('en-US', { maximumFractionDigits: digits }).format(value || 0);
}

export const pct = (part: number, total: number) =>
  total <= 0 ? 0 : Math.max(0, Math.min(100, Math.round((part / total) * 100)));

export function growth(current: number, previous: number): number | null {
  if (!previous) return current > 0 ? null : 0;
  return Math.round(((current - previous) / Math.abs(previous)) * 1000) / 10;
}

export const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

/* --------------------------- metadata ---------------------------- */

export const CATEGORY_META: Record<GoalCategory, { label: string; color: string; tint: string }> = {
  financial: { label: 'כספים', color: '#10b981', tint: 'rgba(16,185,129,0.14)' },
  business: { label: 'עסקים', color: '#8b5cf6', tint: 'rgba(139,92,246,0.16)' },
  career: { label: 'קריירה', color: '#3b82f6', tint: 'rgba(59,130,246,0.16)' },
  health: { label: 'בריאות וכושר', color: '#f43f5e', tint: 'rgba(244,63,94,0.14)' },
  learning: { label: 'למידה', color: '#38bdf8', tint: 'rgba(56,189,248,0.14)' },
  personal: { label: 'התפתחות אישית', color: '#f59e0b', tint: 'rgba(245,158,11,0.14)' },
  lifestyle: { label: 'אורח חיים', color: '#ec4899', tint: 'rgba(236,72,153,0.14)' },
  other: { label: 'אחר', color: '#94a3b8', tint: 'rgba(148,163,184,0.14)' },
};

export const PRIORITY_META: Record<Priority, { label: string; color: string; tint: string; weight: number }> = {
  low: { label: 'נמוכה', color: '#94a3b8', tint: 'rgba(148,163,184,0.14)', weight: 1 },
  medium: { label: 'בינונית', color: '#38bdf8', tint: 'rgba(56,189,248,0.14)', weight: 2 },
  high: { label: 'גבוהה', color: '#f59e0b', tint: 'rgba(245,158,11,0.16)', weight: 3 },
  critical: { label: 'קריטית', color: '#f43f5e', tint: 'rgba(244,63,94,0.16)', weight: 4 },
};

export const CHART_COLORS = [
  '#8b5cf6',
  '#3b82f6',
  '#10b981',
  '#f59e0b',
  '#f43f5e',
  '#38bdf8',
  '#ec4899',
  '#a3e635',
];

/* ---------------------------- misc ------------------------------- */

export function initialsOf(name: string, email?: string): string {
  const source = (name || email || '?').trim();
  const parts = source.split(/[\s@._-]+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

export function csvEscape(value: unknown): string {
  const s = value === null || value === undefined ? '' : String(value);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCsv(rows: Array<Record<string, unknown>>): string {
  if (rows.length === 0) return '';
  const headers = Array.from(new Set(rows.flatMap((r) => Object.keys(r))));
  const lines = [headers.join(',')];
  for (const row of rows) lines.push(headers.map((h) => csvEscape(row[h])).join(','));
  return lines.join('\n');
}

export function downloadFile(filename: string, content: string, mime = 'text/plain') {
  const blob = new Blob([content], { type: `${mime};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function authErrorMessage(code: string): string {
  const map: Record<string, string> = {
    'auth/invalid-email': 'כתובת האימייל לא נראית תקינה.',
    'auth/user-disabled': 'החשבון הזה הושבת.',
    'auth/user-not-found': 'לא נמצא חשבון עם האימייל הזה.',
    'auth/wrong-password': 'האימייל או הסיסמה שגויים.',
    'auth/invalid-credential': 'האימייל או הסיסמה שגויים.',
    'auth/email-already-in-use': 'כבר קיים חשבון עם האימייל הזה.',
    'auth/weak-password': 'הסיסמה צריכה להיות באורך 6 תווים לפחות.',
    'auth/too-many-requests': 'יותר מדי ניסיונות. נסה שוב בעוד כמה דקות.',
    'auth/popup-closed-by-user': 'חלון ההתחברות של Google נסגר.',
    'auth/popup-blocked': 'הדפדפן חסם את חלון ההתחברות. אפשר חלונות קופצים ונסה שוב.',
    'auth/cancelled-popup-request': 'ההתחברות בוטלה.',
    'auth/network-request-failed': 'שגיאת רשת. בדוק את החיבור ונסה שוב.',
    'auth/operation-not-allowed': 'שיטת ההתחברות הזו לא מופעלת בקונסולת Firebase.',
    'auth/unauthorized-domain': 'הדומיין הזה לא מאושר בהגדרות Firebase Authentication.',
  };
  return map[code] ?? 'משהו השתבש. נסה שוב.';
}

export const WORD_CATEGORY_META: Record<WordCategory, { label: string; color: string; tint: string }> = {
  general: { label: 'כללי', color: '#38bdf8', tint: 'rgba(56,189,248,0.14)' },
  business: { label: 'עסקים', color: '#8b5cf6', tint: 'rgba(139,92,246,0.16)' },
  tech: { label: 'טכנולוגיה', color: '#10b981', tint: 'rgba(16,185,129,0.14)' },
  academic: { label: 'אקדמי', color: '#f59e0b', tint: 'rgba(245,158,11,0.14)' },
  travel: { label: 'טיולים', color: '#ec4899', tint: 'rgba(236,72,153,0.14)' },
  slang: { label: 'סלנג', color: '#a3e635', tint: 'rgba(163,230,53,0.14)' },
};
