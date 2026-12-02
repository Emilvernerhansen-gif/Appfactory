import { render, screen } from '@testing-library/react';
import App from './App';

describe('App', () => {
  it('viser titel og faneblade', () => {
    render(<App />);
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Privatøkonomi');
    expect(screen.getAllByRole('tab').length).toBeGreaterThan(0);
  });
});
