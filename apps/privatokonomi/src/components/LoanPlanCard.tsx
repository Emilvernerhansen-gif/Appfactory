import { addMonths, formatDuration, formatKr, formatMonth, formatPct } from '../lib/format';
import type { DebtResult } from '../lib/payoff';
import { adjustmentsOf, NO_ADJUSTMENTS, type Debt } from '../lib/types';
import { Slider } from './Slider';

interface Props {
  debt: Debt;
  /** Resultat med alle justeringer. */
  result: DebtResult;
  /** Samme lån med kun minimumsydelse. */
  minimum: DebtResult | undefined;
  startMonth: string;
  sharedRateAdjustment: number;
  onChange: (patch: Partial<Debt>) => void;
}

const LUMP_MONTHS = 36;

function when(month: number, startMonth: string): string {
  if (month === 0) return 'Betalt';
  if (!Number.isFinite(month)) return 'Aldrig';
  return formatMonth(addMonths(startMonth, month - 1));
}

/** Ét lån med egne skydere og det direkte resultat af justeringerne. */
export function LoanPlanCard({ debt, result, minimum, startMonth, sharedRateAdjustment, onChange }: Props) {
  const adj = adjustmentsOf(debt);
  const adjusted = adj.extraPayment !== NO_ADJUSTMENTS.extraPayment || adj.rateChange !== 0 || adj.lumpSum !== 0;
  const rate = Math.max(0, debt.annualRate + sharedRateAdjustment + adj.rateChange);
  const cost = result.interestPaid + result.feesPaid;
  const minCost = minimum ? minimum.interestPaid + minimum.feesPaid : NaN;
  const saved = Number.isFinite(minCost) && Number.isFinite(result.payoffMonth) ? minCost - cost : NaN;
  const monthsSaved = minimum && Number.isFinite(minimum.payoffMonth) && Number.isFinite(result.payoffMonth)
    ? minimum.payoffMonth - result.payoffMonth
    : NaN;
  const extraMax = Math.max(2000, Math.ceil(debt.minPayment / 500) * 500, adj.extraPayment);
  const lumpMax = Math.max(1000, Math.ceil(debt.balance / 1000) * 1000, adj.lumpSum);

  return (
    <article className={Number.isFinite(result.payoffMonth) ? 'loan-card' : 'loan-card bad'} aria-label={`Plan for ${debt.name}`}>
      <header className="loan-head">
        <h3>{debt.name || 'Unavngivet lån'}</h3>
        <span className="muted">{formatKr(debt.balance)} · {formatPct(Math.round(rate * 100) / 100)}</span>
      </header>

      <dl className="loan-result">
        <dt>Betalt ud</dt>
        <dd>
          <strong>{when(result.payoffMonth, startMonth)}</strong>
          {Number.isFinite(result.payoffMonth) && result.payoffMonth > 0 && <span className="muted"> · om {formatDuration(result.payoffMonth)}</span>}
        </dd>
        <dt>Renter og gebyrer</dt>
        <dd>{Number.isFinite(result.payoffMonth) ? formatKr(cost) : 'Gælden vokser'}</dd>
        {minimum && (
          <>
            <dt>Med kun minimum</dt>
            <dd className="muted">{when(minimum.payoffMonth, startMonth)} · {Number.isFinite(minimum.payoffMonth) ? formatKr(minCost) : '–'}</dd>
          </>
        )}
        {Number.isFinite(saved) && saved > 0.5 && (
          <>
            <dt>Du sparer</dt>
            <dd className="positive">
              <strong>{formatKr(saved)}</strong>
              {monthsSaved > 0 && <span> · {formatDuration(monthsSaved)} før</span>}
            </dd>
          </>
        )}
      </dl>

      <div className="loan-controls">
        <Slider
          label="Ekstra afdrag på dette lån"
          value={adj.extraPayment}
          min={0}
          max={extraMax}
          step={100}
          suffix="kr./md."
          onChange={(v) => onChange({ extraPayment: Math.max(0, v) })}
        />
        <Slider
          label="Renteændring"
          value={adj.rateChange}
          min={-5}
          max={10}
          step={0.25}
          suffix="%-point"
          onChange={(v) => onChange({ rateChange: Math.min(50, Math.max(-50, v)) })}
        />
        <Slider
          label="Engangsbeløb"
          value={adj.lumpSum}
          min={0}
          max={lumpMax}
          step={500}
          suffix="kr."
          hint="Fx bonus, feriepenge eller skatterefusion"
          onChange={(v) => onChange({ lumpSum: Math.max(0, v) })}
        />
        {adj.lumpSum > 0 && (
          <label className="field">
            Indbetales i
            <select aria-label={`Måned for engangsbeløb på ${debt.name}`} value={adj.lumpSumMonth} onChange={(e) => onChange({ lumpSumMonth: Number(e.target.value) })}>
              {Array.from({ length: Math.max(LUMP_MONTHS, adj.lumpSumMonth) }, (_, i) => i + 1).map((m) => (
                <option key={m} value={m}>{formatMonth(addMonths(startMonth, m - 1))}</option>
              ))}
            </select>
          </label>
        )}
        {adjusted && (
          <button type="button" className="link" onClick={() => onChange({ ...NO_ADJUSTMENTS })}>
            Nulstil justeringer for {debt.name}
          </button>
        )}
      </div>
    </article>
  );
}
