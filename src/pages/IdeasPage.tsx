import { useLiveQuery } from 'dexie-react-hooks';
import ListItem from '../components/ListItem';
import ProductsHeader from '../components/ProductsHeader';
import SearchBox from '../components/SearchBox';
import { db } from '../db';
import { categoryNames, nameIn } from '../lib/categories';
import { matches } from '../lib/search';
import { formatDate, isoFromTs } from '../lib/time';
import { useRemembered } from '../lib/useRemembered';
import type { Nav } from '../nav';

export default function IdeasPage({ nav }: { nav: Nav }) {
  const [query, setQuery] = useRemembered('ideas.query', '');
  const data = useLiveQuery(async () => {
    const [ideas, categories] = await Promise.all([db.ideas.orderBy('createdAt').reverse().toArray(), db.categories.toArray()]);
    return { ideas, names: categoryNames(categories) };
  }, []);
  if (!data) return null;

  const categoryOf = (id: number | null) => nameIn(data.names, id);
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
                  <ListItem key={i.id} name={i.title} onClick={() => nav.go({ name: 'ideaForm', id: i.id })}>
                    {i.notes && <span className="notes">{i.notes}</span>}
                    <span className="sub">
                      {categoryOf(i.categoryId) && `${categoryOf(i.categoryId)} · `}Added {formatDate(isoFromTs(i.createdAt))}
                    </span>
                  </ListItem>
                ))}
              </ul>
            </>
          )}
        </>
      )}
    </>
  );
}
