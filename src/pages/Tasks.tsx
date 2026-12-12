import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameMonth,
  startOfMonth,
  startOfWeek,
  subMonths,
} from 'date-fns';
import {
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  Clock,
  Flame,
  ListTodo,
  Pencil,
  Plus,
  Repeat,
  Target,
  Trash2,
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
  RadialProgress,
  Segmented,
  Select,
  StatCard,
  Textarea,
} from '@/components/ui';
import { AreaTrend } from '@/components/charts/Charts';
import { completeTask, createTask, deleteTask, updateTask } from '@/services/firestore';
import type { Priority, RepeatRule, Task } from '@/lib/types';
import { PRIORITIES } from '@/lib/types';
import {
  PRIORITY_META,
  cn,
  dayKey,
  friendlyDate,
  nextOccurrence,
  todayKey,
} from '@/lib/utils';

type View = 'today' | 'upcoming' | 'overdue' | 'completed' | 'all';

const REPEATS: Array<{ value: RepeatRule; label: string }> = [
  { value: 'none', label: 'Does not repeat' },
  { value: 'daily', label: 'Every day' },
  { value: 'weekly', label: 'Every week' },
  { value: 'monthly', label: 'Every month' },
];

const CATEGORY_SUGGESTIONS = ['Work', 'Business', 'Health', 'Learning', 'Family', 'Admin', 'Personal'];

