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
    { label: 'הכנסות', now: current.income, before: previous.income, fmt: money },
    { label: 'הוצאות', now: current.expenses, before: previous.expenses, fmt: money, lowerIsBetter: true },
    { label: 'נטו', now: current.net, before: previous.net, fmt: money },
    {
      label: 'משימות שהושלמו',
      now: current.tasksCompleted,
      before: previous.tasksCompleted,
      fmt: (v: number) => formatNumber(v),
    },
    {
      label: 'שיעור השלמה',
      now: current.completionRate,
      before: previous.completionRate,
      fmt: (v: number) => `${v}%`,
    },
    {
      label: 'סימוני הרגלים',
      now: current.checkins,
      before: previous.checkins,
      fmt: (v: number) => formatNumber(v),
    },
    {
      label: 'יעדים שהושגו',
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
    toast.success('הייצוא מוכן', '30 יום של נתוני ביצועים.');
  };

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="סטטיסטיקה וביצועים"
        subtitle="ציון אחד כן, בנוי ממה שבאמת עשית."
        action={
          <Button variant="secondary" icon={<Download size={16} />} onClick={exportAll}>
            ייצוא נתונים
          </Button>
        }
      />

      {!hasData ? (
        <Card>
          <EmptyState
            icon={<BarChart3 size={22} />}
            title="אין עדיין מה לנתח"
            message="ברגע שתוסיף יעדים, משימות, הרגלים או תנועות, הדף הזה יתחיל למדוד את הביצועים האמיתיים שלך."
          />
        </Card>
      ) : null}

      <div className="grid gap-4 xl:grid-cols-[auto_1fr]">
        <Card className="flex items-center gap-6">
          <RadialProgress value={performanceScore} size={150} stroke={12} sublabel="ביצועים" />
          <div className="min-w-0">
            <p className="text-xs font-semibold tracking-wide text-muted uppercase">ציון אישי</p>
            <p className="mt-2 max-w-xs text-xs leading-relaxed text-muted">
              35% ביצוע משימות, 25% עקביות בהרגלים, 25% התקדמות ביעדים ו-15% רצף - נמדד על פני
              30 הימים האחרונים.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Badge color="#8b5cf6" tint="rgba(139,92,246,0.16)">
                רצף של {summary.currentStreak} ימים
              </Badge>
              <Badge color="#10b981" tint="rgba(16,185,129,0.14)">
                {achievements.length} הישגים
              </Badge>
            </div>
          </div>
        </Card>

        <div className="grid gap-4 sm:grid-cols-2">
          <StatCard
            label="משימות שהושלמו"
            value={formatNumber(signals.tasksCompleted)}
            icon={<CheckCircle2 size={17} />}
            accent="#3b82f6"
            deltaLabel={`מתוך ${formatNumber(signals.tasksCreated)} שתוכננו`}
            footer={<ProgressBar value={pct(signals.tasksCompleted, Math.max(signals.tasksCreated, 1))} />}
          />
          <StatCard
            label="יעדים שהושגו"
            value={formatNumber(signals.goalsCompleted)}
            icon={<Target size={17} />}
            accent="#10b981"
            deltaLabel={`${summary.activeGoals} עדיין פעילים`}
          />
          <StatCard
            label="סימוני הרגלים"
            value={formatNumber(signals.habitCheckins)}
            icon={<CalendarCheck size={17} />}
            accent="#f59e0b"
            deltaLabel={`הרצף הטוב ביותר ${signals.longestHabitStreak} ימים`}
          />
          <StatCard
            label="התקדמות אישית"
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
              מגמת פרודוקטיביות
            </h3>
            <p className="mt-0.5 text-xs text-muted">ציון יומי ושיעור השלמת משימות</p>
          </div>
          <Segmented
            value={window}
            onChange={setWindow}
            size="sm"
            options={[
              { value: '14', label: '14 ימים' },
              { value: '30', label: '30 ימים' },
            ]}
          />
        </div>
        <AreaTrend
          data={series}
          xKey="label"
          height={280}
          series={[
            { key: 'productivityScore', name: 'ציון', color: '#8b5cf6' },
            { key: 'completionRate', name: 'אחוז השלמה', color: '#3b82f6' },
          ]}
        />
      </Card>

      <div className="grid gap-4 xl:grid-cols-2">
        <Card>
          <CardHeader title="ביצועים שבועיים" subtitle="ציון בשבוע, 8 השבועות האחרונים" icon={<Gauge size={16} />} />
          <BarSeries
            data={weeks8}
            xKey="label"
            series={[{ key: 'score', name: 'ציון שבועי', color: '#8b5cf6' }]}
            formatter={(v) => `${v}/100`}
          />
        </Card>

        <Card>
          <CardHeader
            title="תפוקה חודשית"
            subtitle="משימות שהושלמו ויעדים שהושגו"
            icon={<Activity size={16} />}
          />
          <BarSeries
            data={months12}
            xKey="label"
            series={[
              { key: 'tasksCompleted', name: 'משימות', color: '#3b82f6' },
              { key: 'goalsCompleted', name: 'יעדים', color: '#10b981' },
            ]}
          />
        </Card>

        <Card>
          <CardHeader title="צמיחת הכנסות" subtitle="הכנסה חודשית ונטו" icon={<Wallet size={16} />} />
          <LineSeries
            data={months12}
            xKey="label"
            series={[
              { key: 'income', name: 'הכנסות', color: '#10b981' },
              { key: 'net', name: 'נטו', color: '#38bdf8' },
            ]}
            formatter={(v) => money(v)}
          />
        </Card>

        <Card>
          <CardHeader
            title="עקביות הרגלים"
            subtitle="סימונים ביום לאורך התקופה"
            icon={<CalendarCheck size={16} />}
          />
          <AreaTrend
            data={series}
            xKey="label"
            series={[{ key: 'habitsCompleted', name: 'סימונים', color: '#f59e0b' }]}
          />
        </Card>
      </div>

      <Card>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-[15px] font-semibold tracking-tight text-ink">
              השוואת חודשים
            </h3>
            <p className="mt-0.5 text-xs text-muted">
              {current.label} מול חודש קודם
            </p>
          </div>
          <Select
            value={String(compareOffset)}
            onChange={(e) => setCompareOffset(Number(e.target.value))}
            className="w-auto min-w-44"
            aria-label="חודש להשוואה"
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
              <tr className="border-b border-line text-start">
                <th className="pb-2.5 text-[10px] font-bold tracking-wider text-faint uppercase">מדד</th>
                <th className="pb-2.5 text-[10px] font-bold tracking-wider text-faint uppercase">
                  {current.label}
                </th>
                <th className="pb-2.5 text-[10px] font-bold tracking-wider text-faint uppercase">
                  {previous.label}
                </th>
                <th className="pb-2.5 text-end text-[10px] font-bold tracking-wider text-faint uppercase">
                  שינוי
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
                        'py-3 text-end font-semibold tabular-nums',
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
          title="שיעור צמיחת ההכנסות"
          subtitle="שינוי בהכנסה מחודש לחודש"
          icon={<TrendingUp size={16} />}
        />
        <BarSeries
          data={months12.map((m, i) => {
            const prev = months12[i - 1]?.income ?? 0;
            const change = prev > 0 ? Math.round(((m.income - prev) / prev) * 100) : 0;
            return { label: m.label, change };
          })}
          xKey="label"
          series={[{ key: 'change', name: 'שינוי %', color: '#8b5cf6' }]}
          formatter={(v) => `${v}%`}
        />
      </Card>
    </div>
  );
}
