import { useState } from 'react';
import { formatKr } from '../lib/format';

export interface Series {
  name: string;
  color: string;
  values: number[];
  dashed?: boolean;
}

interface Props {
  series: Series[];
  /** Etiket for indeks i (0-baseret). */
  xLabel: (i: number) => string;
  height?: number;
  stacked?: boolean;
  title: string;
}

const W = 720;
const PAD = { l: 64, r: 12, t: 12, b: 28 };

/** Simpel, afhængighedsfri SVG-linjegraf med hover-værdier. */
export function LineChart({ series, xLabel, height = 260, stacked = false, title }: Props) {
  const [hover, setHover] = useState<number | null>(null);
  const n = Math.max(0, ...series.map((s) => s.values.length));
  if (n === 0) return <p className="muted">Ingen data at vise.</p>;

  const layers = stacked ? stackValues(series.map((s) => s.values), n) : series.map((s) => s.values);
  const max = niceMax(Math.max(1, ...layers.flat()));
  const min = Math.min(0, ...layers.flat());
  const H = height;
  const x = (i: number) => PAD.l + (n === 1 ? 0 : (i / (n - 1)) * (W - PAD.l - PAD.r));
  const y = (v: number) => PAD.t + (1 - (v - min) / (max - min || 1)) * (H - PAD.t - PAD.b);
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => min + t * (max - min));
  const xTicks = Math.min(6, n);
  const xIdx = Array.from({ length: xTicks }, (_, k) => Math.round((k / Math.max(1, xTicks - 1)) * (n - 1)));

  return (
    <figure className="chart">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={title}
        onMouseLeave={() => setHover(null)}
        onMouseMove={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          const px = ((e.clientX - rect.left) / rect.width) * W;
          const i = Math.round(((px - PAD.l) / (W - PAD.l - PAD.r)) * (n - 1));
          setHover(Math.min(n - 1, Math.max(0, i)));
        }}
      >
        {ticks.map((t) => (
          <g key={t}>
            <line x1={PAD.l} x2={W - PAD.r} y1={y(t)} y2={y(t)} className="grid" />
            <text x={PAD.l - 6} y={y(t) + 4} textAnchor="end" className="axis">{compact(t)}</text>
          </g>
        ))}
        {xIdx.map((i) => (
          <text key={i} x={x(i)} y={H - 8} textAnchor={i === n - 1 && n > 1 ? 'end' : 'middle'} className="axis">{xLabel(i)}</text>
        ))}
        {layers.map((vals, si) => {
          const s = series[si];
          const pts = vals.map((v, i) => `${x(i)},${y(v)}`).join(' ');
          if (stacked) {
            const below = si === 0 ? vals.map(() => 0) : layers[si - 1];
            const area = `${pts} ${below.map((v, i) => `${x(i)},${y(v)}`).reverse().join(' ')}`;
            return <polygon key={s.name} points={area} fill={s.color} fillOpacity={0.55} stroke={s.color} strokeWidth={1} />;
          }
          return <polyline key={s.name} points={pts} fill="none" stroke={s.color} strokeWidth={2.5} strokeDasharray={s.dashed ? '6 4' : undefined} />;
        })}
        {hover !== null && <line x1={x(hover)} x2={x(hover)} y1={PAD.t} y2={H - PAD.b} className="cursor" />}
      </svg>
      <figcaption className="legend">
        {series.map((s) => (
          <span key={s.name}>
            <i style={{ background: s.color }} /> {s.name}
            {hover !== null && s.values[hover] !== undefined && <strong> {formatKr(s.values[hover])}</strong>}
          </span>
        ))}
        {hover !== null && <span className="muted">{xLabel(hover)}</span>}
      </figcaption>
    </figure>
  );
}

function stackValues(values: number[][], n: number): number[][] {
  const out: number[][] = [];
  values.forEach((vals, si) => {
    out.push(Array.from({ length: n }, (_, i) => (vals[i] ?? 0) + (si > 0 ? out[si - 1][i] : 0)));
  });
  return out;
}

export function niceMax(v: number): number {
  const exp = Math.pow(10, Math.floor(Math.log10(v)));
  for (const m of [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10]) {
    if (m * exp >= v) return m * exp;
  }
  return 10 * exp;
}

function compact(v: number): string {
  const a = Math.abs(v);
  if (a >= 1e6) return `${(v / 1e6).toLocaleString('da-DK', { maximumFractionDigits: 1 })} mio.`;
  if (a >= 1e3) return `${(v / 1e3).toLocaleString('da-DK', { maximumFractionDigits: 0 })} t.`;
  return Math.round(v).toString();
}
