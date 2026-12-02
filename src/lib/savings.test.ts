import { simulatePayoff } from './payoff';
import { freedPayments, monthlyFromAnnual, monthsToGoal, projectSavings } from './savings';

describe('opsparing', () => {
  it('uden afkast er saldo = indskud', () => {
    const rows = projectSavings({ startBalance: 1000, monthlyDeposit: 100, annualReturn: 0, inflation: 0, months: 12 });
    expect(rows).toHaveLength(12);
    expect(rows[11].balance).toBeCloseTo(2200);
    expect(rows[11].returns).toBeCloseTo(0);
    expect(rows[11].realBalance).toBeCloseTo(2200);
  });
  it('rentes rente over et år svarer til årlig rente', () => {
    const rows = projectSavings({ startBalance: 10000, monthlyDeposit: 0, annualReturn: 5, inflation: 2, months: 12 });
    expect(rows[11].balance).toBeCloseTo(10500, 6);
    expect(rows[11].realBalance).toBeCloseTo(10500 / 1.02, 6);
    expect(monthlyFromAnnual(0)).toBe(0);
  });
  it('medregner ekstra indskud', () => {
    const rows = projectSavings({
      startBalance: 0, monthlyDeposit: 0, annualReturn: 0, inflation: 0, months: 3, extraDeposit: (m) => m * 10,
    });
    expect(rows[2].balance).toBe(60);
  });
  it('frigiver gældsydelser efter indfrielse', () => {
    const payoff = simulatePayoff(
      [{ id: 'a', name: 'a', balance: 250, annualRate: 0, minPayment: 100, monthlyFee: 0 }],
      { extraPayment: 0, strategy: 'avalanche', rollover: true, rateAdjustment: 0 },
    );
    const f = freedPayments(payoff);
    expect(payoff.months).toBe(3);
    expect(f(1)).toBe(0);
    expect(f(3)).toBe(50);
    expect(f(4)).toBe(100);
    const bad = simulatePayoff(
      [{ id: 'a', name: 'a', balance: 1e6, annualRate: 30, minPayment: 1, monthlyFee: 0 }],
      { extraPayment: 0, strategy: 'avalanche', rollover: true, rateAdjustment: 0, maxMonths: 10 },
    );
    expect(freedPayments(bad)(50)).toBe(0);
  });
  it('finder tid til mål', () => {
    const rows = projectSavings({ startBalance: 0, monthlyDeposit: 100, annualReturn: 0, inflation: 0, months: 24 });
    expect(monthsToGoal(rows, 1000)).toBe(10);
    expect(monthsToGoal(rows, 1e6)).toBe(Infinity);
    expect(monthsToGoal(rows, 10, 50)).toBe(0);
  });
});
