import { addMonths, currentMonth, monthName } from '../lib/time';

/** ‹ December 2026 › */
export default function MonthNav({ month, onChange }: { month: string; onChange: (month: string) => void }) {
  return (
    <div className="month-nav">
      <button type="button" aria-label="Previous month" onClick={() => onChange(addMonths(month, -1))}>
        ‹
      </button>
      <h2>{monthName(month, true)}</h2>
      <button
        type="button"
        aria-label="Next month"
        disabled={month >= currentMonth()}
        onClick={() => onChange(addMonths(month, 1))}
      >
        ›
      </button>
    </div>
  );
}
