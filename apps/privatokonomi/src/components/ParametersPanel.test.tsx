import { fireEvent, render, screen } from '@testing-library/react';
import App from '../App';

describe('parametre', () => {
  beforeEach(() => localStorage.clear());
  it('ekstra afdrag ændrer gældfri-tidspunkt', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('tab', { name: 'Afvikling' }));
    const budget = () => screen.getByText('Gældsbudget / md.').nextSibling?.textContent;
    const before = budget();
    fireEvent.change(screen.getByLabelText('Fast ekstra afdrag (skyder)'), { target: { value: '3000' } });
    expect(budget()).not.toBe(before);
    fireEvent.change(screen.getByLabelText('Strategi'), { target: { value: 'snowball' } });
    expect((screen.getByLabelText('Strategi') as HTMLSelectElement).value).toBe('snowball');
    const saved = JSON.parse(localStorage.getItem('privatokonomi:v1')!);
    expect(saved.params.extraPayment).toBe(3000);
    expect(saved.params.strategy).toBe('snowball');
  });
});

describe('parametre pr. fane', () => {
  beforeEach(() => localStorage.clear());
  it('Afvikling viser kun gældsparametre, Opsparing kun opsparingsparametre', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('tab', { name: 'Afvikling' }));
    expect(screen.queryByLabelText('Fast ekstra afdrag')).not.toBeNull();
    expect(screen.queryByLabelText('Månedlig opsparing')).toBeNull();
    fireEvent.click(screen.getByRole('tab', { name: 'Opsparing' }));
    expect(screen.queryByLabelText('Månedlig opsparing')).not.toBeNull();
    expect(screen.queryByLabelText('Fast ekstra afdrag')).toBeNull();
    expect(screen.queryByLabelText('Strategi')).toBeNull();
  });
});
