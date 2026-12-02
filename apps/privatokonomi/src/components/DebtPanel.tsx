import type { Updater } from '../hooks/useFinance';
import { emptyDebt } from '../lib/defaults';
import { formatDuration, formatKr, formatPct } from '../lib/format';
import { effectiveAnnualRate, interestFor, monthsToPayoff } from '../lib/loan';
import type { Plan } from '../lib/plan';
import type { AppState, Debt } from '../lib/types';
import { NumberInput } from './NumberInput';

interface Props {
  state: AppState;
  plan: Plan;
  update: Updater;
}

export function DebtPanel({ state, plan, update }: Props) {
  const adj = state.params.rateAdjustment;
  const setDebts = (debts: Debt[]) => update((d) => ({ ...d, debts }));
  const set = (id: string, patch: Partial<Debt>) => setDebts(state.debts.map((d) => (d.id === id ? { ...d, ...patch } : d)));
  const move = (index: number, dir: -1 | 1) => {
    const next = [...state.debts];
    const j = index + dir;
    if (j < 0 || j >= next.length) return;
    [next[index], next[j]] = [next[j], next[index]];
    setDebts(next);
  };
  const totalBalance = state.debts.reduce((s, d) => s + d.balance, 0);
  const totalInterestNow = state.debts.reduce((s, d) => s + interestFor(d.balance, Math.max(0, d.annualRate + adj + (d.rateChange ?? 0))), 0);

  return (
    <div className="stack">
      <section className="card">
        <div className="row space">
          <h2>Gæld</h2>
          <strong>{formatKr(totalBalance)}</strong>
        </div>
        {adj !== 0 && (
          <p className="muted">Renterne er justeret med {adj > 0 ? '+' : ''}{formatPct(adj)}-point i beregningerne.</p>
        )}
        {state.debts.length === 0 && <p className="muted">Ingen gæld registreret. 🎉</p>}
        <div className="debt-list">
          {state.debts.map((d, i) => {
            const rate = Math.max(0, d.annualRate + adj + (d.rateChange ?? 0));
            const alone = monthsToPayoff(d.balance, rate, d.minPayment);
            const interest = interestFor(d.balance, rate);
            const covers = d.balance <= 0 || d.minPayment > interest;
            return (
              <article key={d.id} className={covers ? 'debt-card' : 'debt-card bad'}>
                <div className="row space">
                  <input className="debt-name" aria-label="Lånets navn" value={d.name} onChange={(e) => set(d.id, { name: e.target.value })} />
                  <span className="row">
                    <button type="button" className="icon" aria-label={`Flyt ${d.name} op`} disabled={i === 0} onClick={() => move(i, -1)}>↑</button>
                    <button type="button" className="icon" aria-label={`Flyt ${d.name} ned`} disabled={i === state.debts.length - 1} onClick={() => move(i, 1)}>↓</button>
                    <button type="button" className="icon" aria-label={`Slet ${d.name}`} onClick={() => setDebts(state.debts.filter((x) => x.id !== d.id))}>✕</button>
                  </span>
                </div>
                <div className="grid4">
                  <label>Restgæld<NumberInput label={`Restgæld ${d.name}`} value={d.balance} min={0} suffix="kr." onChange={(balance) => set(d.id, { balance })} /></label>
                  <label>Årlig rente<NumberInput label={`Rente ${d.name}`} value={d.annualRate} min={0} max={100} step={0.1} suffix="%" onChange={(annualRate) => set(d.id, { annualRate })} /></label>
                  <label>Min. ydelse / md.<NumberInput label={`Ydelse ${d.name}`} value={d.minPayment} min={0} suffix="kr." onChange={(minPayment) => set(d.id, { minPayment })} /></label>
                  <label>Gebyr / md.<NumberInput label={`Gebyr ${d.name}`} value={d.monthlyFee} min={0} suffix="kr." onChange={(monthlyFee) => set(d.id, { monthlyFee })} /></label>
                </div>
                <p className="small muted">
                  Rente denne måned: {formatKr(interest)} · Effektiv årlig rente: {formatPct(Math.round(effectiveAnnualRate(rate) * 100) / 100)} ·
                  Kun minimum: {formatDuration(alone)}
                  {!covers && <strong className="negative"> · Ydelsen dækker ikke renterne!</strong>}
                </p>
              </article>
            );
          })}
        </div>
        <button type="button" onClick={() => setDebts([...state.debts, emptyDebt()])}>+ Tilføj lån</button>
      </section>
      <section className="card">
        <h2>Nøgletal</h2>
        <dl className="summary-list">
          <dt>Samlet restgæld</dt><dd>{formatKr(totalBalance)}</dd>
          <dt>Renter pr. måned lige nu</dt><dd>{formatKr(totalInterestNow)}</dd>
          <dt>Minimumsydelser + gebyrer</dt><dd>{formatKr(plan.summary.debtService)}</dd>
          <dt>Andel af indtægt til gæld</dt><dd>{formatPct(Math.round(plan.summary.debtRatio * 1000) / 10)}</dd>
        </dl>
      </section>
    </div>
  );
}
