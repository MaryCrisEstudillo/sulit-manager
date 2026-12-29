import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { MoneyInput, Stepper, Summary } from '../components/Fields';
import Header from '../components/Header';
import { NO_CATEGORY, db, type Damage, type Product } from '../db';
import { ask, tell } from '../lib/dialog';
import { peso, toInput, toNumber } from '../lib/money';
import { deleteDamage, saveDamage } from '../lib/records';
import { damageLoss } from '../lib/reports';
import { todayISO } from '../lib/time';
import type { Nav } from '../nav';

export default function DamageFormPage({ id, productId, nav }: { id?: number; productId?: number; nav: Nav }) {
  const data = useLiveQuery(async () => {
    const damage = id ? await db.damages.get(id) : undefined;
    const product = await db.products.get(damage?.productId ?? productId ?? 0);
    const category = product?.categoryId ? await db.categories.get(product.categoryId) : undefined;
    return { damage, product, category: damage?.category || category?.name || NO_CATEGORY };
  }, [id, productId]);
  if (!data) return null;
  if (id ? !data.damage : !data.product) {
    return (
      <>
        <Header title="Damaged pcs" back="Back" onBack={nav.back} />
        <p className="empty">This was deleted.</p>
      </>
    );
  }
  return <DamageForm id={id} nav={nav} {...data} />;
}

function DamageForm({
  id,
  damage,
  product,
  category,
  nav,
}: {
  id?: number;
  damage?: Damage;
  product?: Product;
  category: string;
  nav: Nav;
}) {
  const [date, setDate] = useState(damage?.date ?? todayISO());
  const [qty, setQty] = useState(String(damage?.qty ?? 1));
  const [each, setEach] = useState(toInput(damage?.lossEach ?? product?.origPrice ?? 0));
  const [reason, setReason] = useState(damage?.reason ?? '');
  const [saving, setSaving] = useState(false);
  const pcs = Number(qty) || 0;
  const available = (product?.stock ?? 0) + (damage?.stockTaken ?? 0);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (pcs < 1 || !date || saving) return;
    setSaving(true);
    try {
      const target = (damage?.productId ?? product?.id)!;
      await saveDamage(id, { date, productId: target, qty: pcs, lossEach: toNumber(each), reason: reason.trim() });
      nav.back();
    } catch (err) {
      void tell('Could not save: ' + (err as Error).message);
      setSaving(false);
    }
  }

  async function onDelete() {
    if (!(await ask('Delete this record? The pcs go back to your available stock.'))) return;
    await deleteDamage(id!);
    nav.back();
  }

  return (
    <>
      <Header title={id ? 'Edit damaged pcs' : 'Damaged pcs'} back="Cancel" onBack={nav.back} />
      <form className="form" onSubmit={onSubmit}>
        <div className="card">
          <h2>{damage?.title ?? product?.title}</h2>
          <span className="muted">{category}</span>
        </div>
        <label>
          Date
          <input type="date" value={date} max={todayISO()} onChange={(e) => setDate(e.target.value)} required />
        </label>
        <Stepper label="Pcs damaged" value={qty} onChange={setQty} min={1} />
        <label>
          Loss per piece (₱)
          <MoneyInput value={each} onChange={setEach} />
          <small>Original price only. Add more if the box or packaging was used too.</small>
        </label>
        <label>
          Reason
          <input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Optional, e.g. Wrong engraving" />
        </label>
        <Summary
          lines={product ? [{ label: 'Left in stock', value: `${Math.max(0, available - pcs)} pcs` }] : []}
          total={{ label: 'Total loss', value: peso(damageLoss({ qty: pcs, lossEach: toNumber(each) })), good: false }}
        />
        <div className="field">
          <button className="primary block" type="submit" disabled={saving || pcs < 1}>
            {saving ? 'Saving…' : id ? 'Save changes' : 'Save'}
          </button>
          {id && (
            <button type="button" className="danger block" onClick={onDelete}>
              Delete
            </button>
          )}
          <small>
            {id ? 'Deleting puts these pcs back in your available stock.' : 'Counts in Other expenses, not as a sale.'}
          </small>
        </div>
      </form>
    </>
  );
}
