import { Link } from 'react-router-dom';
import { format } from 'date-fns';
import {
  ArrowRight,
  CalendarCheck,
  CheckCircle2,
  Circle,
  Flame,
  Gauge,
  ListTodo,
  Plus,
  Sparkles,
  Target,
  TrendingUp,
  Trophy,
  Wallet,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useData } from '@/context/DataContext';
import { useToast } from '@/context/ToastContext';
import {
  Badge,
  Button,
  Card,
  CardHeader,
  EmptyState,
  ProgressBar,
  RadialProgress,
  StatCard,
} from '@/components/ui';
import { AreaTrend, BarSeries, DonutChart, LineSeries } from '@/components/charts/Charts';
import { completeTask, setHabitLog, updateTask } from '@/services/firestore';
import { goalProgress } from '@/lib/analytics';
import {
  CATEGORY_META,
  PRIORITY_META,
  cn,
  daysLeft,
  formatMoney,
  nextOccurrence,
  todayKey,
} from '@/lib/utils';

function greeting() {
  const h = new Date().getHours();
  if (h < 5) return 'Still up';
  if (h < 12) return 'Good morning';
  if (h < 18) return 'Good afternoon';
  return 'Good evening';
}

export default function Dashboard() {
  const { user, profile } = useAuth();
  const toast = useToast();
  const {
    summary,
    days14,
    weeks8,
    months12,
    growthSeries,
    goals,
    habits,
    habitLogs,
    tasks,
    achievements,
  } = useData();

  const currency = profile?.currency ?? 'ILS';
  const name = (profile?.displayName || user?.displayName || 'there').split(' ')[0];
  const today = todayKey();
  const money = (v: number) => formatMoney(v, currency);

  const todayTasks = [...summary.todayTasks].sort(
    (a, b) =>
      Number(a.completed) - Number(b.completed) ||
      PRIORITY_META[b.priority].weight - PRIORITY_META[a.priority].weight ||
      a.dueTime.localeCompare(b.dueTime),
  );

  const activeHabits = habits.filter((h) => !h.archived);
  const doneToday = new Set(habitLogs.filter((l) => l.date === today && l.done).map((l) => l.habitId));

  const upcomingGoals = goals
    .filter((g) => g.status === 'active' && g.targetDate)
    .sort((a, b) => a.targetDate.localeCompare(b.targetDate))
    .slice(0, 4);

  const goalsByCategory = Object.entries(
    goals.reduce<Record<string, number>>((acc, g) => {
      acc[CATEGORY_META[g.category]?.label ?? 'Other'] =
        (acc[CATEGORY_META[g.category]?.label ?? 'Other'] ?? 0) + 1;
      return acc;
    }, {}),
  ).map(([name_, value]) => ({ name: name_, value }));

  const toggleTask = async (taskId: string, completed: boolean) => {
    if (!user) return;
    const task = tasks.find((t) => t.id === taskId);
    if (!task) return;
    try {
      if (completed) {
        await completeTask(user.uid, task, nextOccurrence(task.dueDate, task.repeat));
      } else {
        await updateTask(user.uid, taskId, { completed: false, completedAt: null });
      }
    } catch {
      toast.error('Could not update the task', 'Check your connection and try again.');
    }
  };

  const toggleHabit = async (habitId: string) => {
    if (!user) return;
    try {
      await setHabitLog(user.uid, habitId, today, !doneToday.has(habitId));
    } catch {
      toast.error('Could not save the check-in');
    }
  };

  const hasAnyData =
    goals.length > 0 || tasks.length > 0 || habits.length > 0 || months12.some((m) => m.income > 0);

  return (
    <div className="flex flex-col gap-6">
      {/* ---------------- hero ---------------- */}
      <Card className="overflow-hidden p-0 animate-fade-up">
        <div className="relative flex flex-col gap-6 p-6 sm:flex-row sm:items-center sm:justify-between sm:p-7">
          <div
            className="pointer-events-none absolute -top-24 -left-10 size-72 rounded-full opacity-30 blur-3xl"
            style={{ background: 'radial-gradient(circle,#7641e8,transparent 70%)' }}
          />
          <div className="relative min-w-0">
            <p className="text-xs font-semibold tracking-[0.12em] text-brand-300 uppercase">
              {format(new Date(), 'EEEE, d MMMM yyyy')}
            </p>
            <h1 className="mt-2 font-display text-[26px] leading-tight font-semibold tracking-tight text-ink sm:text-[32px]">
              {greeting()}, <span className="gradient-text">{name}</span>
            </h1>
            <p className="mt-2 max-w-xl text-sm leading-relaxed text-muted">
              {summary.todayTasks.length === 0
                ? 'Nothing is scheduled for today yet. Plan a few tasks and your score starts moving.'
                : summary.dailyCompletion === 100
                  ? 'Every task for today is done. That is a perfect day on the board.'
                  : `${summary.completedToday} of ${summary.todayTasks.length} tasks done today, ${summary.habitsDoneToday}/${summary.habitsTotal} habits checked in.`}
            </p>
            <div className="mt-5 flex flex-wrap gap-2.5">
              <Link to="/tasks?new=task">
                <Button size="sm" icon={<Plus size={15} />}>
                  Add task
                </Button>
              </Link>
              <Link to="/goals?new=goal">
                <Button size="sm" variant="secondary" icon={<Target size={15} />}>
                  New goal
                </Button>
              </Link>
              <Link to="/finance?new=transaction">
                <Button size="sm" variant="secondary" icon={<Wallet size={15} />}>
                  Log income
                </Button>
              </Link>
            </div>
          </div>
          <div className="relative flex shrink-0 items-center gap-6 sm:gap-8">
            <RadialProgress
              value={summary.dailyCompletion}
              size={132}
              sublabel="Today complete"
            />
            <div className="hidden flex-col gap-3 sm:flex">
              <div>
                <p className="text-[11px] font-semibold tracking-wide text-faint uppercase">Weekly score</p>
                <p className="font-display text-xl font-semibold tabular-nums text-ink">
                  {summary.weeklyScore}
                  <span className="text-sm font-medium text-muted">/100</span>
                </p>
              </div>
              <div>
                <p className="text-[11px] font-semibold tracking-wide text-faint uppercase">Development</p>
                <p className="font-display text-xl font-semibold tabular-nums text-ink">
                  {summary.developmentProgress}%
                </p>
              </div>
            </div>
          </div>
        </div>
      </Card>

      {/* ---------------- stat grid ---------------- */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Active goals"
          value={summary.activeGoals}
          icon={<Target size={17} />}
          accent="#8b5cf6"
          deltaLabel={`${summary.avgGoalProgress}% average progress`}
          footer={<ProgressBar value={summary.avgGoalProgress} />}
        />
        <StatCard
          label="Goals completed"
          value={summary.completedGoals}
          icon={<Trophy size={17} />}
          accent="#10b981"
          deltaLabel={
            goals.length > 0
              ? `${Math.round((summary.completedGoals / goals.length) * 100)}% of all goals`
              : 'No goals yet'
          }
        />
        <StatCard
          label="Pending tasks"
          value={summary.pendingTasksCount}
          icon={<ListTodo size={17} />}
          accent="#3b82f6"
          deltaLabel={
            summary.overdueCount > 0 ? `${summary.overdueCount} overdue` : 'Nothing overdue'
          }
        />
        <StatCard
          label="Current streak"
          value={`${summary.currentStreak} ${summary.currentStreak === 1 ? 'day' : 'days'}`}
          icon={<Flame size={17} />}
          accent="#f59e0b"
          deltaLabel="Days above a 50 score"
        />
        <StatCard
          label="Income this month"
          value={money(summary.monthIncome)}
          icon={<Wallet size={17} />}
          accent="#10b981"
          delta={summary.incomeGrowth}
          deltaLabel="vs last month"
        />
        <StatCard
          label="Net this month"
          value={money(summary.monthNet)}
          icon={<TrendingUp size={17} />}
          accent="#38bdf8"
          deltaLabel={`${money(summary.monthExpenses)} expenses`}
        />
        <StatCard
          label="Weekly productivity"
          value={`${summary.weeklyScore}/100`}
          icon={<Gauge size={17} />}
          accent="#a186fb"
          footer={<ProgressBar value={summary.weeklyScore} />}
        />
        <StatCard
          label="Development progress"
          value={`${summary.developmentProgress}%`}
          icon={<Sparkles size={17} />}
          accent="#ec4899"
          deltaLabel={`${achievements.length} achievements unlocked`}
          footer={<ProgressBar value={summary.developmentProgress} color="#ec4899" />}
        />
      </div>

      {!hasAnyData ? (
        <Card>
          <EmptyState
            icon={<Sparkles size={22} />}
            title="Your dashboard is waiting for real data"
            message="Charts here are built from your own goals, tasks, habits and transactions - nothing is simulated. Add your first items and everything fills in live."
            action={
              <div className="flex flex-wrap justify-center gap-2.5">
                <Link to="/goals?new=goal">
                  <Button icon={<Target size={16} />}>Create a goal</Button>
                </Link>
                <Link to="/tasks?new=task">
                  <Button variant="secondary" icon={<Plus size={16} />}>
                    Plan a task
                  </Button>
                </Link>
              </div>
            }
          />
        </Card>
      ) : null}

      {/* ---------------- charts ---------------- */}
      <div className="grid gap-4 xl:grid-cols-2">
        <Card>
          <CardHeader
            title="Daily productivity"
            subtitle="Score from tasks and habits, last 14 days"
            icon={<Gauge size={16} />}
          />
          <AreaTrend
            data={days14}
            xKey="label"
            series={[{ key: 'productivityScore', name: 'Score', color: '#8b5cf6' }]}
            formatter={(v) => `${v}/100`}
          />
        </Card>

        <Card>
          <CardHeader
            title="Weekly task completion"
            subtitle="Planned against completed, last 8 weeks"
            icon={<CalendarCheck size={16} />}
          />
          <BarSeries
            data={weeks8}
            xKey="label"
            series={[
              { key: 'planned', name: 'Planned', color: '#2a2a3d' },
              { key: 'completed', name: 'Completed', color: '#3b82f6' },
            ]}
          />
        </Card>

        <Card>
          <CardHeader
            title="Monthly income"
            subtitle="Income against expenses, last 12 months"
            icon={<Wallet size={16} />}
          />
          <BarSeries
            data={months12}
            xKey="label"
            series={[
              { key: 'income', name: 'Income', color: '#10b981' },
              { key: 'expenses', name: 'Expenses', color: '#f43f5e' },
            ]}
            formatter={(v) => money(v)}
          />
        </Card>

        <Card>
          <CardHeader
            title="Financial growth"
            subtitle="Cumulative income and net over time"
            icon={<TrendingUp size={16} />}
          />
          <LineSeries
            data={growthSeries}
            xKey="label"
            series={[
              { key: 'totalIncome', name: 'Total income', color: '#8b5cf6' },
              { key: 'netWorthDelta', name: 'Net', color: '#10b981' },
            ]}
            formatter={(v) => money(v)}
          />
        </Card>
      </div>

      {/* ---------------- today + habits ---------------- */}
      <div className="grid gap-4 xl:grid-cols-[1.4fr_1fr]">
        <Card>
          <CardHeader
            title="Today's plan"
            subtitle={`${summary.completedToday}/${summary.todayTasks.length} complete`}
            icon={<ListTodo size={16} />}
            action={
              <Link to="/tasks">
                <Button variant="ghost" size="sm" icon={<ArrowRight size={15} />}>
                  Planner
                </Button>
              </Link>
            }
          />
          {todayTasks.length === 0 ? (
            <EmptyState
              compact
              icon={<ListTodo size={20} />}
              title="Nothing scheduled for today"
              message="Add a task and it shows up here instantly."
              action={
                <Link to="/tasks?new=task">
                  <Button size="sm" icon={<Plus size={15} />}>
                    Add a task
                  </Button>
                </Link>
              }
            />
          ) : (
            <ul className="flex flex-col gap-2">
              {todayTasks.map((task) => {
                const meta = PRIORITY_META[task.priority];
                return (
                  <li
                    key={task.id}
                    className="group flex items-center gap-3 rounded-xl border border-line bg-surface-2/60 px-3.5 py-3 transition-colors hover:border-line-strong"
                  >
                    <button
                      onClick={() => void toggleTask(task.id, !task.completed)}
                      aria-label={task.completed ? 'Mark as not done' : 'Mark as done'}
                      className={cn(
                        'shrink-0 cursor-pointer transition-transform active:scale-90',
                        task.completed ? 'text-mint-400' : 'text-faint hover:text-brand-300',
                      )}
                    >
                      {task.completed ? <CheckCircle2 size={20} /> : <Circle size={20} />}
                    </button>
                    <div className="min-w-0 flex-1">
                      <p
                        className={cn(
                          'truncate text-sm font-medium transition-colors',
                          task.completed ? 'text-faint line-through' : 'text-ink',
                        )}
                      >
                        {task.title}
                      </p>
                      <div className="mt-1 flex items-center gap-2 text-[11px] text-faint">
                        {task.dueTime ? <span className="tabular-nums">{task.dueTime}</span> : null}
                        {task.category ? <span>{task.category}</span> : null}
                        {task.goalId ? (
                          <span className="text-brand-300">
                            {goals.find((g) => g.id === task.goalId)?.title ?? 'Linked goal'}
                          </span>
                        ) : null}
                      </div>
                    </div>
                    <Badge color={meta.color} tint={meta.tint} dot>
                      {meta.label}
                    </Badge>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        <div className="flex flex-col gap-4">
          <Card>
            <CardHeader
              title="Habits today"
              subtitle={`${summary.habitsDoneToday}/${activeHabits.length} checked in`}
              icon={<CalendarCheck size={16} />}
              action={
                <Link to="/habits">
                  <Button variant="ghost" size="sm" icon={<ArrowRight size={15} />}>
                    All
                  </Button>
                </Link>
              }
            />
            {activeHabits.length === 0 ? (
              <EmptyState
                compact
                icon={<CalendarCheck size={20} />}
                title="No habits yet"
                message="Track reading, training, deep work - anything you repeat."
                action={
                  <Link to="/habits?new=habit">
                    <Button size="sm" icon={<Plus size={15} />}>
                      Add a habit
                    </Button>
                  </Link>
                }
              />
            ) : (
              <ul className="flex flex-col gap-2">
                {activeHabits.slice(0, 6).map((habit) => {
                  const done = doneToday.has(habit.id);
                  return (
                    <li key={habit.id}>
                      <button
                        onClick={() => void toggleHabit(habit.id)}
                        className={cn(
                          'flex w-full cursor-pointer items-center gap-3 rounded-xl border px-3.5 py-2.5 text-left transition-all duration-200',
                          done
                            ? 'border-mint-500/35 bg-mint-500/8'
                            : 'border-line bg-surface-2/60 hover:border-line-strong',
                        )}
                      >
                        <span
                          className="grid size-8 shrink-0 place-items-center rounded-lg text-xs font-bold"
                          style={{ background: `${habit.color}22`, color: habit.color }}
                        >
                          {habit.name.slice(0, 2).toUpperCase()}
                        </span>
                        <span className="min-w-0 flex-1 truncate text-sm font-medium text-ink">
                          {habit.name}
                        </span>
                        {done ? (
                          <CheckCircle2 size={18} className="shrink-0 text-mint-400" />
                        ) : (
                          <Circle size={18} className="shrink-0 text-faint" />
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>

          <Card>
            <CardHeader title="Goals by category" subtitle="Where your focus sits" icon={<Target size={16} />} />
            {goalsByCategory.length === 0 ? (
              <EmptyState compact icon={<Target size={20} />} title="No goals yet" />
            ) : (
              <DonutChart
                data={goalsByCategory}
                height={200}
                centerValue={String(goals.length)}
                centerLabel="goals"
              />
            )}
          </Card>
        </div>
      </div>

      {upcomingGoals.length > 0 ? (
        <Card>
          <CardHeader
            title="Closest deadlines"
            subtitle="Active goals sorted by target date"
            icon={<Target size={16} />}
            action={
              <Link to="/goals">
                <Button variant="ghost" size="sm" icon={<ArrowRight size={15} />}>
                  All goals
                </Button>
              </Link>
            }
          />
          <div className="grid gap-3 sm:grid-cols-2">
            {upcomingGoals.map((goal) => {
              const meta = CATEGORY_META[goal.category];
              const left = daysLeft(goal.targetDate);
              const progress = goalProgress(goal);
              return (
                <Link
                  key={goal.id}
                  to="/goals"
                  className="rounded-xl border border-line bg-surface-2/60 p-4 transition-all duration-200 hover:-translate-y-0.5 hover:border-line-strong"
                >
                  <div className="flex items-start justify-between gap-3">
                    <p className="min-w-0 flex-1 truncate text-sm font-semibold text-ink">{goal.title}</p>
                    <Badge color={meta.color} tint={meta.tint}>
                      {meta.label}
                    </Badge>
                  </div>
                  <div className="mt-3">
                    <ProgressBar value={progress} color={meta.color} showLabel />
                  </div>
                  <p className="mt-2.5 text-[11px] text-faint">
                    {left < 0
                      ? `${Math.abs(left)} days past target`
                      : left === 0
                        ? 'Target date is today'
                        : `${left} days left`}
                  </p>
                </Link>
              );
            })}
          </div>
        </Card>
      ) : null}
    </div>
  );
}
