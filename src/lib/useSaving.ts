import { useState } from 'react';
import { tell } from './dialog';

/** Runs a form's save once at a time. If it fails, shows why and lets the person try again. */
export function useSaving() {
  const [saving, setSaving] = useState(false);
  async function save(work: () => Promise<void>) {
    if (saving) return;
    setSaving(true);
    try {
      await work();
    } catch (err) {
      void tell('Could not save: ' + (err as Error).message);
      setSaving(false);
    }
  }
  return [saving, save] as const;
}
