import { NumberInput } from './NumberInput';

interface Props {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  suffix?: string;
  hint?: string;
  onChange: (v: number) => void;
}

/** Skyder kombineret med talfelt, så værdien både kan trækkes og skrives præcist. */
export function Slider({ label, value, min, max, step = 1, suffix, hint, onChange }: Props) {
  return (
    <div className="slider">
      <div className="row space">
        <span className="slider-label">{label}</span>
        <NumberInput label={label} value={value} step={step} suffix={suffix} onChange={onChange} />
      </div>
      <input
        type="range"
        aria-label={`${label} (skyder)`}
        min={min}
        max={max}
        step={step}
        value={Math.min(max, Math.max(min, value))}
        onChange={(e) => onChange(Number(e.target.value))}
      />
      {hint && <small className="muted">{hint}</small>}
    </div>
  );
}
