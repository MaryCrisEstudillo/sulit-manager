import { useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import CategoryOptions from '../components/CategoryOptions';
import { Choices, MoneyInput, SaveButton, Stepper, Summary } from '../components/Fields';
import Header from '../components/Header';
import Missing from '../components/Missing';
import { PhotosField } from '../components/Photos';
import { PRODUCT_TYPES, db, type Category, type Idea, type IdeaPhoto, type Photo, type Product, type ProductType } from '../db';
import { loadCategories } from '../lib/categories';
import { MARKUPS, defaultMarkup, markupOf, peso, suggestPrice, toInput, toNumber, totalExpense } from '../lib/money';
import { copiedItems, photoChanges, savedItems } from '../lib/photos';
import { saveCategory, saveProduct } from '../lib/records';
import { minimumPercent } from '../lib/reports';
import { cleanDigits, sameText } from '../lib/text';
import { currentMonth } from '../lib/time';
import { useSaving } from '../lib/useSaving';
import type { Nav } from '../nav';

const NEW = 'new';

interface Loaded {
  product?: Product;
  photos: Photo[];
  categories: Category[];
  minPercent: number | null;
  /** Set when the form was opened with "Make it a product" */
  idea?: Idea;
  ideaPhotos: IdeaPhoto[];
}

export default function ProductFormPage({
  id,
  categoryId,
  ideaId,
  nav,
}: {
  id?: number;
  categoryId?: number;
  ideaId?: number;
  nav: Nav;
}) {
  const data = useLiveQuery(async (): Promise<Loaded> => {
    const [product, photos, categories, min, idea, ideaPhotos] = await Promise.all([
      id ? db.products.get(id) : undefined,
      id ? db.photos.where({ productId: id }).sortBy('createdAt') : [],
      loadCategories(),
      minimumPercent(currentMonth()),
      ideaId ? db.ideas.get(ideaId) : undefined,
      ideaId ? db.ideaPhotos.where({ ideaId }).sortBy('createdAt') : [],
    ]);
    return { product, photos, categories, minPercent: min?.percent ?? null, idea, ideaPhotos };
  }, [id, ideaId]);
  if (!data) return null;
  if (id && !data.product) {
    return <Missing text="This product was deleted." onBack={nav.back} />;
  }
  return <ProductForm id={id} categoryId={categoryId} nav={nav} {...data} />;
}

function ProductForm({
  id,
  categoryId,
  nav,
  product,
  photos: savedPhotos,
  categories,
  minPercent,
  idea,
  ideaPhotos,
}: Loaded & { id?: number; categoryId?: number; nav: Nav }) {
  const rowKey = useRef(product ? product.expenses.length : 2);
  const [title, setTitle] = useState(product?.title ?? idea?.title ?? '');
  const [category, setCategory] = useState(String(product ? (product.categoryId ?? '') : (idea?.categoryId ?? categoryId ?? '')));
  const [newCategory, setNewCategory] = useState('');
  const [types, setTypes] = useState<ProductType[]>(product?.types ?? []);
  const [material, setMaterial] = useState(product?.material ?? '');
  const [description, setDescription] = useState(product?.description ?? idea?.notes ?? '');
  const [orig, setOrig] = useState(toInput(product?.origPrice ?? 0));
  const [rows, setRows] = useState(() => {
    if (!product) return ['Box', 'Packaging'].map((name, key) => ({ key, name, amount: '' }));
    return product.expenses.map((e, key) => ({ key, name: e.name, amount: toInput(e.amount) }));
  });
  /** null = still using the percent picked for the item's cost */
  const [markup, setMarkup] = useState<string | null>(product?.markup === undefined ? null : String(product.markup));
  const [sell, setSell] = useState(toInput(product?.sellPrice ?? 0));
  const [stock, setStock] = useState(String(product?.stock ?? 0));
  const [photos, setPhotos] = useState(() => [...savedItems(savedPhotos), ...copiedItems(ideaPhotos)]);
  const [saving, save] = useSaving();

  const expenses = rows
    .map((r) => ({ name: r.name.trim() || 'Other', amount: toNumber(r.amount) }))
    .filter((e) => e.amount > 0);
  const total = totalExpense({ origPrice: toNumber(orig), expenses });
  const sellPrice = toNumber(sell);
  const profit = sellPrice - total;

  const setRow = (key: number, change: { name?: string; amount?: string }) =>
    setRows(rows.map((r) => (r.key === key ? { ...r, ...change } : r)));

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    void save(async () => {
      let chosen: number | null = Number(category) || null;
      if (category === NEW && newCategory.trim()) {
        const same = categories.find((c) => sameText(c.name, newCategory));
        chosen = same?.id ?? (await saveCategory(undefined, newCategory));
      }
      const savedId = await saveProduct(
        id,
        {
          title: title.trim(),
          categoryId: chosen,
          types: PRODUCT_TYPES.filter((t) => types.includes(t)),
          material: material.trim(),
          description: description.trim(),
          origPrice: toNumber(orig),
          expenses,
          sellPrice,
          markup: markup ? Number(markup) : undefined,
          stock: Number(stock) || 0,
        },
        photoChanges(savedPhotos, photos),
        idea?.id,
      );
      if (id) nav.back();
      else nav.replace({ name: 'product', id: savedId });
    });
  }

  return (
    <>
      <Header title={id ? 'Edit product' : 'New product'} back="Cancel" onBack={nav.back} />
      <form className="form" onSubmit={onSubmit}>
        {idea && <p className="from-idea">From your idea. It leaves your ideas list once you create the product.</p>}
        <label>
          Title *
          <input value={title} onChange={(e) => setTitle(e.target.value)} required />
        </label>

        <label>
          Category
          <select value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="">Choose a category</option>
            <CategoryOptions categories={categories} />
            <option value={NEW}>+ New category…</option>
          </select>
        </label>
        {category === NEW && (
          <label>
            New category name
            <input value={newCategory} onChange={(e) => setNewCategory(e.target.value)} required autoFocus />
          </label>
        )}

        <div className="field">
          <span>
            Type <small>(pick all that apply)</small>
          </span>
          <Choices
            label="Type"
            options={PRODUCT_TYPES}
            isOn={(t) => types.includes(t)}
            onPick={(t) => setTypes(types.includes(t) ? types.filter((x) => x !== t) : [...types, t])}
          />
        </div>

        <label>
          Material
          <input value={material} onChange={(e) => setMaterial(e.target.value)} placeholder="e.g. Metal, wood, acrylic" />
        </label>

        <label>
          Description
          <textarea
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Size, colors, what can be engraved"
          />
        </label>

        <label>
          Original price (₱)
          <MoneyInput value={orig} onChange={setOrig} />
          <small>What you paid, per piece</small>
        </label>

        <div className="field">
          <span>
            Materials expenses <small>(per piece)</small>
          </span>
          {rows.map((r) => (
            <div className="expense-row" key={r.key}>
              <input
                aria-label="Expense name"
                placeholder="e.g. Ribbon"
                value={r.name}
                onChange={(e) => setRow(r.key, { name: e.target.value })}
              />
              <MoneyInput aria-label={`${r.name || 'Expense'} amount`} value={r.amount} onChange={(amount) => setRow(r.key, { amount })} />
              <button type="button" aria-label={`Remove ${r.name || 'expense'}`} onClick={() => setRows(rows.filter((x) => x.key !== r.key))}>
                ×
              </button>
            </div>
          ))}
          <button
            type="button"
            className="dashed"
            onClick={() => setRows([...rows, { key: rowKey.current++, name: '', amount: '' }])}
          >
            + Add expense
          </button>
        </div>

        <PriceHelper
          total={total}
          markup={markup}
          onMarkup={setMarkup}
          minPercent={minPercent}
          sellPrice={sellPrice}
          onUse={(price) => setSell(String(price))}
        />

        <label>
          Selling price (₱)
          <MoneyInput value={sell} onChange={setSell} />
          <small>{sellNote(sellPrice, total)}</small>
        </label>

        <Summary
          lines={[{ label: 'Total expense', value: peso(total), note: 'Original price + materials' }]}
          total={{ label: 'Profit per piece', value: peso(profit), good: profit >= 0 }}
        />

        <Stepper label="Available pcs" value={stock} onChange={setStock} min={0} />

        <PhotosField items={photos} onChange={setPhotos} />

        <SaveButton saving={saving} editing={Boolean(id)} create="Create product" />
      </form>
    </>
  );
}

