import { monthlyRate } from './loan';
import type { Debt, Strategy } from './types';

export interface PayoffOptions {
  /** Ekstra afdrag pr. måned i kr. ud over minimumsydelserne. */
  extraPayment: number;
  strategy: Strategy;
  /** Frigivne minimumsydelser fra indfriede lån bruges på de resterende. */
  rollover: boolean;
  /** Justering af renten i procentpoint for alle lån. */
  rateAdjustment: number;
  /** Sikkerhedsgrænse for simuleringen. */
  maxMonths?: number;
}

export interface DebtMonth {
  balance: number;
  interest: number;
  payment: number;
}

export interface MonthRow {
  /** 1-baseret månedsnummer. */
  month: number;
  /** Pr. lån (samme rækkefølge som input). */
  debts: DebtMonth[];
  totalBalance: number;
  totalInterest: number;
  totalPayment: number;
  totalFees: number;
}

export interface DebtResult {
  id: string;
  name: string;
  /** Måned (1-baseret) hvor lånet er indfriet; Infinity hvis aldrig; 0 hvis allerede betalt. */
  payoffMonth: number;
  interestPaid: number;
  feesPaid: number;
}

export interface PayoffResult {
  /** Antal måneder til al gæld er betalt; Infinity hvis planen ikke går op. */
  months: number;
  totalInterest: number;
  totalFees: number;
  totalPaid: number;
  startBalance: number;
  rows: MonthRow[];
  perDebt: DebtResult[];
  /** Månedligt beløb, der i alt bruges på gæld (ydelser + ekstra) mens der er gæld. */
  monthlyBudget: number;
  feasible: boolean;
}

const EPS = 0.005;

/** Returnerer indekser på lån i den rækkefølge, ekstra afdrag skal fordeles. */
export function priorityOrder(debts: Debt[], balances: number[], strategy: Strategy, rateAdjustment = 0): number[] {
  const idx = debts.map((_, i) => i).filter((i) => balances[i] > EPS);
  if (strategy === 'avalanche') {
    idx.sort((a, b) => {
      const ra = debts[a].annualRate + rateAdjustment;
      const rb = debts[b].annualRate + rateAdjustment;
      return rb - ra || balances[a] - balances[b] || a - b;
    });
  } else if (strategy === 'snowball') {
    idx.sort((a, b) => balances[a] - balances[b] || debts[b].annualRate - debts[a].annualRate || a - b);
  }
  return idx;
}

/** Simulerer afviklingen af al gæld måned for måned. */
export function simulatePayoff(debts: Debt[], opts: PayoffOptions): PayoffResult {
  const maxMonths = opts.maxMonths ?? 1200;
  const extra = Math.max(0, num(opts.extraPayment));
  const balances = debts.map((d) => Math.max(0, num(d.balance)));
  const rates = debts.map((d) => monthlyRate(num(d.annualRate) + num(opts.rateAdjustment)));
  const mins = debts.map((d) => Math.max(0, num(d.minPayment)));
  const fees = debts.map((d) => Math.max(0, num(d.monthlyFee)));
  const startBalance = balances.reduce((a, b) => a + b, 0);
  const rolloverBudget = debts.reduce((s, _d, i) => s + (balances[i] > EPS ? mins[i] : 0), 0) + extra;

  const perDebt: DebtResult[] = debts.map((d, i) => ({
    id: d.id,
    name: d.name,
    payoffMonth: balances[i] > EPS ? Infinity : 0,
    interestPaid: 0,
    feesPaid: 0,
  }));
  const rows: MonthRow[] = [];
  let totalInterest = 0;
  let totalFees = 0;
  let totalPaid = 0;
  let month = 0;

  while (balances.some((b) => b > EPS) && month < maxMonths) {
    month += 1;
    const active = balances.map((b) => b > EPS);
    const interest = balances.map((b, i) => (active[i] ? b * rates[i] : 0));
    const payment = debts.map(() => 0);
    const feeRow = debts.map((_, i) => (active[i] ? fees[i] : 0));

    for (let i = 0; i < debts.length; i++) {
      if (active[i]) balances[i] += interest[i];
    }

    let budget = opts.rollover
      ? rolloverBudget
      : debts.reduce((s, _d, i) => s + (active[i] ? mins[i] : 0), 0) + extra;

    // 1) Minimumsydelser
    for (let i = 0; i < debts.length; i++) {
      if (!active[i]) continue;
      const pay = Math.min(mins[i], balances[i], budget);
      balances[i] -= pay;
      payment[i] += pay;
      budget -= pay;
    }
    // 2) Resten fordeles efter strategi
    for (const i of priorityOrder(debts, balances, opts.strategy, num(opts.rateAdjustment))) {
      if (budget <= EPS) break;
      const pay = Math.min(budget, balances[i]);
      balances[i] -= pay;
      payment[i] += pay;
      budget -= pay;
    }

    for (let i = 0; i < debts.length; i++) {
      if (balances[i] <= EPS) balances[i] = 0;
      perDebt[i].interestPaid += interest[i];
      perDebt[i].feesPaid += feeRow[i];
      if (active[i] && balances[i] === 0 && !Number.isFinite(perDebt[i].payoffMonth)) {
        perDebt[i].payoffMonth = month;
      }
    }

    const mInterest = sum(interest);
    const mPayment = sum(payment);
    const mFees = sum(feeRow);
    totalInterest += mInterest;
    totalFees += mFees;
    totalPaid += mPayment + mFees;
    rows.push({
      month,
      debts: debts.map((_, i) => ({ balance: balances[i], interest: interest[i], payment: payment[i] })),
      totalBalance: sum(balances),
      totalInterest: mInterest,
      totalPayment: mPayment,
      totalFees: mFees,
    });
  }

  const feasible = !balances.some((b) => b > EPS);
  return {
    months: feasible ? month : Infinity,
    totalInterest,
    totalFees,
    totalPaid,
    startBalance,
    rows,
    perDebt,
    monthlyBudget: rolloverBudget,
    feasible,
  };
}

export interface StrategyComparison {
  key: 'avalanche' | 'snowball' | 'minimum';
  label: string;
  result: PayoffResult;
}

/** Sammenligner lavine, snebold og "kun minimumsydelser" med samme parametre. */
export function compareStrategies(debts: Debt[], opts: PayoffOptions): StrategyComparison[] {
  return [
    { key: 'avalanche', label: 'Lavine', result: simulatePayoff(debts, { ...opts, strategy: 'avalanche' }) },
    { key: 'snowball', label: 'Snebold', result: simulatePayoff(debts, { ...opts, strategy: 'snowball' }) },
    {
      key: 'minimum',
      label: 'Kun minimum',
      result: simulatePayoff(debts, { ...opts, extraPayment: 0, rollover: false }),
    },
  ];
}

/** Lån hvor minimumsydelsen ikke dækker den månedlige rente. */
export function debtsNotCoveringInterest(debts: Debt[], rateAdjustment = 0): Debt[] {
  return debts.filter(
    (d) => d.balance > 0 && d.minPayment <= d.balance * monthlyRate(d.annualRate + rateAdjustment),
  );
}

function sum(xs: number[]): number {
  return xs.reduce((a, b) => a + b, 0);
}
function num(n: number): number {
  return Number.isFinite(n) ? n : 0;
}
