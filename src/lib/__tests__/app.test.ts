import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { STARTER_CATEGORIES, db, settingKeys, type SoldOn } from '../../db';
import { backupReminder, buildBackup, importJSON, snoozeBackupReminder } from '../backup';
import { loadCategories } from '../categories';
import { cleanMoney, defaultMarkup, markupOf, peso, profitEach, suggestPrice, toNumber, totalExpense } from '../money';
import {
  deleteCategory,
  deleteDamage,
  deleteIdea,
  deleteProduct,
  deleteSale,
  saveCategory,
  saveDamage,
  saveExpense,
  saveIdea,
  saveProduct,
  saveSale,
  type ProductFields,
} from '../records';
import { allMonths, minimumPercent, monthReport } from '../reports';
import { matches, matchesProduct } from '../search';
import { compareText, sameText } from '../text';
import { addMonths } from '../time';

const noPhotos = { removeIds: [], add: [] };

const pen = (over: Partial<ProductFields> = {}): ProductFields => ({
  title: 'Engraved pen',
  categoryId: null,
  types: ['Engravable', 'Custom'],
  material: 'Metal',
  description: '',
  origPrice: 45,
  expenses: [
    { name: 'Box', amount: 15 },
    { name: 'Packaging', amount: 5 },
  ],
  sellPrice: 150,
  stock: 24,
  ...over,
});
const stockOf = async (id: number) => (await db.products.get(id))!.stock;
const sell = (productId: number, qty: number, date = '2026-12-28', price = 150, fees = 0, soldOn: SoldOn = 'Website') =>
  saveSale(undefined, { date, productId, qty, price, fees, soldOn });

beforeEach(async () => {
  await db.open();
  await Promise.all(db.tables.map((t) => t.clear()));
});

describe('money', () => {
  it('adds up total expense and profit per piece', () => {
    expect(totalExpense(pen())).toBe(65);
    expect(profitEach(pen())).toBe(85);
    expect(totalExpense({ origPrice: 0.1, expenses: [{ name: 'x', amount: 0.2 }] })).toBe(0.3);
  });

  it('suggests total expense + percent, rounded up to the next ₱5', () => {
    expect(suggestPrice(65, 100)).toEqual({ exact: 130, price: 130 });
    expect(suggestPrice(65, 150)).toEqual({ exact: 162.5, price: 165 });
    expect(suggestPrice(330, 100).price).toBe(660);
    expect(suggestPrice(65.01, 100).price).toBe(135);
    expect(suggestPrice(0, 150).price).toBe(0);
  });

  it('starts with 200% under ₱50, 150% up to ₱200, 100% above', () => {
    expect([20, 49.99, 50, 65, 200, 200.01, 330].map(defaultMarkup)).toEqual([200, 200, 150, 150, 150, 100, 100]);
  });

  it('tells what percent a typed price is', () => {
    expect(markupOf(150, 65)).toBe(131);
    expect(markupOf(50, 65)).toBe(-23);
    expect(markupOf(150, 0)).toBeNull();
  });

  it('cleans and formats amounts', () => {
    expect(cleanMoney('₱1,250.505')).toBe('1250.50');
    expect(cleanMoney('1.2.3')).toBe('1.23');
    expect(toNumber('')).toBe(0);
    expect(toNumber('.')).toBe(0);
    expect(peso(1080)).toBe('₱1,080');
    expect(peso(97.5)).toBe('₱97.50');
    expect(peso(-50)).toBe('−₱50');
  });
});

