import { defaultState } from './defaults';
import type { AppState, BudgetItem, Debt, Frequency, Strategy } from './types';
import { FREQUENCY_LABELS, STRATEGY_LABELS } from './types';

export const STORAGE_KEY = 'privatokonomi:v1';
export const SAVED_AT_KEY = 'privatokonomi:savedAt';

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const numOr = (v: unknown, fallback: number): number =>
  typeof v === 'number' && Number.isFinite(v) ? v : typeof v === 'string' && v.trim() !== '' && Number.isFinite(Number(v)) ? Number(v) : fallback;
const strOr = (v: unknown, fallback: string): string => (typeof v === 'string' ? v : fallback);

function parseItem(v: unknown, i: number, prefix: string): BudgetItem {
  if (!isObj(v)) throw new Error(`Post nr. ${i + 1} er ugyldig`);
  const freq = v.frequency as Frequency;
  return {
    id: strOr(v.id, `${prefix}${i}`),
    name: strOr(v.name, ''),
    amount: numOr(v.amount, 0),
    frequency: freq in FREQUENCY_LABELS ? freq : 'monthly',
    category: strOr(v.category, 'Andet'),
  };
}

function parseDebt(v: unknown, i: number): Debt {
  if (!isObj(v)) throw new Error(`Lån nr. ${i + 1} er ugyldigt`);
  return {
    id: strOr(v.id, `d${i}`),
    name: strOr(v.name, `Lån ${i + 1}`),
    balance: Math.max(0, numOr(v.balance, 0)),
    annualRate: Math.max(0, numOr(v.annualRate, 0)),
    minPayment: Math.max(0, numOr(v.minPayment, 0)),
    monthlyFee: Math.max(0, numOr(v.monthlyFee, 0)),
    extraPayment: Math.max(0, numOr(v.extraPayment, 0)),
    rateChange: clamp(numOr(v.rateChange, 0), -50, 50),
    lumpSum: Math.max(0, numOr(v.lumpSum, 0)),
    lumpSumMonth: clamp(Math.round(numOr(v.lumpSumMonth, 1)), 1, 600),
  };
}

const arr = (v: unknown, name: string): unknown[] => {
  if (v === undefined) return [];
  if (!Array.isArray(v)) throw new Error(`Feltet "${name}" skal være en liste`);
  return v;
};

/** Validerer og normaliserer et ukendt objekt til AppState. Kaster ved ugyldig struktur. */
export function parseState(input: unknown): AppState {
  if (!isObj(input)) throw new Error('Filen indeholder ikke et gyldigt budget');
  if (input.version !== undefined && input.version !== 1) throw new Error(`Ukendt version: ${String(input.version)}`);
  const def = defaultState();
  const p = isObj(input.params) ? input.params : {};
  const s = isObj(input.savings) ? input.savings : {};
  const strategy = p.strategy as Strategy;
  const startMonth = strOr(p.startMonth, def.params.startMonth);
  return {
    version: 1,
    incomes: arr(input.incomes, 'incomes').map((v, i) => parseItem(v, i, 'i')),
    expenses: arr(input.expenses, 'expenses').map((v, i) => parseItem(v, i, 'e')),
    debts: arr(input.debts, 'debts').map(parseDebt),
    savings: {
      balance: Math.max(0, numOr(s.balance, def.savings.balance)),
      monthlyDeposit: Math.max(0, numOr(s.monthlyDeposit, def.savings.monthlyDeposit)),
      addFreedPayments: typeof s.addFreedPayments === 'boolean' ? s.addFreedPayments : def.savings.addFreedPayments,
      bufferMonths: clamp(numOr(s.bufferMonths, def.savings.bufferMonths), 0, 24),
    },
    params: {
      extraPayment: Math.max(0, numOr(p.extraPayment, def.params.extraPayment)),
      surplusToDebtPercent: clamp(numOr(p.surplusToDebtPercent, def.params.surplusToDebtPercent), 0, 100),
      strategy: strategy in STRATEGY_LABELS ? strategy : def.params.strategy,
      rollover: typeof p.rollover === 'boolean' ? p.rollover : def.params.rollover,
      rateAdjustment: clamp(numOr(p.rateAdjustment, 0), -50, 50),
      inflation: clamp(numOr(p.inflation, def.params.inflation), -10, 50),
      savingsReturn: clamp(numOr(p.savingsReturn, def.params.savingsReturn), -50, 50),
      horizonYears: clamp(Math.round(numOr(p.horizonYears, def.params.horizonYears)), 1, 50),
      startMonth: /^\d{4}-(0[1-9]|1[0-2])$/.test(startMonth) ? startMonth : def.params.startMonth,
    },
  };
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v));
}

export function serializeState(state: AppState): string {
  return JSON.stringify(state, null, 2);
}

/** Parser JSON-tekst fra en importeret fil. */
export function importState(text: string): AppState {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('Filen er ikke gyldig JSON');
  }
  return parseState(data);
}

export function loadState(storage: Storage | undefined = safeStorage()): AppState {
  if (!storage) return defaultState();
  try {
    const raw = storage.getItem(STORAGE_KEY);
    return raw ? importState(raw) : defaultState();
  } catch {
    return defaultState();
  }
}

/** Tidspunkt for seneste lokale ændring, 0 hvis ukendt. */
export function loadSavedAt(storage: Storage | undefined = safeStorage()): number {
  try {
    return Number(storage?.getItem(SAVED_AT_KEY)) || 0;
  } catch {
    return 0;
  }
}

export function saveState(state: AppState, storage: Storage | undefined = safeStorage(), savedAt = Date.now()): boolean {
  if (!storage) return false;
  try {
    storage.setItem(STORAGE_KEY, serializeState(state));
    storage.setItem(SAVED_AT_KEY, String(savedAt));
    return true;
  } catch {
    return false;
  }
}

function safeStorage(): Storage | undefined {
  try {
    return typeof window !== 'undefined' ? window.localStorage : undefined;
  } catch {
    return undefined;
  }
}
