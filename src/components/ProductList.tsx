import { LOW_STOCK, type Product } from '../db';
import { peso, profitEach } from '../lib/money';
import type { Nav } from '../nav';

export default function ProductList({
  products,
  categoryNames,
  nav,
}: {
  products: Product[];
  /** Give this to show each product's category and profit (the full Products page). */
  categoryNames?: Map<number, string>;
  nav: Nav;
}) {
  return (
    <ul className="list">
      {products.map((p) => (
        <li key={p.id}>
          <button type="button" onClick={() => nav.go({ name: 'product', id: p.id! })}>
            <span className="main">
              <span className="name">{p.title}</span>
              {categoryNames && <span className="sub">{categoryNames.get(p.categoryId ?? 0) ?? 'No category'}</span>}
              <TypePills types={p.types} />
            </span>
            <span className="side">
              <span className="amount">
                {peso(p.sellPrice)} <small>(srp)</small>
              </span>
              {categoryNames && <Profit value={profitEach(p)} />}
              <Stock pcs={p.stock} />
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}

export function TypePills({ types }: { types: Product['types'] }) {
  if (types.length === 0) return null;
  return (
    <span className="pills">
      {types.map((t) => (
        <span key={t} className={`pill ${t.toLowerCase()}`}>
          {t}
        </span>
      ))}
    </span>
  );
}

/** "+₱340 (profit)" in green, or "−₱20 (loss)" in red. */
export function Profit({ value }: { value: number }) {
  return value < 0 ? (
    <span className="profit bad">{peso(value)} (loss)</span>
  ) : (
    <span className="profit good">+{peso(value)} (profit)</span>
  );
}

function Stock({ pcs }: { pcs: number }) {
  if (pcs === 0) return <span className="stock low">Out of stock</span>;
  return pcs <= LOW_STOCK ? (
    <span className="stock low">
      {pcs} {pcs === 1 ? 'pc' : 'pcs'} left
    </span>
  ) : (
    <span className="stock">{pcs} pcs</span>
  );
}
