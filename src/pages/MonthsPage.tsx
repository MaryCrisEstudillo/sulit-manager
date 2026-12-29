import { useLiveQuery } from 'dexie-react-hooks';
import Header from '../components/Header';
import Stats from '../components/Stats';
import { peso } from '../lib/money';
import { allMonths } from '../lib/reports';
import { currentMonth, monthName, monthShort } from '../lib/time';
import type { Nav } from '../nav';

/** Every month's sales and net profit, newest first, with the overall total on top. */
export default function MonthsPage({ nav }: { nav: Nav }) {
  const current = currentMonth();
  const data = useLiveQuery(() => allMonths(current), [current]);
  if (!data) return null;
  const { months, total } = data;
  const label = (m: string) => `${monthShort(m)} ${m.slice(0, 4)}`;

  return (
    <>
      <Header title="All months" back="Sales" onBack={nav.back} />
      <section className="card">
        <div className="card-head">
          <h2>Overall total</h2>
          <span className="muted">
            {months.length > 1 ? `${label(months.at(-1)!.month)} – ${label(months[0].month)}` : label(months[0].month)}
          </span>
        </div>
        <Stats
          columns={3}
          items={[
            { label: 'Sales', value: peso(total.sales) },
            { label: 'Net profit', value: peso(total.net), profit: total.net },
            { label: 'Sold', value: `${total.pcs} ${total.pcs === 1 ? 'pc' : 'pcs'}` },
          ]}
        />
      </section>
      <section className="card">
        <table>
          <thead>
            <tr>
              <th scope="col">Month</th>
              <th scope="col">Pcs</th>
              <th scope="col">Sales</th>
              <th scope="col">Net profit</th>
            </tr>
          </thead>
          <tbody>
            {months.map((m) => (
              <tr key={m.month}>
                <th scope="row">
                  <button type="button" className="link" onClick={() => nav.go({ name: 'sales', month: m.month })}>
                    {monthName(m.month, true)}
                  </button>
                </th>
                <td>{m.pcs}</td>
                <td>{peso(m.sales)}</td>
                <td className={m.net < 0 ? 'bad' : undefined}>{peso(m.net)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <p className="caption">Tap a month to see its sold items.</p>
    </>
  );
}
