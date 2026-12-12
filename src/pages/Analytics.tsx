import { useMemo, useState } from 'react';
import { format, subMonths } from 'date-fns';
import {
  Activity,
  BarChart3,
  CalendarCheck,
  CheckCircle2,
  Download,
  Gauge,
  Sparkles,
  Target,
  TrendingUp,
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
  PageHeader,
  ProgressBar,
  RadialProgress,
  Segmented,
  Select,
  StatCard,
} from '@/components/ui';
import { AreaTrend, BarSeries, LineSeries } from '@/components/charts/Charts';
import { cn, downloadFile, formatMoney, formatNumber, pct, toCsv, todayKey } from '@/lib/utils';

type Window14 = '14' | '30';

export default function Analytics() {
  const { profile } = useAuth();
  const toast = useToast();
  const {
    days14,
    days30,
    weeks8,
    months12,
    summary,
    signals,
    goals,
    tasks,
    habitLogs,
    transactions,
    achievements,
  } = useData();

  const currency = profile?.currency ?? 'ILS';
  const money = (v: number) => formatMoney(v, currency);
  const [window, setWindow] = useState<Window14>('30');
  const [compareOffset, setCompareOffset] = useState(1);

  const series = window === '14' ? days14 : days30;

  const performanceScore = useMemo(() => {
    const taskScore = pct(
      days30.reduce((a, d) => a + d.tasksCompleted, 0),
      Math.max(
        days30.reduce((a, d) => a + d.tasksTotal, 0),
        1,
      ),
    );
    const habitScore = pct(
      days30.reduce((a, d) => a + d.habitsCompleted, 0),
      Math.max(
        days30.reduce((a, d) => a + d.habitsTotal, 0),
        1,
      ),
    );
    const goalScore = summary.avgGoalProgress;
    const streakScore = Math.min(100, summary.currentStreak * 5);
    return Math.round(taskScore * 0.35 + habitScore * 0.25 + goalScore * 0.25 + streakScore * 0.15);
  }, [days30, summary.avgGoalProgress, summary.currentStreak]);

  const monthStat = (offset: number) => {
    const ref = subMonths(new Date(), offset);
    const key = format(ref, 'yyyy-MM');
    const row = months12.find((m) => m.key === key);
    const tasksCompleted = tasks.filter(
      (t) => t.completed && (t.completedAt ?? '').slice(0, 7) === key,
    ).length;
    const tasksPlanned = tasks.filter((t) => t.dueDate.slice(0, 7) === key).length;
    const checkins = habitLogs.filter((l) => l.done && l.date.slice(0, 7) === key).length;
    const goalsDone = goals.filter(
      (g) => g.status === 'completed' && (g.completedAt ?? '').slice(0, 7) === key,
    ).length;
    return {
      key,
      label: format(ref, 'MMMM yyyy'),
      income: row?.income ?? 0,
      expenses: row?.expenses ?? 0,
      net: row?.net ?? 0,
      tasksCompleted,
      tasksPlanned,
      completionRate: pct(tasksCompleted, tasksPlanned),
      checkins,
      goalsDone,
    };
  };

  const current = useMemo(() => monthStat(0), [months12, tasks, habitLogs, goals]);
  const previous = useMemo(() => monthStat(compareOffset), [compareOffset, months12, tasks, habitLogs, goals]);

  const comparisons: Array<{
    label: string;
    now: number;
    before: number;
    fmt: (v: number) => string;
    lowerIsBetter?: boolean;
  }> = [
    { label: 'Income', now: current.income, before: previous.income, fmt: money },
    { label: 'Expenses', now: current.expenses, before: previous.expenses, fmt: money, lowerIsBetter: true },
    { label: 'Net', now: current.net, before: previous.net, fmt: money },
    {
      label: 'Tasks completed',
      now: current.tasksCompleted,
      before: previous.tasksCompleted,
      fmt: (v: number) => formatNumber(v),
    },
    {
      label: 'Completion rate',
      now: current.completionRate,
      before: previous.completionRate,
      fmt: (v: number) => `${v}%`,
    },
    {
      label: 'Habit check-ins',
      now: current.checkins,
      before: previous.checkins,
      fmt: (v: number) => formatNumber(v),
    },
    {
      label: 'Goals achieved',
      now: current.goalsDone,
      before: previous.goalsDone,
      fmt: (v: number) => formatNumber(v),
    },
  ];

  const hasData = tasks.length > 0 || goals.length > 0 || transactions.length > 0 || habitLogs.length > 0;

  const exportAll = () => {
    const rows = days30.map((d) => ({
      date: d.date,
      tasksPlanned: d.tasksTotal,
      tasksCompleted: d.tasksCompleted,
      completionRate: d.completionRate,
      habitsCompleted: d.habitsCompleted,
      productivityScore: d.productivityScore,
      income: d.income,
      expenses: d.expenses,
    }));
    downloadFile(`lifeos-performance-${todayKey()}.csv`, toCsv(rows), 'text/csv');
    toast.success('Export ready', '30 days of performance data.');
  };

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Statistics & performance"
        subtitle="One honest score, built from what you actually did."
        action={
          <Button variant="secondary" icon={<Download size={16} />} onClick={exportAll}>
            Export data
          </Button>
        }
      />

      {!hasData ? (
        <Card>
          <EmptyState
            icon={<BarChart3 size={22} />}
            title="Nothing to analyse yet"
            message="As soon as you add goals, tasks, habits or transactions, this page starts measuring your real performance."
          />
        </Card>
      ) : null}

      <div className="grid gap-4 xl:grid-cols-[auto_1fr]">
        <Card className="flex items-center gap-6">
          <RadialProgress value={performanceScore} size={150} stroke={12} sublabel="Performance" />
          <div className="min-w-0">
            <p className="text-xs font-semibold tracking-wide text-muted uppercase">Personal score</p>
            <p className="mt-2 max-w-xs text-xs leading-relaxed text-muted">
              35% task execution, 25% habit consistency, 25% goal progress and 15% streak - measured over
              the last 30 days.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Badge color="#8b5cf6" tint="rgba(139,92,246,0.16)">
                {summary.currentStreak} day streak
              </Badge>
              <Badge color="#10b981" tint="rgba(16,185,129,0.14)">
                {achievements.length} achievements
              </Badge>
            </div>
          </div>
        </Card>

        <div className="grid gap-4 sm:grid-cols-2">
          <StatCard
            label="Tasks completed"
            value={formatNumber(signals.tasksCompleted)}
            icon={<CheckCircle2 size={17} />}
            accent="#3b82f6"
            deltaLabel={`out of ${formatNumber(signals.tasksCreated)} planned`}
            footer={<ProgressBar value={pct(signals.tasksCompleted, Math.max(signals.tasksCreated, 1))} />}
          />
          <StatCard
            label="Goals achieved"
            value={formatNumber(signals.goalsCompleted)}
            icon={<Target size={17} />}
            accent="#10b981"
            deltaLabel={`${summary.activeGoals} still active`}
          />
          <StatCard
            label="Habit check-ins"
            value={formatNumber(signals.habitCheckins)}
            icon={<CalendarCheck size={17} />}
            accent="#f59e0b"
            deltaLabel={`best streak ${signals.longestHabitStreak} days`}
          />
          <StatCard
            label="Development progress"
            value={`${summary.developmentProgress}%`}
            icon={<Sparkles size={17} />}
            accent="#ec4899"
            footer={<ProgressBar value={summary.developmentProgress} color="#ec4899" />}
          />
        </div>
      </div>

      <Card>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-[15px] font-semibold tracking-tight text-ink">
              Productivity trend
            </h3>
            <p className="mt-0.5 text-xs text-muted">Daily score and task completion rate</p>
          </div>
          <Segmented
            value={window}
            onChange={setWindow}
            size="sm"
            options={[
              { value: '14', label: '14 days' },
              { value: '30', label: '30 days' },
            ]}
          />
        </div>
        <AreaTrend
          data={series}
          xKey="label"
          height={280}
          series={[
            { key: 'productivityScore', name: 'Score', color: '#8b5cf6' },
            { key: 'completionRate', name: 'Completion %', color: '#3b82f6' },
          ]}
        />
      </Card>

      <div className="grid gap-4 xl:grid-cols-2">
        <Card>
          <CardHeader title="Weekly performance" subtitle="Score per week, last 8 weeks" icon={<Gauge size={16} />} />
          <BarSeries
            data={weeks8}
            xKey="label"
            series={[{ key: 'score', name: 'Weekly score', color: '#8b5cf6' }]}
            formatter={(v) => `${v}/100`}
          />
        </Card>

        <Card>
          <CardHeader
            title="Monthly output"
            subtitle="Tasks completed and goals achieved"
            icon={<Activity size={16} />}
          />
          <BarSeries
            data={months12}
            xKey="label"
            series={[
              { key: 'tasksCompleted', name: 'Tasks', color: '#3b82f6' },
              { key: 'goalsCompleted', name: 'Goals', color: '#10b981' },
            ]}
          />
        </Card>

        <Card>
          <CardHeader title="Income growth" subtitle="Monthly income and net" icon={<Wallet size={16} />} />
          <LineSeries
            data={months12}
            xKey="label"
            series={[
              { key: 'income', name: 'Income', color: '#10b981' },
              { key: 'net', name: 'Net', color: '#38bdf8' },
            ]}
            formatter={(v) => money(v)}
          />
        </Card>

        <Card>
          <CardHeader
            title="Habit consistency"
            subtitle="Check-ins per day over the window"
            icon={<CalendarCheck size={16} />}
          />
          <AreaTrend
            data={series}
            xKey="label"
            series={[{ key: 'habitsCompleted', name: 'Check-ins', color: '#f59e0b' }]}
          />
        </Card>
      </div>

      <Card>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-[15px] font-semibold tracking-tight text-ink">
              Month comparison
            </h3>
            <p className="mt-0.5 text-xs text-muted">
              {current.label} against an earlier month
            </p>
          </div>
          <Select
            value={String(compareOffset)}
            onChange={(e) => setCompareOffset(Number(e.target.value))}
            className="w-auto min-w-44"
            aria-label="Month to compare with"
          >
            {[1, 2, 3, 4, 5, 6, 9, 12].map((n) => (
              <option key={n} value={n}>
                {format(subMonths(new Date(), n), 'MMMM yyyy')}
              </option>
            ))}
          </Select>
        </div>

        <div className="-mx-5 overflow-x-auto px-5">
          <table className="w-full min-w-[560px] border-collapse text-sm">
            <thead>
              <tr className="border-b border-line text-left">
                <th className="pb-2.5 text-[10px] font-bold tracking-wider text-faint uppercase">Metric</th>
                <th className="pb-2.5 text-[10px] font-bold tracking-wider text-faint uppercase">
                  {current.label}
                </th>
                <th className="pb-2.5 text-[10px] font-bold tracking-wider text-faint uppercase">
                  {previous.label}
                </th>
                <th className="pb-2.5 text-right text-[10px] font-bold tracking-wider text-faint uppercase">
                  Change
                </th>
              </tr>
            </thead>
            <tbody>
              {comparisons.map((row) => {
                const diff = row.now - row.before;
                const up = row.lowerIsBetter ? diff < 0 : diff > 0;
                const flat = diff === 0;
                return (
                  <tr key={row.label} className="border-b border-line/60 last:border-0">
                    <td className="py-3 text-muted">{row.label}</td>
                    <td className="py-3 font-semibold tabular-nums text-ink">{row.fmt(row.now)}</td>
                    <td className="py-3 tabular-nums text-muted">{row.fmt(row.before)}</td>
                    <td
                      className={cn(
                        'py-3 text-right font-semibold tabular-nums',
                        flat ? 'text-faint' : up ? 'text-mint-400' : 'text-rose-bad',
                      )}
                    >
                      {flat ? '-' : `${diff > 0 ? '+' : ''}${row.fmt(diff)}`}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>

      <Card>
        <CardHeader
          title="Income growth rate"
          subtitle="Month over month change in income"
          icon={<TrendingUp size={16} />}
        />
        <BarSeries
          data={months12.map((m, i) => {
            const prev = months12[i - 1]?.income ?? 0;
            const change = prev > 0 ? Math.round(((m.income - prev) / prev) * 100) : 0;
            return { label: m.label, change };
          })}
          xKey="label"
          series={[{ key: 'change', name: 'Change %', color: '#8b5cf6' }]}
          formatter={(v) => `${v}%`}
        />
      </Card>
    </div>
  );
}
