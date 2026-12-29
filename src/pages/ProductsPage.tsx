import { useLiveQuery } from 'dexie-react-hooks';
import CategoryOptions from '../components/CategoryOptions';
import ProductList from '../components/ProductList';
import ProductsHeader from '../components/ProductsHeader';
import SearchBox from '../components/SearchBox';
import { PRODUCT_TYPES, db, type ProductType } from '../db';
import { categoryKey, categoryNames, loadCategories, nameIn, UNCATEGORIZED } from '../lib/categories';
import { matchesProduct } from '../lib/search';
import { byTitle, countOf } from '../lib/text';
import { useRemembered } from '../lib/useRemembered';
import type { Nav } from '../nav';

const TABS = ['All', ...PRODUCT_TYPES] as const;

export default function ProductsPage({ nav }: { nav: Nav }) {
  const [query, setQuery] = useRemembered('products.query', '');
  const [picked, setCategory] = useRemembered('products.category', '');
  const [type, setType] = useRemembered<'All' | ProductType>('products.type', 'All');
  const data = useLiveQuery(async () => {
    const [products, categories] = await Promise.all([db.products.toArray(), loadCategories()]);
    return { products: products.sort(byTitle), categories };
  }, []);
  if (!data) return null;

  const { products, categories } = data;
  const names = categoryNames(categories);
  const hasUncategorized = products.some((p) => !p.categoryId);
  // A category deleted since it was picked falls back to all
  const category = (picked === UNCATEGORIZED && hasUncategorized) || names.has(Number(picked)) ? picked : '';
  const shown = products.filter(
    (p) =>
      matchesProduct(query, p, nameIn(names, p.categoryId)) &&
      (!category || categoryKey(p) === category) &&
      (type === 'All' || p.types.includes(type)),
  );
  const filtered = category !== '' || type !== 'All';

  return (
    <>
      <ProductsHeader active="products" nav={nav} />
      <SearchBox label="Search products" value={query} onChange={setQuery} />
      <select className="filter" aria-label="Category" value={category} onChange={(e) => setCategory(e.target.value)}>
        <option value="">All categories</option>
        <CategoryOptions categories={categories} uncategorized={hasUncategorized} />
      </select>
      <div className="segmented types" role="group" aria-label="Type">
        {TABS.map((t) => (
          <button key={t} type="button" aria-pressed={type === t} onClick={() => setType(t)}>
            {t}
          </button>
        ))}
      </div>
      {products.length === 0 ? (
        <p className="empty">No products yet. Tap “+ Add”.</p>
      ) : shown.length === 0 ? (
        <p className="empty">No match.{filtered && ' Check the category and type you picked.'}</p>
      ) : (
        <>
          <p className="caption">{countOf(shown.length, 'product')}</p>
          <ProductList products={shown} categoryNames={names} nav={nav} />
        </>
      )}
    </>
  );
}
