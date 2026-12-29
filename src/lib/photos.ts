/* Photos in a form: some already saved, some just picked. */
import type { PhotoChanges } from './records';

export interface PhotoItem {
  key: string; // stable key: "db-<id>" for saved photos, "new-<n>" for unsaved
  blob: Blob;
}

interface SavedPhoto {
  id?: number;
  blob: Blob;
}

export const savedItems = (photos: SavedPhoto[]): PhotoItem[] =>
  photos.map((p) => ({ key: `db-${p.id}`, blob: p.blob }));

/** Photos copied from an idea. New to the product, so they're added when it's saved. */
export const copiedItems = (photos: SavedPhoto[]): PhotoItem[] =>
  photos.map((p) => ({ key: `new-idea-${p.id}`, blob: p.blob }));

/** What to delete and add so the saved photos match the form. */
export function photoChanges(saved: SavedPhoto[], items: PhotoItem[]): PhotoChanges {
  const keep = new Set(items.map((i) => i.key));
  return {
    removeIds: saved.filter((p) => !keep.has(`db-${p.id}`)).map((p) => p.id!),
    add: items.filter((i) => i.key.startsWith('new-')).map((i) => i.blob),
  };
}
