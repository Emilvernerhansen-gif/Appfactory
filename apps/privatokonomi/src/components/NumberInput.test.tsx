import { fireEvent, render, screen } from '@testing-library/react';
import { NumberInput, parse } from './NumberInput';

describe('NumberInput', () => {
  it('parser danske tal', () => {
    expect(parse('1.234,5')).toBe(1234.5);
    expect(parse('7,25')).toBe(7.25);
    expect(parse('')).toBeNull();
    expect(parse('abc')).toBeNull();
    expect(parse('-')).toBeNull();
    expect(parse('7.5')).toBe(7.5);
    expect(parse('21.9')).toBe(21.9);
    expect(parse('0.25')).toBe(0.25);
    expect(parse('1.234')).toBe(1234);
    expect(parse('12.345.678')).toBe(12345678);
    expect(parse('1 500 kr.')).toBe(1500);
    expect(parse('-2,5')).toBe(-2.5);
    expect(parse('1,2,3')).toBeNull();
    expect(parse('5%')).toBe(5);
  });
  it('sender gyldige tal videre og begrænser', () => {
    const fn = vi.fn();
    render(<NumberInput label="x" value={5} min={0} max={10} onChange={fn} />);
    const input = screen.getByLabelText('x');
    fireEvent.change(input, { target: { value: '7,5' } });
    expect(fn).toHaveBeenLastCalledWith(7.5);
    fireEvent.change(input, { target: { value: '99' } });
    expect(fn).toHaveBeenLastCalledWith(10);
  });
});
