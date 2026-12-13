import type { Size3 } from './types';

/** True when a part fits the printer bed in one piece. A 90° turn on the bed is allowed; height is fixed. */
export function fitsPrinter(part: Size3, bed: Size3): boolean {
  return (
    part.h <= bed.h &&
    Math.min(part.w, part.d) <= Math.min(bed.w, bed.d) &&
    Math.max(part.w, part.d) <= Math.max(bed.w, bed.d)
  );
}

/** Tools a project needs that aren't in the owned list (case- and whitespace-insensitive). */
export function missingTools(needed: string[], owned: string[]): string[] {
  const norm = (s: string) => s.trim().toLowerCase();
  const have = new Set(owned.map(norm));
  return needed.filter((t) => !have.has(norm(t)));
}
