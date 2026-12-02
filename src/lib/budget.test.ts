import { byCategory, monthlyDebtService, monthlyTotal, summarize, toMonthly } from './budget';
import type { BudgetItem, Debt } from './types';

const item = (amount: number, frequency: BudgetItem['frequency'], category = 'A'): BudgetItem => ({
  id: String(Math.random()), name: 'x', amount, frequency, category,
});
const debt = (balance: number, minPayment: number, monthlyFee = 0): Debt => ({
  id: 'd', name: 'd', balance, annualRate: 5, minPayment, monthlyFee,
});

describe('budget', () => {
  it('omregner frekvenser til måned', () => {
    expect(toMonthly(1200, 'yearly')).toBe(100);
    expect(toMonthly(300, 'quarterly')).toBe(100);
    expect(toMonthly(600, 'halfyearly')).toBe(100);
    expect(toMonthly(100, 'monthly')).toBe(100);
    expect(toMonthly(12, 'weekly')).toBe(52);
    expect(toMonthly(12, 'biweekly')).toBe(26);
  });
  it('summerer og ignorerer ugyldige tal', () => {
    expect(monthlyTotal([item(100, 'monthly'), item(1200, 'yearly'), item(NaN, 'monthly')])).toBe(200);
  });
  it('grupperer efter kategori sorteret faldende', () => {
    const r = byCategory([item(100, 'monthly', 'A'), item(500, 'monthly', 'B'), item(50, 'monthly', 'A'), item(10, 'monthly', '')]);
    expect(r).toEqual([
      { category: 'B', monthly: 500 },
      { category: 'A', monthly: 150 },
      { category: 'Andet', monthly: 10 },
    ]);
  });
  it('medregner kun gæld med restgæld', () => {
    expect(monthlyDebtService([debt(100, 50, 5), debt(0, 999)])).toBe(55);
  });
  it('beregner rådighedsbeløb', () => {
    const s = summarize([item(20000, 'monthly')], [item(10000, 'monthly')], [debt(1000, 2000)], 1000);
    expect(s.surplus).toBe(7000);
    expect(s.debtRatio).toBeCloseTo(0.1);
    expect(s.savingsRatio).toBeCloseTo(0.05);
    expect(summarize([], [], [], 0).debtRatio).toBe(0);
  });
});
