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

export function parse(t: string): number | null {
  const cleaned = t.replace(/\s/g, '').replace(/\./g, '').replace(',', '.');
  if (cleaned === '' || cleaned === '-') return null;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}

function clamp(v: number, min?: number, max?: number): number {
  let r = v;
  if (min !== undefined) r = Math.max(min, r);
  if (max !== undefined) r = Math.min(max, r);
  return r;
}
