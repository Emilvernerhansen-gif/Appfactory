import type { Updater } from '../hooks/useFinance';
import { addMonths, formatDuration, formatKr, formatMonth } from '../lib/format';
import type { Plan } from '../lib/plan';
import type { AppState, Debt } from '../lib/types';
import { LineChart } from './LineChart';
import { LoanPlanCard } from './LoanPlanCard';
import { ParametersPanel } from './ParametersPanel';
import { ScheduleTable } from './ScheduleTable';
import { StrategyComparison } from './StrategyComparison';

export const COLORS = ['#1f4e79', '#a4262c', '#2f6b3a', '#8a5a00', '#5b3f8c', '#00666e', '#8c2f5a', '#4d5a1f'];

interface Props {
  state: AppState;
  plan: Plan;
  update: Updater;
  onNavigate: (tab: string) => void;
}

export function PayoffPanel({ state, plan, update, onNavigate }: Props) {
  const r = plan.payoff;
  const start = state.params.startMonth;
  const minimum = plan.comparison.find((c) => c.key === 'minimum')?.result;
  const setDebt = (id: string, patch: Partial<Debt>) =>
    update((d) => ({ ...d, debts: d.debts.map((x) => (x.id === id ? { ...x, ...patch } : x)) }));
  const active = state.debts.map((d, i) => ({ d, i })).filter(({ d }) => d.balance > 0);

  if (active.length === 0) {
    return (
      <section className="card">
        <h2>Afvikling</h2>
        <p>Du har ingen gæld med restgæld.</p>
        <button type="button" onClick={() => onNavigate('debt')}>Tilføj lån</button>
      </section>
    );
  }

  const saved = minimum?.feasible && r.feasible ? minimum.totalInterest + minimum.totalFees - r.totalInterest - r.totalFees : NaN;

  return (
    <div className="stack">
      <section className="card">
        <h2>Din plan</h2>
        <dl className="summary-list">
          <dt>Gældfri</dt>
          <dd>
            <strong>{r.feasible ? formatMonth(addMonths(start, Math.max(0, r.months - 1))) : 'Aldrig'}</strong>
            {r.feasible && <span className="muted"> · {formatDuration(r.months)}</span>}
          </dd>
          <dt>Renter og gebyrer i alt</dt>
          <dd>{r.feasible ? formatKr(r.totalInterest + r.totalFees) : '–'}</dd>
          <dt>Sparet ift. kun minimum</dt>
          <dd className={saved > 0 ? 'positive' : undefined}>{Number.isFinite(saved) ? formatKr(saved) : '–'}</dd>
          <dt>Til gæld pr. måned</dt>
          <dd>{formatKr(r.monthlyBudget)}</dd>
          <dt>Tilbage af rådighedsbeløbet</dt>
          <dd className={plan.freeAfterExtra < 0 ? 'negative' : undefined}>{formatKr(plan.freeAfterExtra)}</dd>
        </dl>
        <p className="small muted">
          Justér hvert lån herunder. Når et lån er betalt, går dets ydelse videre til de næste lån
          {state.params.rollover ? '' : ' (slået fra under Avanceret)'}.
        </p>
      </section>

      {active.map(({ d, i }) => (
        <LoanPlanCard
          key={d.id}
          debt={d}
          result={r.perDebt[i]}
          minimum={minimum?.perDebt[i]}
          startMonth={start}
          sharedRateAdjustment={state.params.rateAdjustment}
          onChange={(patch) => setDebt(d.id, patch)}
        />
      ))}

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
          xLabel={(i) => formatMonth(addMonths(start, i))}
        />
      </section>

      <details className="card advanced">
        <summary>Avanceret: fælles afdrag, strategi og sammenligning</summary>
        <div className="stack">
          <ParametersPanel state={state} plan={plan} update={update} section="debt" />
          <StrategyComparison comparison={plan.comparison} startMonth={start} />
        </div>
      </details>

      <details className="card advanced">
        <summary>Afviklingstabel måned for måned</summary>
        <ScheduleTable debts={state.debts} result={r} startMonth={start} />
      </details>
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
