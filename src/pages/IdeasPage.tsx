import { useLiveQuery } from 'dexie-react-hooks';
import ProductsHeader from '../components/ProductsHeader';
import SearchBox from '../components/SearchBox';
import { db } from '../db';
import { matches } from '../lib/search';
import { formatDate, isoFromTs } from '../lib/time';
import { useRemembered } from '../lib/useRemembered';
import type { Nav } from '../nav';

export default function IdeasPage({ nav }: { nav: Nav }) {
  const [query, setQuery] = useRemembered('ideas.query', '');
  const data = useLiveQuery(async () => {
    const [ideas, categories] = await Promise.all([db.ideas.orderBy('createdAt').reverse().toArray(), db.categories.toArray()]);
    return { ideas, names: new Map(categories.map((c) => [c.id!, c.name])) };
  }, []);
  if (!data) return null;

  const categoryOf = (id: number | null) => data.names.get(id ?? 0) ?? '';
  const shown = data.ideas.filter((i) => matches(query, i.title, i.notes, categoryOf(i.categoryId)));

  return (
    <>
      <ProductsHeader active="ideas" nav={nav} />
      {data.ideas.length === 0 ? (
        <p className="empty">No ideas yet. Tap “+ Add idea” to save one before you forget it.</p>
      ) : (
        <>
          <SearchBox label="Search ideas" value={query} onChange={setQuery} />
          {shown.length === 0 ? (
            <p className="empty">No match.</p>
          ) : (
            <>
              <p className="caption">Newest first. Tap one to edit it or make it a product.</p>
              <ul className="list">
                {shown.map((i) => (
                  <li key={i.id}>
                    <button type="button" onClick={() => nav.go({ name: 'ideaForm', id: i.id })}>
                      <span className="main">
                        <span className="name">{i.title}</span>
                        {i.notes && <span className="notes">{i.notes}</span>}
                        <span className="sub">
                          {categoryOf(i.categoryId) && `${categoryOf(i.categoryId)} · `}Added {formatDate(isoFromTs(i.createdAt))}
                        </span>
                      </span>
                      <span className="chevron" aria-hidden="true">
                        ›
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
        </>
      )}
    </>
  );
}
