import { useLiveQuery } from 'dexie-react-hooks';
import CategoryNameForm from '../components/CategoryNameForm';
import ListItem from '../components/ListItem';
import { NO_CATEGORY, db, type Product } from '../db';
import { loadCategories, totalStock } from '../lib/categories';
import { saveCategory } from '../lib/records';
import { countOf } from '../lib/text';
import type { Nav } from '../nav';

export default function CategoriesPage({ nav }: { nav: Nav }) {
  const data = useLiveQuery(async () => {
    const [categories, products] = await Promise.all([loadCategories(), db.products.toArray()]);
    return { categories, products };
  }, []);
  if (!data) return null;
  const { categories, products } = data;
  const loose = products.filter((p) => !p.categoryId);

  return (
    <>
      <header className="bar">
        <h1>Categories</h1>
      </header>
      <CategoryNameForm
        label="New category name"
        button="+ Add"
        placeholder="New category, e.g. Stickers"
        onSave={(name) => saveCategory(undefined, name)}
      />
      {categories.length === 0 ? (
        <p className="empty">No categories yet. Add one above.</p>
      ) : (
        <>
          <ul className="list">
            {categories.map((c) => (
              <ListItem key={c.id} name={c.name} onClick={() => nav.go({ name: 'category', id: c.id! })}>
                <span className="sub">{describe(products.filter((p) => p.categoryId === c.id))}</span>
              </ListItem>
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
  const pcs = totalStock(products);
  return `${countOf(products.length, 'product')} · ${pcs === 0 ? 'out of stock' : `${countOf(pcs, 'pc')} available`}`;
}
