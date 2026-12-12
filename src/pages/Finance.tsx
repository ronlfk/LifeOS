import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { eachDayOfInterval, endOfWeek, format, startOfWeek, subDays, subWeeks } from 'date-fns';
import {
  ArrowDownCircle,
  ArrowUpCircle,
  Banknote,
  Coins,
  Download,
  Pencil,
  PieChart,
  Plus,
  Target,
  Trash2,
  TrendingUp,
  TriangleAlert,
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
import { AreaTrend, BarSeries, DonutChart, LineSeries } from '@/components/charts/Charts';
import { createTransaction, deleteTransaction, updateTransaction } from '@/services/firestore';
import { goalProgress } from '@/lib/analytics';
import type { Currency, Transaction, TransactionType } from '@/lib/types';
import {
  CATEGORY_META,
  CURRENCIES,
  cn,
  dayKey,
  downloadFile,
  formatMoney,
  toCsv,
  todayKey,
} from '@/lib/utils';

type Range = 'daily' | 'weekly' | 'monthly' | 'yearly';

const INCOME_SUGGESTIONS = ['Salary', 'Freelance', 'Business', 'Apps', 'Dividends', 'Rent', 'Other'];
const EXPENSE_SUGGESTIONS = ['Rent', 'Food', 'Transport', 'Subscriptions', 'Marketing', 'Taxes', 'Other'];

export default function Finance() {
  const { user, profile } = useAuth();
  const { transactions, months12, growthSeries, incomeSources, expenseCategories, summary, goals } =
    useData();
  const toast = useToast();
  const [params, setParams] = useSearchParams();

  const currency = profile?.currency ?? 'ILS';
  const money = (v: number) => formatMoney(v, currency);
  const today = todayKey();

  const [range, setRange] = useState<Range>('monthly');
  const [typeFilter, setTypeFilter] = useState<'all' | TransactionType>('all');
  const [sourceFilter, setSourceFilter] = useState('all');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Transaction | null>(null);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Transaction | null>(null);
  const [working, setWorking] = useState(false);

  const [form, setForm] = useState({
    type: 'income' as TransactionType,
    amount: '',
    source: '',
    description: '',
    date: today,
    notes: '',
    currency: currency as Currency,
  });

  useEffect(() => {
    if (params.get('new') === 'transaction') {
      openCreate('income');
      params.delete('new');
      setParams(params, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params]);

  function openCreate(type: TransactionType) {
    setEditing(null);
    setForm({
      type,
      amount: '',
      source: '',
      description: '',
      date: today,
      notes: '',
      currency,
    });
    setFormError('');
    setFormOpen(true);
  }

  function openEdit(tx: Transaction) {
    setEditing(tx);
    setForm({
      type: tx.type,
      amount: String(tx.amount),
      source: tx.source,
      description: tx.description,
      date: tx.date,
      notes: tx.notes ?? '',
      currency: tx.currency ?? currency,
    });
    setFormError('');
    setFormOpen(true);
  }

  const mixedCurrencies = useMemo(
    () => new Set(transactions.map((t) => t.currency ?? currency)).size > 1,
    [transactions, currency],
  );

  const rangeData = useMemo(() => {
    if (range === 'daily') {
      const end = new Date();
      return eachDayOfInterval({ start: subDays(end, 29), end }).map((d) => {
        const key = dayKey(d);
        const dayTx = transactions.filter((t) => t.date === key);
        const income = dayTx.filter((t) => t.type === 'income').reduce((a, t) => a + t.amount, 0);
        const expenses = dayTx.filter((t) => t.type === 'expense').reduce((a, t) => a + t.amount, 0);
        return { label: format(d, 'd MMM'), income, expenses, net: income - expenses };
      });
    }
    if (range === 'weekly') {
      const rows: Array<{ label: string; income: number; expenses: number; net: number }> = [];
      for (let i = 11; i >= 0; i--) {
        const ref = subWeeks(new Date(), i);
        const start = startOfWeek(ref, { weekStartsOn: 0 });
        const days = eachDayOfInterval({ start, end: endOfWeek(ref, { weekStartsOn: 0 }) }).map(dayKey);
        const tx = transactions.filter((t) => days.includes(t.date));
        const income = tx.filter((t) => t.type === 'income').reduce((a, t) => a + t.amount, 0);
        const expenses = tx.filter((t) => t.type === 'expense').reduce((a, t) => a + t.amount, 0);
        rows.push({ label: format(start, 'd MMM'), income, expenses, net: income - expenses });
      }
      return rows;
    }
    if (range === 'yearly') {
      const byYear = new Map<string, { income: number; expenses: number }>();
      for (const t of transactions) {
        const year = t.date.slice(0, 4);
        const row = byYear.get(year) ?? { income: 0, expenses: 0 };
        if (t.type === 'income') row.income += t.amount;
        else row.expenses += t.amount;
        byYear.set(year, row);
      }
      return Array.from(byYear.entries())
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([year, row]) => ({
          label: year,
          income: row.income,
          expenses: row.expenses,
          net: row.income - row.expenses,
        }));
    }
    return months12.map((m) => ({ label: m.label, income: m.income, expenses: m.expenses, net: m.net }));
  }, [range, transactions, months12]);

  const filtered = useMemo(
    () =>
      transactions
        .filter((t) => (typeFilter === 'all' ? true : t.type === typeFilter))
        .filter((t) => (sourceFilter === 'all' ? true : t.source === sourceFilter))
        .slice(0, 300),
    [transactions, typeFilter, sourceFilter],
  );

  const allSources = useMemo(
    () => Array.from(new Set(transactions.map((t) => t.source).filter(Boolean))).sort(),
    [transactions],
  );

  const financialGoals = goals.filter((g) => g.category === 'financial' && g.status !== 'archived');

  const save = async () => {
    if (!user) return;
    setFormError('');
    const amount = Number(form.amount);
    if (!Number.isFinite(amount) || amount <= 0) return setFormError('Enter an amount greater than zero.');
    if (!form.source.trim()) return setFormError(form.type === 'income' ? 'Name the income source.' : 'Pick an expense category.');
    if (!form.date) return setFormError('Pick a date.');

    setSaving(true);
    try {
      const payload = {
        type: form.type,
        amount,
        source: form.source.trim(),
        description: form.description.trim(),
        date: form.date,
        notes: form.notes.trim(),
        currency: form.currency,
      };
      if (editing) {
        await updateTransaction(user.uid, editing.id, payload);
        toast.success('Transaction updated');
      } else {
        await createTransaction(user.uid, payload);
        toast.success(
          form.type === 'income' ? 'Income recorded' : 'Expense recorded',
          `${formatMoney(amount, form.currency)} on ${format(new Date(form.date), 'd MMM yyyy')}`,
        );
      }
      setFormOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not save the transaction.');
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!user || !deleteTarget) return;
    setWorking(true);
    try {
      await deleteTransaction(user.uid, deleteTarget.id);
      toast.success('Transaction deleted');
      setDeleteTarget(null);
    } catch {
      toast.error('Could not delete the transaction');
    } finally {
      setWorking(false);
    }
  };

  const exportCsv = () => {
    if (transactions.length === 0) {
      toast.info('Nothing to export yet');
      return;
    }
    downloadFile(
      `lifeos-transactions-${today}.csv`,
      toCsv(
        transactions.map((t) => ({
          date: t.date,
          type: t.type,
          amount: t.amount,
          currency: t.currency,
          source: t.source,
          description: t.description,
          notes: t.notes,
        })),
      ),
      'text/csv',
    );
    toast.success('Export ready', 'Check your downloads folder.');
  };

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Financial dashboard"
        subtitle="Every stream you earn from, every month, measured honestly."
        action={
          <div className="flex gap-2">
            <Button variant="secondary" icon={<Download size={16} />} onClick={exportCsv}>
              Export
            </Button>
            <Button
              variant="secondary"
              icon={<ArrowDownCircle size={16} />}
              onClick={() => openCreate('expense')}
            >
              Expense
            </Button>
            <Button icon={<Plus size={16} />} onClick={() => openCreate('income')}>
              Income
            </Button>
          </div>
        }
      />

      {mixedCurrencies ? (
        <Card className="flex items-start gap-3 border-amber-ok/35 bg-amber-ok/5">
          <TriangleAlert size={18} className="mt-0.5 shrink-0 text-amber-ok" />
          <p className="text-xs leading-relaxed text-muted">
            Your transactions use more than one currency. Totals add the raw amounts together and are shown
            in {CURRENCIES[currency].label} - no exchange rates are applied.
          </p>
        </Card>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Income this month"
          value={money(summary.monthIncome)}
          icon={<ArrowUpCircle size={17} />}
          accent="#10b981"
          delta={summary.incomeGrowth}
          deltaLabel="vs last month"
        />
        <StatCard
          label="Expenses this month"
          value={money(summary.monthExpenses)}
          icon={<ArrowDownCircle size={17} />}
          accent="#f43f5e"
        />
        <StatCard
          label="Net profit"
          value={money(summary.monthNet)}
          icon={<Wallet size={17} />}
          accent={summary.monthNet >= 0 ? '#3b82f6' : '#f43f5e'}
          deltaLabel={
            summary.monthIncome > 0
              ? `${Math.round((summary.monthNet / summary.monthIncome) * 100)}% margin`
              : 'No income yet this month'
          }
        />
        <StatCard
          label="Income this year"
          value={money(summary.yearIncome)}
          icon={<Coins size={17} />}
          accent="#8b5cf6"
          deltaLabel={`${money(summary.avgMonthlyIncome)} average month`}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard
          label="Best income source"
          value={summary.bestSource?.name ?? '-'}
          icon={<TrendingUp size={17} />}
          accent="#10b981"
          deltaLabel={
            summary.bestSource
              ? `${money(summary.bestSource.value)} - ${summary.bestSource.share}% of all income`
              : 'Log income to see this'
          }
        />
        <StatCard
          label="Income streams"
          value={incomeSources.length}
          icon={<PieChart size={17} />}
          accent="#38bdf8"
          deltaLabel={`${transactions.length} transactions recorded`}
        />
        <StatCard
          label="Lifetime income"
          value={money(transactions.filter((t) => t.type === 'income').reduce((a, t) => a + t.amount, 0))}
          icon={<Banknote size={17} />}
          accent="#a186fb"
        />
      </div>

      <Card>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-[15px] font-semibold tracking-tight text-ink">
              Income performance
            </h3>
            <p className="mt-0.5 text-xs text-muted">
              {range === 'daily'
                ? 'Last 30 days'
                : range === 'weekly'
                  ? 'Last 12 weeks'
                  : range === 'monthly'
                    ? 'Last 12 months'
                    : 'All recorded years'}
            </p>
          </div>
          <Segmented
            value={range}
            onChange={setRange}
            size="sm"
            options={[
              { value: 'daily', label: 'Daily' },
              { value: 'weekly', label: 'Weekly' },
              { value: 'monthly', label: 'Monthly' },
              { value: 'yearly', label: 'Yearly' },
            ]}
          />
        </div>
        {transactions.length === 0 ? (
          <EmptyState
            icon={<Wallet size={22} />}
            title="No transactions yet"
            message="Log what you earn and what you spend - every chart on this page is built from those entries."
            action={
              <Button icon={<Plus size={16} />} onClick={() => openCreate('income')}>
                Record your first income
              </Button>
            }
          />
        ) : (
          <AreaTrend
            data={rangeData}
            xKey="label"
            height={280}
            series={[{ key: 'income', name: 'Income', color: '#10b981' }]}
            formatter={(v) => money(v)}
          />
        )}
      </Card>

      {transactions.length > 0 ? (
        <div className="grid gap-4 xl:grid-cols-2">
          <Card>
            <CardHeader title="Income vs expenses" subtitle="Same range as above" icon={<Wallet size={16} />} />
            <BarSeries
              data={rangeData}
              xKey="label"
              series={[
                { key: 'income', name: 'Income', color: '#10b981' },
                { key: 'expenses', name: 'Expenses', color: '#f43f5e' },
              ]}
              formatter={(v) => money(v)}
            />
          </Card>

          <Card>
            <CardHeader title="Income by source" subtitle="Share of all recorded income" icon={<PieChart size={16} />} />
            <div className="grid gap-4 sm:grid-cols-[1fr_1fr] sm:items-center">
              <DonutChart
                data={incomeSources.slice(0, 8)}
                height={220}
                formatter={(v) => money(v)}
                centerValue={money(incomeSources.reduce((a, s) => a + s.value, 0))}
                centerLabel="total income"
              />
              <ul className="flex flex-col gap-2">
                {incomeSources.slice(0, 6).map((s) => (
                  <li key={s.name} className="flex items-center justify-between gap-3 text-sm">
                    <span className="min-w-0 truncate text-muted">{s.name}</span>
                    <span className="shrink-0 font-semibold tabular-nums text-ink">{s.share}%</span>
                  </li>
                ))}
              </ul>
            </div>
          </Card>

          <Card>
            <CardHeader
              title="Historical financial growth"
              subtitle="Cumulative income and net across the last 12 months"
              icon={<TrendingUp size={16} />}
            />
            <LineSeries
              data={growthSeries}
              xKey="label"
              series={[
                { key: 'totalIncome', name: 'Cumulative income', color: '#8b5cf6' },
                { key: 'netWorthDelta', name: 'Cumulative net', color: '#10b981' },
              ]}
              formatter={(v) => money(v)}
            />
          </Card>

          <Card>
            <CardHeader title="Where money goes" subtitle="Expenses by category" icon={<ArrowDownCircle size={16} />} />
            {expenseCategories.length === 0 ? (
              <EmptyState compact icon={<ArrowDownCircle size={20} />} title="No expenses recorded" />
            ) : (
              <BarSeries
                data={expenseCategories.slice(0, 8).map((c) => ({ label: c.name, amount: c.value }))}
                xKey="label"
                series={[{ key: 'amount', name: 'Spent', color: '#f43f5e' }]}
                formatter={(v) => money(v)}
              />
            )}
          </Card>
        </div>
      ) : null}

      {financialGoals.length > 0 ? (
        <Card>
          <CardHeader title="Financial goals" subtitle="Progress on the money targets you set" icon={<Target size={16} />} />
          <div className="grid gap-3 sm:grid-cols-2">
            {financialGoals.map((goal) => (
              <div key={goal.id} className="rounded-xl border border-line bg-surface-2/60 p-4">
                <div className="flex items-start justify-between gap-3">
                  <p className="min-w-0 flex-1 truncate text-sm font-semibold text-ink">{goal.title}</p>
                  <Badge
                    color={goal.status === 'completed' ? '#10b981' : CATEGORY_META.financial.color}
                    tint={goal.status === 'completed' ? 'rgba(16,185,129,0.14)' : CATEGORY_META.financial.tint}
                  >
                    {goal.status === 'completed' ? 'Done' : 'Active'}
                  </Badge>
                </div>
                <p className="mt-2 text-xs text-muted">
                  {money(goal.currentValue)} of {money(goal.targetValue)}
                </p>
                <div className="mt-2.5">
                  <ProgressBar value={goalProgress(goal)} color="#10b981" showLabel />
                </div>
              </div>
            ))}
          </div>
        </Card>
      ) : null}

      <Card>
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <h3 className="font-display text-[15px] font-semibold tracking-tight text-ink">Transactions</h3>
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <Segmented
              value={typeFilter}
              onChange={setTypeFilter}
              size="sm"
              options={[
                { value: 'all', label: 'All' },
                { value: 'income', label: 'Income' },
                { value: 'expense', label: 'Expenses' },
              ]}
            />
            <Select
              value={sourceFilter}
              onChange={(e) => setSourceFilter(e.target.value)}
              className="w-auto min-w-40"
              aria-label="Filter by source"
            >
              <option value="all">All sources</option>
              {allSources.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </Select>
          </div>
        </div>

        {filtered.length === 0 ? (
          <EmptyState
            compact
            icon={<Wallet size={20} />}
            title={transactions.length === 0 ? 'No transactions yet' : 'Nothing matches this filter'}
          />
        ) : (
          <div className="-mx-5 overflow-x-auto px-5">
            <table className="w-full min-w-[640px] border-collapse text-sm">
              <thead>
                <tr className="border-b border-line text-left">
                  {['Date', 'Source', 'Description', 'Amount', ''].map((h) => (
                    <th
                      key={h}
                      className="pb-2.5 text-[10px] font-bold tracking-wider text-faint uppercase"
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtered.map((tx) => (
                  <tr key={tx.id} className="group border-b border-line/60 last:border-0">
                    <td className="py-3 whitespace-nowrap text-muted tabular-nums">
                      {format(new Date(tx.date), 'd MMM yyyy')}
                    </td>
                    <td className="py-3 pr-3">
                      <span className="inline-flex items-center gap-2">
                        <span
                          className={cn(
                            'grid size-7 shrink-0 place-items-center rounded-lg',
                            tx.type === 'income'
                              ? 'bg-mint-500/15 text-mint-400'
                              : 'bg-rose-bad/15 text-rose-bad',
                          )}
                        >
                          {tx.type === 'income' ? <ArrowUpCircle size={14} /> : <ArrowDownCircle size={14} />}
                        </span>
                        <span className="font-medium text-ink">{tx.source}</span>
                      </span>
                    </td>
                    <td className="max-w-[20rem] py-3 pr-3 text-muted">
                      <span className="line-clamp-1">{tx.description || '-'}</span>
                    </td>
                    <td
                      className={cn(
                        'py-3 pr-3 font-semibold whitespace-nowrap tabular-nums',
                        tx.type === 'income' ? 'text-mint-400' : 'text-rose-bad',
                      )}
                    >
                      {tx.type === 'income' ? '+' : '-'}
                      {formatMoney(tx.amount, tx.currency ?? currency)}
                    </td>
                    <td className="py-3 text-right whitespace-nowrap">
                      <Button size="icon" variant="ghost" aria-label="Edit transaction" onClick={() => openEdit(tx)}>
                        <Pencil size={14} />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        aria-label="Delete transaction"
                        className="text-rose-bad hover:bg-rose-bad/10"
                        onClick={() => setDeleteTarget(tx)}
                      >
                        <Trash2 size={14} />
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? 'Edit transaction' : form.type === 'income' ? 'Record income' : 'Record expense'}
        footer={
          <>
            <Button variant="secondary" onClick={() => setFormOpen(false)}>
              Cancel
            </Button>
            <Button onClick={() => void save()} loading={saving}>
              {editing ? 'Save changes' : 'Save transaction'}
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-4">
          <Field label="Type">
            <Segmented
              value={form.type}
              onChange={(type) => setForm({ ...form, type, source: '' })}
              options={[
                { value: 'income', label: 'Income' },
                { value: 'expense', label: 'Expense' },
              ]}
            />
          </Field>
          <div className="grid gap-4 sm:grid-cols-[1.4fr_1fr]">
            <Field label="Amount" required htmlFor="tx-amount">
              <Input
                id="tx-amount"
                type="number"
                min="0"
                step="any"
                placeholder="0"
                value={form.amount}
                onChange={(e) => setForm({ ...form, amount: e.target.value })}
              />
            </Field>
            <Field label="Currency" htmlFor="tx-currency">
              <Select
                id="tx-currency"
                value={form.currency}
                onChange={(e) => setForm({ ...form, currency: e.target.value as Currency })}
              >
                {(Object.keys(CURRENCIES) as Currency[]).map((c) => (
                  <option key={c} value={c}>
                    {c} - {CURRENCIES[c].symbol}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              label={form.type === 'income' ? 'Income source' : 'Expense category'}
              required
              htmlFor="tx-source"
            >
              <Input
                id="tx-source"
                list="tx-sources"
                placeholder={form.type === 'income' ? 'Freelance' : 'Rent'}
                value={form.source}
                onChange={(e) => setForm({ ...form, source: e.target.value })}
              />
              <datalist id="tx-sources">
                {Array.from(
                  new Set([
                    ...(form.type === 'income' ? INCOME_SUGGESTIONS : EXPENSE_SUGGESTIONS),
                    ...transactions.filter((t) => t.type === form.type).map((t) => t.source),
                  ]),
                )
                  .filter(Boolean)
                  .map((s) => (
                    <option key={s} value={s} />
                  ))}
              </datalist>
            </Field>
            <Field label="Date" required htmlFor="tx-date">
              <Input
                id="tx-date"
                type="date"
                value={form.date}
                onChange={(e) => setForm({ ...form, date: e.target.value })}
              />
            </Field>
          </div>
          <Field label="Description" htmlFor="tx-desc">
            <Input
              id="tx-desc"
              placeholder="Client project, March retainer..."
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </Field>
          <Field label="Notes" hint="optional" htmlFor="tx-notes">
            <Textarea
              id="tx-notes"
              rows={2}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
            />
          </Field>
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
        title="Delete this transaction?"
        message={`${deleteTarget ? formatMoney(deleteTarget.amount, deleteTarget.currency ?? currency) : ''} from ${deleteTarget?.source ?? ''} will be permanently removed.`}
        loading={working}
      />
    </div>
  );
}
