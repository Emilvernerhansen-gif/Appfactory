import { importState, serializeState } from './storage';
import type { AppState } from './types';

export interface Snapshot {
  state: AppState;
  /** Tidspunkt for seneste ændring (ms siden epoch). */
  savedAt: number;
}

/** Fjernlager for brugerens data, fx brugerens private område i claude.ai. */
export interface RemoteStore {
  load(): Promise<Snapshot | null>;
  save(snapshot: Snapshot): Promise<void>;
}

export type SyncStatus =
  | { kind: 'local' }
  | { kind: 'connecting' }
  | { kind: 'saving' }
  | { kind: 'saved'; at: number }
  | { kind: 'error'; message: string };

/** Vælger den nyeste af lokal og fjern kopi. */
export function pickNewest(local: Snapshot, remote: Snapshot | null): 'local' | 'remote' {
  return remote && remote.savedAt > local.savedAt ? 'remote' : 'local';
}

/**
 * Gemmer med forsinkelse og højst én skrivning ad gangen.
 * Kommer der nye ændringer under en skrivning, gemmes kun den seneste bagefter.
 */
export function createSaver(remote: RemoteStore, onStatus: (s: SyncStatus) => void, delayMs = 800) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let pending: Snapshot | null = null;
  let writing = false;

  async function flush(): Promise<void> {
    if (writing || !pending) return;
    const snap = pending;
    pending = null;
    writing = true;
    onStatus({ kind: 'saving' });
    try {
      await remote.save(snap);
      if (!pending) onStatus({ kind: 'saved', at: Date.now() });
    } catch (e) {
      onStatus({ kind: 'error', message: errorText(e) });
    } finally {
      writing = false;
    }
    if (pending) await flush();
  }

  return {
    schedule(snap: Snapshot) {
      pending = snap;
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => void flush(), delayMs);
    },
    /** Gemmer straks (fx når siden skjules). */
    flushNow(): Promise<void> {
      if (timer) clearTimeout(timer);
      return flush();
    },
  };
}

function errorText(e: unknown): string {
  const code = typeof e === 'object' && e && 'code' in e ? String((e as { code: unknown }).code) : '';
  if (code === 'invalid_argument' || code === 'not_granted') return 'Du har ikke adgang til at gemme i kontoen';
  if (code === 'quota_exceeded') return 'Lagerpladsen i kontoen er fuld';
  return 'Kunne ikke gemme i kontoen';
}

// ---- Forbindelse til claude.ai's lager (kun når appen åbnes via claude.ai) ----

interface DocSnap { exists: boolean; data(): Record<string, unknown> | undefined }
interface DocRef { get(): Promise<DocSnap>; set(data: Record<string, unknown>): Promise<void> }
interface DbApi { doc(path: string): DocRef }
interface UserApi { id(): Promise<string | null> }
interface ClaudeRuntime { use(name: string): Promise<unknown> }

/** Kører appen i claude.ai's visning (hvor lager i kontoen kan være tilgængeligt)? */
export function hasClaudeRuntime(): boolean {
  const runtime = (globalThis as unknown as { claude?: ClaudeRuntime }).claude;
  return !!runtime && typeof runtime.use === 'function';
}

/** Forbinder til brugerens private dokument i claude.ai, eller null hvis det ikke er muligt. */
export async function connectClaudeStore(): Promise<RemoteStore | null> {
  const runtime = (globalThis as unknown as { claude?: ClaudeRuntime }).claude;
  if (!runtime || typeof runtime.use !== 'function') return null;
  try {
    const [db, user] = (await Promise.all([runtime.use('db'), runtime.use('user')])) as [DbApi | null, UserApi | null];
    if (!db || !user) return null;
    const id = await user.id();
    if (!id) return null;
    const ref = db.doc(`data/users/${id}/privatokonomi`);
    return {
      async load() {
        const snap = await ref.get();
        const data = snap.exists ? snap.data() : undefined;
        if (!data || typeof data.json !== 'string') return null;
        return { state: importState(data.json), savedAt: Number(data.savedAt) || 0 };
      },
      async save(s) {
        await ref.set({ json: serializeState(s.state), savedAt: s.savedAt });
      },
    };
  } catch {
    return null;
  }
}
