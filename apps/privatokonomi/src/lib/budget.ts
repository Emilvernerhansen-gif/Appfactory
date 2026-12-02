import type { BudgetItem, Debt, Frequency } from './types';

/** Antal forekomster pr. år for hver frekvens. */
export const PER_YEAR: Record<Frequency, number> = {
  weekly: 52,
  biweekly: 26,
  monthly: 12,
  quarterly: 4,
  halfyearly: 2,
  yearly: 1,
};

/** Omregner et beløb til gennemsnitligt månedligt beløb. */
export function toMonthly(amount: number, frequency: Frequency): number {
  return (amount * PER_YEAR[frequency]) / 12;
}

export function monthlyTotal(items: BudgetItem[]): number {
  return items.reduce((sum, i) => sum + toMonthly(safe(i.amount), i.frequency), 0);
}

export function byCategory(items: BudgetItem[]): { category: string; monthly: number }[] {
  const map = new Map<string, number>();
  for (const i of items) {
    const key = i.category || 'Andet';
    map.set(key, (map.get(key) ?? 0) + toMonthly(safe(i.amount), i.frequency));
  }
  return [...map.entries()]
    .map(([category, monthly]) => ({ category, monthly }))
    .sort((a, b) => b.monthly - a.monthly);
}

/** Summen af minimumsydelser + gebyrer på al gæld med restgæld. */
export function monthlyDebtService(debts: Debt[]): number {
  return debts
    .filter((d) => d.balance > 0)
    .reduce((s, d) => s + safe(d.minPayment) + safe(d.monthlyFee), 0);
}

export interface BudgetSummary {
  income: number;
  expenses: number;
  debtService: number;
  savingsDeposit: number;
  /** Indtægter minus udgifter, gældsydelser og fast opsparing. */
  surplus: number;
  /** Andel af indtægten, der går til gæld (0-1). */
  debtRatio: number;
  /** Andel af indtægten, der spares op (0-1). */
  savingsRatio: number;
}

export function summarize(
  incomes: BudgetItem[],
  expenses: BudgetItem[],
  debts: Debt[],
  savingsDeposit: number,
): BudgetSummary {
  const income = monthlyTotal(incomes);
  const exp = monthlyTotal(expenses);
  const debtService = monthlyDebtService(debts);
  const deposit = safe(savingsDeposit);
  return {
    income,
    expenses: exp,
    debtService,
    savingsDeposit: deposit,
    surplus: income - exp - debtService - deposit,
    debtRatio: income > 0 ? debtService / income : 0,
    savingsRatio: income > 0 ? deposit / income : 0,
  };
}

function safe(n: number): number {
  return Number.isFinite(n) ? n : 0;
}
