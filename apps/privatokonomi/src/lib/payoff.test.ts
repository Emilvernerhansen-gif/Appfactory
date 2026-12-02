import { annuityPayment, totalInterest as loanInterest } from './loan';
import { compareStrategies, debtsNotCoveringInterest, priorityOrder, simulatePayoff, type PayoffOptions } from './payoff';
import type { Debt } from './types';

const d = (id: string, balance: number, annualRate: number, minPayment: number, monthlyFee = 0): Debt => ({
  id, name: id, balance, annualRate, minPayment, monthlyFee,
});
const base: PayoffOptions = { extraPayment: 0, strategy: 'avalanche', rollover: true, rateAdjustment: 0 };

describe('afviklingsmotor', () => {
  it('matcher annuitetsformlen for ét lån', () => {
    const p = annuityPayment(100000, 6, 120);
    const r = simulatePayoff([d('a', 100000, 6, p)], base);
    expect(r.months).toBe(120);
    expect(r.feasible).toBe(true);
    expect(r.totalInterest).toBeCloseTo(loanInterest(100000, 6, p), 0);
    expect(r.rows[r.rows.length - 1].totalBalance).toBe(0);
  });

  it('rentefrit lån betales præcist', () => {
    const r = simulatePayoff([d('a', 1000, 0, 100, 10)], base);
    expect(r.months).toBe(10);
    expect(r.totalInterest).toBe(0);
    expect(r.totalFees).toBe(100);
    expect(r.totalPaid).toBe(1100);
  });

  it('ekstra afdrag forkorter løbetid og sparer renter', () => {
    const debts = [d('a', 50000, 8, 1000)];
    const plain = simulatePayoff(debts, base);
    const extra = simulatePayoff(debts, { ...base, extraPayment: 1000 });
    expect(extra.months).toBeLessThan(plain.months);
    expect(extra.totalInterest).toBeLessThan(plain.totalInterest);
  });

  it('lavine giver færrest renter, snebold betaler mindste lån først', () => {
    const debts = [d('stor-hoj', 40000, 20, 800), d('lille-lav', 5000, 3, 200), d('mellem', 20000, 8, 400)];
    const opts = { ...base, extraPayment: 1000 };
    const av = simulatePayoff(debts, { ...opts, strategy: 'avalanche' });
    const sb = simulatePayoff(debts, { ...opts, strategy: 'snowball' });
    expect(av.totalInterest).toBeLessThan(sb.totalInterest);
    const sbFirst = [...sb.perDebt].sort((a, b) => a.payoffMonth - b.payoffMonth)[0];
    expect(sbFirst.id).toBe('lille-lav');
    // Lavine sender ekstra afdrag til lånet med højest rente
    expect(av.rows[0].debts[0].payment).toBeCloseTo(1800);
    expect(sb.rows[0].debts[1].payment).toBeCloseTo(1200);
  });

  it('rollover holder det samlede budget konstant', () => {
    const debts = [d('a', 1000, 0, 500), d('b', 10000, 0, 500)];
    const withRoll = simulatePayoff(debts, base);
    const noRoll = simulatePayoff(debts, { ...base, rollover: false });
    expect(withRoll.rows[5].totalPayment).toBe(1000);
    expect(noRoll.rows[5].totalPayment).toBe(500);
    expect(withRoll.months).toBeLessThan(noRoll.months);
    expect(withRoll.monthlyBudget).toBe(1000);
  });

  it('markerer planer der ikke går op', () => {
    const r = simulatePayoff([d('a', 100000, 24, 1000)], { ...base, maxMonths: 240 });
    expect(r.feasible).toBe(false);
    expect(r.months).toBe(Infinity);
    expect(r.perDebt[0].payoffMonth).toBe(Infinity);
  });

  it('renteændring påvirker resultatet', () => {
    const debts = [d('a', 50000, 5, 1000)];
    const up = simulatePayoff(debts, { ...base, rateAdjustment: 3 });
    const down = simulatePayoff(debts, { ...base, rateAdjustment: -10 });
    const normal = simulatePayoff(debts, base);
    expect(up.totalInterest).toBeGreaterThan(normal.totalInterest);
    expect(down.totalInterest).toBe(0); // renten kan ikke blive negativ
  });

  it('håndterer tom liste og allerede betalt gæld', () => {
    expect(simulatePayoff([], base).months).toBe(0);
    const r = simulatePayoff([d('a', 0, 5, 100)], base);
    expect(r.months).toBe(0);
    expect(r.perDebt[0].payoffMonth).toBe(0);
  });

  it('prioriterer efter strategi', () => {
    const debts = [d('a', 300, 5, 1), d('b', 100, 10, 1), d('c', 200, 1, 1)];
    const bal = debts.map((x) => x.balance);
    expect(priorityOrder(debts, bal, 'avalanche')).toEqual([1, 0, 2]);
    expect(priorityOrder(debts, bal, 'snowball')).toEqual([1, 2, 0]);
    expect(priorityOrder(debts, bal, 'order')).toEqual([0, 1, 2]);
  });

  it('sammenligner strategier', () => {
    const debts = [d('a', 20000, 18, 600), d('b', 3000, 4, 150)];
    const c = compareStrategies(debts, { ...base, extraPayment: 500 });
    expect(c.map((x) => x.key)).toEqual(['avalanche', 'snowball', 'minimum']);
    expect(c[2].result.months).toBeGreaterThan(c[0].result.months);
  });

  it('bruger lånets eget ekstra afdrag på netop det lån', () => {
    const debts = [{ ...d('a', 10000, 0, 100), extraPayment: 400 }, d('b', 10000, 0, 100)];
    const r = simulatePayoff(debts, { ...base, strategy: 'order', rollover: false });
    expect(r.rows[0].debts[0].payment).toBe(500);
    expect(r.rows[0].debts[1].payment).toBe(100);
    expect(r.perDebt[0].payoffMonth).toBe(20);
    expect(r.monthlyBudget).toBe(600);
  });

  it('ruller lånets ekstra afdrag videre, når det er betalt', () => {
    const debts = [{ ...d('a', 1000, 0, 100), extraPayment: 400 }, d('b', 10000, 0, 100)];
    const r = simulatePayoff(debts, base);
    expect(r.rows[2].debts[1].payment).toBe(600);
  });

  it('indbetaler engangsbeløb i den valgte måned', () => {
    const debts = [{ ...d('a', 10000, 0, 1000), lumpSum: 3000, lumpSumMonth: 2 }];
    const r = simulatePayoff(debts, base);
    expect(r.rows[0].totalPayment).toBe(1000);
    expect(r.rows[1].totalPayment).toBe(4000);
    expect(r.months).toBe(7);
  });

  it('overskydende engangsbeløb går til de andre lån', () => {
    const debts = [{ ...d('a', 500, 0, 500), lumpSum: 2000, lumpSumMonth: 1 }, d('b', 10000, 0, 100)];
    const r = simulatePayoff(debts, base);
    expect(r.rows[0].debts[0].payment).toBe(500);
    expect(r.rows[0].debts[1].payment).toBe(2100);
  });

  it('renteændring pr. lån påvirker kun det lån', () => {
    const plain = simulatePayoff([d('a', 50000, 5, 1000)], base);
    const up = simulatePayoff([{ ...d('a', 50000, 5, 1000), rateChange: 2 }], base);
    expect(up.totalInterest).toBeGreaterThan(plain.totalInterest);
    expect(debtsNotCoveringInterest([{ ...d('a', 100000, 10, 900), rateChange: 2 }]).length).toBe(1);
  });

  it('kun minimum ignorerer ekstra afdrag og engangsbeløb', () => {
    const debts = [{ ...d('a', 10000, 0, 100), extraPayment: 900, lumpSum: 5000 }];
    const c = compareStrategies(debts, base);
    expect(c[2].result.months).toBe(100);
    expect(c[0].result.months).toBeLessThan(10);
  });

  it('finder lån hvor ydelsen ikke dækker renten', () => {
    expect(debtsNotCoveringInterest([d('a', 100000, 12, 900), d('b', 1000, 12, 900)]).map((x) => x.id)).toEqual(['a']);
  });
});
