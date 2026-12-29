import type { ReactNode } from 'react';
import { peso } from '../lib/money';

interface Row {
  key: string;
  name: ReactNode;
  pcs: number;
  sales: number;
  profit: number;
}

/** Pcs, sales and profit per category, place or month. */
export default function SalesTable({
  first,
  last,
  rows,
  total,
}: {
  first: string;
  last: string;
  rows: Row[];
  total?: Omit<Row, 'key' | 'name'>;
}) {
  return (
    <table>
      <thead>
        <tr>
          <th scope="col">{first}</th>
          <th scope="col">Pcs</th>
          <th scope="col">Sales</th>
          <th scope="col">{last}</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.key}>
            <th scope="row">{r.name}</th>
            <Amounts {...r} />
          </tr>
        ))}
      </tbody>
      {total && (
        <tfoot>
          <tr>
            <th scope="row">Total</th>
            <Amounts {...total} />
          </tr>
        </tfoot>
      )}
    </table>
  );
}

function Amounts({ pcs, sales, profit }: { pcs: number; sales: number; profit: number }) {
  return (
    <>
      <td>{pcs}</td>
      <td>{peso(sales)}</td>
      <td className={profit < 0 ? 'bad' : undefined}>{peso(profit)}</td>
    </>
  );
}
