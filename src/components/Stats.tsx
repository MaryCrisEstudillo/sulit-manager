/** Small number tiles (Sales, Net profit…). */
export default function Stats({
  items,
  columns = 2,
}: {
  items: { label: string; value: string; profit?: number }[];
  columns?: 2 | 3;
}) {
  return (
    <div className={`stats cols-${columns}`}>
      {items.map((s) => (
        <div key={s.label}>
          <span className={`num ${tone(s.profit)}`}>{s.value}</span>
          <span className="lbl">{s.label}</span>
        </div>
      ))}
    </div>
  );
}

const tone = (profit?: number) => (profit === undefined || profit === 0 ? '' : profit > 0 ? 'good' : 'bad');
