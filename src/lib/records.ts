/*
 * Creating, editing and deleting records. Everything that touches stock runs in one
 * transaction, so the available pcs can never go out of step with the sales list.
 */
import {
  NO_CATEGORY,
  db,
  type Damage,
  type Expense,
  type Idea,
  type Product,
  type Sale,
} from '../db';
import { totalExpense } from './money';

export type ProductFields = Omit<Product, 'id' | 'createdAt' | 'updatedAt'>;
export type IdeaFields = Omit<Idea, 'id' | 'createdAt'>;
export type ExpenseFields = Omit<Expense, 'id' | 'createdAt'>;
export type SaleFields = Pick<Sale, 'date' | 'productId' | 'qty' | 'price' | 'fees' | 'soldOn'>;
export type DamageFields = Pick<Damage, 'date' | 'productId' | 'qty' | 'lossEach' | 'reason'>;

export interface PhotoChanges {
  removeIds: number[];
  add: Blob[];
}

/* ---------- categories ---------- */

const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** Create (id undefined) or rename a category. Returns its id. Throws if the name is empty or taken. */
export function saveCategory(id: number | undefined, input: string) {
  const name = input.trim();
  return db.transaction('rw', [db.categories, db.sales, db.damages], async () => {
    if (!name) throw new Error('Type a category name.');
    if (sameName(name, NO_CATEGORY)) throw new Error('Please use another name.');
    const all = await db.categories.toArray();
    if (all.some((c) => c.id !== id && sameName(c.name, name))) throw new Error(`You already have “${name}”.`);
    if (!id) return db.categories.add({ name, createdAt: Date.now() });

    const old = all.find((c) => c.id === id);
    if (old && old.name !== name) {
      await db.categories.update(id, { name });
      // Past sales follow the new name, so the reports don't show the same category twice
      await db.sales.where({ category: old.name }).modify({ category: name });
      await db.damages.where({ category: old.name }).modify({ category: name });
    }
    return id;
  });
}

/** Delete a category. Its products and ideas stay (under "No category") and past sales keep the name. */
export function deleteCategory(id: number) {
  return db.transaction('rw', [db.categories, db.products, db.ideas], async () => {
    await db.products.where({ categoryId: id }).modify({ categoryId: null });
    await db.ideas.where({ categoryId: id }).modify({ categoryId: null });
    await db.categories.delete(id);
  });
}

/* ---------- products ---------- */

/**
 * Create (id undefined) or update a product and its photos. Returns the product's id.
 * With `fromIdea`, that idea is removed in the same step, now that it's a product.
 */
export function saveProduct(id: number | undefined, fields: ProductFields, photos: PhotoChanges, fromIdea?: number) {
  return db.transaction('rw', [db.products, db.photos, db.ideas, db.ideaPhotos], async () => {
    const now = Date.now();
    let productId = id;
    if (productId) {
      await db.products.update(productId, { ...fields, updatedAt: now });
    } else {
      productId = await db.products.add({ ...fields, createdAt: now, updatedAt: now });
    }
    if (photos.removeIds.length) await db.photos.bulkDelete(photos.removeIds);
    if (photos.add.length) {
      await db.photos.bulkAdd(photos.add.map((blob, i) => ({ productId, blob, createdAt: now + i })));
    }
    if (fromIdea) await deleteIdea(fromIdea);
    return productId;
  });
}

/** Delete a product and its photos. Its past sales stay in the reports. */
export function deleteProduct(id: number) {
  return db.transaction('rw', [db.products, db.photos], async () => {
    await db.photos.where({ productId: id }).delete();
    await db.products.delete(id);
  });
}

/* ---------- ideas ---------- */

/** Create (id undefined) or update an idea and its photos. Returns the idea's id. */
export function saveIdea(id: number | undefined, fields: IdeaFields, photos: PhotoChanges) {
  return db.transaction('rw', [db.ideas, db.ideaPhotos], async () => {
    const now = Date.now();
    let ideaId = id;
    if (ideaId) await db.ideas.update(ideaId, fields);
    else ideaId = await db.ideas.add({ ...fields, createdAt: now });
    if (photos.removeIds.length) await db.ideaPhotos.bulkDelete(photos.removeIds);
    if (photos.add.length) {
      await db.ideaPhotos.bulkAdd(photos.add.map((blob, i) => ({ ideaId, blob, createdAt: now + i })));
    }
    return ideaId;
  });
}

