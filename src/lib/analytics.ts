import {
  addDays,
  differenceInCalendarDays,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isWithinInterval,
  parseISO,
  startOfMonth,
  startOfWeek,
  subDays,
  subMonths,
} from 'date-fns';
import type {
  DailyStat,
  Goal,
  Habit,
  HabitLog,
  Transaction,
} from './types';
import type { Task } from './types';
import { dayKey, pct, todayKey } from './utils';

export interface DayMetrics {
  date: string;
  label: string;
  tasksTotal: number;
  tasksCompleted: number;
  habitsTotal: number;
  habitsCompleted: number;
  completionRate: number;
  productivityScore: number;
  income: number;
  expenses: number;
}

const TASK_WEIGHT = 0.65;
const HABIT_WEIGHT = 0.35;

export function scoreOf(
  tasksTotal: number,
  tasksCompleted: number,
  habitsTotal: number,
  habitsCompleted: number,
): number {
  const taskRate = tasksTotal > 0 ? (tasksCompleted / tasksTotal) * 100 : null;
  const habitRate = habitsTotal > 0 ? (habitsCompleted / habitsTotal) * 100 : null;
  if (taskRate === null && habitRate === null) return 0;
  if (taskRate === null) return Math.round(habitRate as number);
  if (habitRate === null) return Math.round(taskRate);
  return Math.round(taskRate * TASK_WEIGHT + habitRate * HABIT_WEIGHT);
}

export function computeDay(
  date: string,
  tasks: Task[],
  habits: Habit[],
  logs: HabitLog[],
  transactions: Transaction[],
): DayMetrics {
  const dayTasks = tasks.filter((t) => t.dueDate === date);
  const tasksCompleted = dayTasks.filter((t) => t.completed).length;
  const habitsTotal = habits.filter((h) => !h.archived).length;
  const habitsCompleted = logs.filter((l) => l.date === date && l.done).length;
  const dayTx = transactions.filter((t) => t.date === date);
  const income = dayTx.filter((t) => t.type === 'income').reduce((a, t) => a + t.amount, 0);
  const expenses = dayTx.filter((t) => t.type === 'expense').reduce((a, t) => a + t.amount, 0);

  return {
    date,
    label: format(parseISO(date), 'd MMM'),
    tasksTotal: dayTasks.length,
    tasksCompleted,
    habitsTotal,
    habitsCompleted,
    completionRate: pct(tasksCompleted, dayTasks.length),
    productivityScore: scoreOf(dayTasks.length, tasksCompleted, habitsTotal, habitsCompleted),
    income,
    expenses,
  };
}

/** Merges stored daily snapshots with freshly computed ones (today always live). */
export function dailySeries(
  days: string[],
  tasks: Task[],
  habits: Habit[],
  logs: HabitLog[],
  transactions: Transaction[],
  stored: Map<string, DailyStat>,
): DayMetrics[] {
  const today = todayKey();
  return days.map((date) => {
    const live = computeDay(date, tasks, habits, logs, transactions);
    const snap = stored.get(date);
    if (!snap || date === today) return live;
    const hasLive = live.tasksTotal > 0 || live.habitsCompleted > 0 || live.income > 0 || live.expenses > 0;
    if (hasLive) return live;
    return {
      date,
      label: live.label,
      tasksTotal: snap.tasksTotal ?? 0,
      tasksCompleted: snap.tasksCompleted ?? 0,
      habitsTotal: snap.habitsTotal ?? 0,
      habitsCompleted: snap.habitsCompleted ?? 0,
      completionRate: snap.completionRate ?? 0,
      productivityScore: snap.productivityScore ?? 0,
      income: snap.income ?? 0,
      expenses: snap.expenses ?? 0,
    };
  });
}

export interface WeekMetrics {
  label: string;
  start: string;
  planned: number;
  completed: number;
  rate: number;
  score: number;
}

export function weeklySeries(
  weeks: number,
  tasks: Task[],
  habits: Habit[],
  logs: HabitLog[],
): WeekMetrics[] {
  const out: WeekMetrics[] = [];
  for (let i = weeks - 1; i >= 0; i--) {
    const ref = subDays(new Date(), i * 7);
    const start = startOfWeek(ref, { weekStartsOn: 0 });
    const end = endOfWeek(ref, { weekStartsOn: 0 });
    const inRange = (key: string) => {
      if (!key) return false;
      const d = parseISO(key);
      return isWithinInterval(d, { start, end });
    };
    const planned = tasks.filter((t) => inRange(t.dueDate));
    const completed = planned.filter((t) => t.completed).length;
    const habitDays = eachDayOfInterval({ start, end }).map(dayKey);
    const habitsTotal = habits.filter((h) => !h.archived).length * habitDays.length;
    const habitsDone = logs.filter((l) => l.done && habitDays.includes(l.date)).length;
    out.push({
      label: format(start, 'd MMM'),
      start: dayKey(start),
      planned: planned.length,
      completed,
      rate: pct(completed, planned.length),
      score: scoreOf(planned.length, completed, habitsTotal, habitsDone),
    });
  }
  return out;
}

