import { useLiveQuery } from 'dexie-react-hooks';
import Header from '../components/Header';
import MonthNav from '../components/MonthNav';
import { peso } from '../lib/money';
import { damageLoss, minimumPercent, monthReport } from '../lib/reports';
import { currentMonth, formatDate } from '../lib/time';
import type { Nav } from '../nav';

export default function ExpensesPage({ month = currentMonth(), nav }: { month?: string; nav: Nav }) {
  const current = currentMonth();
  const r = useLiveQuery(() => monthReport(month), [month]);
  const min = useLiveQuery(() => minimumPercent(current), [current]);

  return (
    <>
      <Header title="Other expenses" back="Back" onBack={nav.back}>
        <button type="button" className="primary" onClick={() => nav.go({ name: 'expenseForm' })}>
          + Add
        </button>
      </Header>
      <MonthNav month={month} onChange={(m) => nav.replace({ name: 'expenses', month: m })} />
      {r && (
        <>
          <section className="card centered">
            <span className="huge">{peso(r.other)}</span>
            <b>Total this month</b>
            <small>Costs that aren't part of one product</small>
            {month === current && min && (
              <p>
                Add at least <b>{min.percent}%</b> to each item's total expense to cover these costs
                <small>
                  Last 3 months: {peso(min.other)} + {peso(min.fees)} seller fees, ÷ {peso(min.itemExpenses)} item expenses
                </small>
              </p>
            )}
          </section>
          {r.otherRows.length === 0 ? (
            <p className="empty">No other expenses this month.</p>
          ) : (
            <>
              <p className="caption">Tap one to edit or delete it</p>
              <ul className="list">
                {r.otherRows.map((x) =>
                  x.kind === 'expense' ? (
                    <li key={`e${x.row.id}`}>
                      <button type="button" onClick={() => nav.go({ name: 'expenseForm', id: x.row.id })}>
                        <span className="main">
                          <span className="name">{x.row.name}</span>
                          <span className="sub">
                            {formatDate(x.date)}
                            {x.row.oneTime && <span className="pill custom">One-time</span>}
                          </span>
                        </span>
                        <span className="amount">{peso(x.row.amount)}</span>
                      </button>
                    </li>
                  ) : (
                    <li key={`d${x.row.id}`}>
                      <button type="button" onClick={() => nav.go({ name: 'damageForm', id: x.row.id })}>
                        <span className="main">
                          <span className="name">
                            {x.row.title} × {x.row.qty}
                          </span>
                          <span className="sub">
                            {formatDate(x.date)} <span className="pill handmade">Damaged</span>
                          </span>
                        </span>
                        <span className="amount">{peso(damageLoss(x.row))}</span>
                      </button>
                    </li>
                  ),
                )}
              </ul>
            </>
          )}
        </>
      )}
    </>
  );
}
