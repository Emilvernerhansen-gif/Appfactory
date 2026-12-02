import { fireEvent, render, screen } from '@testing-library/react';
import App from '../App';

describe('gælds-fanen', () => {
  beforeEach(() => localStorage.clear());
  it('tilføjer, flytter og sletter lån og advarer om for lav ydelse', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('tab', { name: 'Gæld' }));
    const names = () => screen.getAllByLabelText('Lånets navn').map((e) => (e as HTMLInputElement).value);
    expect(names()).toEqual(['Kreditkort', 'Billån', 'SU-lån']);
    fireEvent.click(screen.getByLabelText('Flyt Billån op'));
    expect(names()).toEqual(['Billån', 'Kreditkort', 'SU-lån']);
    fireEvent.click(screen.getByText('+ Tilføj lån'));
    expect(names()).toHaveLength(4);
    fireEvent.click(screen.getByLabelText('Slet Kreditkort'));
    expect(names()).toEqual(['Billån', 'SU-lån', 'Nyt lån']);
    fireEvent.change(screen.getByLabelText('Ydelse Billån'), { target: { value: '10' } });
    expect(screen.getByText(/dækker ikke renterne/)).toBeTruthy();
  });
});
