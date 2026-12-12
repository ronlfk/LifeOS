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
      toast.error('Could not save the check-in');
    }
  };

  const save = async () => {
    if (!user) return;
    setFormError('');
    if (form.name.trim().length < 2) return setFormError('Give the habit a name.');
    const target = Number(form.targetPerWeek);
    if (!Number.isFinite(target) || target < 1 || target > 7)
      return setFormError('Weekly target must be between 1 and 7.');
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
        toast.success('Habit updated');
      } else {
        await createHabit(user.uid, { ...payload, archived: false });
        toast.success('Habit created', 'Check in today to start the streak.');
      }
      setFormOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not save the habit.');
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!user || !deleteTarget) return;
    setWorking(true);
    try {
      await deleteHabit(user.uid, deleteTarget.id);
      toast.success('Habit deleted', 'Its check-ins were removed too.');
      setDeleteTarget(null);
    } catch {
      toast.error('Could not delete the habit');
    } finally {
      setWorking(false);
    }
  };

  const saveMilestone = async () => {
    if (!user) return;
    if (msForm.title.trim().length < 2) {
      toast.error('Give the milestone a title');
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
      toast.success('Milestone added');
      setMsOpen(false);
      setMsForm({ title: '', description: '', area: 'personal', date: today });
    } catch {
      toast.error('Could not add the milestone');
    } finally {
      setWorking(false);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Habits & personal development"
        subtitle="Daily check-ins, honest streaks and the milestones you are building towards."
        action={
          <Button icon={<Plus size={16} />} onClick={openCreate}>
            New habit
          </Button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Active habits" value={activeHabits.length} icon={<Repeat size={17} />} accent="#8b5cf6" />
        <StatCard
          label="Checked in today"
          value={`${doneToday.size}/${activeHabits.length}`}
          icon={<CheckCircle2 size={17} />}
          accent="#10b981"
          footer={<ProgressBar value={pct(doneToday.size, activeHabits.length)} color="#10b981" />}
        />
        <StatCard label="Longest streak" value={`${bestStreak} days`} icon={<Flame size={17} />} accent="#f59e0b" />
        <StatCard
          label="30-day consistency"
          value={`${consistency30}%`}
          icon={<TrendingUp size={17} />}
          accent="#3b82f6"
          footer={<ProgressBar value={consistency30} />}
        />
      </div>

      {habits.length > 0 ? (
        <Card>
          <CardHeader
            title="Weekly check-ins"
            subtitle="Total check-ins per week against your weekly targets"
            icon={<CalendarCheck size={16} />}
          />
          <BarSeries
            data={weeklyCheckins}
            xKey="label"
            series={[
              { key: 'target', name: 'Weekly target', color: '#2a2a3d' },
              { key: 'checkins', name: 'Check-ins', color: '#8b5cf6' },
            ]}
          />
        </Card>
      ) : null}

      <div className="flex items-center gap-3">
        <Segmented
          value={showArchived}
          onChange={setShowArchived}
          options={[
            { value: 'active', label: 'Active' },
            { value: 'archived', label: 'Archived' },
          ]}
        />
        <span className="ml-auto text-xs text-faint">{visible.length} shown</span>
      </div>

      {visible.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Repeat size={22} />}
            title={habits.length === 0 ? 'No habits yet' : 'Nothing here'}
            message={
              habits.length === 0
                ? 'Reading, training, deep work, saving - pick the repeatable things that compound.'
                : 'Archived habits will show up here.'
            }
            action={
              habits.length === 0 ? (
                <Button icon={<Plus size={16} />} onClick={openCreate}>
                  Create your first habit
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
                      {done ? 'Done' : 'Check in'}
                    </Button>
                  ) : null}
                </div>

                <div className="mt-4 grid grid-cols-3 gap-3">
                  {[
                    { label: 'Current', value: `${streak.current}d`, icon: Flame, color: '#f59e0b' },
                    { label: 'Longest', value: `${streak.longest}d`, icon: Medal, color: '#8b5cf6' },
                    { label: 'Last 30', value: `${streak.last30}/30`, icon: CalendarCheck, color: '#3b82f6' },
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
                      This week
                    </p>
                    <span className="text-xs tabular-nums text-muted">
                      {thisWeek}/{habit.targetPerWeek}
                    </span>
                  </div>
                  <ProgressBar value={pct(thisWeek, habit.targetPerWeek)} color={habit.color} />
                </div>

                <div className="mt-4">
                  <p className="mb-2 text-[11px] font-semibold tracking-wide text-faint uppercase">
                    Last 14 days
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
                    aria-label="Delete habit"
                    className="ml-auto text-rose-bad hover:bg-rose-bad/10"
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
          title="Development milestones"
          subtitle="The markers that show you actually grew"
          icon={<Mountain size={16} />}
          action={
            <Button size="sm" variant="secondary" icon={<Plus size={15} />} onClick={() => setMsOpen(true)}>
              Add milestone
            </Button>
          }
        />
        {milestones.length === 0 ? (
          <EmptyState
            compact
            icon={<Flag size={20} />}
            title="No milestones yet"
            message="Finished a course, hit a first client, ran 10k - record it and mark it reached."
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
                    aria-label={ms.reached ? 'Mark as not reached' : 'Mark as reached'}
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
                    aria-label="Delete milestone"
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
        title={editing ? 'Edit habit' : 'New habit'}
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setFormOpen(false)}>
              Cancel
            </Button>
            <Button onClick={() => void save()} loading={saving}>
              {editing ? 'Save changes' : 'Create habit'}
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-4">
          <Field label="Name" required htmlFor="habit-name">
            <Input
              id="habit-name"
              placeholder="Read 20 pages"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
          </Field>
          <Field label="Description" htmlFor="habit-desc">
            <Textarea
              id="habit-desc"
              rows={2}
              placeholder="Why this habit matters to you."
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </Field>
          <Field label="Days per week" hint="1 - 7" htmlFor="habit-target">
            <Input
              id="habit-target"
              type="number"
              min="1"
              max="7"
              value={form.targetPerWeek}
              onChange={(e) => setForm({ ...form, targetPerWeek: e.target.value })}
            />
          </Field>
          <Field label="Colour">
            <div className="flex flex-wrap gap-2">
              {COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  aria-label={`Colour ${c}`}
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
        title="Add milestone"
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setMsOpen(false)}>
              Cancel
            </Button>
            <Button onClick={() => void saveMilestone()} loading={working}>
              Add milestone
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-4">
          <Field label="Title" required htmlFor="ms-title">
            <Input
              id="ms-title"
              placeholder="Shipped my first paid product"
              value={msForm.title}
              onChange={(e) => setMsForm({ ...msForm, title: e.target.value })}
            />
          </Field>
          <Field label="Description" htmlFor="ms-desc">
            <Textarea
              id="ms-desc"
              rows={2}
              value={msForm.description}
              onChange={(e) => setMsForm({ ...msForm, description: e.target.value })}
            />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Area" htmlFor="ms-area">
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
            <Field label="Date" htmlFor="ms-date">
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
        title="Delete this habit?"
        message={`"${deleteTarget?.name ?? ''}" and every check-in logged for it will be permanently removed.`}
        loading={working}
      />

      <ConfirmDialog
        open={Boolean(msDeleteTarget)}
        onClose={() => setMsDeleteTarget(null)}
        onConfirm={() => {
          if (user && msDeleteTarget) {
            void deleteMilestone(user.uid, msDeleteTarget.id).then(() => {
              toast.success('Milestone deleted');
              setMsDeleteTarget(null);
            });
          }
        }}
        title="Delete this milestone?"
        message={`"${msDeleteTarget?.title ?? ''}" will be permanently removed.`}
      />
    </div>
  );
}
