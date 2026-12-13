import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
  type DocumentData,
  type QueryDocumentSnapshot,
  type Unsubscribe,
} from 'firebase/firestore';
import { db } from '@/lib/firebase';
import type {
  DailyStat,
  Goal,
  Habit,
  HabitLog,
  Milestone,
  Task,
  Transaction,
  UnlockedAchievement,
  UserProfile,
  VocabWord,
} from '@/lib/types';
import { dayKey, todayKey } from '@/lib/utils';

export const paths = {
  user: (uid: string) => doc(db, 'users', uid),
  goals: (uid: string) => collection(db, 'users', uid, 'goals'),
  tasks: (uid: string) => collection(db, 'users', uid, 'tasks'),
  habits: (uid: string) => collection(db, 'users', uid, 'habits'),
  habitLogs: (uid: string) => collection(db, 'users', uid, 'habitLogs'),
  transactions: (uid: string) => collection(db, 'users', uid, 'transactions'),
  achievements: (uid: string) => collection(db, 'users', uid, 'achievements'),
  dailyStats: (uid: string) => collection(db, 'users', uid, 'dailyStats'),
  milestones: (uid: string) => collection(db, 'users', uid, 'milestones'),
  vocabulary: (uid: string) => collection(db, 'users', uid, 'vocabulary'),
};

const withId = <T,>(snap: QueryDocumentSnapshot<DocumentData>): T =>
  ({ id: snap.id, ...(snap.data() as object) }) as T;

/* ------------------------------ profile ------------------------------ */

export async function ensureUserProfile(input: {
  uid: string;
  email: string;
  displayName: string;
  photoURL: string | null;
}): Promise<UserProfile> {
  const ref = paths.user(input.uid);
  const snap = await getDoc(ref);
  if (snap.exists()) {
    const existing = snap.data() as UserProfile;
    // Keep auth-provided fields fresh without clobbering user preferences.
    const patch: Record<string, unknown> = {};
    if (input.photoURL && input.photoURL !== existing.photoURL) patch.photoURL = input.photoURL;
    if (input.email && input.email !== existing.email) patch.email = input.email;
    if (!existing.displayName && input.displayName) patch.displayName = input.displayName;
    if (Object.keys(patch).length > 0) await updateDoc(ref, patch);
    return { ...existing, ...patch, uid: input.uid } as UserProfile;
  }
  const profile: UserProfile = {
    uid: input.uid,
    email: input.email,
    displayName: input.displayName || input.email.split('@')[0],
    photoURL: input.photoURL ?? null,
    currency: 'ILS',
    theme: 'dark',
    notifications: {
      dailyReminder: true,
      weeklyReport: true,
      goalDeadlines: true,
      achievements: true,
    },
  };
  await setDoc(ref, { ...profile, createdAt: serverTimestamp() });
  return profile;
}

export function updateProfile(uid: string, patch: Partial<UserProfile>) {
  return updateDoc(paths.user(uid), { ...patch, updatedAt: serverTimestamp() });
}

export function watchProfile(uid: string, cb: (p: UserProfile | null) => void): Unsubscribe {
  return onSnapshot(paths.user(uid), (snap) => {
    cb(snap.exists() ? ({ uid, ...(snap.data() as object) } as UserProfile) : null);
  });
}

/* ------------------------------- goals ------------------------------- */

export function watchGoals(uid: string, cb: (rows: Goal[]) => void, onError?: (e: Error) => void) {
  return onSnapshot(
    query(paths.goals(uid), orderBy('createdAt', 'desc')),
    (snap) => cb(snap.docs.map((d) => withId<Goal>(d))),
    onError,
  );
}

