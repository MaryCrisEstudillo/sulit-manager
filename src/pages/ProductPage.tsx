import { useMemo } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Row } from '../components/Fields';
import Header from '../components/Header';
import Missing from '../components/Missing';
import { PhotoGallery } from '../components/Photos';
import { TypePills } from '../components/ProductList';
import Stats from '../components/Stats';
import { NO_CATEGORY, db } from '../db';
import { askToDelete } from '../lib/dialog';
import { peso, profitEach, totalExpense } from '../lib/money';
import { deleteProduct } from '../lib/records';
import { totalsOf } from '../lib/reports';
import { countOf } from '../lib/text';
import { currentMonth, monthName, monthOf } from '../lib/time';
import type { Nav } from '../nav';

export default function ProductPage({ id, nav }: { id: number; nav: Nav }) {
  const month = currentMonth();
  const data = useLiveQuery(async () => {
    const product = await db.products.get(id);
    if (!product) return { product: null };
    const [category, photos, sales] = await Promise.all([
      product.categoryId ? db.categories.get(product.categoryId) : undefined,
      db.photos.where({ productId: id }).sortBy('createdAt'),
      db.sales.where({ productId: id }).toArray(),
    ]);
    return {
      product,
      category: category?.name ?? NO_CATEGORY,
      photos,
      sold: totalsOf(sales.filter((s) => monthOf(s.date) === month)),
    };
  }, [id, month]);
  const blobs = useMemo(() => (data?.photos ?? []).map((p) => p.blob), [data?.photos]);

  if (!data) return null;
  if (!data.product) {
    return <Missing text="This product was deleted." onBack={nav.back} />;
  }
  const p = data.product;
  const profit = profitEach(p);

  const onDelete = () =>
    askToDelete(
      `Delete ${p.title}? Its past sales stay in your reports. This can't be undone.`,
      () => deleteProduct(id),
      nav.back,
    );

  return (
    <>
      <Header back="Back" onBack={nav.back} />
      <h1 className="title">{p.title}</h1>
      <TypePills types={p.types} />
      <PhotoGallery blobs={blobs} />
      <Stats
        columns={3}
        items={[
          { label: 'Selling price', value: peso(p.sellPrice) },
          { label: 'Profit', value: peso(profit), profit },
          { label: 'Available pcs', value: String(p.stock) },
        ]}
      />

      <section className="card lines">
        <h2>Expenses per piece</h2>
        <div>
          <span>Original price</span>
          <span>{peso(p.origPrice)}</span>
        </div>
        {p.expenses.map((e, i) => (
          <div key={i}>
            <span>{e.name}</span>
            <span>{peso(e.amount)}</span>
          </div>
        ))}
        <div className="total">
          <span>Total expense</span>
          <span>{peso(totalExpense(p))}</span>
        </div>
      </section>

      <dl className="details">
        <Row label="Category">{data.category}</Row>
        <Row label="Material">{p.material}</Row>
        <Row label="Description">{p.description}</Row>
        <Row label={`Sold in ${monthName(month)}`}>
          {data.sold.pcs > 0 && `${countOf(data.sold.pcs, 'pc')}, ${peso(data.sold.sales)} sales`}
        </Row>
      </dl>
      <p className="meta">Last updated {new Date(p.updatedAt).toLocaleString()}</p>

      <div className="two">
        <button type="button" className="plain" onClick={() => nav.go({ name: 'saleForm', productId: id })}>
          + Record a sale
        </button>
        <button type="button" className="plain brown-text" onClick={() => nav.go({ name: 'damageForm', productId: id })}>
          − Damaged pcs
        </button>
        <button type="button" className="primary" onClick={() => nav.go({ name: 'productForm', id })}>
          Edit
        </button>
        <button type="button" className="danger" onClick={onDelete}>
          Delete
        </button>
      </div>
    </>
  );
}
