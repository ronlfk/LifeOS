import type { Timestamp } from 'firebase/firestore';

export type Currency = 'ILS' | 'USD' | 'EUR';
export type ThemeName = 'dark' | 'light';

export interface NotificationPrefs {
  dailyReminder: boolean;
  weeklyReport: boolean;
  goalDeadlines: boolean;
  achievements: boolean;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  photoURL: string | null;
  currency: Currency;
  theme: ThemeName;
  notifications: NotificationPrefs;
  createdAt?: Timestamp | null;
}

export const GOAL_CATEGORIES = [
  'financial',
  'business',
  'career',
  'health',
  'learning',
  'personal',
  'lifestyle',
  'other',
] as const;
export type GoalCategory = (typeof GOAL_CATEGORIES)[number];

export const PRIORITIES = ['low', 'medium', 'high', 'critical'] as const;
export type Priority = (typeof PRIORITIES)[number];

export type GoalStatus = 'active' | 'completed' | 'archived';

export interface ProgressEntry {
  date: string; // yyyy-MM-dd
  value: number;
  note?: string;
}

export interface Goal {
  id: string;
  title: string;
  description: string;
  category: GoalCategory;
  priority: Priority;
  targetDate: string; // yyyy-MM-dd
  successCriteria: string;
  unit: string;
  targetValue: number;
  currentValue: number;
  status: GoalStatus;
  history: ProgressEntry[];
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
  completedAt?: string | null;
}

export type RepeatRule = 'none' | 'daily' | 'weekly' | 'monthly';

export interface Task {
  id: string;
  title: string;
  description: string;
  category: string;
  priority: Priority;
  dueDate: string; // yyyy-MM-dd
  dueTime: string; // HH:mm or ''
  completed: boolean;
  completedAt: string | null;
  repeat: RepeatRule;
  goalId: string | null;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface Habit {
  id: string;
  name: string;
  description: string;
  icon: string;
  color: string;
  targetPerWeek: number;
  archived: boolean;
  createdAt?: Timestamp | null;
}

export interface HabitLog {
  id: string; // `${habitId}_${date}`
  habitId: string;
  date: string; // yyyy-MM-dd
  done: boolean;
}

export type TransactionType = 'income' | 'expense';

export interface Transaction {
  id: string;
  type: TransactionType;
  amount: number;
  currency: Currency;
  source: string;
  description: string;
  date: string; // yyyy-MM-dd
  notes: string;
  createdAt?: Timestamp | null;
}

export interface UnlockedAchievement {
  id: string; // achievement key
  key: string;
  unlockedAt: string; // ISO
  value?: number;
}

export interface DailyStat {
  id: string; // yyyy-MM-dd
  date: string;
  tasksTotal: number;
  tasksCompleted: number;
  habitsTotal: number;
  habitsCompleted: number;
  completionRate: number;
  productivityScore: number;
  income: number;
  expenses: number;
  updatedAt?: Timestamp | null;
}

export interface Milestone {
  id: string;
  title: string;
  description: string;
  area: GoalCategory;
  date: string;
  reached: boolean;
  createdAt?: Timestamp | null;
}

export const WORD_CATEGORIES = ['general', 'business', 'tech', 'academic', 'travel', 'slang'] as const;
export type WordCategory = (typeof WORD_CATEGORIES)[number];

/** An English word the user is learning. Stored at users/{uid}/vocabulary. */
export interface VocabWord {
  id: string;
  word: string;
  translation: string;
  example: string;
  notes: string;
  category: WordCategory;
  learned: boolean;
  learnedAt: string | null; // yyyy-MM-dd
  createdAt?: Timestamp | null;
}
