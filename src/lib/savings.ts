import type { PayoffResult } from './payoff';

export interface SavingsOptions {
  startBalance: number;
  monthlyDeposit: number;
  /** Forventet årligt afkast i procent (tilskrives månedligt, rentes rente). */
  annualReturn: number;
  /** Forventet årlig inflation i procent. */
  inflation: number;
  months: number;
  /** Ekstra indskud i måned m (1-baseret), fx frigivne gældsydelser. */
  extraDeposit?: (month: number) => number;
}

export interface SavingsRow {
  month: number;
  balance: number;
  /** Saldo i dagens købekraft. */
  realBalance: number;
  deposited: number;
  returns: number;
}

/** Omregner årlig procent til tilsvarende månedlig sats (geometrisk). */
export function monthlyFromAnnual(annualPercent: number): number {
  return Math.pow(1 + annualPercent / 100, 1 / 12) - 1;
}

export function projectSavings(o: SavingsOptions): SavingsRow[] {
  const r = monthlyFromAnnual(o.annualReturn);
  const inf = monthlyFromAnnual(o.inflation);
  const rows: SavingsRow[] = [];
  let balance = Math.max(0, o.startBalance);
  let deposited = balance;
  for (let m = 1; m <= o.months; m++) {
    balance *= 1 + r;
    const dep = Math.max(0, o.monthlyDeposit) + Math.max(0, o.extraDeposit?.(m) ?? 0);
    balance += dep;
    deposited += dep;
    rows.push({
      month: m,
      balance,
      realBalance: balance / Math.pow(1 + inf, m),
      deposited,
      returns: balance - deposited,
    });
  }
  return rows;
}

/**
 * Laver en funktion, der giver de frigivne gældsydelser i en given måned:
 * Når al gæld er betalt, frigives hele gældsbudgettet. Den måned gælden
 * indfries, frigives kun det ubrugte beløb.
 */
export function freedPayments(payoff: PayoffResult): (month: number) => number {
  if (!payoff.feasible) return () => 0;
  return (month: number) => {
    if (month > payoff.months) return payoff.monthlyBudget;
    if (month === payoff.months) {
      const row = payoff.rows[month - 1];
      return Math.max(0, payoff.monthlyBudget - row.totalPayment);
    }
    return 0;
  };
}

/** Antal måneder før opsparingen når et mål; Infinity hvis ikke inden for horisonten. */
export function monthsToGoal(rows: SavingsRow[], goal: number, startBalance = 0): number {
  if (startBalance >= goal) return 0;
  const hit = rows.find((r) => r.balance >= goal);
  return hit ? hit.month : Infinity;
}
