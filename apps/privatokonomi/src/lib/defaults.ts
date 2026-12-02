import { NO_ADJUSTMENTS, type AppState, type BudgetItem, type Debt } from './types';

let counter = 0;
/** Genererer et unikt id. */
export function newId(prefix = 'id'): string {
  counter += 1;
  return `${prefix}-${Date.now().toString(36)}-${counter.toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export function currentMonth(date = new Date()): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

export function emptyBudgetItem(category = 'Andet'): BudgetItem {
  return { id: newId('b'), name: '', amount: 0, frequency: 'monthly', category };
}

export function emptyDebt(): Debt {
  return { id: newId('d'), name: 'Nyt lån', balance: 0, annualRate: 0, minPayment: 0, monthlyFee: 0, ...NO_ADJUSTMENTS };
}

export const EXPENSE_CATEGORIES = [
  'Bolig',
  'Transport',
  'Mad',
  'Forsikring',
  'Abonnementer',
  'Børn',
  'Fritid',
  'Sundhed',
  'Tøj',
  'Andet',
];

export const INCOME_CATEGORIES = ['Løn', 'Overførsler', 'Bijob', 'Andet'];

export function defaultState(): AppState {
  return {
    version: 1,
    incomes: [
      { id: 'i1', name: 'Løn efter skat', amount: 26500, frequency: 'monthly', category: 'Løn' },
      { id: 'i2', name: 'Feriepenge/ferietillæg', amount: 6000, frequency: 'yearly', category: 'Løn' },
    ],
    expenses: [
      { id: 'e1', name: 'Husleje', amount: 8500, frequency: 'monthly', category: 'Bolig' },
      { id: 'e2', name: 'El, vand og varme', amount: 1200, frequency: 'monthly', category: 'Bolig' },
      { id: 'e3', name: 'Dagligvarer', amount: 3500, frequency: 'monthly', category: 'Mad' },
      { id: 'e4', name: 'Transport', amount: 900, frequency: 'monthly', category: 'Transport' },
      { id: 'e5', name: 'Forsikringer', amount: 4800, frequency: 'quarterly', category: 'Forsikring' },
      { id: 'e6', name: 'Mobil og internet', amount: 400, frequency: 'monthly', category: 'Abonnementer' },
      { id: 'e7', name: 'Streaming', amount: 250, frequency: 'monthly', category: 'Abonnementer' },
      { id: 'e8', name: 'Fritid og diverse', amount: 1500, frequency: 'monthly', category: 'Fritid' },
    ],
    debts: [
      { id: 'd1', name: 'Kreditkort', balance: 18000, annualRate: 21.9, minPayment: 900, monthlyFee: 0, ...NO_ADJUSTMENTS, extraPayment: 500 },
      { id: 'd2', name: 'Billån', balance: 85000, annualRate: 6.5, minPayment: 2100, monthlyFee: 25, ...NO_ADJUSTMENTS },
      { id: 'd3', name: 'SU-lån', balance: 120000, annualRate: 4, minPayment: 1100, monthlyFee: 0, ...NO_ADJUSTMENTS },
    ],
    savings: { balance: 15000, monthlyDeposit: 1000, addFreedPayments: true, bufferMonths: 3 },
    params: {
      extraPayment: 0,
      surplusToDebtPercent: 0,
      strategy: 'avalanche',
      rollover: true,
      rateAdjustment: 0,
      inflation: 2,
      savingsReturn: 4,
      horizonYears: 10,
      startMonth: currentMonth(),
    },
  };
}