describe('sales and stock', () => {
  it('takes pcs from stock, and gives them back when edited or deleted', async () => {
    const id = await saveProduct(undefined, pen(), noPhotos);
    const sale = await sell(id, 4);
    expect(await stockOf(id)).toBe(20);

    await saveSale(sale, { date: '2026-12-28', productId: id, qty: 6, price: 150, fees: 0, soldOn: 'Store' });
    expect(await stockOf(id)).toBe(18);
    expect(await db.sales.count()).toBe(1);

    await deleteSale(sale);
    expect(await stockOf(id)).toBe(24);
  });

  it('made to order: selling more than the stock never goes below 0 or returns extra', async () => {
    const id = await saveProduct(undefined, pen({ stock: 3 }), noPhotos);
    const sale = await sell(id, 5);
    expect(await stockOf(id)).toBe(0);
    await deleteSale(sale);
    expect(await stockOf(id)).toBe(3);
  });

  it('moves stock between products when a sale is changed to another product', async () => {
    const a = await saveProduct(undefined, pen(), noPhotos);
    const b = await saveProduct(undefined, pen({ title: 'Mirror', origPrice: 60, stock: 8 }), noPhotos);
    const sale = await sell(a, 4);
    await saveSale(sale, { date: '2026-12-28', productId: b, qty: 2, price: 160, fees: 0, soldOn: 'Store' });
    expect([await stockOf(a), await stockOf(b)]).toEqual([24, 6]);
    expect(await db.sales.get(sale)).toMatchObject({ title: 'Mirror', unitCost: 80, stockTaken: 2 });
  });

  it('keeps past sales as they were when the product is edited or deleted', async () => {
    const id = await saveProduct(undefined, pen(), noPhotos);
    const sale = await sell(id, 4);
    await saveProduct(id, pen({ origPrice: 100, sellPrice: 300, stock: 20 }), noPhotos);
    expect((await monthReport('2026-12')).net).toBe(340);

    // Editing the pcs keeps the cost from when it was sold
    await saveSale(sale, { date: '2026-12-28', productId: id, qty: 2, price: 150, fees: 0, soldOn: 'Website' });
    expect((await monthReport('2026-12')).net).toBe(170);

    await deleteProduct(id);
    await saveSale(sale, { date: '2026-12-28', productId: id, qty: 3, price: 150, fees: 0, soldOn: 'Website' });
    expect(await db.sales.get(sale)).toMatchObject({ title: 'Engraved pen', qty: 3, stockTaken: 0 });
    await deleteSale(sale);
    expect(await db.sales.count()).toBe(0);
  });

  it('damaged pcs lower the stock and count as an expense, not a sale', async () => {
    const id = await saveProduct(undefined, pen(), noPhotos);
    const dmg = await saveDamage(undefined, { date: '2026-12-23', productId: id, qty: 2, lossEach: 45, reason: 'Wrong engraving' });
    expect(await stockOf(id)).toBe(22);
    expect(await monthReport('2026-12')).toMatchObject({ pcs: 0, sales: 0, other: 90, net: -90 });
    await saveDamage(dmg, { date: '2026-12-23', productId: id, qty: 1, lossEach: 45, reason: '' });
    expect(await stockOf(id)).toBe(23);
    await deleteDamage(dmg);
    expect(await stockOf(id)).toBe(24);
  });
});

describe('categories', () => {
  it('sorts A to Z, small first letters included', async () => {
    for (const name of ['Wall clocks', 'stickers', 'Pens']) await saveCategory(undefined, name);
    expect((await loadCategories()).map((c) => c.name)).toEqual(['Pens', 'stickers', 'Wall clocks']);
  });

  it('rejects empty and duplicate names', async () => {
    await saveCategory(undefined, 'Pens');
    await expect(saveCategory(undefined, ' pens ')).rejects.toThrow('already have');
    await expect(saveCategory(undefined, '  ')).rejects.toThrow('Type a category');
    await expect(saveCategory(undefined, 'No category')).rejects.toThrow();
  });

  it('renaming also renames it in past sales; deleting keeps products and past sales', async () => {
    const cat = await saveCategory(undefined, 'Pens');
    const id = await saveProduct(undefined, pen({ categoryId: cat }), noPhotos);
    await sell(id, 1);
    await saveCategory(cat, 'Ballpens');
    expect((await monthReport('2026-12')).byCategory.map((c) => c.name)).toEqual(['Ballpens']);
    await deleteCategory(cat);
    expect((await db.products.get(id))!.categoryId).toBeNull();
    expect((await monthReport('2026-12')).byCategory.map((c) => c.name)).toEqual(['Ballpens']);
  });
});

