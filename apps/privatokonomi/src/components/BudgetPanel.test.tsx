import { fireEvent, render, screen } from '@testing-library/react';
import App from '../App';

describe('budget-fanen', () => {
  beforeEach(() => localStorage.clear());
  it('kan tilføje og slette poster', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('tab', { name: 'Budget' }));
    const before = screen.getAllByLabelText('Navn').length;
    fireEvent.click(screen.getAllByText('+ Tilføj post')[0]);
    expect(screen.getAllByLabelText('Navn').length).toBe(before + 1);
    fireEvent.click(screen.getByLabelText('Slet Husleje'));
    expect(screen.getAllByLabelText('Navn').length).toBe(before);
    expect(screen.getByText('Rådighedsbeløb')).toBeTruthy();
  });
});
