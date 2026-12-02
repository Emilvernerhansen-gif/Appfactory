import { fireEvent, render, screen } from '@testing-library/react';
import App from '../App';
import { defaultState } from '../lib/defaults';
import { saveState } from '../lib/storage';

describe('oversigt', () => {
  beforeEach(() => localStorage.clear());
  it('viser nøgletal og kan navigere', () => {
    render(<App />);
    expect(screen.getByRole('tab', { name: 'Oversigt' }).getAttribute('aria-selected')).toBe('true');
    expect(screen.getByText('Rådighedsbeløb')).toBeTruthy();
    expect(screen.getByText('Gældfri')).toBeTruthy();
    fireEvent.click(screen.getByText('Justér afviklingen →'));
    expect(screen.getByRole('tab', { name: 'Afvikling' }).getAttribute('aria-selected')).toBe('true');
  });
  it('viser advarsler ved underskud', () => {
    const s = defaultState();
    s.expenses.push({ id: 'x', name: 'Stort', amount: 50000, frequency: 'monthly', category: 'Andet' });
    saveState(s);
    render(<App />);
    expect(screen.getByText('Opmærksomhedspunkter')).toBeTruthy();
    expect(screen.getByText(/større end dine indtægter/)).toBeTruthy();
  });
});
