import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { FirebaseError } from 'firebase/app';
import {
  Bell,
  Database,
  Download,
  LogOut,
  Moon,
  Palette,
  ShieldAlert,
  Sun,
  Trash2,
  User,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useData } from '@/context/DataContext';
import { useToast } from '@/context/ToastContext';
import {
  Badge,
  Button,
  Card,
  CardHeader,
  ConfirmDialog,
  Field,
  Input,
  PageHeader,
  Segmented,
  Select,
  Toggle,
} from '@/components/ui';
import type { Currency, NotificationPrefs, ThemeName } from '@/lib/types';
import { CURRENCIES, cn, downloadFile, initialsOf, toCsv, todayKey } from '@/lib/utils';

type Tab = 'profile' | 'preferences' | 'notifications' | 'data' | 'account';

const TABS: Array<{ value: Tab; label: string; icon: typeof User }> = [
  { value: 'profile', label: 'פרופיל', icon: User },
  { value: 'preferences', label: 'העדפות', icon: Palette },
  { value: 'notifications', label: 'התראות', icon: Bell },
  { value: 'data', label: 'נתונים', icon: Database },
  { value: 'account', label: 'חשבון', icon: ShieldAlert },
];

export default function Settings() {
  const { user, profile, savePreferences, changeDisplayName, logout, deleteAccount } = useAuth();
  const { goals, tasks, habits, habitLogs, transactions, milestones, achievements, dailyStats, words } =
    useData();
  const toast = useToast();
  const [params, setParams] = useSearchParams();

  const [tab, setTab] = useState<Tab>('profile');
  const [name, setName] = useState('');
  const [photo, setPhoto] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    const requested = params.get('tab') as Tab | null;
    if (requested && TABS.some((t) => t.value === requested)) {
      setTab(requested);
      params.delete('tab');
      setParams(params, { replace: true });
    }
  }, [params, setParams]);

  useEffect(() => {
    setName(profile?.displayName ?? '');
    setPhoto(profile?.photoURL ?? '');
  }, [profile?.displayName, profile?.photoURL]);

  const notifications: NotificationPrefs =
    profile?.notifications ?? {
      dailyReminder: true,
      weeklyReport: true,
      goalDeadlines: true,
      achievements: true,
    };

  const counts = useMemo(
    () => [
      { label: 'יעדים', value: goals.length },
      { label: 'משימות', value: tasks.length },
      { label: 'הרגלים', value: habits.length },
      { label: 'סימונים', value: habitLogs.length },
      { label: 'תנועות', value: transactions.length },
      { label: 'אבני דרך', value: milestones.length },
      { label: 'מילים באנגלית', value: words.length },
      { label: 'הישגים', value: achievements.length },
      { label: 'תמונות מצב יומיות', value: dailyStats.length },
    ],
    [goals, tasks, habits, habitLogs, transactions, milestones, words, achievements, dailyStats],
  );

  const saveProfile = async () => {
    if (name.trim().length < 2) {
      toast.error('הזן את שמך');
      return;
    }
    setSavingProfile(true);
    try {
      await changeDisplayName(name.trim(), photo.trim() || null);
      toast.success('הפרופיל עודכן');
    } catch {
      toast.error('לא הצלחנו לעדכן את הפרופיל');
    } finally {
      setSavingProfile(false);
    }
  };

  const setPref = async (patch: Parameters<typeof savePreferences>[0], label: string) => {
    try {
      await savePreferences(patch);
      toast.success(label);
    } catch {
      toast.error('לא הצלחנו לשמור את ההגדרה');
    }
  };

  const exportJson = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      profile,
      goals,
      tasks,
      habits,
      habitLogs,
      transactions,
      milestones,
      vocabulary: words,
      achievements,
      dailyStats,
    };
    downloadFile(`lifeos-backup-${todayKey()}.json`, JSON.stringify(payload, null, 2), 'application/json');
    toast.success('הגיבוי הורד');
  };

  const exportCsvBundle = () => {
    const rows = [
      ...tasks.map((t) => ({ kind: 'task', title: t.title, date: t.dueDate, status: t.completed ? 'done' : 'open', category: t.category, amount: '' })),
      ...goals.map((g) => ({ kind: 'goal', title: g.title, date: g.targetDate, status: g.status, category: g.category, amount: g.currentValue })),
      ...transactions.map((t) => ({ kind: t.type, title: t.source, date: t.date, status: '', category: t.description, amount: t.amount })),
      ...milestones.map((m) => ({ kind: 'milestone', title: m.title, date: m.date, status: m.reached ? 'reached' : 'open', category: m.area, amount: '' })),
      ...words.map((w) => ({ kind: 'word', title: `${w.word} - ${w.translation}`, date: w.learnedAt ?? '', status: w.learned ? 'learned' : 'learning', category: w.category, amount: '' })),
    ];
    if (rows.length === 0) {
      toast.info('אין עדיין מה לייצא');
      return;
    }
    downloadFile(`lifeos-data-${todayKey()}.csv`, toCsv(rows), 'text/csv');
    toast.success('ייצוא ה-CSV מוכן');
  };

  const removeAccount = async () => {
    setDeleting(true);
    try {
      await deleteAccount();
      toast.success('החשבון נמחק');
    } catch (err) {
      if (err instanceof FirebaseError && err.code === 'auth/requires-recent-login') {
        toast.error(
          'התחבר שוב קודם',
          'מטעמי אבטחה, Firebase דורש התחברות מחדש לפני מחיקת חשבון.',
        );
      } else {
        toast.error('לא הצלחנו למחוק את החשבון');
      }
      setConfirmDelete(false);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="הגדרות" subtitle="הפרופיל, ההעדפות והנתונים שלך." />

      <div className="grid gap-6 lg:grid-cols-[14rem_1fr]">
        <nav className="flex gap-1.5 overflow-x-auto lg:flex-col">
          {TABS.map((t) => (
            <button
              key={t.value}
              onClick={() => setTab(t.value)}
              className={cn(
                'flex shrink-0 cursor-pointer items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all duration-200',
                tab === t.value
                  ? 'bg-[linear-gradient(100deg,rgba(118,65,232,0.22),rgba(59,130,246,0.14))] text-ink'
                  : 'text-muted hover:bg-surface-hover hover:text-ink',
              )}
            >
              <t.icon size={16} />
              {t.label}
            </button>
          ))}
        </nav>

        <div className="flex flex-col gap-5">
          {tab === 'profile' ? (
            <Card>
              <CardHeader title="פרטי פרופיל" subtitle="איך אתה מופיע בתוך LifeOS" icon={<User size={16} />} />
              <div className="flex flex-wrap items-center gap-4">
                {photo ? (
                  <img
                    src={photo}
                    alt=""
                    referrerPolicy="no-referrer"
                    className="size-16 rounded-2xl object-cover"
                    onError={() => setPhoto('')}
                  />
                ) : (
                  <span className="grid size-16 place-items-center rounded-2xl bg-[linear-gradient(135deg,#7641e8,#3b82f6)] font-display text-lg font-bold text-white">
                    {initialsOf(name, user?.email ?? undefined)}
                  </span>
                )}
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-ink">{profile?.displayName || '-'}</p>
                  <p className="text-xs text-muted">{user?.email}</p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {user?.providerData.map((p) => (
                      <Badge key={p.providerId}>
                        {p.providerId.replace('.com', '').replace('password', 'אימייל')}
                      </Badge>
                    ))}
                  </div>
                </div>
              </div>

              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                <Field label="שם תצוגה" htmlFor="set-name">
                  <Input id="set-name" value={name} onChange={(e) => setName(e.target.value)} />
                </Field>
                <Field label="אימייל" hint="מנוהל על ידי Firebase Auth" htmlFor="set-email">
                  <Input id="set-email" value={user?.email ?? ''} disabled />
                </Field>
                <Field
                  label="כתובת תמונת פרופיל"
                  hint="לא חובה"
                  htmlFor="set-photo"
                  className="sm:col-span-2"
                >
                  <Input
                    id="set-photo"
                    placeholder="https://..."
                    value={photo}
                    onChange={(e) => setPhoto(e.target.value)}
                  />
                </Field>
              </div>
              <div className="mt-5 flex justify-end">
                <Button onClick={() => void saveProfile()} loading={savingProfile}>
                  שמור פרופיל
                </Button>
              </div>
            </Card>
          ) : null}

          {tab === 'preferences' ? (
            <>
              <Card>
                <CardHeader title="מטבע" subtitle="בשימוש בכל לוח הכספים" icon={<Palette size={16} />} />
                <Field label="מטבע תצוגה" htmlFor="set-currency">
                  <Select
                    id="set-currency"
                    value={profile?.currency ?? 'ILS'}
                    onChange={(e) => void setPref({ currency: e.target.value as Currency }, 'המטבע עודכן')}
                    className="sm:max-w-xs"
                  >
                    {(Object.keys(CURRENCIES) as Currency[]).map((c) => (
                      <option key={c} value={c}>
                        {c} - {CURRENCIES[c].label} ({CURRENCIES[c].symbol})
                      </option>
                    ))}
                  </Select>
                </Field>
              </Card>

              <Card>
                <CardHeader title="Theme" subtitle="כהה היא ברירת המחדל" icon={profile?.theme === 'light' ? <Sun size={16} /> : <Moon size={16} />} />
                <Segmented
                  value={profile?.theme ?? 'dark'}
                  onChange={(theme) => void setPref({ theme: theme as ThemeName }, 'ערכת הנושא עודכנה')}
                  options={[
                    { value: 'dark', label: 'כהה' },
                    { value: 'light', label: 'בהיר' },
                  ]}
                />
              </Card>
            </>
          ) : null}

          {tab === 'notifications' ? (
            <Card>
              <CardHeader
                title="העדפות התראות"
                subtitle="נשמר בפרופיל שלך ומכובד על ידי ההתראות באפליקציה"
                icon={<Bell size={16} />}
              />
              <div className="divide-y divide-[var(--border)]">
                <Toggle
                  label="תזכורת תכנון יומי"
                  description="הזכר לי לתכנן את היום אם לא מתוכנן כלום."
                  checked={notifications.dailyReminder}
                  onChange={(v) =>
                    void setPref({ notifications: { ...notifications, dailyReminder: v } }, 'Saved')
                  }
                />
                <Toggle
                  label="דוח שבועי"
                  description="סכם את ציון השבוע שעבר כשאני פותח את האפליקציה ביום שני."
                  checked={notifications.weeklyReport}
                  onChange={(v) =>
                    void setPref({ notifications: { ...notifications, weeklyReport: v } }, 'Saved')
                  }
                />
                <Toggle
                  label="תאריכי יעד"
                  description="הדגש יעדים שתאריך היעד שלהם בתוך שבוע."
                  checked={notifications.goalDeadlines}
                  onChange={(v) =>
                    void setPref({ notifications: { ...notifications, goalDeadlines: v } }, 'Saved')
                  }
                />
                <Toggle
                  label="פתיחת הישגים"
                  description="הצג הודעה ברגע שתג נפתח."
                  checked={notifications.achievements}
                  onChange={(v) =>
                    void setPref({ notifications: { ...notifications, achievements: v } }, 'Saved')
                  }
                />
              </div>
            </Card>
          ) : null}

          {tab === 'data' ? (
            <>
              <Card>
                <CardHeader title="מה שמור" subtitle="ספירה חיה מהמסמכים שלך ב-Firestore" icon={<Database size={16} />} />
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {counts.map((c) => (
                    <div key={c.label} className="rounded-xl border border-line bg-surface-2/60 p-3.5">
                      <p className="text-[10px] font-bold tracking-wider text-faint uppercase">{c.label}</p>
                      <p className="mt-1 font-display text-xl font-semibold tabular-nums text-ink">
                        {c.value}
                      </p>
                    </div>
                  ))}
                </div>
              </Card>

              <Card>
                <CardHeader title="ייצוא הנתונים שלך" subtitle="הכל, בפורמט שבבעלותך" icon={<Download size={16} />} />
                <div className="flex flex-wrap gap-2.5">
                  <Button icon={<Download size={16} />} onClick={exportJson}>
                    הורד גיבוי JSON
                  </Button>
                  <Button variant="secondary" icon={<Download size={16} />} onClick={exportCsvBundle}>
                    הורד CSV
                  </Button>
                </div>
                <p className="mt-3 text-xs leading-relaxed text-muted">
                  גיבוי ה-JSON מכיל כל מסמך תחת המשתמש שלך, בדיוק כפי שהוא שמור.
                </p>
              </Card>
            </>
          ) : null}

          {tab === 'account' ? (
            <>
              <Card>
                <CardHeader title="Session" subtitle="התנתק מהמכשיר הזה" icon={<LogOut size={16} />} />
                <Button variant="secondary" icon={<LogOut size={16} />} onClick={() => void logout()}>
                  התנתקות
                </Button>
              </Card>

              <Card className="border-rose-bad/35">
                <CardHeader
                  title="מחיקת חשבון"
                  subtitle="מוחק כל מסמך ואת חשבון ההתחברות עצמו"
                  icon={<ShieldAlert size={16} />}
                />
                <p className="text-[13px] leading-relaxed text-muted">
                  הפעולה מוחקת את היעדים, המשימות, ההרגלים, הסימונים, התנועות, אבני הדרך,
                  ההישגים ותמונות המצב היומיות שלך, ואז מסירה את חשבון ה-Firebase Authentication.
                  אי אפשר לבטל את זה.
                </p>
                <div className="mt-4">
                  <Button variant="danger" icon={<Trash2 size={16} />} onClick={() => setConfirmDelete(true)}>
                    מחק את החשבון שלי
                  </Button>
                </div>
              </Card>
            </>
          ) : null}
        </div>
      </div>

      <ConfirmDialog
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        onConfirm={() => void removeAccount()}
        title="למחוק את החשבון שלך?"
        message="כל מסמך תחת המשתמש שלך יימחק לצמיתות, וההתחברות שלך תפסיק לעבוד. אי אפשר לבטל את זה."
        confirmLabel="מחק הכל"
        loading={deleting}
      />
    </div>
  );
}