/** The same sample month as the approved mockup. */
async function mockupMonth() {
  const make = async (title: string, category: string, origPrice: number, expenses: number[], sellPrice: number) =>
    saveProduct(
      undefined,
      pen({
        title,
        categoryId: await saveCategory(undefined, category),
        origPrice,
        expenses: expenses.map((amount) => ({ name: 'x', amount })),
        sellPrice,
        stock: 50,
      }),
      noPhotos,
    );
  const p = await make('Engraved pen', 'Pens', 45, [15, 5], 150);
  const m = await make('Photo magnet', 'Ref magnets', 22, [5], 90);
  const k = await make('Wooden keychain', 'Keychains', 30, [8], 180);
  const b = await make('Wooden bookmark', 'Bookmarks', 15, [5], 60);
  const r = await make('Pocket mirror', 'Mirrors', 60, [12, 5], 160);
  await sell(p, 4, '2026-12-28', 150, 50, 'Website');
  await sell(m, 8, '2026-12-27', 90, 0, 'Facebook');
  await sell(k, 6, '2026-12-24', 180, 90, 'Website');
  await sell(p, 6, '2026-12-23', 150, 0, 'Website');
  await sell(b, 5, '2026-12-20', 60, 0, 'Store');
  await sell(r, 3, '2026-12-18', 160, 0, 'Store');
  await saveExpense(undefined, { date: '2026-12-22', name: 'Ink', amount: 450, notes: '' });
  await saveExpense(undefined, { date: '2026-12-15', name: 'Electricity', amount: 300, notes: '' });
  await saveExpense(undefined, { date: '2026-12-12', name: 'Test materials', amount: 120, notes: '' });
  await saveDamage(undefined, { date: '2026-12-23', productId: p, qty: 2, lossEach: 45, reason: '' });
}

describe('monthly report', () => {
  it('matches the numbers in the mockup', async () => {
    await mockupMonth();
    const r = await monthReport('2026-12');
    expect(r).toMatchObject({ pcs: 32, sales: 4080, itemExpenses: 1425, fees: 140, other: 960, allExpenses: 2525, net: 1555 });
    expect(r.salesProfit).toBe(2515);
    expect(r.byCategory).toEqual([
      { name: 'Pens', pcs: 10, sales: 1500, profit: 800 },
      { name: 'Keychains', pcs: 6, sales: 1080, profit: 762 },
      { name: 'Ref magnets', pcs: 8, sales: 720, profit: 504 },
      { name: 'Mirrors', pcs: 3, sales: 480, profit: 249 },
      { name: 'Bookmarks', pcs: 5, sales: 300, profit: 200 },
    ]);
    expect(r.bySoldOn).toEqual([
      { name: 'Website', pcs: 16, sales: 2580, profit: 1562 },
      { name: 'Facebook', pcs: 8, sales: 720, profit: 504 },
      { name: 'Store', pcs: 8, sales: 780, profit: 449 },
    ]);
    expect(r.saleRows.map((s) => s.date)).toEqual(['2026-12-28', '2026-12-27', '2026-12-24', '2026-12-23', '2026-12-20', '2026-12-18']);
  });

  it('minimum percent: 78% like the mockup, last 3 months only, without one-time buys', async () => {
    expect(await minimumPercent('2026-12')).toBeNull();
    await mockupMonth();
    expect(await minimumPercent('2026-12')).toMatchObject({ percent: 78, other: 960, fees: 140, itemExpenses: 1425 });
    await saveExpense(undefined, { date: '2026-12-29', name: 'A3 printer', amount: 20000, oneTime: true, notes: '' });
    expect((await minimumPercent('2026-12'))!.percent).toBe(78);
    expect((await monthReport('2026-12')).net).toBe(1555 - 20000);
    expect((await minimumPercent('2027-02'))!.percent).toBe(78);
    expect(await minimumPercent('2027-03')).toBeNull();
  });

  it('lists every month from the first record, including months with nothing', async () => {
    const id = await saveProduct(undefined, pen(), noPhotos);
    await sell(id, 1, '2026-10-31');
    await sell(id, 2, '2026-12-01');
    const { months, total } = await allMonths('2026-12');
    expect(months.map((m) => [m.month, m.pcs, m.net])).toEqual([
      ['2026-12', 2, 170],
      ['2026-11', 0, 0],
      ['2026-10', 1, 85],
    ]);
    expect(total).toEqual({ pcs: 3, sales: 450, net: 255 });
    expect((await monthReport('2026-11')).saleRows).toEqual([]);
    expect(addMonths('2026-12', 1)).toBe('2027-01');
  });
});

