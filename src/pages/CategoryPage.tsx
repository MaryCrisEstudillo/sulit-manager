import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import Header from '../components/Header';
import ProductList from '../components/ProductList';
import Stats from '../components/Stats';
import { db } from '../db';
import { ask } from '../lib/dialog';
import { peso } from '../lib/money';
import { deleteCategory, saveCategory } from '../lib/records';
import { monthReport } from '../lib/reports';
import { currentMonth, monthShort } from '../lib/time';
import type { Nav } from '../nav';

export default function CategoryPage({ id, nav }: { id: number; nav: Nav }) {
  const month = currentMonth();
  const [draft, setDraft] = useState<string | null>(null); // null = not renaming
  const [error, setError] = useState('');
  const data = useLiveQuery(async () => {
    const category = await db.categories.get(id);
    const [products, report] = await Promise.all([db.products.where({ categoryId: id }).sortBy('title'), monthReport(month)]);
    return { category, products, sold: report.byCategory.find((g) => g.name === category?.name) };
  }, [id, month]);

  if (!data) return null;
  if (!data.category) {
    return (
      <>
        <Header back="Back" onBack={nav.back} />
        <p className="empty">This category was deleted.</p>
      </>
    );
  }
  const { category, products, sold } = data;

  async function onRename(e: React.FormEvent) {
    e.preventDefault();
    try {
      await saveCategory(id, draft ?? '');
      setDraft(null);
      setError('');
    } catch (err) {
      setError((err as Error).message);
    }
  }

  async function onDelete() {
    const moved = products.length ? ` Its ${products.length} product(s) move to “No category”.` : '';
    if (!(await ask(`Delete ${category!.name}?${moved} Past sales stay in your reports.`))) return;
    await deleteCategory(id);
    nav.back();
  }

  return (
    <>
      <Header back="Categories" onBack={nav.back} />
      {draft === null ? (
        <h1 className="title">{category.name}</h1>
      ) : (
        <form className="add-row" onSubmit={onRename}>
          <input aria-label="Category name" value={draft} onChange={(e) => setDraft(e.target.value)} autoFocus />
          <button type="submit" className="primary">
            Save
          </button>
        </form>
      )}
      {error && <p className="error">{error}</p>}
      <Stats
        columns={3}
        items={[
          { label: 'Available', value: String(products.reduce((t, p) => t + p.stock, 0)) },
          { label: `Sold in ${monthShort(month)}`, value: String(sold?.pcs ?? 0) },
          { label: `Profit in ${monthShort(month)}`, value: peso(sold?.profit ?? 0), profit: sold?.profit ?? 0 },
        ]}
      />
      <h2 className="section">Products</h2>
      {products.length > 0 && <ProductList products={products} nav={nav} />}
      <button type="button" className="wide" onClick={() => nav.go({ name: 'productForm', categoryId: id })}>
        + Add a product here
      </button>
      <div className="two spaced">
        <button
          type="button"
          className="primary"
          onClick={() => {
            setDraft(draft === null ? category.name : null);
            setError('');
          }}
        >
          {draft === null ? 'Rename' : 'Cancel rename'}
        </button>
        <button type="button" className="danger" onClick={onDelete}>
          Delete
        </button>
      </div>
      <p className="caption after">
        Deleting a category keeps its products. They move to “No category”, and past sales stay in your reports.
      </p>
    </>
  );
}
