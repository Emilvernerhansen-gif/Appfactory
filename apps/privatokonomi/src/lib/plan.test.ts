import { defaultState } from './defaults';
import { buildPlan } from './plan';

describe('samlet plan', () => {
  it('beregner standardplan uden fejl', () => {
    const p = buildPlan(defaultState());
    expect(p.payoff.feasible).toBe(true);
    expect(p.savings).toHaveLength(120);
    expect(p.comparison).toHaveLength(3);
    expect(p.warnings.some((w) => w.level === 'error')).toBe(false);
  });
  it('bruger andel af overskud som ekstra afdrag', () => {
    const s = defaultState();
    s.params.extraPayment = 0;
    s.params.surplusToDebtPercent = 50;
    s.debts.forEach((d) => (d.extraPayment = 0));
    const p = buildPlan(s);
    expect(p.surplusExtra).toBeCloseTo(p.summary.surplus / 2);
    expect(p.totalExtra).toBeCloseTo(p.surplusExtra);
    expect(p.freeAfterExtra).toBeCloseTo(p.summary.surplus / 2);
  });
  it('trækker lånenes egne ekstra afdrag fra rådighedsbeløbet', () => {
    const s = defaultState();
    s.params.extraPayment = 0;
    s.debts.forEach((d) => (d.extraPayment = 0));
    const before = buildPlan(s).freeAfterExtra;
    s.debts[1].extraPayment = 700;
    const p = buildPlan(s);
    expect(p.ownExtra).toBe(700);
    expect(p.freeAfterExtra).toBeCloseTo(before - 700);
  });
  it('beregner buffermål og dato', () => {
    const s = defaultState();
    s.savings.bufferMonths = 3;
    s.savings.balance = 0;
    const p = buildPlan(s);
    expect(p.buffer.target).toBeCloseTo((p.summary.expenses + p.summary.debtService) * 3);
    expect(p.buffer.progress).toBe(0);
    expect(p.buffer.reachedMonth).toBeGreaterThan(0);
    expect(Number.isFinite(p.buffer.reachedMonth)).toBe(true);
    s.savings.balance = 1e6;
    expect(buildPlan(s).buffer.reachedMonth).toBe(0);
    s.savings.bufferMonths = 0;
    expect(buildPlan(s).buffer.target).toBe(0);
  });
  it('advarer når bufferen ikke nås', () => {
    const s = defaultState();
    s.savings = { ...s.savings, balance: 0, monthlyDeposit: 0, addFreedPayments: false, bufferMonths: 12 };
    s.params.horizonYears = 1;
    expect(buildPlan(s).warnings.map((w) => w.text).join()).toContain('buffer');
  });
  it('advarer ved underskud og voksende gæld', () => {
    const s = defaultState();
    s.expenses.push({ id: 'x', name: 'Stort', amount: 100000, frequency: 'monthly', category: 'Andet' });
    s.debts.push({ id: 'y', name: 'Kviklån', balance: 100000, annualRate: 30, minPayment: 100, monthlyFee: 0 });
    const p = buildPlan(s);
    const texts = p.warnings.map((w) => w.text).join(' ');
    expect(texts).toContain('større end dine indtægter');
    expect(texts).toContain('Kviklån');
    expect(texts).toContain('aldrig');
  });
  it('ingen ekstra afdrag uden gæld', () => {
    const s = defaultState();
    s.debts = [];
    const p = buildPlan(s);
    expect(p.totalExtra).toBe(0);
    expect(p.payoff.months).toBe(0);
  });
});
