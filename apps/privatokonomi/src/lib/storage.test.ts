import { defaultState } from './defaults';
import { importState, loadState, parseState, saveState, serializeState, STORAGE_KEY } from './storage';

describe('lagring', () => {
  beforeEach(() => localStorage.clear());

  it('gemmer og indlæser rundtur', () => {
    const s = defaultState();
    s.params.extraPayment = 1234;
    expect(saveState(s)).toBe(true);
    expect(loadState()).toEqual(s);
  });
  it('falder tilbage til standard ved tom eller korrupt lagring', () => {
    expect(loadState().version).toBe(1);
    localStorage.setItem(STORAGE_KEY, '{ikke json');
    expect(loadState().debts.length).toBe(defaultState().debts.length);
    expect(loadState(undefined)).toBeTruthy();
  });
  it('eksport/import rundtur', () => {
    const s = defaultState();
    expect(importState(serializeState(s))).toEqual(s);
  });
  it('afviser ugyldige filer', () => {
    expect(() => importState('nej')).toThrow('ikke gyldig JSON');
    expect(() => importState('[]')).toThrow();
    expect(() => importState('{"version":2}')).toThrow('Ukendt version');
    expect(() => importState('{"debts":"x"}')).toThrow('liste');
    expect(() => importState('{"debts":[5]}')).toThrow('Lån nr. 1');
  });
  it('begrænser justeringer pr. lån', () => {
    const s = parseState({ debts: [{ extraPayment: -5, rateChange: 99, lumpSum: '2000', lumpSumMonth: 0 }] });
    expect(s.debts[0]).toMatchObject({ extraPayment: 0, rateChange: 50, lumpSum: 2000, lumpSumMonth: 1 });
  });
  it('normaliserer og begrænser værdier', () => {
    const s = parseState({
      incomes: [{ name: 'Løn', amount: '1000', frequency: 'sjældent' }],
      debts: [{ name: 'X', balance: -5, annualRate: 'abc', minPayment: 100 }],
      params: { surplusToDebtPercent: 300, strategy: 'tilfældig', startMonth: '2026-13', horizonYears: 0 },
    });
    expect(s.incomes[0]).toMatchObject({ amount: 1000, frequency: 'monthly', category: 'Andet' });
    expect(s.debts[0]).toMatchObject({ balance: 0, annualRate: 0, minPayment: 100 });
    // gamle data uden justeringer får standardværdier
    expect(s.debts[0]).toMatchObject({ extraPayment: 0, rateChange: 0, lumpSum: 0, lumpSumMonth: 1 });
    expect(s.params.surplusToDebtPercent).toBe(100);
    expect(s.params.strategy).toBe('avalanche');
    expect(s.params.startMonth).toMatch(/^\d{4}-\d{2}$/);
    expect(s.params.startMonth).not.toBe('2026-13');
    expect(s.params.horizonYears).toBe(1);
    expect(s.expenses).toEqual([]);
  });
});
