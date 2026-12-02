import { addMonths, formatDuration, formatKr, formatMonth, formatPct } from '../lib/format';
import type { Plan } from '../lib/plan';
import type { AppState } from '../lib/types';
import { Kpi } from './PayoffPanel';

interface Props {
  state: AppState;
  plan: Plan;
  onNavigate: (tab: string) => void;
}

export function OverviewPanel({ state, plan, onNavigate }: Props) {
  const s = plan.summary;
  const r = plan.payoff;
  const minimum = plan.comparison.find((c) => c.key === 'minimum')?.result;
  const hasDebt = r.startBalance > 0;
  const savedVsMin = minimum?.feasible && r.feasible ? minimum.totalInterest + minimum.totalFees - r.totalInterest - r.totalFees : null;
  const monthsSaved = minimum?.feasible && r.feasible ? minimum.months - r.months : null;
  const lastSavings = plan.savings.at(-1);

  return (
    <div className="stack">
      {plan.warnings.length > 0 && (
        <section className="card">
          <h2>Opmærksomhedspunkter</h2>
          <ul className="warnings">
            {plan.warnings.map((w) => <li key={w.text} className={`warning ${w.level}`}>{w.text}</li>)}
          </ul>
        </section>
      )}
      <section className="card">
        <h2>Måned for måned</h2>
        <div className="kpis">
          <Kpi label="Indtægter" value={formatKr(s.income)} />
          <Kpi label="Udgifter" value={formatKr(s.expenses)} />
          <Kpi label="Gældsydelser" value={formatKr(s.debtService)} sub={`${formatPct(Math.round(s.debtRatio * 1000) / 10)} af indtægten`} />
          <Kpi label="Rådighedsbeløb" value={formatKr(s.surplus)} tone={s.surplus >= 0 ? 'good' : 'bad'} sub={`${formatKr(plan.freeAfterExtra)} efter ekstra afdrag`} />
        </div>
        <button type="button" className="link" onClick={() => onNavigate('budget')}>Redigér budget →</button>
      </section>
      <section className="card">
        <h2>Gæld</h2>
        {hasDebt ? (
          <>
            <div className="kpis">
              <Kpi label="Restgæld" value={formatKr(r.startBalance)} />
              <Kpi label="Gældfri" value={r.feasible ? formatMonth(addMonths(state.params.startMonth, Math.max(0, r.months - 1))) : 'Aldrig'} sub={r.feasible ? formatDuration(r.months) : undefined} tone={r.feasible ? undefined : 'bad'} />
              <Kpi label="Renter i alt" value={r.feasible ? formatKr(r.totalInterest) : '∞'} />
              <Kpi
                label="Sparet ift. minimum"
                value={savedVsMin !== null ? formatKr(savedVsMin) : '–'}
                sub={monthsSaved ? `${formatDuration(monthsSaved)} hurtigere` : undefined}
                tone={savedVsMin && savedVsMin > 0 ? 'good' : undefined}
              />
            </div>
            <button type="button" className="link" onClick={() => onNavigate('payoff')}>Justér afviklingen →</button>
          </>
        ) : (
          <p>Du har ingen gæld registreret. <button type="button" className="link" onClick={() => onNavigate('debt')}>Tilføj lån →</button></p>
        )}
      </section>
      <section className="card">
        <h2>Opsparing</h2>
        <div className="kpis">
          <Kpi label="Nu" value={formatKr(state.savings.balance)} />
          <Kpi label="Månedligt indskud" value={formatKr(state.savings.monthlyDeposit)} />
          {plan.buffer.target > 0 && (
            <Kpi
              label="Buffer"
              value={`${Math.round(plan.buffer.progress * 100)} %`}
              sub={plan.buffer.reachedMonth === 0 ? 'Mål nået' : Number.isFinite(plan.buffer.reachedMonth) ? `af ${formatKr(plan.buffer.target)} · nås ${formatMonth(addMonths(state.params.startMonth, plan.buffer.reachedMonth - 1))}` : `af ${formatKr(plan.buffer.target)}`}
              tone={plan.buffer.progress >= 1 ? 'good' : undefined}
            />
          )}
          {lastSavings && <Kpi label={`Om ${state.params.horizonYears} år`} value={formatKr(lastSavings.balance)} sub={`${formatKr(lastSavings.realBalance)} i dagens kroner`} />}
        </div>
        <button type="button" className="link" onClick={() => onNavigate('savings')}>Se prognose →</button>
      </section>
    </div>
  );
}
