import Dexie, { type Table } from 'dexie';

/* ---------- constants ---------- */

export const PRODUCT_TYPES = ['Engravable', 'Handmade', 'Custom'] as const;
export const SOLD_ON = ['Website', 'Facebook', 'Store'] as const;
export const MAX_PHOTOS = 4;
/** Categories a new install starts with. All of them can be renamed or deleted. */
export const STARTER_CATEGORIES = ['Bookmarks', 'Keychains', 'Mirrors', 'Pens'];
/** Shown for products and sales whose category was deleted. Never stored as a category. */
export const NO_CATEGORY = 'No category';
/** Quick picks in the expense form. Any other name can be typed. */
export const EXPENSE_PICKS = ['Ink', 'Blades', 'Electricity', 'Test materials', 'Tools', 'Ads'];
export const LOW_STOCK = 3;

export type ProductType = (typeof PRODUCT_TYPES)[number];
export type SoldOn = (typeof SOLD_ON)[number];

/* ---------- tables ---------- */

export interface Category {
  id?: number;
  name: string;
  createdAt: number;
}

/** One line under "Materials expenses" (box, packaging…), per piece. */
export interface MaterialExpense {
  name: string;
  amount: number;
}

/** Money is in pesos. Prices and expenses are per piece. */
export interface Product {
  id?: number;
  title: string;
  categoryId: number | null;
  types: ProductType[];
  material: string;
  description: string;
  origPrice: number;
  expenses: MaterialExpense[];
  sellPrice: number;
  /** Percent picked for the suggested price. Missing = use the default for the item's cost. */
  markup?: number;
  stock: number;
  createdAt: number;
  updatedAt: number;
}

/**
 * One recorded sale. Title, category and cost are copied from the product when it's saved,
 * so editing or deleting the product later never changes past reports.
 */
export interface Sale {
  id?: number;
  date: string; // YYYY-MM-DD (local)
  productId: number;
  title: string;
  category: string; // '' = no category
  qty: number;
  price: number; // each
  unitCost: number; // total expense each
  fees: number; // for the whole sale
  soldOn: SoldOn;
  /** Pcs actually taken from stock. Less than qty for made-to-order. Deleting the sale returns these. */
  stockTaken: number;
  createdAt: number;
}

/** A cost that isn't part of one product (ink, electricity…). */
export interface Expense {
  id?: number;
  date: string;
  name: string;
  amount: number;
  /** A machine or other big buy: counts in net profit, but not in the minimum percent. */
  oneTime?: boolean;
  notes: string;
  createdAt: number;
}

/** Damaged pcs. The loss counts as an other expense, never as a sale. */
export interface Damage {
  id?: number;
  date: string;
  productId: number;
  title: string;
  category: string;
  qty: number;
  lossEach: number;
  reason: string;
  stockTaken: number;
  createdAt: number;
}

export interface Photo {
  id?: number;
  productId: number;
  blob: Blob;
  createdAt: number;
}

/** Something to make or sell later. Never counted in stock, sales or reports. */
export interface Idea {
  id?: number;
  title: string;
  notes: string;
  categoryId: number | null;
  createdAt: number;
}

export interface IdeaPhoto {
  id?: number;
  ideaId: number;
  blob: Blob;
  createdAt: number;
}

/** Simple key/value number settings. */
export interface Setting {
  key: string;
  value: number;
}

export const settingKeys = {
  lastBackup: 'lastBackupAt',
  backupSnooze: 'backupSnoozeUntil',
};

/* ---------- database ---------- */

class AppDB extends Dexie {
  categories!: Table<Category, number>;
  products!: Table<Product, number>;
  sales!: Table<Sale, number>;
  expenses!: Table<Expense, number>;
  damages!: Table<Damage, number>;
  photos!: Table<Photo, number>;
  settings!: Table<Setting, string>;
  ideas!: Table<Idea, number>;
  ideaPhotos!: Table<IdeaPhoto, number>;

  constructor() {
    super('sulitManagerDB');
    // Never edit an old version — add a new one. Existing phones upgrade step by step.
    this.version(1).stores({
      categories: '++id, name',
      products: '++id, title, categoryId, updatedAt',
      sales: '++id, date, productId, category',
      expenses: '++id, date',
      damages: '++id, date, productId, category',
      photos: '++id, productId',
      settings: 'key',
    });
    this.version(2).stores({
      ideas: '++id, categoryId, createdAt',
      ideaPhotos: '++id, ideaId',
    });
    this.on('populate', (tx) => {
      const createdAt = Date.now();
      void tx.table('categories').bulkAdd(STARTER_CATEGORIES.map((name) => ({ name, createdAt })));
    });
  }
}

export const db = new AppDB();

// Ask the browser to keep data even under storage pressure (best effort on iOS)
if (typeof navigator !== 'undefined') navigator.storage?.persist?.().catch(() => {});
