import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { format, parseISO } from 'date-fns';
import { useAuth } from './AuthContext';
import {
  saveDailyStat,
  unlockAchievements,
  watchAchievements,
  watchDailyStats,
  watchGoals,
  watchHabitLogs,
  watchHabits,
  watchMilestones,
  updateTask,
  watchVocabulary,
  watchTasks,
  watchTransactions,
} from '@/services/firestore';
import type {
  DailyStat,
  Goal,
  Habit,
  HabitLog,
  Milestone,
  Task,
  Transaction,
  UnlockedAchievement,
  VocabWord,
} from '@/lib/types';
import {
  bySource,
  computeDay,
  cumulativeSeries,
  dailySeries,
  goalProgress,
  habitStreak,
  monthlySeries,
  productivityStreak,
  weeklySeries,
  type DayMetrics,
  type MonthMetrics,
  type SourceSlice,
  type WeekMetrics,
} from '@/lib/analytics';
import { evaluateAchievements, type AchievementSignals } from '@/lib/achievements';
import { growth, lastNDays, pct, todayKey } from '@/lib/utils';

export interface Summary {
  today: string;
  dailyCompletion: number;
  todayTasks: Task[];
  completedToday: number;
  pendingTasksCount: number;
  overdueCount: number;
  activeGoals: number;
  completedGoals: number;
  avgGoalProgress: number;
  currentStreak: number;
  monthIncome: number;
  prevMonthIncome: number;
  incomeGrowth: number | null;
  monthExpenses: number;
  monthNet: number;
  yearIncome: number;
  avgMonthlyIncome: number;
  bestSource: SourceSlice | null;
  weeklyScore: number;
  developmentProgress: number;
  todayMetrics: DayMetrics;
  habitsDoneToday: number;
  habitsTotal: number;
}

interface DataApi {
  loading: boolean;
  error: string | null;
  goals: Goal[];
  tasks: Task[];
  habits: Habit[];
  habitLogs: HabitLog[];
  transactions: Transaction[];
  achievements: UnlockedAchievement[];
  milestones: Milestone[];
  words: VocabWord[];
  dailyStats: DailyStat[];
  summary: Summary;
  days14: DayMetrics[];
  days30: DayMetrics[];
  weeks8: WeekMetrics[];
  months12: MonthMetrics[];
  growthSeries: ReturnType<typeof cumulativeSeries>;
  incomeSources: SourceSlice[];
  expenseCategories: SourceSlice[];
  signals: AchievementSignals;
  streakFor: (habitId: string) => ReturnType<typeof habitStreak>;
}

const DataContext = createContext<DataApi | null>(null);