function sellNote(price: number, total: number) {
  const percent = markupOf(price, total);
  if (percent === null || price === 0) return 'Per piece. You can type your own price.';
  return percent < 0 ? 'Per piece. This is below your total expense.' : `Per piece. This is total expense + ${percent}%.`;
}

/** Suggested selling price = total expense + a percent. */
function PriceHelper({
  total,
  markup,
  onMarkup,
  minPercent,
  sellPrice,
  onUse,
}: {
  total: number;
  markup: string | null;
  onMarkup: (percent: string) => void;
  minPercent: number | null;
  sellPrice: number;
  onUse: (price: number) => void;
}) {
  const shown = markup ?? String(defaultMarkup(total));
  const percent = Number(shown);
  const { exact, price } = suggestPrice(total, percent);
  const ready = total > 0 && shown !== '';
  const tooLow = minPercent !== null && percent < minPercent;

  return (
    <section className="helper">
      <h2>Suggested selling price</h2>
      <p className="ask">How much to add to your total expense</p>
      <div className="percents">
        {MARKUPS.map((m) => (
          <button key={m} type="button" aria-pressed={ready && percent === m} onClick={() => onMarkup(String(m))}>
            +{m}%
          </button>
        ))}
        <span className="percent-input">
          <input
            type="text"
            inputMode="numeric"
            autoComplete="off"
            aria-label="Percent to add"
            value={total > 0 || markup !== null ? shown : ''}
            onChange={(e) => onMarkup(cleanDigits(e.target.value, 4))}
          />
          <span aria-hidden="true">%</span>
        </span>
      </div>
      {ready ? (
        <>
          <div className="suggested" aria-live="polite">
            <b>{peso(price)}</b>
            <button type="button" className="primary" onClick={() => onUse(price)} disabled={sellPrice === price}>
              {sellPrice === price ? '✓ Used' : 'Use this price'}
            </button>
          </div>
          <p>
            {peso(total)} + {percent}% ({peso(exact - total)}) = {peso(exact)}
            {price !== exact && ', rounded up to the next ₱5'}
          </p>
          {minPercent !== null && (
            <p className={tooLow ? 'guide bad' : 'guide'}>
              {tooLow
                ? `Too low. You need at least ${minPercent}% to cover electricity, ink, fees and other costs.`
                : `${minPercent}% covers electricity, ink, fees and other costs. Anything above that is your real profit.`}
            </p>
          )}
        </>
      ) : (
        <p>{total > 0 ? 'Type a percent to see a price.' : 'Enter the original price or a materials expense first.'}</p>
      )}
    </section>
  );
}
