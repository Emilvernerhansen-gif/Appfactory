import type { Updater } from '../hooks/useFinance';
import { addMonths, formatKr, formatMonth } from '../lib/format';
import type { Plan } from '../lib/plan';
import type { AppState } from '../lib/types';
import { LineChart } from './LineChart';
import { ParametersPanel } from './ParametersPanel';
import { Kpi } from './PayoffPanel';

interface Props {
  state: AppState;
  plan: Plan;
  update: Updater;
}

export function SavingsPanel({ state, plan, update }: Props) {
  const rows = plan.savings;
  const last = rows[rows.length - 1];
  const start = state.savings.balance;
  const debtFreeIdx = plan.payoff.feasible && plan.payoff.months > 0 ? plan.payoff.months : null;
  // Efter simuleringens sidste række er gælden enten betalt eller står uændret (ikke-gennemførlig plan).
  const debtAfter = plan.payoff.feasible ? 0 : plan.payoff.rows.at(-1)?.totalBalance ?? 0;
  const netWorth = rows.map((r) => r.balance - (plan.payoff.rows[r.month - 1]?.totalBalance ?? debtAfter));

  return (
    <div className="layout-side">
      <ParametersPanel state={state} plan={plan} update={update} section="savings" />
      <div className="stack">
        <section className="card">
          <h2>Opsparing om {state.params.horizonYears} år</h2>
          {last && (
            <div className="kpis">
              <Kpi label="Saldo" value={formatKr(last.balance)} sub={formatMonth(addMonths(state.params.startMonth, last.month - 1))} />
              <Kpi label="I dagens kroner" value={formatKr(last.realBalance)} sub={`ved ${state.params.inflation} % inflation`} />
              <Kpi label="Indskudt i alt" value={formatKr(last.deposited)} />
              <Kpi label="Afkast" value={formatKr(last.returns)} tone={last.returns >= 0 ? 'good' : 'bad'} />
            </div>
          )}
          {debtFreeIdx !== null && state.savings.addFreedPayments && (
            <p className="small">
              Fra {formatMonth(addMonths(state.params.startMonth, debtFreeIdx))} lægges {formatKr(plan.payoff.monthlyBudget)} ekstra til opsparingen hver måned, fordi gælden er betalt.
            </p>
          )}
        </section>
        <section className="card">
          <h2>Udvikling</h2>
          <LineChart
            title="Opsparingens udvikling"
            series={[
              { name: 'Saldo', color: '#2f6b3a', values: [start, ...rows.map((r) => r.balance)] },
              { name: 'Købekraft (inflationsjusteret)', color: '#8a5a00', values: [start, ...rows.map((r) => r.realBalance)], dashed: true },
              { name: 'Indskudt', color: '#6b7280', values: [start, ...rows.map((r) => r.deposited)] },
            ]}
            xLabel={(i) => formatMonth(addMonths(state.params.startMonth, i))}
          />
        </section>
        <section className="card">
          <h2>Nettoformue (opsparing minus gæld)</h2>
          <LineChart
            title="Nettoformue over tid"
            series={[{ name: 'Nettoformue', color: '#1f4e79', values: [start - plan.payoff.startBalance, ...netWorth] }]}
            xLabel={(i) => formatMonth(addMonths(state.params.startMonth, i))}
          />
        </section>
      </div>
    </div>
  );
}