export interface MonthMetrics {
  key: string;
  label: string;
  income: number;
  expenses: number;
  net: number;
  tasksCompleted: number;
  goalsCompleted: number;
}

export function monthlySeries(
  months: number,
  transactions: Transaction[],
  tasks: Task[],
  goals: Goal[],
): MonthMetrics[] {
  const out: MonthMetrics[] = [];
  for (let i = months - 1; i >= 0; i--) {
    const ref = subMonths(new Date(), i);
    const start = startOfMonth(ref);
    const end = endOfMonth(ref);
    const key = format(start, 'yyyy-MM');
    const inMonth = (dateKey: string) => Boolean(dateKey) && dateKey.startsWith(key);
    const tx = transactions.filter((t) => inMonth(t.date));
    const income = tx.filter((t) => t.type === 'income').reduce((a, t) => a + t.amount, 0);
    const expenses = tx.filter((t) => t.type === 'expense').reduce((a, t) => a + t.amount, 0);
    out.push({
      key,
      label: format(start, 'MMM yy'),
      income,
      expenses,
      net: income - expenses,
      tasksCompleted: tasks.filter((t) => t.completed && (t.completedAt ?? '').slice(0, 7) === key)
        .length,
      goalsCompleted: goals.filter(
        (g) => g.status === 'completed' && (g.completedAt ?? '').slice(0, 7) === key,
      ).length,
    });
    void start;
    void end;
  }
  return out;
}

export function cumulativeSeries(months: MonthMetrics[]) {
  let income = 0;
  let net = 0;
  return months.map((m) => {
    income += m.income;
    net += m.net;
    return { label: m.label, totalIncome: income, netWorthDelta: net, monthIncome: m.income };
  });
}

export interface SourceSlice {
  name: string;
  value: number;
  share: number;
}

export function bySource(transactions: Transaction[], type: 'income' | 'expense'): SourceSlice[] {
  const rows = transactions.filter((t) => t.type === type);
  const total = rows.reduce((a, t) => a + t.amount, 0);
  const map = new Map<string, number>();
  for (const t of rows) {
    const name = (t.source || 'Uncategorised').trim();
    map.set(name, (map.get(name) ?? 0) + t.amount);
  }
  return Array.from(map.entries())
    .map(([name, value]) => ({ name, value, share: total > 0 ? Math.round((value / total) * 100) : 0 }))
    .sort((a, b) => b.value - a.value);
}

export interface HabitStreak {
  current: number;
  longest: number;
  last30: number;
  checkins: number;
}

export function habitStreak(habitId: string, logs: HabitLog[]): HabitStreak {
  const done = new Set(logs.filter((l) => l.habitId === habitId && l.done).map((l) => l.date));
  const checkins = done.size;
  if (checkins === 0) return { current: 0, longest: 0, last30: 0, checkins: 0 };

  // current streak: today, or yesterday if today is not logged yet
  let current = 0;
  const startOffset = done.has(todayKey()) ? 0 : 1;
  for (let i = startOffset; i < 3650; i++) {
    const key = dayKey(subDays(new Date(), i));
    if (done.has(key)) current++;
    else break;
  }

  const sorted = Array.from(done).sort();
  let longest = 1;
  let run = 1;
  for (let i = 1; i < sorted.length; i++) {
    const gap = differenceInCalendarDays(parseISO(sorted[i]), parseISO(sorted[i - 1]));
    run = gap === 1 ? run + 1 : 1;
    longest = Math.max(longest, run);
  }

  const windowStart = subDays(new Date(), 29);
  const last30 = sorted.filter((d) => parseISO(d) >= windowStart).length;
  return { current, longest: Math.max(longest, current), last30, checkins };
}

/** Consecutive days (ending today or yesterday) whose score clears the bar. */
export function productivityStreak(days: DayMetrics[], bar = 50): number {
  const map = new Map(days.map((d) => [d.date, d]));
  const today = todayKey();
  let streak = 0;
  const startOffset = (map.get(today)?.productivityScore ?? 0) >= bar ? 0 : 1;
  for (let i = startOffset; i < days.length + 2; i++) {
    const key = dayKey(subDays(new Date(), i));
    const metrics = map.get(key);
    if (metrics && metrics.productivityScore >= bar) streak++;
    else break;
  }
  return streak;
}

export function goalProgress(goal: Goal): number {
  if (goal.status === 'completed') return 100;
  if (goal.targetValue > 0) return pct(goal.currentValue, goal.targetValue);
  return 0;
}

export interface GoalCategoryStat {
  name: string;
  active: number;
  completed: number;
  avgProgress: number;
  color: string;
}

export function upcomingDays(n: number): string[] {
  const start = new Date();
  return Array.from({ length: n }, (_, i) => dayKey(addDays(start, i)));
}
