import { formatKr } from '../lib/format';

interface Props {
  data: { category: string; monthly: number }[];
  total: number;
}

/** Vandrette søjler med fordeling af udgifter pr. kategori. */
export function CategoryBars({ data, total }: Props) {
  if (data.length === 0) return <p className="muted">Ingen udgifter endnu.</p>;
  const max = Math.max(...data.map((d) => d.monthly), 1);
  return (
    <ul className="bars">
      {data.map((d) => (
        <li key={d.category}>
          <span className="bar-label">{d.category}</span>
          <span className="bar-track">
            <span className="bar-fill" style={{ width: `${(d.monthly / max) * 100}%` }} />
          </span>
          <span className="bar-value">
            {formatKr(d.monthly)} <small className="muted">({total > 0 ? Math.round((d.monthly / total) * 100) : 0} %)</small>
          </span>
        </li>
      ))}
    </ul>
  );
}
