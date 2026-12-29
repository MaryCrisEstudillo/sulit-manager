import { LOW_STOCK, NO_CATEGORY, type Product } from '../db';
import { nameIn } from '../lib/categories';
import { peso, profitEach } from '../lib/money';
import { countOf } from '../lib/text';
import type { Nav } from '../nav';
import ListItem from './ListItem';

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
        <ListItem
          key={p.id}
          name={p.title}
          side={
            <span className="side">
              <span className="amount">
                {peso(p.sellPrice)} <small>(srp)</small>
              </span>
              {categoryNames && <Profit value={profitEach(p)} />}
              <Stock pcs={p.stock} />
            </span>
          }
          onClick={() => nav.go({ name: 'product', id: p.id! })}
        >
          {categoryNames && <span className="sub">{nameIn(categoryNames, p.categoryId) || NO_CATEGORY}</span>}
          <TypePills types={p.types} />
        </ListItem>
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
  if (pcs <= LOW_STOCK) return <span className="stock low">{countOf(pcs, 'pc')} left</span>;
  return <span className="stock">{countOf(pcs, 'pc')}</span>;
}
