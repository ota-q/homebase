import { describe, expect, it } from 'vitest';
import { CATALOG, clothOf, furnitureParts, placeFurniture, railAt, railReach, weaveOf, WEAVES, type Furniture } from '../src/lib/furniture';
import { longWidth } from '../src/lib/floors';
import { WEAVE_LOOK } from '../src/scene/fabricTextures';

const piece = (id: string, angle = 0.7): Furniture => placeFurniture(CATALOG.find((c) => c.id === id)!, 0, [1, 2], angle);
/** Where a piece's back (its −z face) is, in world x/z. */
const back = (f: Furniture) => [f.at[0] - Math.sin(f.angle) * f.size[2] / 2, f.at[1] - Math.cos(f.angle) * f.size[2] / 2];

describe('wall rail out from the wall', () => {
  it('keeps the usual distance until one is set', () => {
    expect(railReach(piece('wallrail'))).toBeCloseTo(0.15);
    expect(railReach(piece('towelrail'))).toBeCloseTo(0.07);
    expect(railReach(piece('plantrail'))).toBeCloseTo(0.07);
  });

  it('moves the bar out, lengthens the brackets, and keeps the back on the wall', () => {
    for (const id of ['wallrail', 'towelrail', 'plantrail']) {
      const f = piece(id), g = { ...f, ...railAt(f, 0.25) };
      expect(railReach(g)).toBeCloseTo(0.25);
      expect(back(g)[0]).toBeCloseTo(back(f)[0], 6);
      expect(back(g)[1]).toBeCloseTo(back(f)[1], 6);
      const bar = furnitureParts(g)[0];
      expect(bar.c[2]).toBeCloseTo(-g.size[2] / 2 + 0.25, 6);
      // nothing hangs behind the wall
      for (const p of furnitureParts(g)) expect(p.c[2]).toBeGreaterThan(-g.size[2] / 2 - 1e-6);
    }
  });

  it('clothes hang across the bar, clear of the wall, however close it comes', () => {
    const f = piece('wallrail'), g = { ...f, ...railAt(f, 0.08) };
    expect(g.size[2]).toBeCloseTo(0.16);
    const coats = furnitureParts(g).filter((p) => p.cloth === 'garment');
    for (const c of coats) expect(c.c[2] - c.s[2] / 2).toBeGreaterThan(-g.size[2] / 2 - 1e-6);
  });

  it('stays between its limits', () => {
    const f = piece('towelrail');
    expect(railAt(f, 5).reach).toBe(0.6);
    expect(railAt(f, 0).reach).toBe(0.03);
  });
});

describe('textiles', () => {
  it('offers the six weaves, each with a look', () => {
    expect(Object.keys(WEAVES).sort()).toEqual(['canvas', 'corduroy', 'cotton', 'knit', 'minky', 'organza']);
    for (const w of Object.keys(WEAVES) as (keyof typeof WEAVES)[]) expect(WEAVE_LOOK[w].per).toBeGreaterThan(0);
    expect(WEAVE_LOOK.organza.opacity).toBeLessThan(1);
    expect(WEAVE_LOOK.corduroy.opacity).toBe(1);
  });

  it('a textile takes its own weave; upholstery and clothes the piece’s; towels stay terry', () => {
    const bed = { ...piece(CATALOG.find((c) => c.shape === 'bed')!.id), textile: 'canvas' as const, fabrics: { duvet: { weave: 'organza' as const } } };
    expect(weaveOf(bed, { fabric: 'duvet', cloth: 'weave' })).toBe('organza');
    expect(weaveOf(bed, { fabric: 'pillows', cloth: 'weave' })).toBeUndefined();
    expect(weaveOf(bed, { cloth: 'weave' })).toBe('canvas');
    expect(weaveOf(bed, { cloth: 'garment' })).toBe('canvas');
    expect(weaveOf(bed, { cloth: 'towel' })).toBeUndefined();
  });

  it('knows which pieces have upholstery or clothes to choose a fabric for', () => {
    const sofa = CATALOG.find((c) => c.shape === 'sofa')!;
    expect(clothOf(furnitureParts(piece(sofa.id)))).toBe('upholstery');
    expect(clothOf(furnitureParts(piece('wallrail')))).toBe('clothes');
    expect(clothOf(furnitureParts(piece('towelrail')))).toBeUndefined();
  });
});

describe('long tiles', () => {
  it('are 4 : 1 unless a width is given', () => {
    expect(longWidth({ size: 0.6 })).toBeCloseTo(0.15);
    expect(longWidth({ size: 0.6, ratio: 2 })).toBeCloseTo(0.3);
  });
});
