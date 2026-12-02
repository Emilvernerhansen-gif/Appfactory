import { useCallback, useEffect, useMemo, useState } from 'react';
import { defaultState } from '../lib/defaults';
import { buildPlan } from '../lib/plan';
import { loadState, saveState } from '../lib/storage';
import type { AppState } from '../lib/types';

export type Updater = (fn: (draft: AppState) => AppState) => void;

/** Central state for appen: data, persistering og afledte beregninger. */
export function useFinance() {
  const [state, setState] = useState<AppState>(() => loadState());

  useEffect(() => {
    saveState(state);
  }, [state]);

  const update: Updater = useCallback((fn) => setState((s) => fn(s)), []);
  const replace = useCallback((s: AppState) => setState(s), []);
  const reset = useCallback(() => setState(defaultState()), []);
  const plan = useMemo(() => buildPlan(state), [state]);

  return { state, update, replace, reset, plan };
}
