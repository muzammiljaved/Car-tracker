import { useEffect, useState } from 'react';
import type { Collection, DocumentStore } from '@/storage';

export interface StoreState<T> {
  data: T | undefined;
  loading: boolean;
  error: Error | null;
}

/**
 * Loads a value from a store and reloads it whenever the store says it changed.
 * Works the same for localStorage today and a network database later.
 */
function useStoreValue<T>(
  load: () => Promise<T>,
  subscribe: (onChange: () => void) => () => void,
): StoreState<T> {
  const [state, setState] = useState<StoreState<T>>({
    data: undefined,
    loading: true,
    error: null,
  });

  useEffect(() => {
    let active = true; // ignore results that arrive after unmount
    let latestRequest = 0; // ignore slow responses that a newer one already replaced

    const refresh = () => {
      const request = ++latestRequest;
      load().then(
        (data) =>
          active && request === latestRequest && setState({ data, loading: false, error: null }),
        (error: Error) =>
          active && request === latestRequest && setState((s) => ({ ...s, loading: false, error })),
      );
    };

    refresh();
    const unsubscribe = subscribe(refresh);
    return () => {
      active = false;
      unsubscribe();
    };
  }, [load, subscribe]);

  return state;
}

export function useCollection<T extends { id: string }>(collection: Collection<T>) {
  return useStoreValue(collection.list, collection.subscribe);
}

export function useDocument<T>(document: DocumentStore<T>) {
  return useStoreValue(document.get, document.subscribe);
}
