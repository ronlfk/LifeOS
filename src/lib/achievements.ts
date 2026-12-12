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
    title: 'היעד הראשון הושלם',
    description: 'השלם את היעד הראשון שלך.',
    icon: 'Target',
    tier: 'bronze',
    group: 'goals',
    target: 1,
    measure: (s) => s.goalsCompleted,
  },
  {
    key: 'goals-5',
    title: 'משיג יעדים',
    description: 'השלם 5 יעדים.',
    icon: 'Flag',
    tier: 'silver',
    group: 'goals',
    target: 5,
    measure: (s) => s.goalsCompleted,
  },
  {
    key: 'goals-25',
    title: 'בלי לעצור',
    description: 'השלם 25 יעדים.',
    icon: 'Trophy',
    tier: 'platinum',
    group: 'goals',
    target: 25,
    measure: (s) => s.goalsCompleted,
  },
  {
    key: 'tasks-10',
    title: 'יוצאים לדרך',
    description: 'השלם 10 משימות.',
    icon: 'CheckCheck',
    tier: 'bronze',
    group: 'tasks',
    target: 10,
    measure: (s) => s.tasksCompleted,
  },
  {
    key: 'tasks-100',
    title: '100 משימות הושלמו',
    description: 'השלם 100 משימות.',
    icon: 'ListChecks',
    tier: 'gold',
    group: 'tasks',
    target: 100,
    measure: (s) => s.tasksCompleted,
  },
  {
    key: 'tasks-500',
    title: 'מכונת ביצוע',
    description: 'השלם 500 משימות.',
    icon: 'Zap',
    tier: 'platinum',
    group: 'tasks',
    target: 500,
    measure: (s) => s.tasksCompleted,
  },
  {
    key: 'planner-25',
    title: 'המתכנן',
    description: 'תכנן 25 משימות.',
    icon: 'CalendarPlus',
    tier: 'bronze',
    group: 'tasks',
    target: 25,
    measure: (s) => s.tasksCreated,
  },
  {
    key: 'perfect-day',
    title: 'יום מושלם',
    description: 'סיים יום עם 100% מהמשימות שהושלמו.',
    icon: 'Sun',
    tier: 'silver',
    group: 'tasks',
    target: 1,
    measure: (s) => s.perfectDays,
  },
  {
    key: 'streak-7',
    title: 'רצף פרודוקטיביות של 7 ימים',
    description: 'שמור על פרודוקטיביות 7 ימים ברציפות.',
    icon: 'Flame',
    tier: 'silver',
    group: 'growth',
    target: 7,
    measure: (s) => s.productivityStreak,
  },
  {
    key: 'streak-30',
    title: 'רצף פרודוקטיביות של 30 יום',
    description: 'שמור על פרודוקטיביות 30 יום ברציפות.',
    icon: 'Rocket',
    tier: 'gold',
    group: 'growth',
    target: 30,
    measure: (s) => s.productivityStreak,
  },
  {
    key: 'habit-builder',
    title: 'בונה הרגלים',
    description: 'עקוב אחרי 5 הרגלים במקביל.',
    icon: 'Sprout',
    tier: 'bronze',
    group: 'habits',
    target: 5,
    measure: (s) => s.habitsCreated,
  },
  {
    key: 'habit-streak-7',
    title: 'רצף הרגלים של 7 ימים',
    description: 'שמור על הרגל אחד 7 ימים ברציפות.',
    icon: 'Repeat',
    tier: 'bronze',
    group: 'habits',
    target: 7,
    measure: (s) => s.longestHabitStreak,
  },
  {
    key: 'habit-streak-30',
    title: 'רצף הרגלים של 30 יום',
    description: 'שמור על הרגל אחד 30 יום ברציפות.',
    icon: 'Award',
    tier: 'gold',
    group: 'habits',
    target: 30,
    measure: (s) => s.longestHabitStreak,
  },
  {
    key: 'habit-100',
    title: 'מאה סימונים',
    description: 'רשום 100 סימוני הרגלים.',
    icon: 'CalendarCheck',
    tier: 'silver',
    group: 'habits',
    target: 100,
    measure: (s) => s.habitCheckins,
  },
  {
    key: 'first-income',
    title: 'ההכנסה הראשונה נרשמה',
    description: 'רשום את תנועת ההכנסה הראשונה שלך.',
    icon: 'Banknote',
    tier: 'bronze',
    group: 'finance',
    target: 1,
    measure: (s) => s.incomeTransactions,
  },
  {
    key: 'income-1k',
    title: 'אבן הדרך הכספית הראשונה',
    description: 'הגע ל-1,000 בהכנסות שנרשמו.',
    icon: 'Coins',
    tier: 'bronze',
    group: 'finance',
    target: 1000,
    measure: (s) => s.totalIncome,
  },
  {
    key: 'income-10k',
    title: 'חמש ספרות',
    description: 'הגע ל-10,000 בהכנסות שנרשמו.',
    icon: 'PiggyBank',
    tier: 'silver',
    group: 'finance',
    target: 10000,
    measure: (s) => s.totalIncome,
  },
  {
    key: 'income-100k',
    title: 'שש ספרות',
    description: 'הגע ל-100,000 בהכנסות שנרשמו.',
    icon: 'Gem',
    tier: 'platinum',
    group: 'finance',
    target: 100000,
    measure: (s) => s.totalIncome,
  },
  {
    key: 'income-record',
    title: 'שיא הכנסה חודשית',
    description: 'שבור את חודש ההכנסה הטוב ביותר שלך.',
    icon: 'TrendingUp',
    tier: 'gold',
    group: 'finance',
    target: 2,
    measure: (s) => (s.bestMonthIncome > 0 ? s.monthsWithIncome : 0),
  },
  {
    key: 'milestone-3',
    title: 'תפיסת צמיחה',
    description: 'הגע ל-3 אבני דרך בהתפתחות אישית.',
    icon: 'Mountain',
    tier: 'silver',
    group: 'growth',
    target: 3,
    measure: (s) => s.milestonesReached,
  },
];

export const TIER_STYLE: Record<AchievementTier, { ring: string; glow: string; label: string }> = {
  bronze: { ring: '#d08a52', glow: 'rgba(208,138,82,0.22)', label: 'ארד' },
  silver: { ring: '#b9c2d0', glow: 'rgba(185,194,208,0.2)', label: 'כסף' },
  gold: { ring: '#f0b429', glow: 'rgba(240,180,41,0.22)', label: 'זהב' },
  platinum: { ring: '#a186fb', glow: 'rgba(161,134,251,0.26)', label: 'פלטינה' },
};

export function evaluateAchievements(signals: AchievementSignals): string[] {
  return ACHIEVEMENTS.filter((a) => a.measure(signals) >= a.target).map((a) => a.key);
}
