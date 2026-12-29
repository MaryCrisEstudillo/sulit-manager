import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Choices, MoneyInput, Stepper, Summary } from '../components/Fields';
import Header from '../components/Header';
import { NO_CATEGORY, SOLD_ON, db, type Category, type Product, type Sale, type SoldOn } from '../db';
import { ask, tell } from '../lib/dialog';
import { peso, toInput, toNumber, totalExpense } from '../lib/money';
import { deleteSale, saveSale } from '../lib/records';
import { saleCost, saleProfit, saleTotal } from '../lib/reports';
import { todayISO } from '../lib/time';
import type { Nav } from '../nav';

const NONE = 'none';

interface Loaded {
  sale?: Sale;
  products: Product[];
  categories: Category[];
  lastSoldOn: SoldOn;
}

export default function SaleFormPage({ id, productId, nav }: { id?: number; productId?: number; nav: Nav }) {
  const data = useLiveQuery(async (): Promise<Loaded> => {
    const [sale, products, categories, last] = await Promise.all([
      id ? db.sales.get(id) : undefined,
      db.products.toArray(),
      db.categories.orderBy('name').toArray(),
      db.sales.orderBy('id').last(),
    ]);
    products.sort((a, b) => a.title.localeCompare(b.title));
    return { sale, products, categories, lastSoldOn: last?.soldOn ?? 'Store' };
  }, [id]);
  if (!data) return null;

  if (id ? !data.sale : data.products.length === 0) {
    return (
      <>
        <Header title={id ? 'Edit sale' : 'Record a sale'} back="Back" onBack={nav.back} />
        <p className="empty">{id ? 'This sale was deleted.' : 'Add a product first, then record its sales here.'}</p>
        {!id && (
          <button type="button" className="primary block" onClick={() => nav.replace({ name: 'productForm' })}>
            + Add a product
          </button>
        )}
      </>
    );
  }
  return <SaleForm id={id} startWith={productId} nav={nav} {...data} />;
}

function SaleForm({
  id,
  startWith,
  nav,
  sale,
  products,
  categories,
  lastSoldOn,
}: Loaded & { id?: number; startWith?: number; nav: Nav }) {
  const start = products.find((p) => p.id === (sale?.productId ?? startWith));
  const [date, setDate] = useState(sale?.date ?? todayISO());
  const [category, setCategory] = useState(start ? categoryKey(start) : '');
  const [productId, setProductId] = useState(sale?.productId ?? start?.id);
  const [qty, setQty] = useState(String(sale?.qty ?? 1));
  const [price, setPrice] = useState(toInput(sale?.price ?? start?.sellPrice ?? 0));
  const [soldOn, setSoldOn] = useState<SoldOn>(sale?.soldOn ?? lastSoldOn);
  const [fees, setFees] = useState(toInput(sale?.fees ?? 0));
  const [saving, setSaving] = useState(false);

  const inCategory = (key: string) => products.filter((p) => !key || categoryKey(p) === key);
  const product = products.find((p) => p.id === productId);
  const sameAsSaved = sale !== undefined && sale.productId === productId;
  const pcs = Number(qty) || 0;
  const amounts = {
    qty: pcs,
    price: toNumber(price),
    fees: toNumber(fees),
    // An edited sale keeps the cost from when it was sold
    unitCost: sameAsSaved ? sale.unitCost : product ? totalExpense(product) : 0,
  };
  const profit = saleProfit(amounts);

  function pickProduct(next: Product | undefined) {
    setProductId(next?.id);
    setPrice(toInput(next?.sellPrice ?? 0));
  }

  function pickCategory(key: string) {
    setCategory(key);
    const choices = inCategory(key);
    if (choices.some((p) => p.id === productId)) return;
    pickProduct(choices.length === 1 ? choices[0] : undefined);
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!productId || pcs < 1 || !date || saving) return;
    setSaving(true);
    try {
      await saveSale(id, { date, productId, qty: pcs, price: amounts.price, fees: amounts.fees, soldOn });
      nav.back();
    } catch (err) {
      void tell('Could not save: ' + (err as Error).message);
      setSaving(false);
    }
  }

  async function onDelete() {
    if (!sale) return;
    if (!(await ask(`Delete this sale of ${sale.title} × ${sale.qty}? The pcs go back to your available stock.`))) return;
    await deleteSale(sale.id!);
    nav.back();
  }

  return (
    <>
      <Header title={id ? 'Edit sale' : 'Record a sale'} back="Cancel" onBack={nav.back} />
      <form className="form" onSubmit={onSubmit}>
        <label>
          Date sold
          <input type="date" value={date} max={todayISO()} onChange={(e) => setDate(e.target.value)} required />
        </label>

        <label>
          Category
          <select value={category} onChange={(e) => pickCategory(e.target.value)}>
            <option value="">All categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
            {products.some((p) => !p.categoryId) && <option value={NONE}>{NO_CATEGORY}</option>}
          </select>
        </label>

        <label>
          Product *
          <select
            value={productId ?? ''}
            onChange={(e) => pickProduct(products.find((p) => p.id === Number(e.target.value)))}
            required
          >
            <option value="" disabled>
              {inCategory(category).length ? 'Choose a product' : 'No products in this category'}
            </option>
            {sameAsSaved && !product && <option value={sale.productId}>{sale.title} (deleted)</option>}
            {inCategory(category).map((p) => (
              <option key={p.id} value={p.id}>
                {p.title}
              </option>
            ))}
          </select>
        </label>

        <div className="field">
          <Stepper label="Pcs sold" value={qty} onChange={setQty} min={1} />
          {product && <StockNote available={product.stock + (sameAsSaved ? sale.stockTaken : 0)} pcs={pcs} />}
        </div>

        <label>
          Price each (₱)
          <MoneyInput value={price} onChange={setPrice} />
          <small>Filled in from the product. Change it if you gave a discount.</small>
        </label>

        <div className="field">
          <span>Sold on</span>
          <Choices label="Sold on" options={SOLD_ON} isOn={(o) => o === soldOn} onPick={setSoldOn} />
        </div>

        <label>
          Seller fees (₱)
          <MoneyInput value={fees} onChange={setFees} />
          <small>Shipping you paid for, or payment fees. Leave blank if none.</small>
        </label>

        <Summary
          lines={[
            { label: 'Sales', value: peso(saleTotal(amounts)) },
            { label: 'Item expenses', value: peso(saleCost(amounts)) },
            { label: 'Seller fees', value: peso(amounts.fees) },
          ]}
          total={{ label: 'Profit', value: peso(profit), good: profit >= 0 }}
        />

        <button className="primary block" type="submit" disabled={saving || !productId || pcs < 1}>
          {saving ? 'Saving…' : id ? 'Save changes' : 'Save sale'}
        </button>
        {id && (
          <div className="field">
            <button type="button" className="danger block" onClick={onDelete}>
              Delete sale
            </button>
            <small>Deleting puts these pcs back in your available stock.</small>
          </div>
        )}
      </form>
    </>
  );
}

const categoryKey = (p: Product) => (p.categoryId ? String(p.categoryId) : NONE);

function StockNote({ available, pcs }: { available: number; pcs: number }) {
  if (pcs > available) {
    return <small className="warn">Only {available} available. You can still save this for made-to-order.</small>;
  }
  return (
    <small>
      {available} available, {available - pcs} left after this sale
    </small>
  );
}
