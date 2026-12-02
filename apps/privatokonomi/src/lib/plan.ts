import { summarize, type BudgetSummary } from './budget';
import { compareStrategies, debtsNotCoveringInterest, simulatePayoff, type PayoffOptions, type PayoffResult, type StrategyComparison } from './payoff';
import { freedPayments, projectSavings, type SavingsRow } from './savings';
import type { AppState, Debt } from './types';

export interface Warning {
  level: 'error' | 'warn' | 'info';
  text: string;
}

export interface Plan {
  summary: BudgetSummary;
  /** Ekstra afdrag fra overskuddet (kr./md.). */
  surplusExtra: number;
  /** Samlet ekstra afdrag pr. måned. */
  totalExtra: number;
  payoffOptions: PayoffOptions;
  payoff: PayoffResult;
  comparison: StrategyComparison[];
  savings: SavingsRow[];
  /** Overskud efter ekstra afdrag (kr./md.). */
  freeAfterExtra: number;
  warnings: Warning[];
  lowInterestDebts: Debt[];
}

/** Udleder alle nøgletal og prognoser fra brugerens data og parametre. */
export function buildPlan(state: AppState): Plan {
  const { params } = state;
  const summary = summarize(state.incomes, state.expenses, state.debts, state.savings.monthlyDeposit);
  const surplusExtra = Math.max(0, summary.surplus) * (params.surplusToDebtPercent / 100);
  const hasDebt = state.debts.some((d) => d.balance > 0);
  const totalExtra = hasDebt ? params.extraPayment + surplusExtra : 0;
  const payoffOptions: PayoffOptions = {
    extraPayment: totalExtra,
    strategy: params.strategy,
    rollover: params.rollover,
    rateAdjustment: params.rateAdjustment,
  };
  const payoff = simulatePayoff(state.debts, payoffOptions);
  const comparison = compareStrategies(state.debts, payoffOptions);
  const freed = state.savings.addFreedPayments ? freedPayments(payoff) : () => 0;
  const savings = projectSavings({
    startBalance: state.savings.balance,
    monthlyDeposit: state.savings.monthlyDeposit,
    annualReturn: params.savingsReturn,
    inflation: params.inflation,
    months: params.horizonYears * 12,
    extraDeposit: freed,
  });
  const freeAfterExtra = summary.surplus - (hasDebt ? params.extraPayment + surplusExtra : 0);
  const lowInterestDebts = debtsNotCoveringInterest(state.debts, params.rateAdjustment);

  const warnings: Warning[] = [];
  if (summary.surplus < 0) {
    warnings.push({ level: 'error', text: 'Dine udgifter, ydelser og opsparing er større end dine indtægter.' });
  } else if (freeAfterExtra < 0) {
    warnings.push({ level: 'warn', text: 'Det ekstra afdrag er større end dit månedlige overskud.' });
  }
  for (const d of lowInterestDebts) {
    warnings.push({ level: 'error', text: `Minimumsydelsen på "${d.name}" dækker ikke renterne – gælden vokser.` });
  }
  if (hasDebt && !payoff.feasible) {
    warnings.push({ level: 'error', text: 'Med de nuværende ydelser bliver gælden aldrig betalt ud.' });
  }
  if (summary.debtRatio > 0.3) {
    warnings.push({ level: 'warn', text: 'Over 30 % af din indtægt går til gældsydelser.' });
  }
  if (summary.income > 0 && summary.savingsRatio < 0.05 && summary.surplus > 0) {
    warnings.push({ level: 'info', text: 'Overvej at spare mindst 5 % af din indtægt op, fx til en buffer.' });
  }
  return { summary, surplusExtra, totalExtra, payoffOptions, payoff, comparison, savings, freeAfterExtra, warnings, lowInterestDebts };
}