export function deleteIdea(id: number) {
  return db.transaction('rw', [db.ideas, db.ideaPhotos], async () => {
    await db.ideaPhotos.where({ ideaId: id }).delete();
    await db.ideas.delete(id);
  });
}

/* ---------- stock (call inside a transaction that includes db.products) ---------- */

async function returnStock(productId: number, pcs: number) {
  if (pcs > 0) await db.products.where({ id: productId }).modify((p) => void (p.stock += pcs));
}

/** Take up to `pcs` from stock. Returns how many were there to take (fewer when made to order). */
async function takeStock(product: Product | undefined, pcs: number) {
  if (!product) return 0;
  const taken = Math.min(product.stock, pcs);
  if (taken > 0) await db.products.update(product.id!, { stock: product.stock - taken });
  return taken;
}

async function categoryName(id: number | null) {
  return id ? ((await db.categories.get(id))?.name ?? '') : '';
}

/* ---------- sales ---------- */

/** Record (id undefined) or edit a sale, and move the stock to match. */
export function saveSale(id: number | undefined, fields: SaleFields) {
  return db.transaction('rw', [db.sales, db.products, db.categories], async () => {
    const old = id ? await db.sales.get(id) : undefined;
    if (old) await returnStock(old.productId, old.stockTaken);

    const product = await db.products.get(fields.productId);
    const sameProduct = old?.productId === fields.productId;
    if (!product && !sameProduct) throw new Error('Pick a product.');
    const stockTaken = await takeStock(product, fields.qty);

    // Same product: keep the cost it had when it was sold. Another product: copy that one's.
    const copied = sameProduct
      ? { title: old!.title, category: old!.category, unitCost: old!.unitCost }
      : {
          title: product!.title,
          category: await categoryName(product!.categoryId),
          unitCost: totalExpense(product!),
        };
    const row = { ...fields, ...copied, stockTaken };
    if (old) {
      await db.sales.update(id!, row);
      return id!;
    }
    return db.sales.add({ ...row, createdAt: Date.now() });
  });
}

/** Delete a sale and put its pcs back in stock. */
export function deleteSale(id: number) {
  return db.transaction('rw', [db.sales, db.products], async () => {
    const sale = await db.sales.get(id);
    if (!sale) return;
    await returnStock(sale.productId, sale.stockTaken);
    await db.sales.delete(id);
  });
}

/* ---------- damaged pcs ---------- */

/** Record (id undefined) or edit damaged pcs, and move the stock to match. */
export function saveDamage(id: number | undefined, fields: DamageFields) {
  return db.transaction('rw', [db.damages, db.products, db.categories], async () => {
    const old = id ? await db.damages.get(id) : undefined;
    if (old) await returnStock(old.productId, old.stockTaken);

    const product = await db.products.get(fields.productId);
    if (!product && !old) throw new Error('This product was deleted.');
    const stockTaken = await takeStock(product, fields.qty);
    if (old) {
      await db.damages.update(id!, { ...fields, stockTaken });
      return id!;
    }
    return db.damages.add({
      ...fields,
      title: product!.title,
      category: await categoryName(product!.categoryId),
      stockTaken,
      createdAt: Date.now(),
    });
  });
}

/** Delete a damaged record and put its pcs back in stock. */
export function deleteDamage(id: number) {
  return db.transaction('rw', [db.damages, db.products], async () => {
    const damage = await db.damages.get(id);
    if (!damage) return;
    await returnStock(damage.productId, damage.stockTaken);
    await db.damages.delete(id);
  });
}

/* ---------- other expenses ---------- */

export async function saveExpense(id: number | undefined, fields: ExpenseFields) {
  if (!id) return db.expenses.add({ ...fields, createdAt: Date.now() });
  await db.expenses.update(id, fields);
  return id;
}
