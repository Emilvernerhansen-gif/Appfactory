import { fireEvent, render, screen } from '@testing-library/react';
beforeEach(() => localStorage.clear());
import App from './App';

describe('App', () => {
  it('viser titel og faneblade', () => {
    render(<App />);
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Privatøkonomi');
    expect(screen.getAllByRole('tab').length).toBeGreaterThan(0);
  });
});

describe('tema', () => {
  it('skifter mellem automatisk, lys og mørk', () => {
    render(<App />);
    const btn = screen.getByLabelText('Skift tema');
    const start = document.documentElement.getAttribute('data-theme');
    expect(start).toBeNull();
    fireEvent.click(btn);
    expect(document.documentElement.getAttribute('data-theme')).toBe('light');
    fireEvent.click(btn);
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    fireEvent.click(btn);
    expect(document.documentElement.getAttribute('data-theme')).toBeNull();
  });
});
