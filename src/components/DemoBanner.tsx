import { STARTER_CATEGORIES, db, type ProductType, type SoldOn } from '../db';
import { ask } from '../lib/dialog';
import { saveCategory, saveDamage, saveExpense, saveIdea, saveProduct, saveSale } from '../lib/records';
import { isoFromTs } from '../lib/time';

/** Shown only in the test version (vite build --mode demo). */
export default function DemoBanner() {
  return (
    <section className="demo">
      <b>Test version.</b> Try everything here, but don't enter your real records yet.
      <div>
        <button type="button" className="link" onClick={() => void replaceAll('Load the samples? This replaces what you entered.', true)}>
          Load samples
        </button>
        <button type="button" className="link" onClick={() => void replaceAll('Clear everything in this test version?', false)}>
          Clear all
        </button>
      </div>
    </section>
  );
}

const SAMPLES: [string, string, ProductType[], string, number, [string, number][], number, number][] = [
  ['Engraved pen', 'Pens', ['Engravable', 'Custom'], 'Metal', 45, [['Box', 15], ['Packaging', 5]], 150, 36],
  ['Wooden keychain', 'Keychains', ['Engravable'], 'Wood', 30, [['Packaging', 8]], 180, 18],
  ['Pocket mirror', 'Mirrors', ['Engravable', 'Custom'], 'Metal', 60, [['Box', 12], ['Packaging', 5]], 160, 11],
  ['Wooden bookmark', 'Bookmarks', ['Engravable', 'Handmade'], 'Wood', 15, [['Packaging', 5]], 60, 8],
  ['Photo magnet', 'Ref magnets', ['Handmade', 'Custom'], 'Photo paper, magnet sheet', 22, [['Packaging', 5]], 90, 23],
  ['Wall clock', 'Wall clocks', ['Handmade'], 'Wood', 280, [['Box', 35], ['Packaging', 15]], 650, 0],
];
const SALES: [number, number, number, number, number, SoldOn][] = [
  [11, 2, 3, 160, 0, 'Store'],
  [9, 3, 5, 60, 0, 'Store'],
  [6, 0, 6, 150, 0, 'Website'],
  [5, 1, 6, 180, 90, 'Website'],
  [2, 4, 8, 90, 0, 'Facebook'],
  [1, 0, 4, 150, 50, 'Website'],
];

const IDEAS: [number, string, string][] = [
  [14, 'Engraved wallet', 'Check the price of plain leather wallets first.'],
  [8, 'Photo calendar', 'A5 size, high gloss paper, laminated.'],
  [3, 'Canvas pouch with name', 'Small size for makeup. Try 2 canvas colors.'],
  [1, 'Wooden coaster set', 'Set of 4, 10 cm round. Name or initials in the center.'],
];

async function replaceAll(question: string, samples: boolean) {
  if (!(await ask(question, samples ? 'Load' : 'Clear'))) return;
  await Promise.all(db.tables.map((t) => t.clear()));
  for (const name of STARTER_CATEGORIES) await saveCategory(undefined, name);
  if (!samples) return;

  const daysAgo = (n: number) => isoFromTs(Date.now() - n * 86_400_000);
  const ids: number[] = [];
  for (const [title, category, types, material, origPrice, expenses, sellPrice, stock] of SAMPLES) {
    const existing = await db.categories.where({ name: category }).first();
    ids.push(
      await saveProduct(
        undefined,
        {
          title,
          categoryId: existing?.id ?? (await saveCategory(undefined, category)),
          types,
          material,
          description: '',
          origPrice,
          expenses: expenses.map(([name, amount]) => ({ name, amount })),
          sellPrice,
          stock,
        },
        { removeIds: [], add: [] },
      ),
    );
  }
  for (const [ago, item, qty, price, fees, soldOn] of SALES) {
    await saveSale(undefined, { date: daysAgo(ago), productId: ids[item], qty, price, fees, soldOn });
  }
  await saveExpense(undefined, { date: daysAgo(17), name: 'Test materials', amount: 120, notes: '' });
  await saveExpense(undefined, { date: daysAgo(14), name: 'Electricity', amount: 300, notes: '' });
  await saveExpense(undefined, { date: daysAgo(7), name: 'Ink', amount: 450, notes: '' });
  await saveDamage(undefined, { date: daysAgo(6), productId: ids[0], qty: 2, lossEach: 45, reason: 'Wrong engraving' });
  for (const [ago, title, notes] of IDEAS) {
    const id = await saveIdea(undefined, { title, notes, categoryId: null }, { removeIds: [], add: [] });
    await db.ideas.update(id, { createdAt: Date.now() - ago * 86_400_000 });
  }
}
