/* Peso amounts, profit per piece and the suggested selling price. */
import type { Product } from '../db';

/** Round to centavos, so sums like 0.1 + 0.2 stay exact. */
export const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

/** 1234.5 → "₱1,234.50"; 1234 → "₱1,234"; -50 → "−₱50" */
export function peso(n: number) {
  const v = round2(n);
  const abs = Math.abs(v).toLocaleString('en-US', {
    minimumFractionDigits: Number.isInteger(v) ? 0 : 2,
    maximumFractionDigits: 2,
  });
  return `${v < 0 ? '−' : ''}₱${abs}`;
}

/** Keep only what can be a peso amount while typing: digits and one dot, max 2 decimals. */
export function cleanMoney(input: string) {
  const [whole, ...rest] = input.replace(/[^\d.]/g, '').split('.');
  return rest.length ? `${whole}.${rest.join('').slice(0, 2)}` : whole;
}

/** Typed amount → number. Empty or "." counts as 0. */
export function toNumber(input: string) {
  const n = parseFloat(input);
  return Number.isFinite(n) ? round2(n) : 0;
}

/** Number → text for an input. 0 → "" so the placeholder shows. */
export const toInput = (n: number) => (n ? String(n) : '');

/** Original price + materials, per piece. */
export function totalExpense(p: Pick<Product, 'origPrice' | 'expenses'>) {
  return round2(p.origPrice + p.expenses.reduce((sum, e) => sum + e.amount, 0));
}

export const profitEach = (p: Pick<Product, 'origPrice' | 'expenses' | 'sellPrice'>) =>
  round2(p.sellPrice - totalExpense(p));

/* ---------- suggested price ---------- */

export const MARKUPS = [100, 150, 200] as const;

/**
 * Percent to start with. Cheap items need more, because engraving and packing them takes
 * almost as much work as a pricier one.
 */
export function defaultMarkup(total: number) {
  if (total < 50) return 200;
  return total <= 200 ? 150 : 100;
}

/** Total expense + percent, rounded up to the next ₱5. */
export function suggestPrice(total: number, percent: number) {
  const exact = round2(total * (1 + percent / 100));
  return { exact, price: Math.max(0, Math.ceil(exact / 5 - 1e-9) * 5) };
}

/** Percent that a price adds on top of the total expense, or null when there's no expense yet. */
export const markupOf = (price: number, total: number) =>
  total > 0 ? Math.round(((price - total) / total) * 100) : null;
