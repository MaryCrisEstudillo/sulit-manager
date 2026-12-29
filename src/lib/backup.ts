import {
  db,
  settingKeys,
  type Category,
  type Damage,
  type Expense,
  type Idea,
  type IdeaPhoto,
  type Photo,
  type Product,
  type Sale,
  type Setting,
} from '../db';
import { blobToDataUrl, dataUrlToBlob } from './images';
import { todayISO } from './time';

const APP = 'sulit-manager';
const BACKUP_VERSION = 2; // 2 added ideas
const DAY = 24 * 60 * 60 * 1000;
const REMIND_AFTER = 30 * DAY;
const SNOOZE = 7 * DAY;

type InFile<T extends { blob: Blob }> = Omit<T, 'blob'> & { dataUrl: string };

/** Photos as text, so they fit in a JSON file. */
const toFile = <T extends { blob: Blob }>(rows: T[]): Promise<InFile<T>[]> =>
  Promise.all(rows.map(async ({ blob, ...rest }) => ({ ...rest, dataUrl: await blobToDataUrl(blob) })));
const fromFile = <T extends { blob: Blob }>(rows: InFile<T>[]) =>
  Promise.all(rows.map(async ({ dataUrl, ...rest }) => ({ ...rest, blob: await dataUrlToBlob(dataUrl) }) as unknown as T));

interface BackupFile {
  app: string;
  version: number;
  categories: Category[];
  products: Product[];
  sales: Sale[];
  expenses: Expense[];
  damages: Damage[];
  settings: Setting[];
  photos: InFile<Photo>[];
  ideas?: Idea[];
  ideaPhotos?: InFile<IdeaPhoto>[];
}

export async function buildBackup(): Promise<BackupFile> {
  const [categories, products, sales, expenses, damages, settings, ideas, photoRows, ideaPhotoRows] = await Promise.all([
    db.categories.toArray(),
    db.products.toArray(),
    db.sales.toArray(),
    db.expenses.toArray(),
    db.damages.toArray(),
    db.settings.toArray(),
    db.ideas.toArray(),
    db.photos.toArray(),
    db.ideaPhotos.toArray(),
  ]);
  const [photos, ideaPhotos] = await Promise.all([toFile(photoRows), toFile(ideaPhotoRows)]);
  return {
    app: APP,
    version: BACKUP_VERSION,
    categories,
    products,
    sales,
    expenses,
    damages,
    settings,
    ideas,
    photos,
    ideaPhotos,
  };
}

/** Save a backup file. Returns false if the share sheet was closed without saving. */
export async function exportJSON() {
  const filename = `sulit-manager-backup-${todayISO()}.json`;
  const file = new File([JSON.stringify(await buildBackup())], filename, { type: 'application/json' });

  let shared = false;
  // iPhone/Android: share sheet → "Save to Files" / iCloud Drive / Drive
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: filename });
      shared = true;
    } catch (err) {
      if ((err as Error).name === 'AbortError') return false;
    }
  }
  if (!shared) {
    const url = URL.createObjectURL(file);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000); // revoking immediately can cancel Safari downloads
  }
  await db.settings.put({ key: settingKeys.lastBackup, value: Date.now() });
  return true;
}

/** Replace everything with the contents of a backup file. Returns how many records were restored. */
export async function importJSON(text: string) {
  let data: BackupFile;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('This file is not a backup.');
  }
  const lists = ['categories', 'products', 'sales', 'expenses', 'damages', 'settings', 'photos'] as const;
  if (data?.app !== APP || lists.some((k) => !Array.isArray(data[k]))) {
    throw new Error('This file is not a Sulit Crafts Manager backup.');
  }
  if (data.version > BACKUP_VERSION) throw new Error('This backup is from a newer version. Update the app first.');

  // Decode photos before the transaction (IndexedDB transactions can't wait on fetch)
  const [photos, ideaPhotos] = await Promise.all([
    fromFile<Photo>(data.photos),
    fromFile<IdeaPhoto>(data.ideaPhotos ?? []),
  ]);

  await db.transaction('rw', db.tables, async () => {
    await Promise.all(db.tables.map((t) => t.clear()));
    await db.categories.bulkAdd(data.categories);
    await db.products.bulkAdd(data.products);
    await db.sales.bulkAdd(data.sales);
    await db.expenses.bulkAdd(data.expenses);
    await db.damages.bulkAdd(data.damages);
    await db.photos.bulkAdd(photos);
    await db.ideas.bulkAdd(data.ideas ?? []);
    await db.ideaPhotos.bulkAdd(ideaPhotos);
    await db.settings.bulkPut(data.settings);
    // What's on the phone now is exactly what's in the file
    await db.settings.put({ key: settingKeys.lastBackup, value: Date.now() });
  });
  return { products: data.products.length, sales: data.sales.length, ideas: data.ideas?.length ?? 0 };
}

/* ---------- monthly reminder ---------- */

/** Is it time to remind? Counts 30 days from the last backup, or from the first record. */
export async function backupReminder(now = Date.now()) {
  const [last, snooze, ...first] = await Promise.all([
    db.settings.get(settingKeys.lastBackup),
    db.settings.get(settingKeys.backupSnooze),
    db.products.toCollection().first(),
    db.sales.toCollection().first(),
    db.expenses.toCollection().first(),
    db.ideas.toCollection().first(),
  ]);
  const started = first.flatMap((r) => (r ? [r.createdAt] : []));
  const lastBackup = last?.value ?? null;
  const since = lastBackup ?? (started.length ? Math.min(...started) : now);
  const due = started.length > 0 && now - since >= REMIND_AFTER && now >= (snooze?.value ?? 0);
  return { due, lastBackup };
}

export const snoozeBackupReminder = (now = Date.now()) =>
  db.settings.put({ key: settingKeys.backupSnooze, value: now + SNOOZE });
