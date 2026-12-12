import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { eachDayOfInterval, endOfWeek, format, startOfWeek, subDays, subWeeks } from 'date-fns';
import {
  Archive,
  ArchiveRestore,
  CalendarCheck,
  CheckCircle2,
  Circle,
  Flag,
  Flame,
  Medal,
  Mountain,
  Pencil,
  Plus,
  Repeat,
  Trash2,
  TrendingUp,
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
  EmptyState,
  Field,
  Input,
  Modal,
  PageHeader,
  ProgressBar,
  Segmented,
  Select,
  StatCard,
  Textarea,
} from '@/components/ui';
import { BarSeries } from '@/components/charts/Charts';
import {
  createHabit,
  createMilestone,
  deleteHabit,
  deleteMilestone,
  setHabitLog,
  updateHabit,
  updateMilestone,
} from '@/services/firestore';
import { GOAL_CATEGORIES, type GoalCategory, type Habit, type Milestone } from '@/lib/types';
import { CATEGORY_META, cn, dayKey, pct, todayKey } from '@/lib/utils';

const COLORS = ['#8b5cf6', '#3b82f6', '#10b981', '#f59e0b', '#f43f5e', '#38bdf8', '#ec4899', '#a3e635'];

export default function Habits() {
  const { user } = useAuth();
  const { habits, habitLogs, milestones, streakFor } = useData();
  const toast = useToast();
  const [params, setParams] = useSearchParams();

  const today = todayKey();
  const [showArchived, setShowArchived] = useState<'active' | 'archived'>('active');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Habit | null>(null);
  const [form, setForm] = useState({
    name: '',
    description: '',
    color: COLORS[0],
    targetPerWeek: '7',
  });
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Habit | null>(null);
  const [working, setWorking] = useState(false);

  const [msOpen, setMsOpen] = useState(false);
  const [msForm, setMsForm] = useState({
    title: '',
    description: '',
    area: 'personal' as GoalCategory,
    date: today,
  });
  const [msDeleteTarget, setMsDeleteTarget] = useState<Milestone | null>(null);

  useEffect(() => {
    if (params.get('new') === 'habit') {
      openCreate();
      params.delete('new');
      setParams(params, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params]);

  function openCreate() {
    setEditing(null);
    setForm({ name: '', description: '', color: COLORS[0], targetPerWeek: '7' });
    setFormError('');
    setFormOpen(true);
  }

  function openEdit(habit: Habit) {
    setEditing(habit);
    setForm({
      name: habit.name,
      description: habit.description,
      color: habit.color,
      targetPerWeek: String(habit.targetPerWeek ?? 7),
    });
    setFormError('');
    setFormOpen(true);
  }

  const doneToday = useMemo(
    () => new Set(habitLogs.filter((l) => l.date === today && l.done).map((l) => l.habitId)),
    [habitLogs, today],
  );

  const visible = habits.filter((h) => (showArchived === 'active' ? !h.archived : h.archived));
  const activeHabits = habits.filter((h) => !h.archived);

  const last14 = useMemo(() => {
    const end = new Date();
    return eachDayOfInterval({ start: subDays(end, 13), end }).map(dayKey);
  }, []);

  const weeklyCheckins = useMemo(() => {
    const rows: Array<{ label: string; checkins: number; target: number }> = [];
    const target = activeHabits.reduce((a, h) => a + (h.targetPerWeek || 7), 0);
    for (let i = 11; i >= 0; i--) {
      const ref = subWeeks(new Date(), i);
      const start = startOfWeek(ref, { weekStartsOn: 0 });
      const end = endOfWeek(ref, { weekStartsOn: 0 });
      const days = eachDayOfInterval({ start, end }).map(dayKey);
      rows.push({
        label: format(start, 'd MMM'),
        checkins: habitLogs.filter((l) => l.done && days.includes(l.date)).length,
        target,
      });
    }
    return rows;
  }, [habitLogs, activeHabits]);

  const bestStreak = useMemo(
    () => habits.reduce((max, h) => Math.max(max, streakFor(h.id).longest), 0),
    [habits, streakFor],
  );

  const consistency30 = useMemo(() => {
    if (activeHabits.length === 0) return 0;
    const total = activeHabits.reduce((acc, h) => acc + streakFor(h.id).last30, 0);
    return pct(total, activeHabits.length * 30);
  }, [activeHabits, streakFor]);

  const toggleDay = async (habitId: string, date: string, currentlyDone: boolean) => {
    if (!user) return;
    try {
      await setHabitLog(user.uid, habitId, date, !currentlyDone);
    } catch {
      toast.error('לא הצלחנו לשמור את הסימון');
    }
  };

  const save = async () => {
    if (!user) return;
    setFormError('');
    if (form.name.trim().length < 2) return setFormError('תן להרגל שם.');
    const target = Number(form.targetPerWeek);
    if (!Number.isFinite(target) || target < 1 || target > 7)
      return setFormError('היעד השבועי חייב להיות בין 1 ל-7.');
    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        description: form.description.trim(),
        color: form.color,
        icon: form.name.trim().slice(0, 2).toUpperCase(),
        targetPerWeek: target,
      };
      if (editing) {
        await updateHabit(user.uid, editing.id, payload);
        toast.success('ההרגל עודכן');
      } else {
        await createHabit(user.uid, { ...payload, archived: false });
        toast.success('ההרגל נוצר', 'סמן היום כדי להתחיל את הרצף.');
      }
      setFormOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'לא הצלחנו לשמור את ההרגל.');
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!user || !deleteTarget) return;
    setWorking(true);
    try {
      await deleteHabit(user.uid, deleteTarget.id);
      toast.success('ההרגל נמחק', 'גם הסימונים שלו נמחקו.');
      setDeleteTarget(null);
    } catch {
      toast.error('לא הצלחנו למחוק את ההרגל');
    } finally {
      setWorking(false);
    }
  };

  const saveMilestone = async () => {
    if (!user) return;
    if (msForm.title.trim().length < 2) {
      toast.error('תן לאבן הדרך כותרת');
      return;
    }
    setWorking(true);
    try {
      await createMilestone(user.uid, {
        title: msForm.title.trim(),
        description: msForm.description.trim(),
        area: msForm.area,
        date: msForm.date,
        reached: false,
      });
      toast.success('אבן הדרך נוספה');
      setMsOpen(false);
      setMsForm({ title: '', description: '', area: 'personal', date: today });
    } catch {
      toast.error('לא הצלחנו להוסיף את אבן הדרך');
    } finally {
      setWorking(false);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="הרגלים והתפתחות אישית"
        subtitle="סימונים יומיים, רצפים כנים ואבני הדרך שאתה בונה לקראתן."
        action={
          <Button icon={<Plus size={16} />} onClick={openCreate}>
            הרגל חדש
          </Button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="הרגלים פעילים" value={activeHabits.length} icon={<Repeat size={17} />} accent="#8b5cf6" />
        <StatCard
          label="סומן היום"
          value={`${doneToday.size}/${activeHabits.length}`}
          icon={<CheckCircle2 size={17} />}
          accent="#10b981"
          footer={<ProgressBar value={pct(doneToday.size, activeHabits.length)} color="#10b981" />}
        />
        <StatCard label="הרצף הארוך ביותר" value={`${bestStreak} ימים`} icon={<Flame size={17} />} accent="#f59e0b" />
        <StatCard
          label="עקביות ב-30 יום"
          value={`${consistency30}%`}
          icon={<TrendingUp size={17} />}
          accent="#3b82f6"
          footer={<ProgressBar value={consistency30} />}
        />
      </div>

      {habits.length > 0 ? (
        <Card>
          <CardHeader
            title="סימונים שבועיים"
            subtitle="סך הסימונים בשבוע מול היעדים השבועיים שלך"
            icon={<CalendarCheck size={16} />}
          />
          <BarSeries
            data={weeklyCheckins}
            xKey="label"
            series={[
              { key: 'target', name: 'יעד שבועי', color: '#2a2a3d' },
              { key: 'checkins', name: 'סימונים', color: '#8b5cf6' },
            ]}
          />
        </Card>
      ) : null}

      <div className="flex items-center gap-3">
        <Segmented
          value={showArchived}
          onChange={setShowArchived}
          options={[
            { value: 'active', label: 'פעילים' },
            { value: 'archived', label: 'בארכיון' },
          ]}
        />
        <span className="ms-auto text-xs text-faint">{visible.length} מוצגים</span>
      </div>

      {visible.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Repeat size={22} />}
            title={habits.length === 0 ? 'אין עדיין הרגלים' : 'אין כאן כלום'}
            message={
              habits.length === 0
                ? 'קריאה, אימון, עבודה עמוקה, חיסכון - בחר את הדברים החוזרים שמצטברים.'
                : 'הרגלים בארכיון יופיעו כאן.'
            }
            action={
              habits.length === 0 ? (
                <Button icon={<Plus size={16} />} onClick={openCreate}>
                  צור את ההרגל הראשון שלך
                </Button>
              ) : null
            }
          />
        </Card>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {visible.map((habit) => {
            const streak = streakFor(habit.id);
            const done = doneToday.has(habit.id);
            const weekDays = eachDayOfInterval({
              start: startOfWeek(new Date(), { weekStartsOn: 0 }),
              end: endOfWeek(new Date(), { weekStartsOn: 0 }),
            }).map(dayKey);
            const thisWeek = habitLogs.filter((l) => l.done && l.habitId === habit.id && weekDays.includes(l.date)).length;

            return (
              <Card key={habit.id} hover className="animate-fade-up">
                <div className="flex items-start gap-3">
                  <span
                    className="grid size-11 shrink-0 place-items-center rounded-xl text-sm font-bold"
                    style={{ background: `${habit.color}22`, color: habit.color }}
                  >
                    {habit.icon || habit.name.slice(0, 2).toUpperCase()}
                  </span>
                  <div className="min-w-0 flex-1">
                    <h3 className="truncate text-[15px] font-semibold text-ink">{habit.name}</h3>
                    {habit.description ? (
                      <p className="mt-0.5 line-clamp-1 text-xs text-muted">{habit.description}</p>
                    ) : null}
                  </div>
                  {!habit.archived ? (
                    <Button
                      size="sm"
                      variant={done ? 'secondary' : 'primary'}
                      icon={done ? <CheckCircle2 size={15} /> : <Circle size={15} />}
                      onClick={() => void toggleDay(habit.id, today, done)}
                    >
                      {done ? 'בוצעו' : 'סמן'}
                    </Button>
                  ) : null}
                </div>

                <div className="mt-4 grid grid-cols-3 gap-3">
                  {[
                    { label: 'נוכחי', value: `${streak.current}d`, icon: Flame, color: '#f59e0b' },
                    { label: 'הארוך ביותר', value: `${streak.longest}d`, icon: Medal, color: '#8b5cf6' },
                    { label: '30 האחרונים', value: `${streak.last30}/30`, icon: CalendarCheck, color: '#3b82f6' },
                  ].map((cell) => (
                    <div key={cell.label} className="rounded-xl border border-line bg-surface-2/60 p-3">
                      <span className="flex items-center gap-1.5 text-[10px] font-bold tracking-wider text-faint uppercase">
                        <cell.icon size={12} style={{ color: cell.color }} />
                        {cell.label}
                      </span>
                      <p className="mt-1 font-display text-lg font-semibold tabular-nums text-ink">{cell.value}</p>
                    </div>
                  ))}
                </div>

                <div className="mt-4">
                  <div className="mb-2 flex items-baseline justify-between">
                    <p className="text-[11px] font-semibold tracking-wide text-faint uppercase">
                      השבוע
                    </p>
                    <span className="text-xs tabular-nums text-muted">
                      {thisWeek}/{habit.targetPerWeek}
                    </span>
                  </div>
                  <ProgressBar value={pct(thisWeek, habit.targetPerWeek)} color={habit.color} />
                </div>

                <div className="mt-4">
                  <p className="mb-2 text-[11px] font-semibold tracking-wide text-faint uppercase">
                    14 הימים האחרונים
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {last14.map((date) => {
                      const dayDone = habitLogs.some(
                        (l) => l.habitId === habit.id && l.date === date && l.done,
                      );
                      return (
                        <button
                          key={date}
                          disabled={habit.archived}
                          onClick={() => void toggleDay(habit.id, date, dayDone)}
                          title={format(new Date(date), 'd MMM yyyy')}
                          aria-label={`${habit.name} on ${date}`}
                          className={cn(
                            'grid size-7 cursor-pointer place-items-center rounded-lg text-[10px] font-semibold transition-all duration-200 disabled:cursor-default',
                            dayDone ? 'text-white' : 'border border-line bg-surface-2 text-faint hover:border-line-strong',
                          )}
                          style={dayDone ? { background: habit.color } : undefined}
                        >
                          {format(new Date(date), 'd')}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="mt-4 flex gap-1 border-t border-line pt-4">
                  <Button size="sm" variant="ghost" icon={<Pencil size={14} />} onClick={() => openEdit(habit)}>
                    Edit
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    icon={habit.archived ? <ArchiveRestore size={14} /> : <Archive size={14} />}
                    onClick={() => void updateHabit(user!.uid, habit.id, { archived: !habit.archived })}
                  >
                    {habit.archived ? 'Restore' : 'Archive'}
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    aria-label="מחק הרגל"
                    className="ms-auto text-rose-bad hover:bg-rose-bad/10"
                    onClick={() => setDeleteTarget(habit)}
                  >
                    <Trash2 size={15} />
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* ---------- milestones ---------- */}
      <Card>
        <CardHeader
          title="אבני דרך בהתפתחות"
          subtitle="הסימנים שמראים שבאמת צמחת"
          icon={<Mountain size={16} />}
          action={
            <Button size="sm" variant="secondary" icon={<Plus size={15} />} onClick={() => setMsOpen(true)}>
              הוסף אבן דרך
            </Button>
          }
        />
        {milestones.length === 0 ? (
          <EmptyState
            compact
            icon={<Flag size={20} />}
            title="אין עדיין אבני דרך"
            message="סיימת קורס, הגעת ללקוח ראשון, רצת 10 ק״מ - תעד את זה וסמן כהושג."
          />
        ) : (
          <ul className="flex flex-col gap-2">
            {milestones.map((ms) => {
              const meta = CATEGORY_META[ms.area] ?? CATEGORY_META.other;
              return (
                <li
                  key={ms.id}
                  className="flex items-start gap-3 rounded-xl border border-line bg-surface-2/60 px-3.5 py-3"
                >
                  <button
                    onClick={() => void updateMilestone(user!.uid, ms.id, { reached: !ms.reached })}
                    aria-label={ms.reached ? 'סמן כלא הושגה' : 'סמן כהושגה'}
                    className={cn(
                      'mt-0.5 shrink-0 cursor-pointer transition-transform active:scale-90',
                      ms.reached ? 'text-mint-400' : 'text-faint hover:text-brand-300',
                    )}
                  >
                    {ms.reached ? <CheckCircle2 size={19} /> : <Circle size={19} />}
                  </button>
                  <div className="min-w-0 flex-1">
                    <p className={cn('text-sm font-medium', ms.reached ? 'text-faint line-through' : 'text-ink')}>
                      {ms.title}
                    </p>
                    {ms.description ? <p className="mt-0.5 text-xs text-muted">{ms.description}</p> : null}
                    <p className="mt-1 text-[11px] text-faint">{format(new Date(ms.date), 'd MMM yyyy')}</p>
                  </div>
                  <Badge color={meta.color} tint={meta.tint}>
                    {meta.label}
                  </Badge>
                  <Button
                    size="icon"
                    variant="ghost"
                    aria-label="מחק אבן דרך"
                    className="text-rose-bad hover:bg-rose-bad/10"
                    onClick={() => setMsDeleteTarget(ms)}
                  >
                    <Trash2 size={15} />
                  </Button>
                </li>
              );
            })}
          </ul>
        )}
      </Card>

      {/* ---------- habit modal ---------- */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? 'ערוך הרגל' : 'הרגל חדש'}
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setFormOpen(false)}>
              Cancel
            </Button>
            <Button onClick={() => void save()} loading={saving}>
              {editing ? 'שמור שינויים' : 'צור הרגל'}
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-4">
          <Field label="שם" required htmlFor="habit-name">
            <Input
              id="habit-name"
              placeholder="לקרוא 20 עמודים"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
          </Field>
          <Field label="תיאור" htmlFor="habit-desc">
            <Textarea
              id="habit-desc"
              rows={2}
              placeholder="למה ההרגל הזה חשוב לך."
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </Field>
          <Field label="ימים בשבוע" hint="1 - 7" htmlFor="habit-target">
            <Input
              id="habit-target"
              type="number"
              min="1"
              max="7"
              value={form.targetPerWeek}
              onChange={(e) => setForm({ ...form, targetPerWeek: e.target.value })}
            />
          </Field>
          <Field label="צבע">
            <div className="flex flex-wrap gap-2">
              {COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  aria-label={`צבע ${c}`}
                  onClick={() => setForm({ ...form, color: c })}
                  className={cn(
                    'size-8 cursor-pointer rounded-xl transition-all duration-200',
                    form.color === c ? 'scale-110 ring-2 ring-white/60' : 'opacity-70 hover:opacity-100',
                  )}
                  style={{ background: c }}
                />
              ))}
            </div>
          </Field>
          {formError ? (
            <p className="rounded-xl border border-rose-bad/35 bg-rose-bad/8 px-3.5 py-2.5 text-xs text-rose-bad">
              {formError}
            </p>
          ) : null}
        </div>
      </Modal>

      {/* ---------- milestone modal ---------- */}
      <Modal
        open={msOpen}
        onClose={() => setMsOpen(false)}
        title="הוסף אבן דרך"
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setMsOpen(false)}>
              Cancel
            </Button>
            <Button onClick={() => void saveMilestone()} loading={working}>
              הוסף אבן דרך
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-4">
          <Field label="כותרת" required htmlFor="ms-title">
            <Input
              id="ms-title"
              placeholder="השקתי את המוצר בתשלום הראשון שלי"
              value={msForm.title}
              onChange={(e) => setMsForm({ ...msForm, title: e.target.value })}
            />
          </Field>
          <Field label="תיאור" htmlFor="ms-desc">
            <Textarea
              id="ms-desc"
              rows={2}
              value={msForm.description}
              onChange={(e) => setMsForm({ ...msForm, description: e.target.value })}
            />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="תחום" htmlFor="ms-area">
              <Select
                id="ms-area"
                value={msForm.area}
                onChange={(e) => setMsForm({ ...msForm, area: e.target.value as GoalCategory })}
              >
                {GOAL_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {CATEGORY_META[c].label}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="תאריך" htmlFor="ms-date">
              <Input
                id="ms-date"
                type="date"
                value={msForm.date}
                onChange={(e) => setMsForm({ ...msForm, date: e.target.value })}
              />
            </Field>
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => void remove()}
        title="למחוק את ההרגל הזה?"
        message={`"${deleteTarget?.name ?? ''}" וכל סימון שנרשם עבורו יימחקו לצמיתות.`}
        loading={working}
      />

      <ConfirmDialog
        open={Boolean(msDeleteTarget)}
        onClose={() => setMsDeleteTarget(null)}
        onConfirm={() => {
          if (user && msDeleteTarget) {
            void deleteMilestone(user.uid, msDeleteTarget.id).then(() => {
              toast.success('אבן הדרך נמחקה');
              setMsDeleteTarget(null);
            });
          }
        }}
        title="למחוק את אבן הדרך הזו?"
        message={`"${msDeleteTarget?.title ?? ''}" תימחק לצמיתות.`}
      />
    </div>
  );
}