export function DataProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [goals, setGoals] = useState<Goal[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [habits, setHabits] = useState<Habit[]>([]);
  const [habitLogs, setHabitLogs] = useState<HabitLog[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [achievements, setAchievements] = useState<UnlockedAchievement[]>([]);
  const [milestones, setMilestones] = useState<Milestone[]>([]);
  const [words, setWords] = useState<VocabWord[]>([]);
  const [dailyStats, setDailyStats] = useState<DailyStat[]>([]);
  const [ready, setReady] = useState(0);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) {
      setGoals([]);
      setTasks([]);
      setHabits([]);
      setHabitLogs([]);
      setTransactions([]);
      setAchievements([]);
      setMilestones([]);
      setWords([]);
      setDailyStats([]);
      setReady(0);
      return;
    }
    const uid = user.uid;
    const bump = () => setReady((n) => n + 1);
    const fail = (label: string) => (e: Error) => {
      console.error(`האזנה ל${label} נכשלה`, e);
      setError(
        e.message.includes('permission')
          ? 'Firestore דחה את הגישה. ודא שכללי האבטחה מ-firestore.rules פרוסים.'
          : e.message,
      );
      bump();
    };

    const unsubs = [
      watchGoals(uid, (rows) => { setGoals(rows); bump(); }, fail('יעדים')),
      watchTasks(uid, (rows) => { setTasks(rows); bump(); }, fail('משימות')),
      watchHabits(uid, (rows) => { setHabits(rows); bump(); }, fail('הרגלים')),
      watchHabitLogs(uid, (rows) => { setHabitLogs(rows); bump(); }, fail('סימוני הרגלים')),
      watchTransactions(uid, (rows) => { setTransactions(rows); bump(); }, fail('תנועות')),
      watchAchievements(uid, (rows) => { setAchievements(rows); bump(); }, fail('הישגים')),
      watchMilestones(uid, (rows) => { setMilestones(rows); bump(); }, fail('אבני דרך')),
      watchVocabulary(uid, (rows) => { setWords(rows); bump(); }, fail('אוצר מילים')),
      watchDailyStats(uid, (rows) => { setDailyStats(rows); bump(); }, fail('סטטיסטיקה יומית')),
    ];
    return () => unsubs.forEach((u) => u());
  }, [user]);

  const storedMap = useMemo(
    () => new Map(dailyStats.map((s) => [s.date ?? s.id, s])),
    [dailyStats],
  );

  const days30 = useMemo(
    () => dailySeries(lastNDays(30), tasks, habits, habitLogs, transactions, storedMap),
    [tasks, habits, habitLogs, transactions, storedMap],
  );
  const days14 = useMemo(() => days30.slice(-14), [days30]);
  const weeks8 = useMemo(() => weeklySeries(8, tasks, habits, habitLogs), [tasks, habits, habitLogs]);
  const months12 = useMemo(
    () => monthlySeries(12, transactions, tasks, goals),
    [transactions, tasks, goals],
  );
  const growthSeries = useMemo(() => cumulativeSeries(months12), [months12]);
  const incomeSources = useMemo(() => bySource(transactions, 'income'), [transactions]);
  const expenseCategories = useMemo(() => bySource(transactions, 'expense'), [transactions]);

  const summary = useMemo<Summary>(() => {
    const today = todayKey();
    const yearPrefix = today.slice(0, 4);
    const todayMetrics = computeDay(today, tasks, habits, habitLogs, transactions);
    const todayTasks = tasks.filter((t) => t.dueDate === today);
    const activeGoals = goals.filter((g) => g.status === 'active');
    const completedGoals = goals.filter((g) => g.status === 'completed');

    const currentMonth = months12[months12.length - 1];
    const previousMonth = months12[months12.length - 2];
    const yearIncome = transactions
      .filter((t) => t.type === 'income' && t.date.startsWith(yearPrefix))
      .reduce((a, t) => a + t.amount, 0);
    const monthsWithIncome = months12.filter((m) => m.income > 0).length;

    const weekScores = weeks8.length > 0 ? weeks8[weeks8.length - 1].score : 0;
    const habitConsistency =
      habits.filter((h) => !h.archived).length > 0
        ? Math.round(
            habits
              .filter((h) => !h.archived)
              .reduce((acc, h) => acc + pct(habitStreak(h.id, habitLogs).last30, 30), 0) /
              habits.filter((h) => !h.archived).length,
          )
        : 0;
    const avgGoalProgress =
      goals.length > 0
        ? Math.round(goals.reduce((acc, g) => acc + goalProgress(g), 0) / goals.length)
        : 0;
    const reachedMilestones = milestones.filter((m) => m.reached).length;
    const developmentProgress = Math.round(
      avgGoalProgress * 0.4 +
        habitConsistency * 0.3 +
        weekScores * 0.2 +
        pct(reachedMilestones, Math.max(milestones.length, 1)) * 0.1,
    );

    return {
      today,
      dailyCompletion: todayMetrics.completionRate,
      todayTasks,
      completedToday: todayMetrics.tasksCompleted,
      pendingTasksCount: tasks.filter((t) => !t.completed).length,
      overdueCount: tasks.filter((t) => !t.completed && t.dueDate < today).length,
      activeGoals: activeGoals.length,
      completedGoals: completedGoals.length,
      avgGoalProgress,
      currentStreak: productivityStreak(days30),
      monthIncome: currentMonth?.income ?? 0,
      prevMonthIncome: previousMonth?.income ?? 0,
      incomeGrowth: growth(currentMonth?.income ?? 0, previousMonth?.income ?? 0),
      monthExpenses: currentMonth?.expenses ?? 0,
      monthNet: currentMonth?.net ?? 0,
      yearIncome,
      avgMonthlyIncome: monthsWithIncome > 0 ? Math.round(yearIncome / monthsWithIncome) : 0,
      bestSource: incomeSources[0] ?? null,
      weeklyScore: weekScores,
      developmentProgress,
      todayMetrics,
      habitsDoneToday: todayMetrics.habitsCompleted,
      habitsTotal: todayMetrics.habitsTotal,
    };
  }, [
    tasks,
    habits,
    habitLogs,
    transactions,
    goals,
    months12,
    weeks8,
    days30,
    incomeSources,
    milestones,
  ]);

  const signals = useMemo<AchievementSignals>(() => {
    const longestHabitStreak = habits.reduce(
      (max, h) => Math.max(max, habitStreak(h.id, habitLogs).longest),
      0,
    );
    const perfectDays = days30.filter((d) => d.tasksTotal >= 3 && d.completionRate === 100).length;
    const incomeTx = transactions.filter((t) => t.type === 'income');
    const bestMonthIncome = months12.reduce((max, m) => Math.max(max, m.income), 0);
    return {
      goalsCompleted: goals.filter((g) => g.status === 'completed').length,
      tasksCompleted: tasks.filter((t) => t.completed).length,
      tasksCreated: tasks.length,
      habitsCreated: habits.filter((h) => !h.archived).length,
      habitCheckins: habitLogs.filter((l) => l.done).length,
      longestHabitStreak,
      productivityStreak: productivityStreak(days30),
      perfectDays,
      incomeTransactions: incomeTx.length,
      totalIncome: incomeTx.reduce((a, t) => a + t.amount, 0),
      bestMonthIncome,
      monthsWithIncome: months12.filter((m) => m.income > 0).length,
      milestonesReached: milestones.filter((m) => m.reached).length,
    };
  }, [goals, tasks, habits, habitLogs, transactions, days30, months12, milestones]);

  /* Persist today's snapshot so historical charts keep real stored data. */
  const lastSaved = useRef<string>('');
  useEffect(() => {
    if (!user || ready < 9) return;
    const m = summary.todayMetrics;
    const fingerprint = JSON.stringify([
      m.date,
      m.tasksTotal,
      m.tasksCompleted,
      m.habitsTotal,
      m.habitsCompleted,
      m.income,
      m.expenses,
    ]);
    if (fingerprint === lastSaved.current) return;
    lastSaved.current = fingerprint;
    const timer = window.setTimeout(() => {
      void saveDailyStat(user.uid, {
        date: m.date,
        tasksTotal: m.tasksTotal,
        tasksCompleted: m.tasksCompleted,
        habitsTotal: m.habitsTotal,
        habitsCompleted: m.habitsCompleted,
        completionRate: m.completionRate,
        productivityScore: m.productivityScore,
        income: m.income,
        expenses: m.expenses,
      }).catch((e) => console.error('לא הצלחנו לשמור את תמונת המצב היומית', e));
    }, 1200);
    return () => window.clearTimeout(timer);
  }, [user, ready, summary.todayMetrics]);

  /* Unlock achievements that the real data now satisfies. */
  useEffect(() => {
    if (!user || ready < 9) return;
    const earned = evaluateAchievements(signals);
    const have = new Set(achievements.map((a) => a.key ?? a.id));
    const fresh = earned.filter((key) => !have.has(key));
    if (fresh.length === 0) return;
    const timer = window.setTimeout(() => {
      void unlockAchievements(
        user.uid,
        fresh.map((key) => ({ key })),
      ).catch((e) => console.error('לא הצלחנו לשמור את ההישגים', e));
    }, 800);
    return () => window.clearTimeout(timer);
  }, [user, ready, signals, achievements]);

  /* Roll forward overdue recurring tasks to today automatically. */
  useEffect(() => {
    if (!user || tasks.length === 0) return;
    const today = todayKey();
    const overdue = tasks.filter(
      (t) => !t.completed && t.repeat !== 'none' && t.dueDate < today,
    );
    if (overdue.length === 0) return;
    overdue.forEach((t) => {
      void updateTask(user.uid, t.id, { dueDate: today }).catch((e) =>
        console.error('לא הצלחנו לעדכן משימה חוזרת', e),
      );
    });
  }, [user, tasks]);

  const value = useMemo<DataApi>(
    () => ({
      loading: Boolean(user) && ready < 9,
      error,
      goals,
      tasks,
      habits,
      habitLogs,
      transactions,
      achievements,
      milestones,
      words,
      dailyStats,
      summary,
      days14,
      days30,
      weeks8,
      months12,
      growthSeries,
      incomeSources,
      expenseCategories,
      signals,
      streakFor: (habitId: string) => habitStreak(habitId, habitLogs),
    }),
    [
      user,
      ready,
      error,
      goals,
      tasks,
      habits,
      habitLogs,
      transactions,
      achievements,
      milestones,
      words,
      dailyStats,
      summary,
      days14,
      days30,
      weeks8,
      months12,
      growthSeries,
      incomeSources,
      expenseCategories,
      signals,
    ],
  );

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}

export function useData(): DataApi {
  const ctx = useContext(DataContext);
  if (!ctx) throw new Error('useData must be used inside <DataProvider>');
  return ctx;
}

export const formatMonthKey = (key: string) => format(parseISO(`${key}-01`), 'MMMM yyyy');
