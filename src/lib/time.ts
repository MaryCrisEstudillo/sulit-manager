/* Date helpers. All dates are local "YYYY-MM-DD"; months are "YYYY-MM". */

const pad = (n: number) => String(n).padStart(2, '0');

export function isoFromTs(ts: number) {
  const d = new Date(ts);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export const todayISO = () => isoFromTs(Date.now());

/** "2026-11-06" → "2026-11" */
export const monthOf = (iso: string) => iso.slice(0, 7);

export const currentMonth = () => monthOf(todayISO());

/** "2026-12", 1 → "2027-01"; "2026-01", -1 → "2025-12" */
export function addMonths(month: string, count: number) {
  const [y, m] = month.split('-').map(Number);
  return monthOf(isoFromTs(new Date(y, m - 1 + count, 1).getTime()));
}

/** "2026-11" → "November" (or "November 2026" with year) */
export function monthName(month: string, withYear = false) {
  return new Date(`${month}-01T00:00:00`).toLocaleDateString('en-US', {
    month: 'long',
    ...(withYear && { year: 'numeric' }),
  });
}

/** "2026-11" → "Nov" */
export const monthShort = (month: string) => monthName(month).slice(0, 3);

/** "2026-11" → "Nov 2026" */
export const monthLabel = (month: string) => `${monthShort(month)} ${month.slice(0, 4)}`;

/** "2026-11-06" → "Nov 6" (or "Nov 6, 2026" with year) */
export function formatDate(iso: string, withYear = false) {
  if (!iso) return '';
  return new Date(`${iso}T00:00:00`).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    ...(withYear && { year: 'numeric' }),
  });
}
