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
    if (form.title.trim().length < 2) return setFormError('תן ליעד כותרת.');
    if (!form.targetDate) return setFormError('בחר תאריך יעד.');
    const target = Number(form.targetValue);
    const current = Number(form.currentValue || 0);
    if (form.targetValue !== '' && (!Number.isFinite(target) || target < 0))
      return setFormError('היעד המספרי חייב להיות מספר חיובי.');
    if (form.currentValue !== '' && (!Number.isFinite(current) || current < 0))
      return setFormError('ההתקדמות הנוכחית חייבת להיות מספר חיובי.');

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
        toast.success('היעד עודכן');
      } else {
        await createGoal(user.uid, {
          ...payload,
          status: 'active',
          history:
            payload.currentValue > 0
              ? [{ date: todayKey(), value: payload.currentValue, note: 'נקודת התחלה' }]
              : [],
          completedAt: null,
        });
        toast.success('היעד נוצר', 'הוא מופיע עכשיו בלוח הבקרה שלך.');
      }
      setFormOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'לא הצלחנו לשמור את היעד.');
    } finally {
      setSaving(false);
    }
  };

  const submitProgress = async () => {
    if (!user || !progressFor) return;
    const value = Number(progressValue);
    if (!Number.isFinite(value) || value < 0) {
      toast.error('הזן מספר תקין');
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
        reachedTarget ? 'היעד הושג' : 'ההתקדמות נשמרה',
        reachedTarget ? 'סומן כהושלם - כל הכבוד.' : undefined,
      );
      setProgressFor(null);
      setProgressValue('');
      setProgressNote('');
    } catch {
      toast.error('לא הצלחנו לשמור את ההתקדמות');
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
        next === 'completed' ? 'היעד הושלם' : next === 'archived' ? 'היעד הועבר לארכיון' : 'היעד נפתח מחדש',
      );
    } catch {
      toast.error('לא הצלחנו לעדכן את היעד');
    }
  };

  const remove = async () => {
    if (!user || !deleteTarget) return;
    setWorking(true);
    try {
      await deleteGoal(user.uid, deleteTarget.id);
      toast.success('היעד נמחק');
      setDeleteTarget(null);
    } catch {
      toast.error('לא הצלחנו למחוק את היעד');
    } finally {
      setWorking(false);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="יעדים ומטרות חיים"
        subtitle="כל מטרה, כמה התקדמת בה וכמה זמן נשאר."
        action={
          <Button icon={<Plus size={16} />} onClick={openCreate}>
            יעד חדש
          </Button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="יעדים פעילים" value={stats.active} icon={<Target size={17} />} accent="#8b5cf6" />
        <StatCard
          label="הושלמו"
          value={stats.completed}
          icon={<CheckCircle2 size={17} />}
          accent="#10b981"
        />
        <StatCard
          label="התקדמות ממוצעת"
          value={`${stats.avg}%`}
          icon={<TrendingUp size={17} />}
          accent="#3b82f6"
          footer={<ProgressBar value={stats.avg} />}
        />
        <StatCard
          label="בתוך 14 יום"
          value={stats.nearDeadline}
          icon={<History size={17} />}
          accent="#f59e0b"
        />
      </div>

      {goals.length > 0 ? (
        <div className="grid gap-4 xl:grid-cols-2">
          <Card>
            <CardHeader title="יעדים שהושלמו בחודש" subtitle="12 החודשים האחרונים" icon={<CheckCircle2 size={16} />} />
            <BarSeries
              data={months12}
              xKey="label"
              series={[{ key: 'goalsCompleted', name: 'הושלמו', color: '#10b981' }]}
            />
          </Card>
          <Card>
            <CardHeader title="התפלגות לפי קטגוריה" subtitle="כל היעדים" icon={<Target size={16} />} />
            <DonutChart data={byCategory} height={240} centerValue={String(goals.length)} centerLabel="goals" />
          </Card>
        </div>
      ) : null}

      <div className="flex flex-wrap items-center gap-3">
        <Segmented
          value={status}
          onChange={setStatus}
          options={[
            { value: 'active', label: 'פעילים' },
            { value: 'completed', label: 'הושלמו' },
            { value: 'archived', label: 'בארכיון' },
            { value: 'all', label: 'הכל' },
          ]}
        />
        <Select
          value={category}
          onChange={(e) => setCategory(e.target.value as GoalCategory | 'all')}
          className="w-auto min-w-44"
          aria-label="סינון לפי קטגוריה"
        >
          <option value="all">כל הקטגוריות</option>
          {GOAL_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {CATEGORY_META[c].label}
            </option>
          ))}
        </Select>
        <span className="ms-auto text-xs text-faint">
          {filtered.length} {filtered.length === 1 ? 'יעד' : 'יעדים'}
        </span>
      </div>

      {filtered.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Target size={22} />}
            title={goals.length === 0 ? 'אין עדיין יעדים' : 'שום דבר לא תואם לסינון הזה'}
            message={
              goals.length === 0
                ? 'הגדר למה אתה מכוון, תן לזה מספר ותאריך, ועקוב בכנות.'
                : 'נסה סטטוס או קטגוריה אחרים.'
            }
            action={
              goals.length === 0 ? (
                <Button icon={<Plus size={16} />} onClick={openCreate}>
                  צור את היעד הראשון שלך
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
                          {goal.status === 'completed' ? 'הושלמו' : 'בארכיון'}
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
                        : 'אין יעד מספרי'}
                    </span>
                    <span className="font-display text-sm font-semibold tabular-nums text-ink">
                      {progress}%
                    </span>
                  </div>
                  <ProgressBar value={progress} color={meta.color} thick />
                </div>

                {goal.successCriteria ? (
                  <p className="mt-3 rounded-xl border border-line bg-surface-2/60 px-3 py-2 text-[12px] leading-relaxed text-muted">
                    <span className="font-semibold text-ink">בוצע כאשר: </span>
                    {goal.successCriteria}
                  </p>
                ) : null}

                <div className="mt-4 flex items-center justify-between gap-2 text-[11px] text-faint">
                  <span>
                    {goal.targetDate ? format(new Date(goal.targetDate), 'd MMM yyyy') : 'אין תאריך'}
                  </span>
                  {goal.status === 'active' && goal.targetDate ? (
                    <span
                      className={cn(
                        'font-semibold',
                        left < 0 ? 'text-rose-bad' : left <= 7 ? 'text-amber-ok' : 'text-muted',
                      )}
                    >
                      {left < 0
                        ? `${Math.abs(left)} ימים באיחור`
                        : left === 0
                          ? 'לתאריך היום'
                          : `נותרו ${left} ימים`}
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
                  <div className="ms-auto flex gap-1">
                    {(goal.history ?? []).length > 0 ? (
                      <Button
                        size="icon"
                        variant="ghost"
                        aria-label="היסטוריית התקדמות"
                        onClick={() => setHistoryFor(goal)}
                      >
                        <History size={15} />
                      </Button>
                    ) : null}
                    <Button size="icon" variant="ghost" aria-label="ערוך יעד" onClick={() => openEdit(goal)}>
                      <Pencil size={15} />
                    </Button>
                    {goal.status !== 'archived' ? (
                      <Button
                        size="icon"
                        variant="ghost"
                        aria-label="העבר לארכיון"
                        onClick={() => void setStatusOf(goal, 'archived')}
                      >
                        <Archive size={15} />
                      </Button>
                    ) : null}
                    <Button
                      size="icon"
                      variant="ghost"
                      aria-label="מחק יעד"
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
        title={editing ? 'ערוך יעד' : 'יעד חדש'}
        description="יעדים מדידים מנצחים כוונות מעורפלות."
        footer={
          <>
            <Button variant="secondary" onClick={() => setFormOpen(false)}>
              Cancel
            </Button>
            <Button onClick={() => void save()} loading={saving}>
              {editing ? 'שמור שינויים' : 'צור יעד'}
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-4">
          <Field label="כותרת" required htmlFor="goal-title">
            <Input
              id="goal-title"
              placeholder="להגיע ל-20,000 הכנסה חודשית"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
            />
          </Field>
          <Field label="תיאור" htmlFor="goal-desc">
            <Textarea
              id="goal-desc"
              placeholder="למה זה חשוב ואיך אתה מתכנן להגיע לשם."
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="קטגוריה" htmlFor="goal-cat">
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
            <Field label="עדיפות" htmlFor="goal-prio">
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
            <Field label="תאריך יעד" required htmlFor="goal-date">
              <Input
                id="goal-date"
                type="date"
                value={form.targetDate}
                onChange={(e) => setForm({ ...form, targetDate: e.target.value })}
              />
            </Field>
            <Field label="ערך יעד" hint="לא חובה" htmlFor="goal-target">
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
            <Field label="יחידה" hint="לא חובה" htmlFor="goal-unit">
              <Input
                id="goal-unit"
                placeholder="ש״ח / ק״מ / ספרים"
                value={form.unit}
                onChange={(e) => setForm({ ...form, unit: e.target.value })}
              />
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="התקדמות נוכחית" htmlFor="goal-current">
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
            <Field label="קריטריון הצלחה" hint="איך תדע שזה הושלם" htmlFor="goal-crit">
              <Input
                id="goal-crit"
                placeholder="3 חודשים מעל 20 אלף הכנסה"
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
        title="עדכן התקדמות"
        description={progressFor?.title}
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setProgressFor(null)}>
              Cancel
            </Button>
            <Button onClick={() => void submitProgress()} loading={working}>
              שמור התקדמות
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-4">
          <Field
            label="ערך נוכחי"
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
          <Field label="הערה" hint="לא חובה" htmlFor="prog-note">
            <Input
              id="prog-note"
              placeholder="מה קידם את זה?"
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
        title="היסטוריית התקדמות"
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
        title="למחוק את היעד הזה?"
        message={`"${deleteTarget?.title ?? ''}" והיסטוריית ההתקדמות שלו יימחקו לצמיתות. אי אפשר לבטל את זה.`}
        loading={working}
      />
    </div>
  );
}
