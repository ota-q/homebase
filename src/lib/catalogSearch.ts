import { SHAPES, type FurnitureType } from './furniture';

/** A–Z, ignoring case and accents, with numbers in order ("Shelf 2" before "Shelf 10"). */
const collator = new Intl.Collator(undefined, { sensitivity: 'base', numeric: true });
export const byName = (a: string, b: string) => collator.compare(a, b);

const fold = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/** Every word of the query starts a word in the text (so "arm ch" finds "Armchair", "rug" finds "Round rug"). */
export function matches(text: string, query: string): boolean {
  const words = fold(query).split(/\s+/).filter(Boolean);
  if (!words.length) return true;
  const t = fold(text);
  const starts = t.split(/[^a-z0-9]+/).filter(Boolean);
  return words.every((w) => starts.some((s) => s.startsWith(w)) || t.includes(w));
}

/** The catalogue, A–Z, narrowed to the pieces whose name or kind matches the query. Pieces whose name matches come first. */
export function searchCatalog<T extends Pick<FurnitureType, 'name' | 'shape'>>(list: T[], query: string): T[] {
  const sorted = [...list].sort((a, b) => byName(a.name, b.name));
  if (!query.trim()) return sorted;
  const byTitle = sorted.filter((c) => matches(c.name, query));
  const byKind = sorted.filter((c) => !byTitle.includes(c) && matches(`${c.shape} ${SHAPES[c.shape] ?? ''}`, query));
  return [...byTitle, ...byKind];
}
