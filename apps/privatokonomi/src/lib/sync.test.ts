import { defaultState } from './defaults';
import { createSaver, pickNewest, type RemoteStore, type Snapshot, type SyncStatus } from './sync';

const snap = (savedAt: number): Snapshot => ({ state: defaultState(), savedAt });

describe('synkronisering', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('vælger den nyeste kopi', () => {
    expect(pickNewest(snap(5), snap(9))).toBe('remote');
    expect(pickNewest(snap(9), snap(5))).toBe('local');
    expect(pickNewest(snap(5), null)).toBe('local');
  });

  it('samler hurtige ændringer til én skrivning', async () => {
    const saved: number[] = [];
    const store: RemoteStore = { load: async () => null, save: async (s) => void saved.push(s.savedAt) };
    const statuses: SyncStatus['kind'][] = [];
    const saver = createSaver(store, (s) => statuses.push(s.kind), 100);
    saver.schedule(snap(1));
    saver.schedule(snap(2));
    saver.schedule(snap(3));
    await vi.advanceTimersByTimeAsync(150);
    expect(saved).toEqual([3]);
    expect(statuses).toEqual(['saving', 'saved']);
  });

  it('skriver aldrig to gange samtidig og gemmer seneste bagefter', async () => {
    const saved: number[] = [];
    let release: () => void = () => {};
    let active = 0;
    let maxActive = 0;
    const store: RemoteStore = {
      load: async () => null,
      save: (s) =>
        new Promise<void>((res) => {
          active += 1;
          maxActive = Math.max(maxActive, active);
          release = () => {
            active -= 1;
            saved.push(s.savedAt);
            res();
          };
        }),
    };
    const saver = createSaver(store, () => {}, 10);
    saver.schedule(snap(1));
    await vi.advanceTimersByTimeAsync(20);
    saver.schedule(snap(2));
    await vi.advanceTimersByTimeAsync(20);
    release();
    await vi.advanceTimersByTimeAsync(0);
    release();
    await vi.advanceTimersByTimeAsync(0);
    expect(saved).toEqual([1, 2]);
    expect(maxActive).toBe(1);
  });

  it('melder fejl uden adgang', async () => {
    const store: RemoteStore = { load: async () => null, save: async () => Promise.reject({ code: 'invalid_argument' }) };
    const statuses: SyncStatus[] = [];
    const saver = createSaver(store, (s) => statuses.push(s), 0);
    saver.schedule(snap(1));
    await vi.advanceTimersByTimeAsync(5);
    expect(statuses.at(-1)).toEqual({ kind: 'error', message: 'Du har ikke adgang til at gemme i kontoen' });
  });
});
