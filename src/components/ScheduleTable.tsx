import { useState } from 'react';
import { addMonths, formatKr, formatMonth } from '../lib/format';
import type { PayoffResult } from '../lib/payoff';
import type { Debt } from '../lib/types';

interface Props {
  debts: Debt[];
  result: PayoffResult;
  startMonth: string;
}

/** Månedlig afviklingstabel, kan vises pr. måned eller samlet pr. år. */
export function ScheduleTable({ debts, result, startMonth }: Props) {
  const [yearly, setYearly] = useState(true);
  const [showAll, setShowAll] = useState(false);
  const rows = yearly ? aggregateYears(result, startMonth) : result.rows.map((r) => ({
    label: formatMonth(addMonths(startMonth, r.month - 1)),
    payment: r.totalPayment,
    interest: r.totalInterest,
    fees: r.totalFees,
    balances: r.debts.map((d) => d.balance),
    total: r.totalBalance,
  }));
  const limit = 24;
  const visible = showAll ? rows : rows.slice(0, limit);

  return (
    <section className="card">
      <div className="row space">
        <h2>Afviklingstabel</h2>
        <label className="check">
          <input type="checkbox" checked={yearly} onChange={(e) => setYearly(e.target.checked)} /> Vis pr. år
        </label>
      </div>
      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>{yearly ? 'År' : 'Måned'}</th>
              <th className="num">Betalt</th>
              <th className="num">Renter</th>
              <th className="num">Gebyrer</th>
              {debts.map((d) => <th key={d.id} className="num">{d.name}</th>)}
              <th className="num">Restgæld i alt</th>
            </tr>
          </thead>
          <tbody>
            {visible.map((r) => (
              <tr key={r.label}>
                <td>{r.label}</td>
                <td className="num">{formatKr(r.payment)}</td>
                <td className="num">{formatKr(r.interest)}</td>
                <td className="num">{formatKr(r.fees)}</td>
                {r.balances.map((b, i) => <td key={debts[i].id} className={b === 0 ? 'num muted' : 'num'}>{formatKr(b)}</td>)}
                <td className="num"><strong>{formatKr(r.total)}</strong></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {rows.length > limit && (
        <button type="button" onClick={() => setShowAll((v) => !v)}>
          {showAll ? 'Vis færre' : `Vis alle ${rows.length} rækker`}
        </button>
      )}
    </section>
  );
}

export function aggregateYears(result: PayoffResult, startMonth: string) {
  const map = new Map<string, { label: string; payment: number; interest: number; fees: number; balances: number[]; total: number }>();
  for (const r of result.rows) {
    const label = addMonths(startMonth, r.month - 1).slice(0, 4);
    const cur = map.get(label) ?? { label, payment: 0, interest: 0, fees: 0, balances: [], total: 0 };
    cur.payment += r.totalPayment;
    cur.interest += r.totalInterest;
    cur.fees += r.totalFees;
    cur.balances = r.debts.map((d) => d.balance);
    cur.total = r.totalBalance;
    map.set(label, cur);
  }
  return [...map.values()];
}
