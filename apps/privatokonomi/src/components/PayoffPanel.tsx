import type { Updater } from '../hooks/useFinance';
import { addMonths, formatDuration, formatKr, formatMonth } from '../lib/format';
import type { Plan } from '../lib/plan';
import type { AppState } from '../lib/types';
import { LineChart } from './LineChart';
import { ParametersPanel } from './ParametersPanel';
import { ScheduleTable } from './ScheduleTable';
import { StrategyComparison } from './StrategyComparison';

export const COLORS = ['#2563eb', '#e11d48', '#059669', '#d97706', '#7c3aed', '#0891b2', '#db2777', '#65a30d'];

interface Props {
  state: AppState;
  plan: Plan;
  update: Updater;
}

export function PayoffPanel({ state, plan, update }: Props) {
  const r = plan.payoff;
  const debtFree = r.feasible ? formatMonth(addMonths(state.params.startMonth, Math.max(0, r.months - 1))) : 'Aldrig';
  return (
    <div className="layout-side">
      <ParametersPanel state={state} plan={plan} update={update} section="debt" />
      <div className="stack">
        <section className="card">
          <h2>Afviklingsplan</h2>
          <div className="kpis">
            <Kpi label="Gældfri" value={debtFree} sub={r.feasible ? formatDuration(r.months) : 'Øg ydelserne'} />
            <Kpi label="Samlede renter" value={formatKr(r.totalInterest)} />
            <Kpi label="Gebyrer" value={formatKr(r.totalFees)} />
            <Kpi label="Gældsbudget / md." value={formatKr(r.monthlyBudget)} sub={`heraf ekstra ${formatKr(plan.totalExtra)}`} />
          </div>
        </section>
        <section className="card">
          <h2>Restgæld over tid</h2>
          <LineChart
            title="Restgæld pr. lån over tid"
            stacked
            series={state.debts.map((d, i) => ({
              name: d.name,
              color: COLORS[i % COLORS.length],
              values: [d.balance, ...r.rows.map((row) => row.debts[i].balance)],
            }))}
            xLabel={(i) => formatMonth(addMonths(state.params.startMonth, i))}
          />
        </section>
        <StrategyComparison comparison={plan.comparison} startMonth={state.params.startMonth} />
        {r.perDebt.length > 0 && (
          <section className="card">
            <h2>Indfrielse pr. lån</h2>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr><th>Lån</th><th>Indfriet</th><th className="num">Renter</th><th className="num">Gebyrer</th></tr>
                </thead>
                <tbody>
                  {[...r.perDebt].sort((a, b) => a.payoffMonth - b.payoffMonth).map((d) => (
                    <tr key={d.id}>
                      <td>{d.name}</td>
                      <td>
                        {d.payoffMonth === 0 ? 'Betalt' : Number.isFinite(d.payoffMonth)
                          ? `${formatMonth(addMonths(state.params.startMonth, d.payoffMonth - 1))} (${formatDuration(d.payoffMonth)})`
                          : 'Aldrig'}
                      </td>
                      <td className="num">{formatKr(d.interestPaid)}</td>
                      <td className="num">{formatKr(d.feesPaid)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}
        <ScheduleTable debts={state.debts} result={r} startMonth={state.params.startMonth} />
      </div>
    </div>
  );
}

export function Kpi({ label, value, sub, tone }: { label: string; value: string; sub?: string; tone?: 'good' | 'bad' }) {
  return (
    <div className={`kpi ${tone ?? ''}`}>
      <span className="kpi-label">{label}</span>
      <span className="kpi-value">{value}</span>
      {sub && <span className="kpi-sub">{sub}</span>}
    </div>
  );
}
