import type { Updater } from '../hooks/useFinance';
import { addMonths, formatDuration, formatKr, formatMonth } from '../lib/format';
import type { Plan } from '../lib/plan';
import type { AppState } from '../lib/types';
import { ParametersPanel } from './ParametersPanel';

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
      <ParametersPanel state={state} plan={plan} update={update} />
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
