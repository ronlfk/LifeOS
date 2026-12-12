import { useMemo, useState } from 'react';
import { format } from 'date-fns';
import {
  Award,
  Banknote,
  CalendarCheck,
  CalendarPlus,
  CheckCheck,
  Coins,
  Flag,
  Flame,
  Gem,
  ListChecks,
  Lock,
  Medal,
  Mountain,
  PiggyBank,
  Repeat,
  Rocket,
  Sprout,
  Sun,
  Target,
  TrendingUp,
  Trophy,
  Zap,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useData } from '@/context/DataContext';
import {
  Badge,
  Card,
  CardHeader,
  PageHeader,
  ProgressBar,
  Segmented,
  StatCard,
} from '@/components/ui';
import { ACHIEVEMENTS, TIER_STYLE, type AchievementDef } from '@/lib/achievements';
import { cn, formatNumber, pct } from '@/lib/utils';

const ICONS: Record<string, LucideIcon> = {
  Target,
  Flag,
  Trophy,
  CheckCheck,
  ListChecks,
  Zap,
  CalendarPlus,
  Sun,
  Flame,
  Rocket,
  Sprout,
  Repeat,
  Award,
  CalendarCheck,
  Banknote,
  Coins,
  PiggyBank,
  Gem,
  TrendingUp,
  Mountain,
};

type GroupFilter = 'all' | AchievementDef['group'];

export default function Achievements() {
  const { achievements, signals } = useData();
  const [group, setGroup] = useState<GroupFilter>('all');

  const unlocked = useMemo(
    () => new Map(achievements.map((a) => [a.key ?? a.id, a])),
    [achievements],
  );

  const list = useMemo(
    () =>
      ACHIEVEMENTS.filter((a) => (group === 'all' ? true : a.group === group)).sort((a, b) => {
        const au = unlocked.has(a.key) ? 0 : 1;
        const bu = unlocked.has(b.key) ? 0 : 1;
        if (au !== bu) return au - bu;
        return b.measure(signals) / b.target - a.measure(signals) / a.target;
      }),
    [group, unlocked, signals],
  );

  const total = ACHIEVEMENTS.length;
  const done = ACHIEVEMENTS.filter((a) => unlocked.has(a.key)).length;
  const latest = [...achievements].sort((a, b) => (b.unlockedAt ?? '').localeCompare(a.unlockedAt ?? ''))[0];
  const latestDef = latest ? ACHIEVEMENTS.find((a) => a.key === (latest.key ?? latest.id)) : null;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="הישגים"
        subtitle="נפתח אוטומטית מהפעילות האמיתית שלך - שום דבר לא ניתן במתנה."
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="נפתחו"
          value={`${done}/${total}`}
          icon={<Trophy size={17} />}
          accent="#f0b429"
          footer={<ProgressBar value={pct(done, total)} color="#f0b429" />}
        />
        <StatCard
          label="הפתיחה האחרונה"
          value={latestDef?.title ?? '-'}
          icon={<Medal size={17} />}
          accent="#8b5cf6"
          deltaLabel={
            latest?.unlockedAt ? format(new Date(latest.unlockedAt), 'd MMM yyyy') : 'עדיין כלום'
          }
        />
        <StatCard
          label="משימות שהושלמו"
          value={formatNumber(signals.tasksCompleted)}
          icon={<CheckCheck size={17} />}
          accent="#3b82f6"
        />
        <StatCard
          label="רצף ההרגלים הטוב ביותר"
          value={`${signals.longestHabitStreak} ימים`}
          icon={<Flame size={17} />}
          accent="#f59e0b"
        />
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Segmented
          value={group}
          onChange={setGroup}
          size="sm"
          options={[
            { value: 'all', label: 'הכל' },
            { value: 'goals', label: 'יעדים' },
            { value: 'tasks', label: 'משימות' },
            { value: 'habits', label: 'הרגלים' },
            { value: 'finance', label: 'כספים' },
            { value: 'growth', label: 'צמיחה' },
          ]}
        />
        <span className="ms-auto text-xs text-faint">{list.length} הישגים</span>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
        {list.map((def) => {
          const record = unlocked.get(def.key);
          const isUnlocked = Boolean(record);
          const measured = def.measure(signals);
          const progress = pct(measured, def.target);
          const Icon = ICONS[def.icon] ?? Trophy;
          const tier = TIER_STYLE[def.tier];

          return (
            <Card
              key={def.key}
              className={cn(
                'relative flex flex-col items-center p-5 text-center transition-all duration-300',
                isUnlocked ? 'hover:-translate-y-1' : 'opacity-85',
              )}
              style={isUnlocked ? { borderColor: `${tier.ring}55` } : undefined}
            >
              {isUnlocked ? (
                <div
                  className="pointer-events-none absolute -top-16 left-1/2 size-40 -translate-x-1/2 rounded-full blur-3xl"
                  style={{ background: tier.glow }}
                />
              ) : null}

              <span
                className={cn(
                  'relative grid size-16 place-items-center rounded-2xl border transition-all duration-300',
                  isUnlocked ? 'shadow-lg' : 'border-line bg-surface-2',
                )}
                style={
                  isUnlocked
                    ? { borderColor: `${tier.ring}66`, background: tier.glow, color: tier.ring }
                    : undefined
                }
              >
                {isUnlocked ? (
                  <Icon size={26} />
                ) : (
                  <Lock size={22} className="text-faint" />
                )}
              </span>

              <Badge
                className="relative mt-3"
                color={isUnlocked ? tier.ring : undefined}
                tint={isUnlocked ? tier.glow : undefined}
              >
                {tier.label}
              </Badge>

              <h3
                className={cn(
                  'relative mt-3 text-[15px] leading-snug font-semibold',
                  isUnlocked ? 'text-ink' : 'text-muted',
                )}
              >
                {def.title}
              </h3>
              <p className="relative mt-1.5 text-xs leading-relaxed text-muted">{def.description}</p>

              <div className="relative mt-4 w-full">
                {isUnlocked ? (
                  <p className="text-[11px] font-semibold" style={{ color: tier.ring }}>
                    Unlocked{' '}
                    {record?.unlockedAt ? format(new Date(record.unlockedAt), 'd MMM yyyy') : ''}
                  </p>
                ) : (
                  <>
                    <ProgressBar value={progress} color={tier.ring} />
                    <p className="mt-1.5 text-[11px] tabular-nums text-faint">
                      {formatNumber(Math.min(measured, def.target))} / {formatNumber(def.target)}
                    </p>
                  </>
                )}
              </div>
            </Card>
          );
        })}
      </div>

      <Card>
        <CardHeader
          title="איך הפתיחה עובדת"
          subtitle="כל תג נגזר מהנתונים השמורים שלך"
          icon={<Trophy size={16} />}
        />
        <p className="text-[13px] leading-relaxed text-muted">
          בכל פעם שהיעדים, המשימות, ההרגלים או התנועות שלך משתנים, LifeOS מחשב מחדש את
          הנתונים שמאחורי התגים וכותב כל תג שנפתח זה עתה אל
          <code className="mx-1 rounded bg-surface-2 px-1.5 py-0.5 text-[12px] text-ink">
            users/&#123;uid&#125;/achievements
          </code>
          יחד עם התאריך שבו זכית בו. אם תמחק את הנתונים שמאחוריו, פסי ההתקדמות ירדו בהתאם -
          אבל תג שכבר נפתח שומר על התאריך המקורי שלו.
        </p>
      </Card>
    </div>
  );
}
