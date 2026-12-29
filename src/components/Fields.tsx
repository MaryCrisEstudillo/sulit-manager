import type { ReactNode } from 'react';
import { cleanMoney } from '../lib/money';
import { cleanDigits } from '../lib/text';
import { todayISO } from '../lib/time';

/** Peso amount, kept as text while typing. */
export function MoneyInput({
  value,
  onChange,
  ...rest
}: {
  value: string;
  onChange: (value: string) => void;
  'aria-label'?: string;
  className?: string;
}) {
  return (
    <input
      type="text"
      inputMode="decimal"
      autoComplete="off"
      placeholder="0"
      value={value}
      onChange={(e) => onChange(cleanMoney(e.target.value))}
      {...rest}
    />
  );
}

/** Date box. Future dates can't be picked. */
export function DateInput({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  return <input type="date" value={value} max={todayISO()} onChange={(e) => onChange(e.target.value)} required />;
}

/** The main button at the end of a form. `create` is its text for a new record. */
export function SaveButton({
  saving,
  editing,
  create,
  disabled = false,
}: {
  saving: boolean;
  editing: boolean;
  create: string;
  disabled?: boolean;
}) {
  return (
    <button className="primary block" type="submit" disabled={saving || disabled}>
      {saving ? 'Saving…' : editing ? 'Save changes' : create}
    </button>
  );
}

/** − 4 + (typing works too). `min` applies to the buttons and when leaving the box. */
export function Stepper({
  label,
  value,
  onChange,
  min,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  min: number;
}) {
  const n = Number(value) || 0;
  return (
    <div className="row-box">
      <span className="row-label">{label}</span>
      <div className="stepper">
        <button type="button" aria-label="One less" disabled={n <= min} onClick={() => onChange(String(Math.max(min, n - 1)))}>
          −
        </button>
        <input
          type="text"
          inputMode="numeric"
          autoComplete="off"
          aria-label={label}
          value={value}
          onChange={(e) => onChange(cleanDigits(e.target.value, 6))}
          onBlur={() => onChange(String(Math.max(min, n)))}
        />
        <button type="button" aria-label="One more" onClick={() => onChange(String(n + 1))}>
          +
        </button>
      </div>
    </div>
  );
}

/** Buttons where each one is on or off. Used for one pick (Sold on) or many (Type). */
export function Choices<T extends string>({
  label,
  options,
  isOn,
  onPick,
}: {
  label: string;
  options: readonly T[];
  isOn: (option: T) => boolean;
  onPick: (option: T) => void;
}) {
  return (
    <div className="choices" role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o} type="button" className={o.toLowerCase()} aria-pressed={isOn(o)} onClick={() => onPick(o)}>
          {o}
        </button>
      ))}
    </div>
  );
}

export function Switch({
  label,
  hint,
  on,
  onChange,
}: {
  label: string;
  hint: string;
  on: boolean;
  onChange: (on: boolean) => void;
}) {
  return (
    <div className="row-box">
      <div>
        <span className="row-label">{label}</span>
        <small>{hint}</small>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        aria-label={label}
        className={on ? 'switch on' : 'switch'}
        onClick={() => onChange(!on)}
      >
        <span />
      </button>
    </div>
  );
}

/** Dark box with the computed amounts at the end of a form. The last line is the big one. */
export function Summary({
  lines,
  total,
}: {
  lines: { label: string; value: string; note?: string }[];
  total: { label: string; value: string; good: boolean };
}) {
  return (
    <div className="summary-box" aria-live="polite">
      {lines.map((l) => (
        <div key={l.label}>
          <span>
            {l.label}
            {l.note && <small>{l.note}</small>}
          </span>
          <b>{l.value}</b>
        </div>
      ))}
      <div className="big">
        <span>{total.label}</span>
        <b className={total.good ? 'good' : 'bad'}>{total.value}</b>
      </div>
    </div>
  );
}

export function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>{children || '—'}</dd>
    </div>
  );
}