describe('backup', () => {
  it('restores everything, photos included', async () => {
    await mockupMonth();
    const [first] = await db.products.toArray();
    await db.photos.add({ productId: first.id!, blob: new Blob(['hello'], { type: 'image/jpeg' }), createdAt: 1 });
    await saveIdea(undefined, { title: 'Coasters', notes: '', categoryId: null }, noPhotos);
    // Node has no FileReader, so build the photo part by hand
    const photos = await db.photos.toArray();
    await db.photos.clear();
    const file = { ...(await buildBackup()), photos: photos.map(({ id, productId, createdAt }) => ({ id, productId, createdAt, dataUrl: 'data:image/jpeg;base64,aGVsbG8=' })) };

    await Promise.all(db.tables.map((t) => t.clear()));
    expect(await importJSON(JSON.stringify(file))).toEqual({ products: 5, sales: 6, ideas: 1 });
    expect((await db.ideas.toArray())[0].title).toBe('Coasters');
    expect((await monthReport('2026-12')).net).toBe(1555);
    expect(await db.photos.count()).toBe(1);
    expect((await db.settings.get(settingKeys.lastBackup))!.value).toBeGreaterThan(0);
  });

  it('refuses other files and leaves the records alone', async () => {
    await mockupMonth();
    await expect(importJSON('hello')).rejects.toThrow('not a backup');
    await expect(importJSON(JSON.stringify({ version: 6, people: [] }))).rejects.toThrow('not a Sulit');
    expect(await db.sales.count()).toBe(6);
  });

  it('reminds 30 days after the first record or last backup; Later waits a week', async () => {
    const day = 86_400_000;
    const now = Date.now();
    expect((await backupReminder(now + 90 * day)).due).toBe(false); // nothing to back up
    await saveProduct(undefined, pen(), noPhotos);
    expect((await backupReminder(now + 29 * day)).due).toBe(false);
    expect((await backupReminder(now + 31 * day)).due).toBe(true);
    await snoozeBackupReminder(now + 31 * day);
    expect((await backupReminder(now + 37 * day)).due).toBe(false);
    expect((await backupReminder(now + 39 * day)).due).toBe(true);
    await db.settings.put({ key: settingKeys.lastBackup, value: now + 39 * day });
    expect((await backupReminder(now + 60 * day)).due).toBe(false);
  });
});

describe('ideas', () => {
  const photo = new Blob(['x'], { type: 'image/jpeg' });

  it('becomes a product: the idea and its photos leave the ideas list in the same step', async () => {
    const other = await saveIdea(undefined, { title: 'Wallet', notes: '', categoryId: null }, { removeIds: [], add: [photo] });
    const idea = await saveIdea(undefined, { title: 'Coasters', notes: 'Set of 4', categoryId: null }, { removeIds: [], add: [photo] });
    const id = await saveProduct(undefined, pen({ title: 'Coasters' }), { removeIds: [], add: [photo] }, idea);
    expect((await db.ideas.toArray()).map((i) => i.id)).toEqual([other]);
    expect((await db.ideaPhotos.toArray()).map((p) => p.ideaId)).toEqual([other]);
    expect(await db.photos.where({ productId: id }).count()).toBe(1);
    await deleteIdea(other);
    expect(await db.ideaPhotos.count()).toBe(0);
  });

  it('never counts in reports, and stays when its category is deleted', async () => {
    const cat = await saveCategory(undefined, 'Pouches');
    const idea = await saveIdea(undefined, { title: 'Canvas pouch', notes: '', categoryId: cat }, noPhotos);
    await deleteCategory(cat);
    expect((await db.ideas.get(idea))!.categoryId).toBeNull();
    expect(await monthReport('2026-12')).toMatchObject({ pcs: 0, sales: 0, net: 0 });
  });
});

it('search looks in every field, words in any order', () => {
  const p = { ...pen({ material: 'Metal', description: 'Name on the barrel' }), createdAt: 0, updatedAt: 0 };
  for (const q of ['', '  ', 'pen', 'METAL pen', 'pens', 'barrel', 'custom', 'engrav']) expect(matchesProduct(q, p, 'Pens')).toBe(true);
  for (const q of ['wood', 'pen wood', 'handmade']) expect(matchesProduct(q, p, 'Pens')).toBe(false);
  expect(matches('10 cm', 'Coaster', '10 cm round')).toBe(true);
});

it('compares text without caring about capitals', () => {
  expect(['Wall clocks', 'stickers', 'Pens', 'bags'].sort(compareText)).toEqual(['bags', 'Pens', 'stickers', 'Wall clocks']);
  expect(sameText('Pens', ' pens ')).toBe(true);
  expect(sameText('Pens', 'Pen')).toBe(false);
});

it('starts with her own categories', () => {
  expect(STARTER_CATEGORIES).toEqual(['Bookmarks', 'Keychains', 'Mirrors', 'Pens']);
});
