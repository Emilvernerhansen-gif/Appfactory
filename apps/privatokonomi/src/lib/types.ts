/** Hvor ofte et beløb forekommer. */
export type Frequency = 'weekly' | 'biweekly' | 'monthly' | 'quarterly' | 'halfyearly' | 'yearly';

export const FREQUENCY_LABELS: Record<Frequency, string> = {
  weekly: 'Ugentligt',
  biweekly: 'Hver 14. dag',
  monthly: 'Månedligt',
  quarterly: 'Kvartalsvis',
  halfyearly: 'Halvårligt',
  yearly: 'Årligt',
};

export interface BudgetItem {
  id: string;
  name: string;
  /** Beløb i kr. pr. forekomst (efter skat for indtægter). */
  amount: number;
  frequency: Frequency;
  category: string;
}

export interface Debt {
  id: string;
  name: string;
  /** Nuværende restgæld i kr. */
  balance: number;
  /** Årlig nominel rente i procent, fx 7.5 */
  annualRate: number;
  /** Minimum månedlig ydelse i kr. (inkl. renter, ekskl. gebyr). */
  minPayment: number;
  /** Fast månedligt gebyr i kr. */
  monthlyFee: number;
  /** Individuelt ekstra afdrag på netop dette lån, kr. pr. måned. */
  extraPayment?: number;
  /** Individuel renteændring for dette lån i procentpoint (kan være negativ). */
  rateChange?: number;
  /** Engangsindbetaling i kr., fx bonus eller feriepenge. */
  lumpSum?: number;
  /** Planens måned (1 = første måned), hvor engangsbeløbet indbetales. */
  lumpSumMonth?: number;
}

/** De justerbare felter pr. lån. */
export type DebtAdjustments = Required<Pick<Debt, 'extraPayment' | 'rateChange' | 'lumpSum' | 'lumpSumMonth'>>;

export const NO_ADJUSTMENTS: DebtAdjustments = { extraPayment: 0, rateChange: 0, lumpSum: 0, lumpSumMonth: 1 };

/** Lånets justeringer med standardværdier udfyldt. */
export function adjustmentsOf(d: Debt): DebtAdjustments {
  return {
    extraPayment: d.extraPayment ?? 0,
    rateChange: d.rateChange ?? 0,
    lumpSum: d.lumpSum ?? 0,
    lumpSumMonth: d.lumpSumMonth ?? 1,
  };
}

/**
 * Afviklingsstrategi:
 * - avalanche (lavine): højeste rente først
 * - snowball (snebold): mindste restgæld først
 * - order: rækkefølgen lånene er indtastet i
 */
export type Strategy = 'avalanche' | 'snowball' | 'order';

export const STRATEGY_LABELS: Record<Strategy, string> = {
  avalanche: 'Lavine (højeste rente først)',
  snowball: 'Snebold (mindste gæld først)',
  order: 'Egen rækkefølge',
};

export interface Parameters {
  /** Fast ekstra afdrag pr. måned i kr. */
  extraPayment: number;
  /** Andel (0-100 %) af det månedlige overskud, der bruges som ekstra afdrag. */
  surplusToDebtPercent: number;
  strategy: Strategy;
  /** Frigivne ydelser fra betalte lån rulles videre til næste lån. */
  rollover: boolean;
  /** Justering af alle lånerenter i procentpoint (kan være negativ). */
  rateAdjustment: number;
  /** Forventet årlig inflation i procent. */
  inflation: number;
  /** Forventet årligt afkast på opsparing i procent. */
  savingsReturn: number;
  /** Prognosehorisont for opsparing i år. */
  horizonYears: number;
  /** Startmåned for planen, format YYYY-MM. */
  startMonth: string;
}

export interface Savings {
  balance: number;
  monthlyDeposit: number;
  /** Indskyd frigivne gældsydelser i opsparingen, når al gæld er betalt. */
  addFreedPayments: boolean;
  /** Ønsket buffer målt i måneders faste udgifter (0 = intet mål). */
  bufferMonths: number;
}

export interface AppState {
  version: 1;
  incomes: BudgetItem[];
  expenses: BudgetItem[];
  debts: Debt[];
  savings: Savings;
  params: Parameters;
}
