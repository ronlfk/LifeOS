import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { format } from 'date-fns';
import {
  Archive,
  ArchiveRestore,
  CheckCircle2,
  History,
  Pencil,
  Plus,
  Target,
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
import { BarSeries, DonutChart } from '@/components/charts/Charts';
import { createGoal, deleteGoal, updateGoal } from '@/services/firestore';
import { goalProgress } from '@/lib/analytics';
import { GOAL_CATEGORIES, PRIORITIES, type Goal, type GoalCategory, type Priority } from '@/lib/types';
import { CATEGORY_META, PRIORITY_META, cn, daysLeft, formatNumber, todayKey } from '@/lib/utils';

type StatusFilter = 'active' | 'completed' | 'archived' | 'all';

const emptyForm = {
  title: '',
  description: '',
  category: 'personal' as GoalCategory,
  priority: 'medium' as Priority,
  targetDate: '',
  successCriteria: '',
  unit: '',
  targetValue: '',
  currentValue: '',
};

export default function Goals() {
  const { user } = useAuth();
  const { goals, months12 } = useData();
  const toast = useToast();
  const [params, setParams] = useSearchParams();

  const [status, setStatus] = useState<StatusFilter>('active');
  const [category, setCategory] = useState<GoalCategory | 'all'>('all');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Goal | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [progressFor, setProgressFor] = useState<Goal | null>(null);
  const [progressValue, setProgressValue] = useState('');
  const [progressNote, setProgressNote] = useState('');
  const [historyFor, setHistoryFor] = useState<Goal | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Goal | null>(null);
  const [working, setWorking] = useState(false);

  useEffect(() => {
    if (params.get('new') === 'goal') {
      openCreate();
      params.delete('new');
      setParams(params, { replace: true });
    }
  }, [params, setParams]);

  function openCreate() {
    setEditing(null);
    setForm(emptyForm);
    setFormError('');
    setFormOpen(true);
  }

  function openEdit(goal: Goal) {
    setEditing(goal);
    setForm({
      title: goal.title,
      description: goal.description,
      category: goal.category,
      priority: goal.priority,
      targetDate: goal.targetDate,
      successCriteria: goal.successCriteria,
      unit: goal.unit,
      targetValue: String(goal.targetValue ?? ''),
      currentValue: String(goal.currentValue ?? ''),
    });
    setFormError('');
    setFormOpen(true);
  }

  const filtered = useMemo(() => {
    return goals
      .filter((g) => (status === 'all' ? true : g.status === status))
      .filter((g) => (category === 'all' ? true : g.category === category))
      .sort((a, b) => {
        const weight = PRIORITY_META[b.priority].weight - PRIORITY_META[a.priority].weight;
        if (weight !== 0) return weight;
        return (a.targetDate || '9999').localeCompare(b.targetDate || '9999');
      });
  }, [goals, status, category]);

  const stats = useMemo(() => {
    const active = goals.filter((g) => g.status === 'active');
    const completed = goals.filter((g) => g.status === 'completed');
    const avg =
      active.length > 0
        ? Math.round(active.reduce((acc, g) => acc + goalProgress(g), 0) / active.length)
        : 0;
    const nearDeadline = active.filter((g) => {
      const left = daysLeft(g.targetDate);
      return g.targetDate !== '' && left >= 0 && left <= 14;
    }).length;
    return { active: active.length, completed: completed.length, avg, nearDeadline };
  }, [goals]);

  const byCategory = useMemo(() => {
    const map = new Map<string, number>();
    for (const g of goals) {
      const label = CATEGORY_META[g.category].label;
      map.set(label, (map.get(label) ?? 0) + 1);
    }
    return Array.from(map, ([name, value]) => ({ name, value }));
  }, [goals]);

  const save = async () => {
    if (!user) return;
    setFormError('');
    if (form.title.trim().length < 2) return setFormError('Give the goal a title.');
    if (!form.targetDate) return setFormError('Pick a target date.');
    const target = Number(form.targetValue);
    const current = Number(form.currentValue || 0);
    if (form.targetValue !== '' && (!Number.isFinite(target) || target < 0))
      return setFormError('The numeric target must be a positive number.');
    if (form.currentValue !== '' && (!Number.isFinite(current) || current < 0))
      return setFormError('Current progress must be a positive number.');

    setSaving(true);
    try {
      const payload = {
        title: form.title.trim(),
        description: form.description.trim(),
        category: form.category,
        priority: form.priority,
        targetDate: form.targetDate,
        successCriteria: form.successCriteria.trim(),
        unit: form.unit.trim(),
        targetValue: form.targetValue === '' ? 0 : target,
        currentValue: form.currentValue === '' ? 0 : current,
      };
      if (editing) {
        await updateGoal(user.uid, editing.id, payload);
        toast.success('Goal updated');
      } else {
        await createGoal(user.uid, {
          ...payload,
          status: 'active',
          history:
            payload.currentValue > 0
              ? [{ date: todayKey(), value: payload.currentValue, note: 'Starting point' }]
              : [],
          completedAt: null,
        });
        toast.success('Goal created', 'It now appears on your dashboard.');
      }
      setFormOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not save the goal.');
    } finally {
      setSaving(false);
    }
  };

  const submitProgress = async () => {
    if (!user || !progressFor) return;
    const value = Number(progressValue);
    if (!Number.isFinite(value) || value < 0) {
      toast.error('Enter a valid number');
      return;
    }
    setWorking(true);
    try {
      const entry = {
        date: todayKey(),
        value,
        ...(progressNote.trim() ? { note: progressNote.trim() } : {}),
      };
      const history = [...(progressFor.history ?? []), entry].slice(-120);
      const reachedTarget = progressFor.targetValue > 0 && value >= progressFor.targetValue;
      await updateGoal(user.uid, progressFor.id, {
        currentValue: value,
        history,
        ...(reachedTarget
          ? { status: 'completed' as const, completedAt: new Date().toISOString() }
          : {}),
      });
      toast.success(
        reachedTarget ? 'Goal reached' : 'Progress saved',
        reachedTarget ? 'Marked as completed - well done.' : undefined,
      );
      setProgressFor(null);
      setProgressValue('');
      setProgressNote('');
    } catch {
      toast.error('Could not save the progress');
    } finally {
      setWorking(false);
    }
  };

  const setStatusOf = async (goal: Goal, next: Goal['status']) => {
    if (!user) return;
    try {
      await updateGoal(user.uid, goal.id, {
        status: next,
        completedAt: next === 'completed' ? new Date().toISOString() : null,
        ...(next === 'completed' && goal.targetValue > 0 ? { currentValue: goal.targetValue } : {}),
      });
      toast.success(
        next === 'completed' ? 'Goal completed' : next === 'archived' ? 'Goal archived' : 'Goal reopened',
      );
    } catch {
      toast.error('Could not update the goal');
    }
  };

  const remove = async () => {
    if (!user || !deleteTarget) return;
    setWorking(true);
    try {
      await deleteGoal(user.uid, deleteTarget.id);
      toast.success('Goal deleted');
      setDeleteTarget(null);
    } catch {
      toast.error('Could not delete the goal');
    } finally {
      setWorking(false);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Goals & life objectives"
        subtitle="Every objective, how far along it is and how long is left."
        action={
          <Button icon={<Plus size={16} />} onClick={openCreate}>
            New goal
          </Button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Active goals" value={stats.active} icon={<Target size={17} />} accent="#8b5cf6" />
        <StatCard
          label="Completed"
          value={stats.completed}
          icon={<CheckCircle2 size={17} />}
          accent="#10b981"
        />
        <StatCard
          label="Average progress"
          value={`${stats.avg}%`}
          icon={<TrendingUp size={17} />}
          accent="#3b82f6"
          footer={<ProgressBar value={stats.avg} />}
        />
        <StatCard
          label="Due within 14 days"
          value={stats.nearDeadline}
          icon={<History size={17} />}
          accent="#f59e0b"
        />
      </div>

      {goals.length > 0 ? (
        <div className="grid gap-4 xl:grid-cols-2">
          <Card>
            <CardHeader title="Goals completed per month" subtitle="Last 12 months" icon={<CheckCircle2 size={16} />} />
            <BarSeries
              data={months12}
              xKey="label"
              series={[{ key: 'goalsCompleted', name: 'Completed', color: '#10b981' }]}
            />
          </Card>
          <Card>
            <CardHeader title="Distribution by category" subtitle="All goals" icon={<Target size={16} />} />
            <DonutChart data={byCategory} height={240} centerValue={String(goals.length)} centerLabel="goals" />
          </Card>
        </div>
      ) : null}

      <div className="flex flex-wrap items-center gap-3">
        <Segmented
          value={status}
          onChange={setStatus}
          options={[
            { value: 'active', label: 'Active' },
            { value: 'completed', label: 'Completed' },
            { value: 'archived', label: 'Archived' },
            { value: 'all', label: 'All' },
          ]}
        />
        <Select
          value={category}
          onChange={(e) => setCategory(e.target.value as GoalCategory | 'all')}
          className="w-auto min-w-44"
          aria-label="Filter by category"
        >
          <option value="all">All categories</option>
          {GOAL_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {CATEGORY_META[c].label}
            </option>
          ))}
        </Select>
        <span className="ml-auto text-xs text-faint">
          {filtered.length} {filtered.length === 1 ? 'goal' : 'goals'}
        </span>
      </div>

      {filtered.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Target size={22} />}
            title={goals.length === 0 ? 'No goals yet' : 'Nothing matches this filter'}
            message={
              goals.length === 0
                ? 'Define what you are aiming at, give it a number and a date, and track it honestly.'
                : 'Try a different status or category.'
            }
            action={
              goals.length === 0 ? (
                <Button icon={<Plus size={16} />} onClick={openCreate}>
                  Create your first goal
                </Button>
              ) : null
            }
          />
        </Card>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2 2xl:grid-cols-3">
          {filtered.map((goal) => {
            const meta = CATEGORY_META[goal.category];
            const priority = PRIORITY_META[goal.priority];
            const progress = goalProgress(goal);
            const left = daysLeft(goal.targetDate);
            return (
              <Card key={goal.id} hover className="flex flex-col animate-fade-up">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge color={meta.color} tint={meta.tint} dot>
                        {meta.label}
                      </Badge>
                      <Badge color={priority.color} tint={priority.tint}>
                        {priority.label}
                      </Badge>
                      {goal.status !== 'active' ? (
                        <Badge
                          color={goal.status === 'completed' ? '#10b981' : '#8f8fa8'}
                          tint={goal.status === 'completed' ? 'rgba(16,185,129,0.14)' : undefined}
                        >
                          {goal.status === 'completed' ? 'Completed' : 'Archived'}
                        </Badge>
                      ) : null}
                    </div>
                    <h3 className="mt-3 text-[15px] leading-snug font-semibold text-ink">{goal.title}</h3>
                    {goal.description ? (
                      <p className="mt-1.5 line-clamp-2 text-[13px] leading-relaxed text-muted">
                        {goal.description}
                      </p>
                    ) : null}
                  </div>
                </div>

                <div className="mt-4">
                  <div className="mb-2 flex items-baseline justify-between">
                    <span className="text-xs text-muted">
                      {goal.targetValue > 0
                        ? `${formatNumber(goal.currentValue)} / ${formatNumber(goal.targetValue)}${goal.unit ? ` ${goal.unit}` : ''}`
                        : 'No numeric target'}
                    </span>
                    <span className="font-display text-sm font-semibold tabular-nums text-ink">
                      {progress}%
                    </span>
                  </div>
                  <ProgressBar value={progress} color={meta.color} thick />
                </div>

                {goal.successCriteria ? (
                  <p className="mt-3 rounded-xl border border-line bg-surface-2/60 px-3 py-2 text-[12px] leading-relaxed text-muted">
                    <span className="font-semibold text-ink">Done when: </span>
                    {goal.successCriteria}
                  </p>
                ) : null}

                <div className="mt-4 flex items-center justify-between gap-2 text-[11px] text-faint">
                  <span>
                    {goal.targetDate ? format(new Date(goal.targetDate), 'd MMM yyyy') : 'No date'}
                  </span>
                  {goal.status === 'active' && goal.targetDate ? (
                    <span
                      className={cn(
                        'font-semibold',
                        left < 0 ? 'text-rose-bad' : left <= 7 ? 'text-amber-ok' : 'text-muted',
                      )}
                    >
                      {left < 0
                        ? `${Math.abs(left)} days overdue`
                        : left === 0
                          ? 'Due today'
                          : `${left} days left`}
                    </span>
                  ) : null}
                </div>

                <div className="mt-4 flex flex-wrap gap-2 border-t border-line pt-4">
                  {goal.status === 'active' ? (
                    <>
                      <Button
                        size="sm"
                        variant="secondary"
                        icon={<TrendingUp size={14} />}
                        onClick={() => {
                          setProgressFor(goal);
                          setProgressValue(String(goal.currentValue ?? 0));
                          setProgressNote('');
                        }}
                      >
                        Progress
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        icon={<CheckCircle2 size={14} />}
                        onClick={() => void setStatusOf(goal, 'completed')}
                      >
                        Complete
                      </Button>
                    </>
                  ) : (
                    <Button
                      size="sm"
                      variant="secondary"
                      icon={<ArchiveRestore size={14} />}
                      onClick={() => void setStatusOf(goal, 'active')}
                    >
                      Reopen
                    </Button>
                  )}
                  <div className="ml-auto flex gap-1">
                    {(goal.history ?? []).length > 0 ? (
                      <Button
                        size="icon"
                        variant="ghost"
                        aria-label="Progress history"
                        onClick={() => setHistoryFor(goal)}
                      >
                        <History size={15} />
                      </Button>
                    ) : null}
                    <Button size="icon" variant="ghost" aria-label="Edit goal" onClick={() => openEdit(goal)}>
                      <Pencil size={15} />
                    </Button>
                    {goal.status !== 'archived' ? (
                      <Button
                        size="icon"
                        variant="ghost"
                        aria-label="Archive goal"
                        onClick={() => void setStatusOf(goal, 'archived')}
                      >
                        <Archive size={15} />
                      </Button>
                    ) : null}
                    <Button
                      size="icon"
                      variant="ghost"
                      aria-label="Delete goal"
                      className="text-rose-bad hover:bg-rose-bad/10"
                      onClick={() => setDeleteTarget(goal)}
                    >
                      <Trash2 size={15} />
                    </Button>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* ------- create / edit ------- */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? 'Edit goal' : 'New goal'}
        description="Measurable targets beat vague intentions."
        footer={
          <>
            <Button variant="secondary" onClick={() => setFormOpen(false)}>
              Cancel
            </Button>
            <Button onClick={() => void save()} loading={saving}>
              {editing ? 'Save changes' : 'Create goal'}
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-4">
          <Field label="Title" required htmlFor="goal-title">
            <Input
              id="goal-title"
              placeholder="Reach 20,000 monthly revenue"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
            />
          </Field>
          <Field label="Description" htmlFor="goal-desc">
            <Textarea
              id="goal-desc"
              placeholder="Why this matters and how you plan to get there."
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Category" htmlFor="goal-cat">
              <Select
                id="goal-cat"
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value as GoalCategory })}
              >
                {GOAL_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {CATEGORY_META[c].label}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Priority" htmlFor="goal-prio">
              <Select
                id="goal-prio"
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
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Target date" required htmlFor="goal-date">
              <Input
                id="goal-date"
                type="date"
                value={form.targetDate}
                onChange={(e) => setForm({ ...form, targetDate: e.target.value })}
              />
            </Field>
            <Field label="Target value" hint="optional" htmlFor="goal-target">
              <Input
                id="goal-target"
                type="number"
                min="0"
                step="any"
                placeholder="20000"
                value={form.targetValue}
                onChange={(e) => setForm({ ...form, targetValue: e.target.value })}
              />
            </Field>
            <Field label="Unit" hint="optional" htmlFor="goal-unit">
              <Input
                id="goal-unit"
                placeholder="ILS / km / books"
                value={form.unit}
                onChange={(e) => setForm({ ...form, unit: e.target.value })}
              />
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Current progress" htmlFor="goal-current">
              <Input
                id="goal-current"
                type="number"
                min="0"
                step="any"
                placeholder="0"
                value={form.currentValue}
                onChange={(e) => setForm({ ...form, currentValue: e.target.value })}
              />
            </Field>
            <Field label="Success criteria" hint="how you know it is done" htmlFor="goal-crit">
              <Input
                id="goal-crit"
                placeholder="3 months above 20k revenue"
                value={form.successCriteria}
                onChange={(e) => setForm({ ...form, successCriteria: e.target.value })}
              />
            </Field>
          </div>
          {formError ? (
            <p className="rounded-xl border border-rose-bad/35 bg-rose-bad/8 px-3.5 py-2.5 text-xs text-rose-bad">
              {formError}
            </p>
          ) : null}
        </div>
      </Modal>

      {/* ------- progress update ------- */}
      <Modal
        open={Boolean(progressFor)}
        onClose={() => setProgressFor(null)}
        title="Update progress"
        description={progressFor?.title}
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setProgressFor(null)}>
              Cancel
            </Button>
            <Button onClick={() => void submitProgress()} loading={working}>
              Save progress
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-4">
          <Field
            label="Current value"
            hint={
              progressFor && progressFor.targetValue > 0
                ? `target ${formatNumber(progressFor.targetValue)}${progressFor.unit ? ` ${progressFor.unit}` : ''}`
                : undefined
            }
            htmlFor="prog-value"
          >
            <Input
              id="prog-value"
              type="number"
              min="0"
              step="any"
              value={progressValue}
              onChange={(e) => setProgressValue(e.target.value)}
            />
          </Field>
          <Field label="Note" hint="optional" htmlFor="prog-note">
            <Input
              id="prog-note"
              placeholder="What moved it forward?"
              value={progressNote}
              onChange={(e) => setProgressNote(e.target.value)}
            />
          </Field>
          {progressFor && progressFor.targetValue > 0 ? (
            <ProgressBar
              value={(Number(progressValue || 0) / progressFor.targetValue) * 100}
              color={CATEGORY_META[progressFor.category].color}
              thick
              showLabel
            />
          ) : null}
        </div>
      </Modal>

      {/* ------- history ------- */}
      <Modal
        open={Boolean(historyFor)}
        onClose={() => setHistoryFor(null)}
        title="Progress history"
        description={historyFor?.title}
        size="sm"
      >
        <ul className="flex flex-col gap-2">
          {[...(historyFor?.history ?? [])].reverse().map((entry, i) => (
            <li
              key={`${entry.date}-${i}`}
              className="flex items-start justify-between gap-3 rounded-xl border border-line bg-surface-2/60 px-3.5 py-2.5"
            >
              <div>
                <p className="text-sm font-semibold tabular-nums text-ink">
                  {formatNumber(entry.value)}
                  {historyFor?.unit ? ` ${historyFor.unit}` : ''}
                </p>
                {entry.note ? <p className="mt-0.5 text-xs text-muted">{entry.note}</p> : null}
              </div>
              <span className="shrink-0 text-[11px] text-faint">
                {format(new Date(entry.date), 'd MMM yyyy')}
              </span>
            </li>
          ))}
        </ul>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => void remove()}
        title="Delete this goal?"
        message={`"${deleteTarget?.title ?? ''}" and its progress history will be permanently removed. This cannot be undone.`}
        loading={working}
      />
    </div>
  );
}
