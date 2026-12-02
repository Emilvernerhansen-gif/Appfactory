import { render, screen } from '@testing-library/react';
import { simulatePayoff } from '../lib/payoff';
import { LineChart, niceMax } from './LineChart';
import { aggregateYears } from './ScheduleTable';

describe('grafer og tabeller', () => {
  it('runder aksemaks pænt op', () => {
    expect(niceMax(87)).toBe(100);
    expect(niceMax(1234)).toBe(1500);
    expect(niceMax(210000)).toBe(250000);
  });
  it('tegner linjer og tom tilstand', () => {
    const { container } = render(
      <LineChart title="t" xLabel={(i) => String(i)} series={[{ name: 'A', color: 'red', values: [3, 2, 1] }]} />,
    );
    expect(container.querySelectorAll('polyline')).toHaveLength(1);
    render(<LineChart title="tom" xLabel={String} series={[]} />);
    expect(screen.getByText('Ingen data at vise.')).toBeTruthy();
  });
  it('tegner stablede arealer', () => {
    const { container } = render(
      <LineChart title="t" stacked xLabel={String} series={[{ name: 'A', color: 'red', values: [3, 2] }, { name: 'B', color: 'blue', values: [1, 1] }]} />,
    );
    expect(container.querySelectorAll('polygon')).toHaveLength(2);
  });
  it('samler måneder pr. år', () => {
    const r = simulatePayoff(
      [{ id: 'a', name: 'a', balance: 1400, annualRate: 0, minPayment: 100, monthlyFee: 0 }],
      { extraPayment: 0, strategy: 'avalanche', rollover: true, rateAdjustment: 0 },
    );
    const years = aggregateYears(r, '2026-11');
    expect(years.map((y) => y.label)).toEqual(['2026', '2027']);
    expect(years[0].payment).toBe(200);
    expect(years[1].payment).toBe(1200);
    expect(years[1].total).toBe(0);
  });
});
