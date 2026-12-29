import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { NO_CATEGORY, db, type Product } from '../db';
import { saveCategory } from '../lib/records';
import type { Nav } from '../nav';

export default function CategoriesPage({ nav }: { nav: Nav }) {
  const [draft, setDraft] = useState('');
  const [error, setError] = useState('');
  const data = useLiveQuery(async () => {
    const [categories, products] = await Promise.all([db.categories.toArray(), db.products.toArray()]);
    return { categories: categories.sort((a, b) => a.name.localeCompare(b.name)), products };
  }, []);
  if (!data) return null;
  const { categories, products } = data;
  const loose = products.filter((p) => !p.categoryId);

  async function onAdd(e: React.FormEvent) {
    e.preventDefault();
    try {
      await saveCategory(undefined, draft);
      setDraft('');
      setError('');
    } catch (err) {
      setError((err as Error).message);
    }
  }

  return (
    <>
      <header className="bar">
        <h1>Categories</h1>
      </header>
      <form className="add-row" onSubmit={onAdd}>
        <input
          aria-label="New category name"
          placeholder="New category, e.g. Stickers"
          value={draft}
          onChange={(e) => {
            setDraft(e.target.value);
            setError('');
          }}
        />
        <button type="submit" className="primary">
          + Add
        </button>
      </form>
      {error && <p className="error">{error}</p>}
      {categories.length === 0 ? (
        <p className="empty">No categories yet. Add one above.</p>
      ) : (
        <>
          <ul className="list">
            {categories.map((c) => (
              <li key={c.id}>
                <button type="button" onClick={() => nav.go({ name: 'category', id: c.id! })}>
                  <span className="main">
                    <span className="name">{c.name}</span>
                    <span className="sub">{describe(products.filter((p) => p.categoryId === c.id))}</span>
                  </span>
                  <span className="chevron" aria-hidden="true">
                    ›
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <p className="caption after">Tap a category to view, rename or delete it.</p>
        </>
      )}
      {loose.length > 0 && (
        <p className="caption after">
          {NO_CATEGORY}: {describe(loose)}. Edit a product to give it one.
        </p>
      )}
    </>
  );
}

function describe(products: Product[]) {
  if (products.length === 0) return 'No products yet';
  const pcs = products.reduce((t, p) => t + p.stock, 0);
  const count = `${products.length} ${products.length === 1 ? 'product' : 'products'}`;
  return `${count} · ${pcs === 0 ? 'out of stock' : `${pcs} ${pcs === 1 ? 'pc' : 'pcs'} available`}`;
}
