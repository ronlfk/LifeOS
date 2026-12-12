export interface AchievementSignals {
  goalsCompleted: number;
  tasksCompleted: number;
  tasksCreated: number;
  habitsCreated: number;
  habitCheckins: number;
  longestHabitStreak: number;
  productivityStreak: number;
  perfectDays: number;
  incomeTransactions: number;
  totalIncome: number;
  bestMonthIncome: number;
  monthsWithIncome: number;
  milestonesReached: number;
}

export type AchievementTier = 'bronze' | 'silver' | 'gold' | 'platinum';

export interface AchievementDef {
  key: string;
  title: string;
  description: string;
  icon: string;
  tier: AchievementTier;
  group: 'goals' | 'tasks' | 'habits' | 'finance' | 'growth';
  /** Progress target used for the "x / y" hint on locked cards. */
  target: number;
  measure: (s: AchievementSignals) => number;
}

export const ACHIEVEMENTS: AchievementDef[] = [
  {
    key: 'first-goal',
    title: 'First Goal Completed',
    description: 'Finish your very first goal.',
    icon: 'Target',
    tier: 'bronze',
    group: 'goals',
    target: 1,
    measure: (s) => s.goalsCompleted,
  },
  {
    key: 'goals-5',
    title: 'Goal Getter',
    description: 'Complete 5 goals.',
    icon: 'Flag',
    tier: 'silver',
    group: 'goals',
    target: 5,
    measure: (s) => s.goalsCompleted,
  },
  {
    key: 'goals-25',
    title: 'Relentless',
    description: 'Complete 25 goals.',
    icon: 'Trophy',
    tier: 'platinum',
    group: 'goals',
    target: 25,
    measure: (s) => s.goalsCompleted,
  },
  {
    key: 'tasks-10',
    title: 'Getting Started',
    description: 'Complete 10 tasks.',
    icon: 'CheckCheck',
    tier: 'bronze',
    group: 'tasks',
    target: 10,
    measure: (s) => s.tasksCompleted,
  },
  {
    key: 'tasks-100',
    title: '100 Tasks Done',
    description: 'Complete 100 tasks.',
    icon: 'ListChecks',
    tier: 'gold',
    group: 'tasks',
    target: 100,
    measure: (s) => s.tasksCompleted,
  },
  {
    key: 'tasks-500',
    title: 'Execution Machine',
    description: 'Complete 500 tasks.',
    icon: 'Zap',
    tier: 'platinum',
    group: 'tasks',
    target: 500,
    measure: (s) => s.tasksCompleted,
  },
  {
    key: 'planner-25',
    title: 'The Planner',
    description: 'Plan 25 tasks.',
    icon: 'CalendarPlus',
    tier: 'bronze',
    group: 'tasks',
    target: 25,
    measure: (s) => s.tasksCreated,
  },
  {
    key: 'perfect-day',
    title: 'Perfect Day',
    description: 'Finish a day with 100% of your tasks done.',
    icon: 'Sun',
    tier: 'silver',
    group: 'tasks',
    target: 1,
    measure: (s) => s.perfectDays,
  },
  {
    key: 'streak-7',
    title: '7-Day Productivity Streak',
    description: 'Stay productive 7 days in a row.',
    icon: 'Flame',
    tier: 'silver',
    group: 'growth',
    target: 7,
    measure: (s) => s.productivityStreak,
  },
  {
    key: 'streak-30',
    title: '30-Day Productivity Streak',
    description: 'Stay productive 30 days in a row.',
    icon: 'Rocket',
    tier: 'gold',
    group: 'growth',
    target: 30,
    measure: (s) => s.productivityStreak,
  },
  {
    key: 'habit-builder',
    title: 'Habit Builder',
    description: 'Track 5 habits at once.',
    icon: 'Sprout',
    tier: 'bronze',
    group: 'habits',
    target: 5,
    measure: (s) => s.habitsCreated,
  },
  {
    key: 'habit-streak-7',
    title: '7-Day Habit Streak',
    description: 'Keep a single habit for 7 days straight.',
    icon: 'Repeat',
    tier: 'bronze',
    group: 'habits',
    target: 7,
    measure: (s) => s.longestHabitStreak,
  },
  {
    key: 'habit-streak-30',
    title: '30-Day Habit Streak',
    description: 'Keep a single habit for 30 days straight.',
    icon: 'Award',
    tier: 'gold',
    group: 'habits',
    target: 30,
    measure: (s) => s.longestHabitStreak,
  },
  {
    key: 'habit-100',
    title: 'Century of Check-ins',
    description: 'Log 100 habit check-ins.',
    icon: 'CalendarCheck',
    tier: 'silver',
    group: 'habits',
    target: 100,
    measure: (s) => s.habitCheckins,
  },
  {
    key: 'first-income',
    title: 'First Income Logged',
    description: 'Record your first income transaction.',
    icon: 'Banknote',
    tier: 'bronze',
    group: 'finance',
    target: 1,
    measure: (s) => s.incomeTransactions,
  },
  {
    key: 'income-1k',
    title: 'First Financial Milestone',
    description: 'Reach 1,000 in tracked income.',
    icon: 'Coins',
    tier: 'bronze',
    group: 'finance',
    target: 1000,
    measure: (s) => s.totalIncome,
  },
  {
    key: 'income-10k',
    title: 'Five Figures',
    description: 'Reach 10,000 in tracked income.',
    icon: 'PiggyBank',
    tier: 'silver',
    group: 'finance',
    target: 10000,
    measure: (s) => s.totalIncome,
  },
  {
    key: 'income-100k',
    title: 'Six Figures',
    description: 'Reach 100,000 in tracked income.',
    icon: 'Gem',
    tier: 'platinum',
    group: 'finance',
    target: 100000,
    measure: (s) => s.totalIncome,
  },
  {
    key: 'income-record',
    title: 'Monthly Income Record',
    description: 'Beat your previous best month of income.',
    icon: 'TrendingUp',
    tier: 'gold',
    group: 'finance',
    target: 2,
    measure: (s) => (s.bestMonthIncome > 0 ? s.monthsWithIncome : 0),
  },
  {
    key: 'milestone-3',
    title: 'Growth Mindset',
    description: 'Reach 3 personal development milestones.',
    icon: 'Mountain',
    tier: 'silver',
    group: 'growth',
    target: 3,
    measure: (s) => s.milestonesReached,
  },
];

export const TIER_STYLE: Record<AchievementTier, { ring: string; glow: string; label: string }> = {
  bronze: { ring: '#d08a52', glow: 'rgba(208,138,82,0.22)', label: 'Bronze' },
  silver: { ring: '#b9c2d0', glow: 'rgba(185,194,208,0.2)', label: 'Silver' },
  gold: { ring: '#f0b429', glow: 'rgba(240,180,41,0.22)', label: 'Gold' },
  platinum: { ring: '#a186fb', glow: 'rgba(161,134,251,0.26)', label: 'Platinum' },
};

export function evaluateAchievements(signals: AchievementSignals): string[] {
  return ACHIEVEMENTS.filter((a) => a.measure(signals) >= a.target).map((a) => a.key);
}
