const kr = new Intl.NumberFormat('da-DK', { style: 'currency', currency: 'DKK', maximumFractionDigits: 0 });
const krDec = new Intl.NumberFormat('da-DK', { style: 'currency', currency: 'DKK', minimumFractionDigits: 2, maximumFractionDigits: 2 });
const num = new Intl.NumberFormat('da-DK', { maximumFractionDigits: 2 });

/** Formaterer et beløb i hele kroner, fx "12.345 kr." */
export function formatKr(value: number, decimals = false): string {
  if (!Number.isFinite(value)) return '–';
  const v = Object.is(Math.round(value), -0) ? 0 : value;
  return (decimals ? krDec : kr).format(v);
}

/** Formaterer procent med op til 2 decimaler, fx "7,5 %" */
export function formatPct(value: number): string {
  if (!Number.isFinite(value)) return '–';
  return `${num.format(value)} %`;
}

export function formatNumber(value: number): string {
  return Number.isFinite(value) ? num.format(value) : '–';
}

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'maj', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec'];

/** Lægger et antal måneder til en "YYYY-MM"-streng. */
export function addMonths(startMonth: string, months: number): string {
  const [y, m] = parseMonth(startMonth);
  const total = y * 12 + (m - 1) + months;
  const ny = Math.floor(total / 12);
  const nm = total - ny * 12 + 1;
  return `${ny}-${String(nm).padStart(2, '0')}`;
}

export function parseMonth(month: string): [number, number] {
  const match = /^(\d{4})-(\d{2})$/.exec(month);
  if (!match) throw new Error(`Ugyldig måned: ${month}`);
  const m = Number(match[2]);
  if (m < 1 || m > 12) throw new Error(`Ugyldig måned: ${month}`);
  return [Number(match[1]), m];
}

/** "2026-03" -> "mar 2026" */
export function formatMonth(month: string): string {
  const [y, m] = parseMonth(month);
  return `${MONTHS[m - 1]} ${y}`;
}

/** 27 -> "2 år og 3 mdr." */
export function formatDuration(months: number): string {
  if (!Number.isFinite(months)) return 'aldrig';
  const y = Math.floor(months / 12);
  const m = months % 12;
  const parts: string[] = [];
  if (y > 0) parts.push(`${y} år`);
  if (m > 0 || y === 0) parts.push(`${m} md${m === 1 ? '.' : 'r.'}`);
  return parts.join(' og ');
}
