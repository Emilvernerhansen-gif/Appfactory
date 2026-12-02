import { fireEvent, render, screen, within } from '@testing-library/react';
import App from '../App';

const openPayoff = () => {
  render(<App />);
  fireEvent.click(screen.getByRole('tab', { name: 'Afvikling' }));
};
const debtFree = () =>
  within(screen.getByRole('heading', { name: 'Din plan' }).closest('section')!).getByText('Gældfri').nextElementSibling?.textContent;

describe('afvikling pr. lån', () => {
  beforeEach(() => localStorage.clear());

  it('viser ét kort pr. lån med egne skydere', () => {
    openPayoff();
    expect(screen.getAllByRole('article')).toHaveLength(3);
    const billan = screen.getByRole('article', { name: 'Plan for Billån' });
    expect(within(billan).getByLabelText('Ekstra afdrag på dette lån')).toBeTruthy();
    expect(within(billan).getByText('Betalt ud')).toBeTruthy();
  });

  it('ekstra afdrag på ét lån gemmes og ændrer planen', () => {
    openPayoff();
    const before = debtFree();
    const billan = screen.getByRole('article', { name: 'Plan for Billån' });
    fireEvent.change(within(billan).getByLabelText('Ekstra afdrag på dette lån (skyder)'), { target: { value: '2000' } });
    expect(debtFree()).not.toBe(before);
    expect(within(billan).getByText('Du sparer')).toBeTruthy();
    const saved = JSON.parse(localStorage.getItem('privatokonomi:v1')!);
    expect(saved.debts.find((d: { name: string }) => d.name === 'Billån').extraPayment).toBe(2000);
  });

  it('engangsbeløb viser månedsvalg og kan nulstilles', () => {
    openPayoff();
    const su = screen.getByRole('article', { name: 'Plan for SU-lån' });
    expect(within(su).queryByLabelText(/Måned for engangsbeløb/)).toBeNull();
    fireEvent.change(within(su).getByLabelText('Engangsbeløb (skyder)'), { target: { value: '10000' } });
    expect(within(su).getByLabelText(/Måned for engangsbeløb/)).toBeTruthy();
    fireEvent.click(within(su).getByText(/Nulstil justeringer/));
    expect(within(su).queryByLabelText(/Måned for engangsbeløb/)).toBeNull();
  });

  it('fælles indstillinger ligger under Avanceret', () => {
    openPayoff();
    const adv = screen.getByText(/Avanceret/).closest('details')!;
    fireEvent.change(within(adv).getByLabelText('Strategi'), { target: { value: 'snowball' } });
    expect(JSON.parse(localStorage.getItem('privatokonomi:v1')!).params.strategy).toBe('snowball');
  });
});

describe('parametre pr. fane', () => {
  beforeEach(() => localStorage.clear());
  it('Opsparing viser kun opsparingsparametre', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('tab', { name: 'Opsparing' }));
    expect(screen.queryByLabelText('Månedlig opsparing')).not.toBeNull();
    expect(screen.queryByLabelText('Fælles ekstra afdrag')).toBeNull();
    expect(screen.queryByLabelText('Strategi')).toBeNull();
  });
});