export default function Tasks() {
  const { user } = useAuth();
  const { tasks, goals, days14, summary } = useData();
  const toast = useToast();
  const [params, setParams] = useSearchParams();

  const today = todayKey();
  const [view, setView] = useState<View>('today');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Task | null>(null);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Task | null>(null);
  const [working, setWorking] = useState(false);
  const [cursor, setCursor] = useState(new Date());
  const [selectedDay, setSelectedDay] = useState<string | null>(null);

  const [form, setForm] = useState({
    title: '',
    description: '',
    category: '',
    priority: 'medium' as Priority,
    dueDate: today,
    dueTime: '',
    repeat: 'none' as RepeatRule,
    goalId: '',
  });

  useEffect(() => {
    if (params.get('new') === 'task') {
      openCreate(today);
      params.delete('new');
      setParams(params, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params]);

  function openCreate(date: string) {
    setEditing(null);
    setForm({
      title: '',
      description: '',
      category: '',
      priority: 'medium',
      dueDate: date,
      dueTime: '',
      repeat: 'none',
      goalId: '',
    });
    setFormError('');
    setFormOpen(true);
  }

  function openEdit(task: Task) {
    setEditing(task);
    setForm({
      title: task.title,
      description: task.description,
      category: task.category,
      priority: task.priority,
      dueDate: task.dueDate,
      dueTime: task.dueTime ?? '',
      repeat: task.repeat ?? 'none',
      goalId: task.goalId ?? '',
    });
    setFormError('');
    setFormOpen(true);
  }

  const visible = useMemo(() => {
    const sorted = [...tasks].sort(
      (a, b) =>
        a.dueDate.localeCompare(b.dueDate) ||
        (a.dueTime || '99:99').localeCompare(b.dueTime || '99:99') ||
        PRIORITY_META[b.priority].weight - PRIORITY_META[a.priority].weight,
    );
    switch (view) {
      case 'today':
        return sorted.filter((t) => t.dueDate === today);
      case 'upcoming':
        return sorted.filter((t) => !t.completed && t.dueDate > today);
      case 'overdue':
        return sorted.filter((t) => !t.completed && t.dueDate < today);
      case 'completed':
        return sorted.filter((t) => t.completed).reverse();
      default:
        return sorted;
    }
  }, [tasks, view, today]);

  const calendarDays = useMemo(() => {
    const start = startOfWeek(startOfMonth(cursor), { weekStartsOn: 0 });
    const end = endOfWeek(endOfMonth(cursor), { weekStartsOn: 0 });
    return eachDayOfInterval({ start, end }).map((date) => {
      const key = dayKey(date);
      const dayTasks = tasks.filter((t) => t.dueDate === key);
      return {
        date,
        key,
        inMonth: isSameMonth(date, cursor),
        total: dayTasks.length,
        done: dayTasks.filter((t) => t.completed).length,
      };
    });
  }, [cursor, tasks]);

  const selectedTasks = useMemo(
    () => (selectedDay ? tasks.filter((t) => t.dueDate === selectedDay) : []),
    [selectedDay, tasks],
  );

  const save = async () => {
    if (!user) return;
    setFormError('');
    if (form.title.trim().length < 2) return setFormError('Give the task a title.');
    if (!form.dueDate) return setFormError('Pick a date.');
    setSaving(true);
    try {
      const payload = {
        title: form.title.trim(),
        description: form.description.trim(),
        category: form.category.trim(),
        priority: form.priority,
        dueDate: form.dueDate,
        dueTime: form.dueTime,
        repeat: form.repeat,
        goalId: form.goalId || null,
      };
      if (editing) {
        await updateTask(user.uid, editing.id, payload);
        toast.success('Task updated');
      } else {
        await createTask(user.uid, { ...payload, completed: false, completedAt: null });
        toast.success('Task added', friendlyDate(payload.dueDate));
      }
      setFormOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not save the task.');
    } finally {
      setSaving(false);
    }
  };

  const toggle = async (task: Task) => {
    if (!user) return;
    try {
      if (task.completed) {
        await updateTask(user.uid, task.id, { completed: false, completedAt: null });
      } else {
        await completeTask(user.uid, task, nextOccurrence(task.dueDate, task.repeat));
        if (task.repeat !== 'none') {
          toast.success('Done', `Next one scheduled for ${friendlyDate(nextOccurrence(task.dueDate, task.repeat) ?? '')}.`);
        }
      }
    } catch {
      toast.error('Could not update the task');
    }
  };

  const remove = async () => {
    if (!user || !deleteTarget) return;
    setWorking(true);
    try {
      await deleteTask(user.uid, deleteTarget.id);
      toast.success('Task deleted');
      setDeleteTarget(null);
    } catch {
      toast.error('Could not delete the task');
    } finally {
      setWorking(false);
    }
  };

  const TaskRow = ({ task }: { task: Task }) => {
    const meta = PRIORITY_META[task.priority];
    const goal = goals.find((g) => g.id === task.goalId);
    const overdue = !task.completed && task.dueDate < today;
    return (
      <li
        className={cn(
          'group flex items-start gap-3 rounded-xl border bg-surface-2/60 px-3.5 py-3 transition-colors',
          overdue ? 'border-rose-bad/30' : 'border-line hover:border-line-strong',
        )}
      >
        <button
          onClick={() => void toggle(task)}
          aria-label={task.completed ? 'Mark as not done' : 'Mark as done'}
          className={cn(
            'mt-0.5 shrink-0 cursor-pointer transition-transform active:scale-90',
            task.completed ? 'text-mint-400' : 'text-faint hover:text-brand-300',
          )}
        >
          {task.completed ? <CheckCircle2 size={20} /> : <Circle size={20} />}
        </button>

        <div className="min-w-0 flex-1">
          <p
            className={cn(
              'text-sm font-medium',
              task.completed ? 'text-faint line-through' : 'text-ink',
            )}
          >
            {task.title}
          </p>
          {task.description ? (
            <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-muted">{task.description}</p>
          ) : null}
          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-faint">
            <span className={cn('inline-flex items-center gap-1', overdue && 'font-semibold text-rose-bad')}>
              <CalendarDays size={12} />
              {friendlyDate(task.dueDate)}
            </span>
            {task.dueTime ? (
              <span className="inline-flex items-center gap-1 tabular-nums">
                <Clock size={12} />
                {task.dueTime}
              </span>
            ) : null}
            {task.repeat !== 'none' ? (
              <span className="inline-flex items-center gap-1 text-brand-300">
                <Repeat size={12} />
                {task.repeat}
              </span>
            ) : null}
            {task.category ? <span>{task.category}</span> : null}
            {goal ? (
              <span className="inline-flex items-center gap-1 text-azure-400">
                <Target size={12} />
                {goal.title}
              </span>
            ) : null}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <Badge color={meta.color} tint={meta.tint} dot>
            {meta.label}
          </Badge>
          <Button size="icon" variant="ghost" aria-label="Edit task" onClick={() => openEdit(task)}>
            <Pencil size={15} />
          </Button>
          <Button
            size="icon"
            variant="ghost"
            aria-label="Delete task"
            className="text-rose-bad hover:bg-rose-bad/10"
            onClick={() => setDeleteTarget(task)}
          >
            <Trash2 size={15} />
          </Button>
        </div>
      </li>
    );
  };

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Daily tasks & planner"
        subtitle="Plan the day, repeat what works, connect the work to your goals."
        action={
          <Button icon={<Plus size={16} />} onClick={() => openCreate(today)}>
            New task
          </Button>
        }
      />

      <div className="grid gap-4 lg:grid-cols-[1fr_1.3fr]">
        <Card className="flex items-center gap-6">
          <RadialProgress value={summary.dailyCompletion} size={124} sublabel="Today" />
          <div className="min-w-0">
            <p className="text-xs font-semibold tracking-wide text-muted uppercase">Daily completion</p>
            <p className="mt-2 font-display text-2xl font-semibold text-ink">
              {summary.completedToday}
              <span className="text-base font-medium text-muted">/{summary.todayTasks.length}</span>
            </p>
            <p className="mt-1 text-xs text-faint">tasks done today</p>
            <div className="mt-4">
              <p className="mb-1.5 flex items-center gap-1.5 text-xs text-muted">
                <Flame size={13} className="text-amber-ok" />
                Productivity score {summary.todayMetrics.productivityScore}/100
              </p>
              <ProgressBar value={summary.todayMetrics.productivityScore} />
            </div>
          </div>
        </Card>

        <Card>
          <CardHeader
            title="Completion trend"
            subtitle="Task completion rate, last 14 days"
            icon={<ListTodo size={16} />}
          />
          <AreaTrend
            data={days14}
            xKey="label"
            height={180}
            series={[{ key: 'completionRate', name: 'Completion', color: '#3b82f6' }]}
            formatter={(v) => `${v}%`}
          />
        </Card>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Open tasks" value={summary.pendingTasksCount} icon={<ListTodo size={17} />} accent="#3b82f6" />
        <StatCard
          label="Overdue"
          value={summary.overdueCount}
          icon={<Clock size={17} />}
          accent="#f43f5e"
          deltaLabel={summary.overdueCount > 0 ? 'Reschedule or close them' : 'All clear'}
        />
        <StatCard
          label="Completed all time"
          value={tasks.filter((t) => t.completed).length}
          icon={<CheckCircle2 size={17} />}
          accent="#10b981"
        />
        <StatCard
          label="Repeating"
          value={tasks.filter((t) => t.repeat !== 'none' && !t.completed).length}
          icon={<Repeat size={17} />}
          accent="#8b5cf6"
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.35fr_1fr]">
        <Card>
          <div className="mb-4 flex flex-wrap items-center gap-3">
            <Segmented
              value={view}
              onChange={setView}
              size="sm"
              options={[
                { value: 'today', label: 'Today' },
                { value: 'upcoming', label: 'Upcoming' },
                { value: 'overdue', label: 'Overdue' },
                { value: 'completed', label: 'Done' },
                { value: 'all', label: 'All' },
              ]}
            />
            <span className="ml-auto text-xs text-faint">{visible.length} shown</span>
          </div>

          {visible.length === 0 ? (
            <EmptyState
              compact
              icon={<ListTodo size={20} />}
              title={
                view === 'today'
                  ? 'Nothing scheduled for today'
                  : view === 'overdue'
                    ? 'Nothing overdue - nice'
                    : view === 'completed'
                      ? 'No completed tasks yet'
                      : 'No tasks here'
              }
              message={view === 'today' ? 'Plan a few things and your daily score starts moving.' : undefined}
              action={
                view === 'today' || view === 'all' ? (
                  <Button size="sm" icon={<Plus size={15} />} onClick={() => openCreate(today)}>
                    Add a task
                  </Button>
                ) : null
              }
            />
          ) : (
            <ul className="flex flex-col gap-2">
              {visible.map((task) => (
                <TaskRow key={task.id} task={task} />
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <div className="mb-4 flex items-center justify-between">
            <h3 className="font-display text-[15px] font-semibold tracking-tight text-ink">
              {format(cursor, 'MMMM yyyy')}
            </h3>
            <div className="flex gap-1">
              <Button size="icon" variant="ghost" aria-label="Previous month" onClick={() => setCursor(subMonths(cursor, 1))}>
                <ChevronLeft size={16} />
              </Button>
              <Button size="icon" variant="ghost" aria-label="Next month" onClick={() => setCursor(addMonths(cursor, 1))}>
                <ChevronRight size={16} />
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center">
            {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => (
              <span key={`${d}-${i}`} className="pb-1 text-[10px] font-bold tracking-wider text-faint uppercase">
                {d}
              </span>
            ))}
            {calendarDays.map((day) => {
              const isToday = day.key === today;
              const allDone = day.total > 0 && day.done === day.total;
              return (
                <button
                  key={day.key}
                  onClick={() => setSelectedDay(day.key)}
                  className={cn(
                    'relative flex aspect-square cursor-pointer flex-col items-center justify-center rounded-lg text-[13px] transition-all duration-200',
                    day.inMonth ? 'text-ink' : 'text-faint/50',
                    isToday
                      ? 'bg-[linear-gradient(135deg,rgba(118,65,232,0.3),rgba(59,130,246,0.2))] font-bold'
                      : 'hover:bg-surface-hover',
                  )}
                >
                  <span className="tabular-nums">{format(day.date, 'd')}</span>
                  {day.total > 0 ? (
                    <span
                      className="absolute bottom-1 h-1 rounded-full transition-all"
                      style={{
                        width: `${Math.min(day.total, 4) * 5}px`,
                        background: allDone ? '#10b981' : '#8b5cf6',
                      }}
                    />
                  ) : null}
                </button>
              );
            })}
          </div>

          <p className="mt-4 text-center text-[11px] text-faint">
            Tap any day to see or plan its tasks
          </p>
        </Card>
      </div>

      {/* ------- day drawer ------- */}
      <Modal
        open={Boolean(selectedDay)}
        onClose={() => setSelectedDay(null)}
        title={selectedDay ? format(new Date(selectedDay), 'EEEE, d MMMM yyyy') : ''}
        description={`${selectedTasks.filter((t) => t.completed).length}/${selectedTasks.length} complete`}
        footer={
          <Button
            icon={<Plus size={15} />}
            onClick={() => {
              const date = selectedDay ?? today;
              setSelectedDay(null);
              openCreate(date);
            }}
          >
            Add task to this day
          </Button>
        }
      >
        {selectedTasks.length === 0 ? (
          <EmptyState compact icon={<CalendarDays size={20} />} title="Nothing planned for this day" />
        ) : (
          <ul className="flex flex-col gap-2">
            {selectedTasks.map((task) => (
              <TaskRow key={task.id} task={task} />
            ))}
          </ul>
        )}
      </Modal>

      {/* ------- create / edit ------- */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? 'Edit task' : 'New task'}
        footer={
          <>
            <Button variant="secondary" onClick={() => setFormOpen(false)}>
              Cancel
            </Button>
            <Button onClick={() => void save()} loading={saving}>
              {editing ? 'Save changes' : 'Add task'}
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-4">
          <Field label="Title" required htmlFor="task-title">
            <Input
              id="task-title"
              placeholder="Write the proposal"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
            />
          </Field>
          <Field label="Description" htmlFor="task-desc">
            <Textarea
              id="task-desc"
              rows={2}
              placeholder="Any detail you want to remember."
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Date" required htmlFor="task-date">
              <Input
                id="task-date"
                type="date"
                value={form.dueDate}
                onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
              />
            </Field>
            <Field label="Time" hint="optional" htmlFor="task-time">
              <Input
                id="task-time"
                type="time"
                value={form.dueTime}
                onChange={(e) => setForm({ ...form, dueTime: e.target.value })}
              />
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Priority" htmlFor="task-prio">
              <Select
                id="task-prio"
                value={form.priority}
                onChange={(e) => setForm({ ...form, priority: e.target.value as Priority })}
              >
                {PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {PRIORITY_META[p].label}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Repeat" htmlFor="task-repeat">
              <Select
                id="task-repeat"
                value={form.repeat}
                onChange={(e) => setForm({ ...form, repeat: e.target.value as RepeatRule })}
              >
                {REPEATS.map((r) => (
                  <option key={r.value} value={r.value}>
                    {r.label}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Category" hint="optional" htmlFor="task-cat">
              <Input
                id="task-cat"
                list="task-categories"
                placeholder="Work, Health, Admin..."
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
              />
              <datalist id="task-categories">
                {Array.from(new Set([...CATEGORY_SUGGESTIONS, ...tasks.map((t) => t.category)]))
                  .filter(Boolean)
                  .map((c) => (
                    <option key={c} value={c} />
                  ))}
              </datalist>
            </Field>
            <Field label="Linked goal" hint="optional" htmlFor="task-goal">
              <Select
                id="task-goal"
                value={form.goalId}
                onChange={(e) => setForm({ ...form, goalId: e.target.value })}
              >
                <option value="">No goal</option>
                {goals
                  .filter((g) => g.status === 'active')
                  .map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.title}
                    </option>
                  ))}
              </Select>
            </Field>
          </div>
          {formError ? (
            <p className="rounded-xl border border-rose-bad/35 bg-rose-bad/8 px-3.5 py-2.5 text-xs text-rose-bad">
              {formError}
            </p>
          ) : null}
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => void remove()}
        title="Delete this task?"
        message={`"${deleteTarget?.title ?? ''}" will be permanently removed.`}
        loading={working}
      />
    </div>
  );
}
