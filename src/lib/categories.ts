import { db, type Category, type Product } from '../db';
import { compareText } from './text';

/** All categories from A to Z. Capital or small first letter makes no difference. */
export const loadCategories = async () =>
  (await db.categories.toArray()).sort((a, b) => compareText(a.name, b.name));

/** Value of the "No category" choice in category dropdowns. */
export const UNCATEGORIZED = 'none';

/** The dropdown value a product belongs to. */
export const categoryKey = (p: Product) => (p.categoryId ? String(p.categoryId) : UNCATEGORIZED);

/** id → name, to look up a product's category */
export const categoryNames = (categories: Category[]) => new Map(categories.map((c) => [c.id!, c.name]));

/** Name of the category with this id, or '' if there is none */
export const nameIn = (names: Map<number, string>, id: number | null) => names.get(id ?? 0) ?? '';

/** Available pcs of all these products together */
export const totalStock = (products: Product[]) => products.reduce((sum, p) => sum + p.stock, 0);
