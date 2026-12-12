import type { ReactNode } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { CHART_COLORS, cn } from '@/lib/utils';

export function ChartTooltip({
  active,
  payload,
  label,
  formatter,
}: {
  active?: boolean;
  payload?: Array<{ name?: string; value?: number; color?: string; dataKey?: string }>;
  label?: string | number;
  formatter?: (value: number, key: string) => string;
}) {
  if (!active || !payload || payload.length === 0) return null;
  return (
    <div className="glass rounded-xl px-3 py-2.5 shadow-2xl">
      {label !== undefined ? (
        <p className="mb-1.5 text-[11px] font-semibold tracking-wide text-faint uppercase">{label}</p>
      ) : null}
      <div className="flex flex-col gap-1">
        {payload.map((entry, i) => (
          <div key={`${entry.dataKey}-${i}`} className="flex items-center gap-2 text-xs">
            <span className="size-2 rounded-full" style={{ background: entry.color }} />
            <span className="text-muted">{entry.name}</span>
            <span className="ms-auto font-semibold tabular-nums text-ink">
              {formatter ? formatter(entry.value ?? 0, String(entry.dataKey)) : (entry.value ?? 0)}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function ChartFrame({ height = 260, children, className }: { height?: number; children: ReactNode; className?: string }) {
  return (
    <div className={cn('w-full', className)} style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        {children as never}
      </ResponsiveContainer>
    </div>
  );
}

const axis = {
  stroke: 'transparent',
  tickLine: false,
  axisLine: false,
} as const;

export interface SeriesDef {
  key: string;
  name: string;
  color: string;
}

export function AreaTrend({
  data,
  xKey,
  series,
  height = 260,
  formatter,
  stacked,
}: {
  data: readonly object[];
  xKey: string;
  series: SeriesDef[];
  height?: number;
  formatter?: (value: number, key: string) => string;
  stacked?: boolean;
}) {
  return (
    <ChartFrame height={height}>
      <AreaChart data={data as object[]} margin={{ top: 8, right: 6, left: -18, bottom: 0 }}>
        <defs>
          {series.map((s) => (
            <linearGradient key={s.key} id={`grad-${s.key}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={s.color} stopOpacity={0.45} />
              <stop offset="100%" stopColor={s.color} stopOpacity={0.02} />
            </linearGradient>
          ))}
        </defs>
        <CartesianGrid strokeDasharray="3 6" vertical={false} />
        <XAxis dataKey={xKey} {...axis} interval="preserveStartEnd" minTickGap={18} />
        <YAxis {...axis} width={48} />
        <Tooltip content={<ChartTooltip formatter={formatter} />} cursor={{ stroke: 'var(--border-strong)' }} />
        {series.length > 1 ? <Legend iconType="circle" iconSize={8} /> : null}
        {series.map((s) => (
          <Area
            key={s.key}
            type="monotone"
            dataKey={s.key}
            name={s.name}
            stroke={s.color}
            strokeWidth={2.2}
            fill={`url(#grad-${s.key})`}
            stackId={stacked ? '1' : undefined}
            dot={false}
            activeDot={{ r: 4, strokeWidth: 2, stroke: 'var(--surface)' }}
            animationDuration={850}
          />
        ))}
      </AreaChart>
    </ChartFrame>
  );
}

export function BarSeries({
  data,
  xKey,
  series,
  height = 260,
  formatter,
  stacked,
  radius = 6,
}: {
  data: readonly object[];
  xKey: string;
  series: SeriesDef[];
  height?: number;
  formatter?: (value: number, key: string) => string;
  stacked?: boolean;
  radius?: number;
}) {
  return (
    <ChartFrame height={height}>
      <BarChart data={data as object[]} margin={{ top: 8, right: 6, left: -18, bottom: 0 }} barGap={4}>
        <CartesianGrid strokeDasharray="3 6" vertical={false} />
        <XAxis dataKey={xKey} {...axis} interval="preserveStartEnd" minTickGap={10} />
        <YAxis {...axis} width={48} />
        <Tooltip
          content={<ChartTooltip formatter={formatter} />}
          cursor={{ fill: 'rgba(255,255,255,0.035)' }}
        />
        {series.length > 1 ? <Legend iconType="circle" iconSize={8} /> : null}
        {series.map((s) => (
          <Bar
            key={s.key}
            dataKey={s.key}
            name={s.name}
            fill={s.color}
            radius={[radius, radius, 0, 0]}
            stackId={stacked ? '1' : undefined}
            maxBarSize={38}
            animationDuration={750}
          />
        ))}
      </BarChart>
    </ChartFrame>
  );
}

export function LineSeries({
  data,
  xKey,
  series,
  height = 260,
  formatter,
}: {
  data: readonly object[];
  xKey: string;
  series: SeriesDef[];
  height?: number;
  formatter?: (value: number, key: string) => string;
}) {
  return (
    <ChartFrame height={height}>
      <LineChart data={data as object[]} margin={{ top: 8, right: 10, left: -18, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 6" vertical={false} />
        <XAxis dataKey={xKey} {...axis} interval="preserveStartEnd" minTickGap={18} />
        <YAxis {...axis} width={48} />
        <Tooltip content={<ChartTooltip formatter={formatter} />} />
        {series.length > 1 ? <Legend iconType="circle" iconSize={8} /> : null}
        {series.map((s) => (
          <Line
            key={s.key}
            type="monotone"
            dataKey={s.key}
            name={s.name}
            stroke={s.color}
            strokeWidth={2.4}
            dot={{ r: 2.5, strokeWidth: 0, fill: s.color }}
            activeDot={{ r: 5, strokeWidth: 2, stroke: 'var(--surface)' }}
            animationDuration={850}
          />
        ))}
      </LineChart>
    </ChartFrame>
  );
}

export function DonutChart({
  data,
  height = 240,
  formatter,
  centerLabel,
  centerValue,
}: {
  data: Array<{ name: string; value: number }>;
  height?: number;
  formatter?: (value: number) => string;
  centerLabel?: string;
  centerValue?: string;
}) {
  return (
    <div className="relative">
      <ChartFrame height={height}>
        <PieChart>
          <Tooltip content={<ChartTooltip formatter={(v) => (formatter ? formatter(v) : String(v))} />} />
          <Pie
            data={data}
            dataKey="value"
            nameKey="name"
            innerRadius="58%"
            outerRadius="86%"
            paddingAngle={2.5}
            stroke="var(--surface)"
            strokeWidth={2}
            animationDuration={800}
          >
            {data.map((entry, i) => (
              <Cell key={entry.name} fill={CHART_COLORS[i % CHART_COLORS.length]} />
            ))}
          </Pie>
        </PieChart>
      </ChartFrame>
      {centerValue ? (
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="font-display text-xl font-semibold tabular-nums text-ink">{centerValue}</span>
          {centerLabel ? <span className="mt-0.5 text-[11px] text-muted">{centerLabel}</span> : null}
        </div>
      ) : null}
    </div>
  );
}
