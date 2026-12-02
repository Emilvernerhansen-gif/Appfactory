import { useEffect, useState } from 'react';

interface Props {
  value: number;
  onChange: (v: number) => void;
  min?: number;
  max?: number;
  step?: number;
  suffix?: string;
  label?: string;
  id?: string;
}

/** Talfelt der accepterer dansk komma og kun sender gyldige tal videre. */
export function NumberInput({ value, onChange, min, max, step = 1, suffix, label, id }: Props) {
  const [text, setText] = useState(format(value));

  useEffect(() => {
    setText((t) => (parse(t) === value ? t : format(value)));
  }, [value]);

  return (
    <span className="num-input">
      <input
        id={id}
        aria-label={label}
        inputMode="decimal"
        value={text}
        step={step}
        onChange={(e) => {
          setText(e.target.value);
          const n = parse(e.target.value);
          if (n !== null) onChange(clamp(n, min, max));
        }}
        onBlur={() => setText(format(clamp(parse(text) ?? value, min, max)))}
      />
      {suffix && <span className="suffix">{suffix}</span>}
    </span>
  );
}

function format(v: number): string {
  return Number.isFinite(v) ? String(v).replace('.', ',') : '';
}

/**
 * Tolker et tal skrevet på dansk eller med punktum som decimaltegn.
 * "1.234,5" -> 1234.5, "7,5" -> 7.5, "7.5" -> 7.5, "1.234" -> 1234, "12.345.678" -> 12345678.
 */
export function parse(t: string): number | null {
  let s = t.replace(/[\s\u00a0]/g, '').replace(/kr\.?$/i, '').replace(/%$/, '');
  if (s === '' || s === '-' || s === ',' || s === '.') return null;
  if (s.includes(',')) {
    // Komma er decimaltegn; punktummer er tusindtalsseparatorer
    s = s.replace(/\./g, '').replace(',', '.');
  } else if (/^-?\d{1,3}(\.\d{3})+$/.test(s)) {
    // Kun tusindtalsgrupper, fx 1.234 eller 12.345.678
    s = s.replace(/\./g, '');
  }
  if (!/^-?\d*\.?\d*$/.test(s)) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

function clamp(v: number, min?: number, max?: number): number {
  let r = v;
  if (min !== undefined) r = Math.max(min, r);
  if (max !== undefined) r = Math.min(max, r);
  return r;
}
