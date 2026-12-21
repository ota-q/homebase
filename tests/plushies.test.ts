import { describe, expect, it } from 'vitest';
import { CATALOG, extent, furnitureParts, placeFurniture, weaveOf } from '../src/lib/furniture';
import { PLUSHES } from '../src/lib/plushies';

describe('plushies', () => {
  for (const id of ['tako', 'starplush', 'flameplush']) {
    it(`${id} is in the catalogue and stays inside its size`, () => {
      const t = CATALOG.find((c) => c.id === id)!;
      expect(t.shape).toBe('plush');
      const f = placeFurniture(t, 0, [0, 0]), parts = furnitureParts(f), e = extent(f);
      // one soft body sewn in one piece, in plush fabric (minky unless another is picked)
      const body = parts.filter((p) => p.blob);
      expect(body.length).toBe(1);
      expect(body[0].cloth).toBe('plush');
      expect(weaveOf(f, body[0])).toBe('minky');
      expect(weaveOf({ ...f, textile: 'knit' }, body[0])).toBe('knit');
      for (let i = 0; i < 3; i++) {
        expect(e.max[i] - e.min[i]).toBeLessThan(f.size[i] * 1.2);
        expect(e.max[i] - e.min[i]).toBeGreaterThan(f.size[i] * 0.7);
      }
      expect(e.min[1]).toBeGreaterThan(-0.01);
      // eyes: dark beads on its front
      expect(parts.filter((p) => p.color === '#16171a').length).toBeGreaterThanOrEqual(2);
    });
  }
  it('draws the plushies saved under their old names', () => {
    const t = CATALOG.find((c) => c.id === 'tako')!;
    expect(furnitureParts({ ...placeFurniture(t, 0, [0, 0]), variant: 'patrick' as never }).some((p) => p.blob)).toBe(true);
  });
  it('can be switched between the three', () => {
    expect(Object.keys(PLUSHES)).toEqual(['tako', 'star', 'flame']);
  });
});
