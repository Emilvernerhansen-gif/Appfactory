import { fireEvent, render, screen } from '@testing-library/react';
import App from '../App';

describe('opsparing og sammenligning', () => {
  beforeEach(() => localStorage.clear());
  it('viser opsparingsprognose', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('tab', { name: 'Opsparing' }));
    expect(screen.getByText('Opsparing om 10 år')).toBeTruthy();
    expect(screen.getByText('I dagens kroner')).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Horisont (skyder)'), { target: { value: '20' } });
    expect(screen.getByText('Opsparing om 20 år')).toBeTruthy();
    expect(screen.getByRole('progressbar', { name: 'Buffer opnået' })).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Buffer (skyder)'), { target: { value: '0' } });
    expect(screen.queryByRole('progressbar')).toBeNull();
  });
  it('viser strategisammenligning med billigste markeret', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('tab', { name: 'Afvikling' }));
    expect(screen.getByText('Sammenligning af strategier')).toBeTruthy();
    expect(screen.getByText('billigst')).toBeTruthy();
  });
});
