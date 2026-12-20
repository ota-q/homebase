import { describe, expect, it } from 'vitest';
import { CATALOG, furnitureParts, HANG_PLANTS } from '../src/lib/furniture';

describe('rail of hanging plants', () => {
  const rail = CATALOG.find((c) => c.id === 'plantrail')!;
  const parts = (variant: string) => furnitureParts({ ...rail, variant: variant as never });

  it('is in the catalogue, hanging plants', () => {
    expect(rail.hang).toBe('plants');
    expect(Object.keys(HANG_PLANTS)).toContain('mixed');
  });

  it('draws each kind of plant differently, all of it inside the piece', () => {
    const seen = new Set<string>();
    for (const value of Object.keys(HANG_PLANTS)) {
      const ps = parts(value);
      expect(ps.length).toBeGreaterThan(10);
      seen.add(`${ps.length}:${[...new Set(ps.map((p) => p.color))].sort()}`);
      for (const p of ps) {
        expect(p.c[1]).toBeGreaterThan(-0.01);
        expect(p.c[1]).toBeLessThan(rail.size[1] + 0.01);
      }
    }
    expect(seen.size).toBe(Object.keys(HANG_PLANTS).length);
  });
});
