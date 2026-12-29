import type { Product } from '../db';

/** Every typed word must appear somewhere in the fields, in any order: "pen metal" finds a metal pen. */
export function matches(query: string, ...fields: string[]) {
  const text = fields.join(' ').toLowerCase();
  return query
    .toLowerCase()
    .split(/\s+/)
    .every((word) => text.includes(word));
}

/** Looks in the title, category, type, material and description. */
export const matchesProduct = (query: string, p: Product, category: string) =>
  matches(query, p.title, category, ...p.types, p.material, p.description);
