import { addMonths, formatDuration, formatKr, formatMonth, formatPct, parseMonth } from './format';

const clean = (s: string) => s.replace(/\s/g, ' ');

describe('formatering', () => {
  it('formaterer kroner', () => {
    expect(clean(formatKr(12345.6))).toBe('12.346 kr.');
    expect(clean(formatKr(12345.6, true))).toBe('12.345,60 kr.');
    expect(clean(formatKr(-0.2))).toBe('0 kr.');
    expect(formatKr(NaN)).toBe('–');
  });
  it('formaterer procent', () => {
    expect(formatPct(7.5)).toBe('7,5 %');
  });
  it('regner med måneder', () => {
    expect(addMonths('2026-11', 3)).toBe('2027-02');
    expect(addMonths('2026-01', -1)).toBe('2025-12');
    expect(addMonths('2026-01', 0)).toBe('2026-01');
    expect(formatMonth('2027-05')).toBe('maj 2027');
    expect(() => parseMonth('2026-13')).toThrow();
  });
  it('formaterer varighed', () => {
    expect(formatDuration(27)).toBe('2 år og 3 mdr.');
    expect(formatDuration(12)).toBe('1 år');
    expect(formatDuration(1)).toBe('1 md.');
    expect(formatDuration(0)).toBe('0 mdr.');
    expect(formatDuration(Infinity)).toBe('aldrig');
  });
});
