/** countOf(1, 'pc') → "1 pc"; countOf(3, 'pc') → "3 pcs" */
export const countOf = (n: number, one: string) => `${n} ${n === 1 ? one : `${one}s`}`;

/** Keep only the digits of what's typed, up to `max` of them */
export const cleanDigits = (input: string, max: number) => input.replace(/\D/g, '').slice(0, max);

/* Comparing typed text. Capitals and extra spaces at the ends never matter; what was typed is kept as is. */

/** For sort(): A to Z, so "stickers" comes before "Wall clocks" */
export const compareText = (a: string, b: string) =>
  a.trim().localeCompare(b.trim(), undefined, { sensitivity: 'base' });

/** For sort(): products by title, A to Z */
export const byTitle = (a: { title: string }, b: { title: string }) => compareText(a.title, b.title);

/** "Pens" and " pens " are the same */
export const sameText = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
