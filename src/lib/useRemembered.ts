import { useState } from 'react';

const remembered = new Map<string, unknown>();

/** useState that survives leaving the page, so coming back from a product keeps the search. Resets when the app closes. */
export function useRemembered<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(() => (remembered.has(key) ? (remembered.get(key) as T) : initial));
  const set = (next: T) => {
    remembered.set(key, next);
    setValue(next);
  };
  return [value, set] as const;
}
