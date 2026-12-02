import { act, renderHook, waitFor } from '@testing-library/react';
import { defaultState } from '../lib/defaults';
import { loadState, saveState } from '../lib/storage';
import type { RemoteStore, Snapshot } from '../lib/sync';
import { useFinance } from './useFinance';

function fakeStore(initial: Snapshot | null) {
  const writes: Snapshot[] = [];
  const store: RemoteStore = { load: async () => initial, save: async (s) => void writes.push(s) };
  return { store, writes, connect: async () => store };
}

describe('useFinance lagring', () => {
  beforeEach(() => localStorage.clear());

  it('henter nyere data fra kontoen', async () => {
    const remoteState = defaultState();
    remoteState.savings.balance = 99999;
    const { connect } = fakeStore({ state: remoteState, savedAt: Date.now() + 1000 });
    const { result } = renderHook(() => useFinance(connect));
    await waitFor(() => expect(result.current.state.savings.balance).toBe(99999));
    expect(result.current.status.kind).toBe('saved');
    expect(loadState().savings.balance).toBe(99999);
  });

  it('sender nyere lokale data til kontoen', async () => {
    const local = defaultState();
    local.savings.balance = 4242;
    saveState(local, undefined, Date.now());
    const f = fakeStore({ state: defaultState(), savedAt: 1 });
    renderHook(() => useFinance(f.connect));
    await waitFor(() => expect(f.writes.length).toBe(1), { timeout: 3000 });
    expect(f.writes[0].state.savings.balance).toBe(4242);
  });

  it('gemmer ændringer både lokalt og i kontoen', async () => {
    const f = fakeStore(null);
    const { result } = renderHook(() => useFinance(f.connect));
    await waitFor(() => expect(f.writes.length).toBe(1), { timeout: 3000 });
    act(() => result.current.update((s) => ({ ...s, savings: { ...s.savings, monthlyDeposit: 777 } })));
    expect(loadState().savings.monthlyDeposit).toBe(777);
    await waitFor(() => expect(f.writes.at(-1)?.state.savings.monthlyDeposit).toBe(777), { timeout: 3000 });
    await waitFor(() => expect(result.current.status.kind).toBe('saved'));
  });

  it('virker uden konto', async () => {
    const { result } = renderHook(() => useFinance(async () => null));
    await waitFor(() => expect(result.current.status.kind).toBe('local'));
  });
});
