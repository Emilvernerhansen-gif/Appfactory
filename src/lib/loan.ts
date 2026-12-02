/** Månedlig rentesats (decimal) ud fra årlig nominel rente i procent. */
export function monthlyRate(annualPercent: number): number {
  return Math.max(0, annualPercent) / 100 / 12;
}

/** Fast månedlig ydelse (annuitet) for et lån over et givet antal måneder. */
export function annuityPayment(principal: number, annualPercent: number, months: number): number {
  if (principal <= 0) return 0;
  if (months <= 0) throw new Error('Løbetid skal være positiv');
  const r = monthlyRate(annualPercent);
  if (r === 0) return principal / months;
  return (principal * r) / (1 - Math.pow(1 + r, -months));
}

/** Restgæld efter k måneders betaling af en fast ydelse. */
export function remainingBalance(principal: number, annualPercent: number, payment: number, k: number): number {
  const r = monthlyRate(annualPercent);
  if (r === 0) return Math.max(0, principal - payment * k);
  const g = Math.pow(1 + r, k);
  return Math.max(0, principal * g - (payment * (g - 1)) / r);
}

/** Antal måneder til lånet er betalt med en fast ydelse. Infinity hvis ydelsen ikke dækker renterne. */
export function monthsToPayoff(principal: number, annualPercent: number, payment: number): number {
  if (principal <= 0) return 0;
  if (payment <= 0) return Infinity;
  const r = monthlyRate(annualPercent);
  if (r === 0) return Math.ceil(principal / payment - 1e-9);
  if (payment <= principal * r) return Infinity;
  const n = -Math.log(1 - (principal * r) / payment) / Math.log(1 + r);
  return Math.ceil(n - 1e-9);
}

/** Samlede renter ved fast ydelse til lånet er indfriet (sidste ydelse afkortes). */
export function totalInterest(principal: number, annualPercent: number, payment: number): number {
  const n = monthsToPayoff(principal, annualPercent, payment);
  if (!Number.isFinite(n)) return Infinity;
  if (n === 0) return 0;
  const r = monthlyRate(annualPercent);
  const before = remainingBalance(principal, annualPercent, payment, n - 1);
  const last = before * (1 + r);
  return payment * (n - 1) + last - principal;
}

/** Den månedlige rente, en given restgæld påføres. */
export function interestFor(balance: number, annualPercent: number): number {
  return balance * monthlyRate(annualPercent);
}

/** ÅOP-lignende effektiv årlig rente ud fra nominel rente med månedlig tilskrivning. */
export function effectiveAnnualRate(annualPercent: number): number {
  return (Math.pow(1 + monthlyRate(annualPercent), 12) - 1) * 100;
}
