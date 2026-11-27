import { useFocusEffect } from 'expo-router';
import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';

/**
 * A global "data version" counter. Every mutation calls `notifyChanged()`, and every screen
 * using `useQuery` reloads — so all totals, lists and charts stay in sync.
 */
const DataVersionContext = createContext<{ version: number; notifyChanged: () => void }>({
  version: 0,
  notifyChanged: () => {},
});

export function DataVersionProvider({ children }: { children: React.ReactNode }) {
  const [version, setVersion] = useState(0);
  const notifyChanged = useCallback(() => setVersion((v) => v + 1), []);
  return React.createElement(DataVersionContext.Provider, { value: { version, notifyChanged } }, children);
}

export function useDataChanged() {
  return useContext(DataVersionContext).notifyChanged;
}

export interface QueryState<T> {
  data: T | undefined;
  loading: boolean;
  error: string | null;
  reload: () => void;
}

/** Runs an async loader when the screen gains focus and whenever data or `deps` change. */
export function useQuery<T>(loader: () => Promise<T>, deps: unknown[] = []): QueryState<T> {
  const { version } = useContext(DataVersionContext);
  const [data, setData] = useState<T>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  const reqId = useRef(0);
  // Always call the latest loader without making it a dependency (it is a new closure every render).
  const loaderRef = useRef(loader);
  useEffect(() => {
    loaderRef.current = loader;
  });
  // Re-run when any dependency value changes (values are primitives such as ids, dates, filters).
  const depsKey = JSON.stringify(deps);

  useFocusEffect(
    useCallback(() => {
      const id = ++reqId.current;
      setLoading(true);
      loaderRef.current()
        .then((d) => {
          if (id === reqId.current) {
            setData(d);
            setError(null);
          }
        })
        .catch((e) => {
          if (id === reqId.current) setError(e instanceof Error ? e.message : String(e));
        })
        .finally(() => {
          if (id === reqId.current) setLoading(false);
        });
      // version/tick/depsKey are intentional re-run triggers; the loader is read from a ref.
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [version, tick, depsKey]),
  );

  const reload = useCallback(() => setTick((t) => t + 1), []);
  return { data, loading, error, reload };
}
