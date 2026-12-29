import { NO_CATEGORY, type Category } from '../db';
import { UNCATEGORIZED } from '../lib/categories';

/** The <option>s of a category dropdown. */
export default function CategoryOptions({
  categories,
  uncategorized = false,
}: {
  categories: Category[];
  /** Add "No category", for when some products have none */
  uncategorized?: boolean;
}) {
  return (
    <>
      {categories.map((c) => (
        <option key={c.id} value={c.id}>
          {c.name}
        </option>
      ))}
      {uncategorized && <option value={UNCATEGORIZED}>{NO_CATEGORY}</option>}
    </>
  );
}
