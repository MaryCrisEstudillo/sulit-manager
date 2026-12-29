import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { MoneyInput, Switch } from '../components/Fields';
import Header from '../components/Header';
import { EXPENSE_PICKS, db, type Expense } from '../db';
import { ask, tell } from '../lib/dialog';
import { toInput, toNumber } from '../lib/money';
import { saveExpense } from '../lib/records';
import { todayISO } from '../lib/time';
import type { Nav } from '../nav';

export default function ExpenseFormPage({ id, nav }: { id?: number; nav: Nav }) {
  const data = useLiveQuery(async () => ({ expense: id ? await db.expenses.get(id) : undefined }), [id]);
  if (!data) return null;
  if (id && !data.expense) {
    return (
      <>
        <Header title="Edit expense" back="Back" onBack={nav.back} />
        <p className="empty">This expense was deleted.</p>
      </>
    );
  }
  return <ExpenseForm id={id} expense={data.expense} nav={nav} />;
}

function ExpenseForm({ id, expense, nav }: { id?: number; expense?: Expense; nav: Nav }) {
  const [name, setName] = useState(expense?.name ?? '');
  const [amount, setAmount] = useState(toInput(expense?.amount ?? 0));
  const [date, setDate] = useState(expense?.date ?? todayISO());
  const [oneTime, setOneTime] = useState(expense?.oneTime ?? false);
  const [notes, setNotes] = useState(expense?.notes ?? '');
  const [saving, setSaving] = useState(false);
  const ready = name.trim() !== '' && toNumber(amount) > 0 && date !== '';

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!ready || saving) return;
    setSaving(true);
    try {
      await saveExpense(id, { name: name.trim(), amount: toNumber(amount), date, oneTime, notes: notes.trim() });
      nav.back();
    } catch (err) {
      void tell('Could not save: ' + (err as Error).message);
      setSaving(false);
    }
  }

  async function onDelete() {
    if (!(await ask(`Delete this expense (${name})? This can't be undone.`))) return;
    await db.expenses.delete(id!);
    nav.back();
  }

  return (
    <>
      <Header title={id ? 'Edit expense' : 'Add expense'} back="Cancel" onBack={nav.back} />
      <form className="form" onSubmit={onSubmit}>
        <div className="field">
          <label>
            What was it for? *
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Type it, or pick one below" required />
          </label>
          <div className="chips">
            {EXPENSE_PICKS.map((p) => (
              <button key={p} type="button" aria-pressed={name === p} onClick={() => setName(p)}>
                {p}
              </button>
            ))}
          </div>
        </div>
        <label>
          Amount (₱) *
          <MoneyInput value={amount} onChange={setAmount} />
        </label>
        <label>
          Date
          <input type="date" value={date} max={todayISO()} onChange={(e) => setDate(e.target.value)} required />
        </label>
        <Switch
          label="One-time buy"
          hint="For a machine or printer. Counts in net profit, but not in the percent for your prices."
          on={oneTime}
          onChange={setOneTime}
        />
        <label>
          Notes
          <textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Optional" />
        </label>
        <button className="primary block" type="submit" disabled={saving || !ready}>
          {saving ? 'Saving…' : id ? 'Save changes' : 'Save expense'}
        </button>
        {id && (
          <button type="button" className="danger block" onClick={onDelete}>
            Delete expense
          </button>
        )}
      </form>
    </>
  );
}
