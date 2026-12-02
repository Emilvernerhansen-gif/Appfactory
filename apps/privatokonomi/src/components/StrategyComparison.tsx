import { addMonths, formatDuration, formatKr, formatMonth } from '../lib/format';
import type { StrategyComparison as Comparison } from '../lib/payoff';
import { LineChart } from './LineChart';

interface Props {
  comparison: Comparison[];
  startMonth: string;
}

const COLORS: Record<Comparison['key'], string> = { avalanche: '#1f4e79', snowball: '#2f6b3a', minimum: '#a4262c' };

export function StrategyComparison({ comparison, startMonth }: Props) {
  const minimum = comparison.find((c) => c.key === 'minimum')?.result;
  const finite = comparison.filter((c) => c.result.feasible);
  const best = finite.length ? finite.reduce((a, b) => (b.result.totalInterest < a.result.totalInterest ? b : a)) : null;

  return (
    <section className="card">
      <h2>Sammenligning af strategier</h2>
      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>Strategi</th>
              <th>Gældfri</th>
              <th className="num">Renter</th>
              <th className="num">Betalt i alt</th>
              <th className="num">Sparet ift. minimum</th>
            </tr>
          </thead>
          <tbody>
            {comparison.map((c) => {
              const r = c.result;
              const saved = minimum && minimum.feasible && r.feasible ? minimum.totalInterest + minimum.totalFees - r.totalInterest - r.totalFees : NaN;
              return (
                <tr key={c.key} className={best?.key === c.key ? 'best' : undefined}>
                  <td>
                    <i className="dot" style={{ background: COLORS[c.key] }} /> {c.label}
                    {best?.key === c.key && <span className="badge">billigst</span>}
                  </td>
                  <td>{r.feasible ? `${formatMonth(addMonths(startMonth, Math.max(0, r.months - 1)))} (${formatDuration(r.months)})` : 'Aldrig'}</td>
                  <td className="num">{r.feasible ? formatKr(r.totalInterest) : '∞'}</td>
                  <td className="num">{r.feasible ? formatKr(r.totalPaid) : '∞'}</td>
                  <td className="num">{c.key === 'minimum' ? '–' : formatKr(saved)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <LineChart
        title="Samlet restgæld pr. strategi"
        series={comparison.map((c) => ({
          name: c.label,
          color: COLORS[c.key],
          dashed: c.key === 'minimum',
          values: [c.result.startBalance, ...c.result.rows.map((r) => r.totalBalance)],
        }))}
        xLabel={(i) => formatMonth(addMonths(startMonth, i))}
      />
      <p className="small muted">
        Lavine betaler mindst i renter. Snebold giver hurtigere sejre, fordi små lån forsvinder først. "Kun minimum" viser forløbet uden
        ekstra afdrag og uden at rulle frigivne ydelser videre.
      </p>
    </section>
  );
}
