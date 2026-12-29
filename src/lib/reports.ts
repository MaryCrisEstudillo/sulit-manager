/* Monthly numbers. Net profit = sales − item expenses − seller fees − other expenses. */
import { NO_CATEGORY, SOLD_ON, db, type Damage, type Expense, type Sale, type SoldOn } from '../db';
import { round2 } from './money';
import { addMonths, monthOf } from './time';

interface Totals {
  pcs: number;
  sales: number;
  itemExpenses: number;
  fees: number;
}

export interface Group {
  name: string;
  pcs: number;
  sales: number;
  /** After item expenses and seller fees, before other expenses. */
  profit: number;
}

export const saleTotal = (s: Pick<Sale, 'qty' | 'price'>) => round2(s.qty * s.price);
export const saleCost = (s: Pick<Sale, 'qty' | 'unitCost'>) => round2(s.qty * s.unitCost);
export const saleProfit = (s: Pick<Sale, 'qty' | 'price' | 'unitCost' | 'fees'>) =>
  round2(saleTotal(s) - saleCost(s) - s.fees);
export const damageLoss = (d: Pick<Damage, 'qty' | 'lossEach'>) => round2(d.qty * d.lossEach);

const sum = <T>(rows: T[], value: (row: T) => number) => round2(rows.reduce((t, r) => t + value(r), 0));

export function totalsOf(sales: Sale[]): Totals {
  return {
    pcs: sum(sales, (s) => s.qty),
    sales: sum(sales, saleTotal),
    itemExpenses: sum(sales, saleCost),
    fees: sum(sales, (s) => s.fees),
  };
}

const otherTotal = (expenses: Expense[], damages: Damage[]) =>
  round2(sum(expenses, (e) => e.amount) + sum(damages, damageLoss));

/** Profit left after `other` costs too. With 0: after item expenses and seller fees only. */
const netOf = (t: Totals, other: number) => round2(t.sales - t.itemExpenses - t.fees - other);

function groupBy(sales: Sale[], nameOf: (s: Sale) => string): Group[] {
  const groups = new Map<string, Sale[]>();
  for (const s of sales) {
    const name = nameOf(s);
    groups.set(name, [...(groups.get(name) ?? []), s]);
  }
  return [...groups].map(([name, rows]) => {
    const t = totalsOf(rows);
    return { name, pcs: t.pcs, sales: t.sales, profit: netOf(t, 0) };
  });
}

const between = (from: string, to = from) => {
  const range = [`${from}-01`, `${to}-31`, true, true] as const;
  return Promise.all([
    db.sales.where('date').between(...range).toArray(),
    db.expenses.where('date').between(...range).toArray(),
    db.damages.where('date').between(...range).toArray(),
  ]);
};

/** Newest date first; same day: last recorded first. */
const newestFirst = (a: { date: string; createdAt: number }, b: { date: string; createdAt: number }) =>
  b.date.localeCompare(a.date) || b.createdAt - a.createdAt;

/** Everything the Sales, Home and Other expenses pages show for one month. */
export async function monthReport(month: string) {
  const [sales, expenses, damages] = await between(month);
  const totals = totalsOf(sales);
  const other = otherTotal(expenses, damages);
  return {
    ...totals,
    other,
    allExpenses: round2(totals.itemExpenses + totals.fees + other),
    net: netOf(totals, other),
    salesProfit: netOf(totals, 0),
    byCategory: groupBy(sales, (s) => s.category || NO_CATEGORY).sort((a, b) => b.sales - a.sales),
    bySoldOn: groupBy(sales, (s) => s.soldOn).sort(
      (a, b) => SOLD_ON.indexOf(a.name as SoldOn) - SOLD_ON.indexOf(b.name as SoldOn),
    ),
    saleRows: sales.sort(newestFirst),
    otherRows: [
      ...expenses.map((e) => ({ kind: 'expense' as const, date: e.date, createdAt: e.createdAt, row: e })),
      ...damages.map((d) => ({ kind: 'damage' as const, date: d.date, createdAt: d.createdAt, row: d })),
    ].sort(newestFirst),
  };
}
export type MonthReport = Awaited<ReturnType<typeof monthReport>>;

/** Every month from the first record to `current`, newest first, plus the overall total. */
export async function allMonths(current: string) {
  const [sales, expenses, damages] = await Promise.all([
    db.sales.toArray(),
    db.expenses.toArray(),
    db.damages.toArray(),
  ]);
  const used = [...sales, ...expenses, ...damages].map((r) => monthOf(r.date));
  const first = used.reduce((a, b) => (b < a ? b : a), current);
  const last = used.reduce((a, b) => (b > a ? b : a), current);

  const months = [];
  for (let m = last; m >= first; m = addMonths(m, -1)) {
    const of = <T extends { date: string }>(rows: T[]) => rows.filter((r) => monthOf(r.date) === m);
    const t = totalsOf(of(sales));
    months.push({ month: m, pcs: t.pcs, sales: t.sales, net: netOf(t, otherTotal(of(expenses), of(damages))) });
  }
  return {
    months,
    total: {
      pcs: sum(months, (m) => m.pcs),
      sales: sum(months, (m) => m.sales),
      net: sum(months, (m) => m.net),
    },
  };
}

/** Fewer pcs than this in the last 3 months says too little about the real costs. */
const MIN_PCS_FOR_PERCENT = 10;

/**
 * The least percent to add to an item's total expense so prices also cover electricity, ink,
 * fees and other costs. Uses the last 3 months; one-time buys are left out.
 * Null until there are enough sales.
 */
export async function minimumPercent(current: string) {
  const [sales, expenses, damages] = await between(addMonths(current, -2), current);
  const { pcs, itemExpenses, fees } = totalsOf(sales);
  if (pcs < MIN_PCS_FOR_PERCENT || itemExpenses <= 0) return null;
  const other = otherTotal(
    expenses.filter((e) => !e.oneTime),
    damages,
  );
  return { percent: Math.ceil(((other + fees) / itemExpenses) * 100 - 1e-9), other, fees, itemExpenses };
}
