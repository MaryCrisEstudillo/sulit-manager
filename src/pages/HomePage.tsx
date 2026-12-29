import { useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import DemoBanner from '../components/DemoBanner';
import InstallBanner from '../components/InstallBanner';
import ProductList from '../components/ProductList';
import SearchBox from '../components/SearchBox';
import Stats from '../components/Stats';
import { db } from '../db';
import { backupReminder, exportJSON, importJSON, snoozeBackupReminder } from '../lib/backup';
import { ask, tell } from '../lib/dialog';
import { peso } from '../lib/money';
import { monthReport } from '../lib/reports';
import { matchesProduct } from '../lib/search';
import { addMonths, currentMonth, formatDate, isoFromTs, monthName, monthShort, todayISO } from '../lib/time';
import { useRemembered } from '../lib/useRemembered';
import type { Nav } from '../nav';

const PREVIEW_COUNT = 5;

async function onExport() {
  if (import.meta.env.MODE === 'demo') return void tell('Backup works in the installed app. It is turned off in this test version.');
  try {
    await exportJSON();
  } catch (err) {
    void tell('Export failed: ' + (err as Error).message);
  }
}

export default function HomePage({ nav }: { nav: Nav }) {
  const [query, setQuery] = useRemembered('home.query', '');
  const data = useLiveQuery(async () => {
    const [products, categories, ideas] = await Promise.all([
      db.products.orderBy('updatedAt').reverse().toArray(),
      db.categories.toArray(),
      db.ideas.count(),
    ]);
    return { products, names: new Map(categories.map((c) => [c.id!, c.name])), ideas };
  }, []);
  if (!data) return null;

  const { products, names, ideas } = data;
  const searching = query.trim() !== '';
  const shown = searching
    ? products.filter((p) => matchesProduct(query, p, names.get(p.categoryId ?? 0) ?? ''))
    : products.slice(0, PREVIEW_COUNT);

  return (
    <>
      {import.meta.env.MODE === 'demo' ? <DemoBanner /> : <InstallBanner />}
      <header className="bar">
        <h1>Sulit Crafts</h1>
        <span className="muted">{formatDate(todayISO(), true)}</span>
      </header>
      <BackupReminder />
      <MonthCard nav={nav} />

      <header className="bar">
        <h1>Products</h1>
        <button type="button" className="primary" onClick={() => nav.go({ name: 'productForm' })}>
          + Add
        </button>
      </header>
      {products.length === 0 ? (
        <p className="empty">No products yet. Tap “+ Add”.</p>
      ) : (
        <>
          <SearchBox label="Search products" value={query} onChange={setQuery} />
          <p className="caption">
            {searching ? `${shown.length} ${shown.length === 1 ? 'product' : 'products'} found` : 'Recently updated'}
          </p>
          <ProductList products={shown} nav={nav} />
          <button type="button" className="wide" onClick={() => nav.go({ name: 'products' })}>
            Show all products ({products.length}) ›
          </button>
        </>
      )}
      <button type="button" className="wide brown-text" onClick={() => nav.go({ name: 'ideas' })}>
        Product ideas{ideas > 0 && ` (${ideas})`} ›
      </button>
      <BackupButtons />
    </>
  );
}

function MonthCard({ nav }: { nav: Nav }) {
  const current = currentMonth();
  const past = Array.from({ length: 11 }, (_, i) => addMonths(current, -1 - i));
  const [picked, setMonth] = useState(current);
  // If the app stays open into a new month, go back to the current one
  const month = picked === current || past.includes(picked) ? picked : current;
  const isCurrent = month === current;
  const r = useLiveQuery(() => monthReport(month), [month]);
  if (!r) return null;

  return (
    <section className="card">
      <div className="card-head">
        <h2>{monthName(month)} sales</h2>
        <div className="month-switch">
          <select
            className={isCurrent ? undefined : 'on'}
            aria-label="Past months"
            value={isCurrent ? '' : month}
            onChange={(e) => setMonth(e.target.value)}
          >
            <option value="" disabled>
              Past
            </option>
            {past.map((m) => (
              <option key={m} value={m}>
                {monthShort(m)} {m.slice(0, 4)}
              </option>
            ))}
          </select>
          <button type="button" className={isCurrent ? 'on' : undefined} onClick={() => setMonth(current)}>
            {monthShort(current)}
          </button>
        </div>
      </div>
      <Stats
        items={[
          { label: 'Sales', value: peso(r.sales) },
          { label: 'Net profit', value: peso(r.net), profit: r.net },
          { label: 'Expenses', value: peso(r.allExpenses) },
          { label: 'Sold', value: `${r.pcs} ${r.pcs === 1 ? 'pc' : 'pcs'}` },
        ]}
      />
      <div className="two">
        <button type="button" className="primary" onClick={() => nav.go({ name: 'saleForm' })}>
          + Record a sale
        </button>
        <button type="button" className="soft" onClick={() => nav.go({ name: 'expenseForm' })}>
          + Add expense
        </button>
      </div>
      <button type="button" className="link center" onClick={() => nav.go({ name: 'sales', month })}>
        View all sales ›
      </button>
    </section>
  );
}

function BackupReminder() {
  const r = useLiveQuery(() => backupReminder(), []);
  if (!r?.due) return null;
  return (
    <section className="reminder">
      <h2>Time to back up your records</h2>
      <p>
        {r.lastBackup ? `Last backup was ${formatDate(isoFromTs(r.lastBackup), true)}.` : 'You have no backup yet.'} Your
        data is only on this phone.
      </p>
      <button type="button" className="brown" onClick={onExport}>
        Export backup
      </button>
      <button type="button" className="link" onClick={() => void snoozeBackupReminder()}>
        Later
      </button>
    </section>
  );
}

function BackupButtons() {
  const fileRef = useRef<HTMLInputElement>(null);

  async function onImport(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!(await ask('Importing will replace everything in the app now. Continue?', 'Replace'))) return;
    try {
      const n = await importJSON(await file.text());
      void tell(`Restored ${n.products} product(s), ${n.sales} sale(s) and ${n.ideas} idea(s).`);
    } catch (err) {
      void tell('Import failed: ' + (err as Error).message);
    }
  }

  return (
    <footer className="backup">
      <button type="button" onClick={onExport}>
        Export backup
      </button>
      <button type="button" onClick={() => fileRef.current?.click()}>
        Import backup
      </button>
      <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={onImport} />
    </footer>
  );
}
