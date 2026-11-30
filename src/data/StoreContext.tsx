import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { DataStore, StoreEvent } from './DataStore.ts';
import { createStore } from './createStore.ts';

const StoreContext = createContext<DataStore | null>(null);

export function StoreProvider({ children, store }: { children: ReactNode; store?: DataStore }) {
  const value = useMemo(() => store ?? createStore(), [store]);
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): DataStore {
  const s = useContext(StoreContext);
  if (!s) throw new Error('useStore must be used inside <StoreProvider>');
  return s;
}

/**
 * Load something from the store and reload it whenever a matching change happens.
 * `deps` lists the event types that should trigger a reload.
 */
export function useStoreQuery<T>(load: (s: DataStore) => Promise<T>, deps: StoreEvent['type'][]): { data: T | undefined; loading: boolean } {
  const store = useStore();
  const [data, setData] = useState<T>();
  const [loading, setLoading] = useState(true);
  const key = deps.join(',');
  useEffect(() => {
    let alive = true;
    const run = () => load(store).then((d) => { if (alive) { setData(d); setLoading(false); } });
    run();
    const off = store.subscribe((e) => { if (e.type === 'all' || deps.includes(e.type)) run(); });
    return () => { alive = false; off(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store, key]);
  return { data, loading };
}