export function createGoal(uid: string, data: Omit<Goal, 'id'>) {
  const ref = doc(paths.goals(uid));
  return setDoc(ref, { ...data, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
}

export function updateGoal(uid: string, id: string, patch: Partial<Goal>) {
  return updateDoc(doc(paths.goals(uid), id), { ...patch, updatedAt: serverTimestamp() });
}

export function deleteGoal(uid: string, id: string) {
  return deleteDoc(doc(paths.goals(uid), id));
}

/* ------------------------------- tasks ------------------------------- */

export function watchTasks(uid: string, cb: (rows: Task[]) => void, onError?: (e: Error) => void) {
  return onSnapshot(
    query(paths.tasks(uid), orderBy('dueDate', 'asc')),
    (snap) => cb(snap.docs.map((d) => withId<Task>(d))),
    onError,
  );
}

export function createTask(uid: string, data: Omit<Task, 'id'>) {
  const ref = doc(paths.tasks(uid));
  return setDoc(ref, { ...data, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
}

export function updateTask(uid: string, id: string, patch: Partial<Task>) {
  return updateDoc(doc(paths.tasks(uid), id), { ...patch, updatedAt: serverTimestamp() });
}

export function deleteTask(uid: string, id: string) {
  return deleteDoc(doc(paths.tasks(uid), id));
}

/** Completing a repeating task also schedules its next occurrence. */
export async function completeTask(uid: string, task: Task, nextDue: string | null) {
  const batch = writeBatch(db);
  batch.update(doc(paths.tasks(uid), task.id), {
    completed: true,
    completedAt: new Date().toISOString(),
    updatedAt: serverTimestamp(),
  });
  if (nextDue) {
    const next = doc(paths.tasks(uid));
    const { id: _ignored, createdAt: _c, updatedAt: _u, ...rest } = task;
    batch.set(next, {
      ...rest,
      dueDate: nextDue,
      completed: false,
      completedAt: null,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }
  await batch.commit();
}

/* ------------------------------- habits ------------------------------ */

export function watchHabits(uid: string, cb: (rows: Habit[]) => void, onError?: (e: Error) => void) {
  return onSnapshot(
    query(paths.habits(uid), orderBy('createdAt', 'asc')),
    (snap) => cb(snap.docs.map((d) => withId<Habit>(d))),
    onError,
  );
}

export function createHabit(uid: string, data: Omit<Habit, 'id'>) {
  return setDoc(doc(paths.habits(uid)), { ...data, createdAt: serverTimestamp() });
}

export function updateHabit(uid: string, id: string, patch: Partial<Habit>) {
  return updateDoc(doc(paths.habits(uid), id), patch);
}

export async function deleteHabit(uid: string, id: string) {
  const logs = await getDocs(paths.habitLogs(uid));
  const batch = writeBatch(db);
  batch.delete(doc(paths.habits(uid), id));
  logs.docs.filter((d) => (d.data() as HabitLog).habitId === id).forEach((d) => batch.delete(d.ref));
  await batch.commit();
}

export function watchHabitLogs(uid: string, cb: (rows: HabitLog[]) => void, onError?: (e: Error) => void) {
  return onSnapshot(
    paths.habitLogs(uid),
    (snap) => cb(snap.docs.map((d) => withId<HabitLog>(d))),
    onError,
  );
}

export function setHabitLog(uid: string, habitId: string, date: string, done: boolean) {
  const id = `${habitId}_${date}`;
  const ref = doc(paths.habitLogs(uid), id);
  if (!done) return deleteDoc(ref);
  return setDoc(ref, { habitId, date, done: true, loggedAt: serverTimestamp() });
}

/* ---------------------------- transactions --------------------------- */

export function watchTransactions(
  uid: string,
  cb: (rows: Transaction[]) => void,
  onError?: (e: Error) => void,
) {
  return onSnapshot(
    query(paths.transactions(uid), orderBy('date', 'desc')),
    (snap) => cb(snap.docs.map((d) => withId<Transaction>(d))),
    onError,
  );
}

export function createTransaction(uid: string, data: Omit<Transaction, 'id'>) {
  return setDoc(doc(paths.transactions(uid)), { ...data, createdAt: serverTimestamp() });
}

export function updateTransaction(uid: string, id: string, patch: Partial<Transaction>) {
  return updateDoc(doc(paths.transactions(uid), id), { ...patch, updatedAt: serverTimestamp() });
}

export function deleteTransaction(uid: string, id: string) {
  return deleteDoc(doc(paths.transactions(uid), id));
}

/* ---------------------------- achievements --------------------------- */

export function watchAchievements(
  uid: string,
  cb: (rows: UnlockedAchievement[]) => void,
  onError?: (e: Error) => void,
) {
  return onSnapshot(
    paths.achievements(uid),
    (snap) => cb(snap.docs.map((d) => withId<UnlockedAchievement>(d))),
    onError,
  );
}

export function unlockAchievements(uid: string, keys: Array<{ key: string; value?: number }>) {
  if (keys.length === 0) return Promise.resolve();
  const batch = writeBatch(db);
  const now = new Date().toISOString();
  for (const item of keys) {
    batch.set(doc(paths.achievements(uid), item.key), {
      key: item.key,
      unlockedAt: now,
      ...(item.value !== undefined ? { value: item.value } : {}),
    });
  }
  return batch.commit();
}

/* ----------------------------- milestones ---------------------------- */

export function watchMilestones(
  uid: string,
  cb: (rows: Milestone[]) => void,
  onError?: (e: Error) => void,
) {
  return onSnapshot(
    query(paths.milestones(uid), orderBy('date', 'desc')),
    (snap) => cb(snap.docs.map((d) => withId<Milestone>(d))),
    onError,
  );
}

export function createMilestone(uid: string, data: Omit<Milestone, 'id'>) {
  return setDoc(doc(paths.milestones(uid)), { ...data, createdAt: serverTimestamp() });
}

export function updateMilestone(uid: string, id: string, patch: Partial<Milestone>) {
  return updateDoc(doc(paths.milestones(uid), id), patch);
}

export function deleteMilestone(uid: string, id: string) {
  return deleteDoc(doc(paths.milestones(uid), id));
}

/* ----------------------------- vocabulary ---------------------------- */

export function watchVocabulary(
  uid: string,
  cb: (rows: VocabWord[]) => void,
  onError?: (e: Error) => void,
) {
  return onSnapshot(
    query(paths.vocabulary(uid), orderBy('word')),
    (snap) => cb(snap.docs.map((d) => withId<VocabWord>(d))),
    onError,
  );
}

export function createWord(uid: string, data: Omit<VocabWord, 'id'>) {
  return setDoc(doc(paths.vocabulary(uid)), { ...data, createdAt: serverTimestamp() });
}

export function updateWord(uid: string, id: string, patch: Partial<VocabWord>) {
  return updateDoc(doc(paths.vocabulary(uid), id), patch);
}

export function deleteWord(uid: string, id: string) {
  return deleteDoc(doc(paths.vocabulary(uid), id));
}

/* ----------------------------- daily stats --------------------------- */

export function watchDailyStats(
  uid: string,
  cb: (rows: DailyStat[]) => void,
  onError?: (e: Error) => void,
) {
  return onSnapshot(
    paths.dailyStats(uid),
    (snap) => cb(snap.docs.map((d) => withId<DailyStat>(d))),
    onError,
  );
}

/**
 * Upserts the snapshot for a given day. Called whenever the derived numbers for
 * today change, so the history used by the long-term charts is real stored data.
 */
export function saveDailyStat(uid: string, stat: Omit<DailyStat, 'id'>) {
  const id = stat.date || todayKey();
  return setDoc(
    doc(paths.dailyStats(uid), id),
    { ...stat, date: id, updatedAt: serverTimestamp() },
    { merge: true },
  );
}

/* ------------------------------ account ------------------------------ */

const SUBCOLLECTIONS = [
  'goals',
  'tasks',
  'habits',
  'habitLogs',
  'transactions',
  'achievements',
  'dailyStats',
  'milestones',
  'vocabulary',
] as const;

/** Deletes every document under the user before the auth account is removed. */
export async function deleteAllUserData(uid: string) {
  for (const name of SUBCOLLECTIONS) {
    const snap = await getDocs(collection(db, 'users', uid, name));
    for (let i = 0; i < snap.docs.length; i += 400) {
      const batch = writeBatch(db);
      snap.docs.slice(i, i + 400).forEach((d) => batch.delete(d.ref));
      await batch.commit();
    }
  }
  await deleteDoc(paths.user(uid));
}

export const localDayKey = dayKey;
