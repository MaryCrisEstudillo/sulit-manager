import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db';
import type { Nav } from '../nav';

/** Title, add button and the My products / Ideas switch. */
export default function ProductsHeader({ active, nav }: { active: 'products' | 'ideas'; nav: Nav }) {
  const counts = useLiveQuery(async () => ({ products: await db.products.count(), ideas: await db.ideas.count() }), []);
  const ideas = active === 'ideas';
  const count = (n?: number) => (n ? ` (${n})` : '');

  return (
    <>
      <header className="bar">
        <h1>Products</h1>
        <button type="button" className="primary" onClick={() => nav.go({ name: ideas ? 'ideaForm' : 'productForm' })}>
          {ideas ? '+ Add idea' : '+ Add'}
        </button>
      </header>
      <div className="segmented halves" role="group" aria-label="Show">
        <button type="button" aria-pressed={!ideas} onClick={() => ideas && nav.replace({ name: 'products' })}>
          My products{count(counts?.products)}
        </button>
        <button type="button" aria-pressed={ideas} onClick={() => !ideas && nav.replace({ name: 'ideas' })}>
          Ideas{count(counts?.ideas)}
        </button>
      </div>
    </>
  );
}
