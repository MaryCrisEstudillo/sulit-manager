import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import CategoryNameForm from '../components/CategoryNameForm';
import Header from '../components/Header';
import Missing from '../components/Missing';
import ProductList from '../components/ProductList';
import Stats from '../components/Stats';
import { db } from '../db';
import { totalStock } from '../lib/categories';
import { askToDelete } from '../lib/dialog';
import { peso } from '../lib/money';
import { deleteCategory, saveCategory } from '../lib/records';
import { monthReport } from '../lib/reports';
import { byTitle, countOf } from '../lib/text';
import { currentMonth, monthShort } from '../lib/time';
import type { Nav } from '../nav';

export default function CategoryPage({ id, nav }: { id: number; nav: Nav }) {
  const month = currentMonth();
  const [renaming, setRenaming] = useState(false);
  const data = useLiveQuery(async () => {
    const category = await db.categories.get(id);
    const [products, report] = await Promise.all([db.products.where({ categoryId: id }).toArray(), monthReport(month)]);
    products.sort(byTitle);
    return { category, products, sold: report.byCategory.find((g) => g.name === category?.name) };
  }, [id, month]);

  if (!data) return null;
  if (!data.category) {
    return <Missing text="This category was deleted." onBack={nav.back} />;
  }
  const { category, products, sold } = data;

  const onDelete = () => {
    const n = products.length;
    const moved = n ? ` Its ${countOf(n, 'product')} ${n === 1 ? 'moves' : 'move'} to “No category”.` : '';
    return askToDelete(
      `Delete ${category.name}?${moved} Past sales stay in your reports.`,
      () => deleteCategory(id),
      nav.back,
    );
  };

  return (
    <>
      <Header back="Categories" onBack={nav.back} />
      {renaming ? (
        <CategoryNameForm
          label="Category name"
          button="Save"
          initial={category.name}
          autoFocus
          onSave={async (name) => {
            await saveCategory(id, name);
            setRenaming(false);
          }}
        />
      ) : (
        <h1 className="title">{category.name}</h1>
      )}
      <Stats
        columns={3}
        items={[
          { label: 'Available', value: String(totalStock(products)) },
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
        <button type="button" className="primary" onClick={() => setRenaming(!renaming)}>
          {renaming ? 'Cancel rename' : 'Rename'}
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
