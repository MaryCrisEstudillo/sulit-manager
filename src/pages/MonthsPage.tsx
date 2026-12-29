import { useLiveQuery } from 'dexie-react-hooks';
import Header from '../components/Header';
import SalesTable from '../components/SalesTable';
import Stats from '../components/Stats';
import { peso } from '../lib/money';
import { allMonths } from '../lib/reports';
import { countOf } from '../lib/text';
import { currentMonth, monthLabel, monthName } from '../lib/time';
import type { Nav } from '../nav';

/** Every month's sales and net profit, newest first, with the overall total on top. */
export default function MonthsPage({ nav }: { nav: Nav }) {
  const current = currentMonth();
  const data = useLiveQuery(() => allMonths(current), [current]);
  if (!data) return null;
  const { months, total } = data;

  return (
    <>
      <Header title="All months" back="Sales" onBack={nav.back} />
      <section className="card">
        <div className="card-head">
          <h2>Overall total</h2>
          <span className="muted">
            {months.length > 1 ? `${monthLabel(months.at(-1)!.month)} – ${monthLabel(months[0].month)}` : monthLabel(months[0].month)}
          </span>
        </div>
        <Stats
          columns={3}
          items={[
            { label: 'Sales', value: peso(total.sales) },
            { label: 'Net profit', value: peso(total.net), profit: total.net },
            { label: 'Sold', value: countOf(total.pcs, 'pc') },
          ]}
        />
      </section>
      <section className="card">
        <SalesTable
          first="Month"
          last="Net profit"
          rows={months.map((m) => ({
            key: m.month,
            name: (
              <button type="button" className="link" onClick={() => nav.go({ name: 'sales', month: m.month })}>
                {monthName(m.month, true)}
              </button>
            ),
            pcs: m.pcs,
            sales: m.sales,
            profit: m.net,
          }))}
        />
      </section>
      <p className="caption">Tap a month to see its sold items.</p>
    </>
  );
}
