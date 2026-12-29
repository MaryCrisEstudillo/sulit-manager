import { useLiveQuery } from 'dexie-react-hooks';
import MonthNav from '../components/MonthNav';
import { Profit } from '../components/ProductList';
import { NO_CATEGORY } from '../db';
import { peso } from '../lib/money';
import { monthReport, saleProfit, saleTotal, type Group, type MonthReport } from '../lib/reports';
import { currentMonth, formatDate } from '../lib/time';
import type { Nav } from '../nav';

export default function SalesPage({ month = currentMonth(), nav }: { month?: string; nav: Nav }) {
  const r = useLiveQuery(() => monthReport(month), [month]);

  return (
    <>
      <header className="bar">
        <h1>Sales</h1>
        <button type="button" className="primary" onClick={() => nav.go({ name: 'saleForm' })}>
          + Record
        </button>
      </header>
      <MonthNav month={month} onChange={(m) => nav.replace({ name: 'sales', month: m })} />

      {r && (
        <>
          <section className="card lines">
            <div>
              <span>
                Sales{' '}
                <small>
                  ({r.pcs} {r.pcs === 1 ? 'pc' : 'pcs'})
                </small>
              </span>
              <b>{peso(r.sales)}</b>
            </div>
            <div>
              <span>Item expenses</span>
              <span>{peso(-r.itemExpenses)}</span>
            </div>
            <div>
              <span>Seller fees</span>
              <span>{peso(-r.fees)}</span>
            </div>
            <button type="button" onClick={() => nav.go({ name: 'expenses', month })}>
              <span>Other expenses ›</span>
              <span>{peso(-r.other)}</span>
            </button>
            <div className="net">
              <span>Net profit</span>
              <b className={r.net < 0 ? 'bad' : 'good'}>{peso(r.net)}</b>
            </div>
          </section>

          {r.saleRows.length === 0 ? (
            <p className="empty">No sales recorded this month.</p>
          ) : (
            <>
              <GroupTable title="By category" first="Category" groups={r.byCategory} report={r} />
              <GroupTable title="Where it sold" first="Sold on" groups={r.bySoldOn} report={r} />
              <p className="caption after-card">
                Profit in these tables is after item expenses and seller fees, before other expenses.
              </p>

              <h2 className="section">Sold items</h2>
              <p className="caption">Tap one to edit or delete it</p>
              <ul className="list">
                {r.saleRows.map((s) => (
                  <li key={s.id}>
                    <button type="button" onClick={() => nav.go({ name: 'saleForm', id: s.id })}>
                      <span className="main">
                        <span className="name">
                          {s.title} × {s.qty}
                        </span>
                        <span className="sub">
                          {formatDate(s.date)} · {s.category || NO_CATEGORY} · {s.soldOn}
                        </span>
                      </span>
                      <span className="side">
                        <span className="amount">
                          {peso(saleTotal(s))} <small>(sold)</small>
                        </span>
                        <Profit value={saleProfit(s)} />
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
          <button type="button" className="wide" onClick={() => nav.go({ name: 'months' })}>
            View all months ›
          </button>
        </>
      )}
    </>
  );
}

function GroupTable({
  title,
  first,
  groups,
  report,
}: {
  title: string;
  first: string;
  groups: Group[];
  report: MonthReport;
}) {
  return (
    <section className="card">
      <h2>{title}</h2>
      <table>
        <thead>
          <tr>
            <th scope="col">{first}</th>
            <th scope="col">Pcs</th>
            <th scope="col">Sales</th>
            <th scope="col">Profit</th>
          </tr>
        </thead>
        <tbody>
          {groups.map((g) => (
            <tr key={g.name}>
              <th scope="row">{g.name}</th>
              <td>{g.pcs}</td>
              <td>{peso(g.sales)}</td>
              <td>{peso(g.profit)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <th scope="row">Total</th>
            <td>{report.pcs}</td>
            <td>{peso(report.sales)}</td>
            <td>{peso(report.salesProfit)}</td>
          </tr>
        </tfoot>
      </table>
    </section>
  );
}
