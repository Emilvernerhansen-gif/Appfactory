import type { Updater } from '../hooks/useFinance';
import { formatKr } from '../lib/format';
import type { Plan } from '../lib/plan';
import { STRATEGY_LABELS, type AppState, type Parameters, type Savings, type Strategy } from '../lib/types';
import { Slider } from './Slider';

interface Props {
  state: AppState;
  plan: Plan;
  update: Updater;
  /** Hvilke parametre der vises: gældsafvikling eller opsparing. */
  section: 'debt' | 'savings';
}

export function ParametersPanel({ state, plan, update, section }: Props) {
  const p = state.params;
  const setP = (patch: Partial<Parameters>) => update((d) => ({ ...d, params: { ...d.params, ...patch } }));
  const setS = (patch: Partial<Savings>) => update((d) => ({ ...d, savings: { ...d.savings, ...patch } }));
  const surplus = Math.max(0, plan.summary.surplus);

  return (
    <section className="card params">
      <h2>{section === 'debt' ? 'Fælles indstillinger for alle lån' : 'Parametre for opsparing'}</h2>
      {section === 'debt' && (
      <fieldset>
        <Slider label="Fælles ekstra afdrag" value={p.extraPayment} min={0} max={Math.max(10000, Math.ceil(surplus / 500) * 500)} step={100} suffix="kr./md." onChange={(v) => setP({ extraPayment: Math.max(0, v) })} />
        <Slider
          label="Andel af overskud til gæld"
          value={p.surplusToDebtPercent}
          min={0}
          max={100}
          step={5}
          suffix="%"
          hint={`Svarer til ${formatKr(plan.surplusExtra)} pr. md. af et overskud på ${formatKr(surplus)}`}
          onChange={(v) => setP({ surplusToDebtPercent: Math.min(100, Math.max(0, v)) })}
        />
        <label className="field">
          Strategi
          <select aria-label="Strategi" value={p.strategy} onChange={(e) => setP({ strategy: e.target.value as Strategy })}>
            {Object.entries(STRATEGY_LABELS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
        </label>
        <label className="check">
          <input type="checkbox" checked={p.rollover} onChange={(e) => setP({ rollover: e.target.checked })} />
          Når et lån er betalt, går dets ydelse videre til de næste lån
        </label>
        <Slider label="Renteændring for alle lån" value={p.rateAdjustment} min={-5} max={10} step={0.25} suffix="%-point" hint="Test hvad der sker, hvis renten stiger eller falder" onChange={(v) => setP({ rateAdjustment: Math.min(50, Math.max(-50, v)) })} />
        <label className="field">
          Startmåned
          <input type="month" aria-label="Startmåned" value={p.startMonth} onChange={(e) => e.target.value && setP({ startMonth: e.target.value })} />
        </label>
      </fieldset>
      )}
      {section === 'savings' && (
      <fieldset>
        <Slider label="Nuværende opsparing" value={state.savings.balance} min={0} max={Math.max(500000, state.savings.balance)} step={1000} suffix="kr." onChange={(v) => setS({ balance: Math.max(0, v) })} />
        <Slider label="Månedlig opsparing" value={state.savings.monthlyDeposit} min={0} max={20000} step={100} suffix="kr./md." onChange={(v) => setS({ monthlyDeposit: Math.max(0, v) })} />
        <label className="check">
          <input type="checkbox" checked={state.savings.addFreedPayments} onChange={(e) => setS({ addFreedPayments: e.target.checked })} />
          Spar gældsbudgettet op, når gælden er betalt
        </label>
        <Slider
          label="Buffer"
          value={state.savings.bufferMonths}
          min={0}
          max={12}
          step={1}
          suffix="mdr. udgifter"
          hint={`Mål: ${formatKr(plan.buffer.target)} til uforudsete udgifter`}
          onChange={(v) => setS({ bufferMonths: Math.min(24, Math.max(0, Math.round(v))) })}
        />
        <Slider label="Forventet afkast" value={p.savingsReturn} min={-5} max={12} step={0.25} suffix="% p.a." onChange={(v) => setP({ savingsReturn: Math.min(50, Math.max(-50, v)) })} />
        <Slider label="Inflation" value={p.inflation} min={0} max={10} step={0.25} suffix="% p.a." onChange={(v) => setP({ inflation: Math.min(50, Math.max(-10, v)) })} />
        <Slider label="Horisont" value={p.horizonYears} min={1} max={40} step={1} suffix="år" onChange={(v) => setP({ horizonYears: Math.min(50, Math.max(1, Math.round(v))) })} />
      </fieldset>
      )}
    </section>
  );
}
