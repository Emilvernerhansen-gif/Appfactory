import { currentMonth, defaultState, newId } from './defaults';

describe('standarddata', () => {
  it('giver en gyldig starttilstand', () => {
    const s = defaultState();
    expect(s.version).toBe(1);
    expect(s.debts.length).toBeGreaterThan(0);
    expect(s.params.startMonth).toMatch(/^\d{4}-\d{2}$/);
  });
  it('laver unikke id’er', () => {
    const ids = new Set(Array.from({ length: 100 }, () => newId()));
    expect(ids.size).toBe(100);
  });
  it('formaterer måned', () => {
    expect(currentMonth(new Date(2026, 0, 15))).toBe('2026-01');
  });
});
