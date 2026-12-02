import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { defaultState } from '../lib/defaults';
import { buildPlan } from '../lib/plan';
import { loadSavedAt, loadState, saveState } from '../lib/storage';
import { connectClaudeStore, createSaver, hasClaudeRuntime, pickNewest, type RemoteStore, type SyncStatus } from '../lib/sync';
import type { AppState } from '../lib/types';

export type Updater = (fn: (draft: AppState) => AppState) => void;

/**
 * Central state for appen: data, persistering og afledte beregninger.
 * Data gemmes altid på enheden og desuden i brugerens claude.ai-konto, når appen åbnes der.
 */
export function useFinance(connect: () => Promise<RemoteStore | null> = connectClaudeStore) {
  const [state, setState] = useState<AppState>(() => loadState());
  const [status, setStatus] = useState<SyncStatus>({ kind: 'local' });
  const savedAt = useRef(loadSavedAt());
  const saver = useRef<ReturnType<typeof createSaver> | null>(null);
  /** Sat når en ændring stammer fra fjernlageret, så den ikke gemmes igen. */
  const fromRemote = useRef(false);
  const first = useRef(true);
  const connectRef = useRef(connect);

  // Forbind én gang ved opstart
  useEffect(() => {
    if (connectRef.current === connectClaudeStore && !hasClaudeRuntime()) return;
    let cancelled = false;
    setStatus({ kind: 'connecting' });
    connectRef.current()
      .then(async (remote) => {
        if (cancelled) return;
        if (!remote) {
          setStatus({ kind: 'local' });
          return;
        }
        saver.current = createSaver(remote, (s) => !cancelled && setStatus(s));
        const remoteSnap = await remote.load().catch(() => null);
        if (cancelled) return;
        const local = { state: loadState(), savedAt: savedAt.current };
        if (pickNewest(local, remoteSnap) === 'remote' && remoteSnap) {
          fromRemote.current = true;
          savedAt.current = remoteSnap.savedAt;
          saveState(remoteSnap.state, undefined, remoteSnap.savedAt);
          setState(remoteSnap.state);
          setStatus({ kind: 'saved', at: remoteSnap.savedAt });
        } else if (!remoteSnap || local.savedAt > remoteSnap.savedAt) {
          saver.current.schedule({ ...local, savedAt: local.savedAt || Date.now() });
        } else {
          setStatus({ kind: 'saved', at: remoteSnap.savedAt });
        }
      })
      .catch(() => !cancelled && setStatus({ kind: 'local' }));
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (fromRemote.current) {
      fromRemote.current = false;
      return;
    }
    savedAt.current = Date.now();
    saveState(state, undefined, savedAt.current);
    saver.current?.schedule({ state, savedAt: savedAt.current });
  }, [state]);

  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === 'hidden') void saver.current?.flushNow();
    };
    document.addEventListener('visibilitychange', onHide);
    return () => document.removeEventListener('visibilitychange', onHide);
  }, []);

  const update: Updater = useCallback((fn) => setState((s) => fn(s)), []);
  const replace = useCallback((s: AppState) => setState(s), []);
  const reset = useCallback(() => setState(defaultState()), []);
  const plan = useMemo(() => buildPlan(state), [state]);

  return { state, update, replace, reset, plan, status };
}
