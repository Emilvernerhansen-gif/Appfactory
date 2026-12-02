import {
  annuityPayment, effectiveAnnualRate, interestFor, monthsToPayoff, remainingBalance, totalInterest,
} from './loan';

describe('lånematematik', () => {
  it('beregner annuitetsydelse', () => {
    // 100.000 kr. over 10 år ved 6 % ≈ 1.110,21 kr.
    expect(annuityPayment(100000, 6, 120)).toBeCloseTo(1110.21, 2);
    expect(annuityPayment(1200, 0, 12)).toBe(100);
    expect(annuityPayment(0, 5, 12)).toBe(0);
    expect(() => annuityPayment(100, 5, 0)).toThrow();
  });
  it('restgæld er 0 efter fuld løbetid', () => {
    const p = annuityPayment(100000, 6, 120);
    expect(remainingBalance(100000, 6, p, 120)).toBeCloseTo(0, 4);
    expect(remainingBalance(100000, 6, p, 0)).toBe(100000);
    expect(remainingBalance(1200, 0, 100, 6)).toBe(600);
  });
  it('beregner løbetid', () => {
    const p = annuityPayment(100000, 6, 120);
    expect(monthsToPayoff(100000, 6, p)).toBe(120);
    expect(monthsToPayoff(1200, 0, 100)).toBe(12);
    expect(monthsToPayoff(100000, 12, 1000)).toBe(Infinity);
    expect(monthsToPayoff(0, 12, 1000)).toBe(0);
    expect(monthsToPayoff(100, 12, 0)).toBe(Infinity);
  });
  it('beregner samlede renter', () => {
    const p = annuityPayment(100000, 6, 120);
    expect(totalInterest(100000, 6, p)).toBeCloseTo(p * 120 - 100000, 2);
    expect(totalInterest(1200, 0, 100)).toBeCloseTo(0, 8);
    expect(totalInterest(100000, 12, 500)).toBe(Infinity);
  });
  it('beregner renter og effektiv rente', () => {
    expect(interestFor(12000, 12)).toBeCloseTo(120);
    expect(effectiveAnnualRate(12)).toBeCloseTo(12.6825, 3);
  });
});
