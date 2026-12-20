import { describe, expect, it } from 'vitest';
import type { Floorplan } from '../src/lib/floorplan';
import { CATALOG, extent, footprint, furnitureParts, placeFurniture, seedOf, TAPPED, type Furniture } from '../src/lib/furniture';
import { byName, matches, searchCatalog } from '../src/lib/catalogSearch';
import { copyOf, pasteInto } from '../src/lib/clipboard';
import { fits } from '../src/lib/furnitureMove';

const room = (x0: number, z0: number, x1: number, z1: number) => ({
  outline: [[x0, z0], [x1, z0], [x1, z1], [x0, z1]] as [number, number][], holes: [], heights: [2.6, 2.6, 2.6, 2.6], holeHeights: [], area: (x1 - x0) * (z1 - z0), perimeter: 2 * (x1 - x0 + z1 - z0),
});
const house = (furniture: Furniture[] = []): Floorplan & { furniture: Furniture[] } => ({ angle: 0, levels: [{ y: 0, height: 2.6, rooms: [room(0, 0, 4, 3)] }], furniture });
const piece = (name: string, at: [number, number] = [1, 1]) => {
  const c = CATALOG.find((x) => x.name === name);
  if (!c) throw new Error('no ' + name);
  return placeFurniture(c, 0, at, 0);
};

describe('catalogue search and order', () => {
  it('sorts A–Z, ignoring case, with numbers in order', () => {
    expect(['sofa', 'Armchair', 'Shelf 10', 'Shelf 2'].sort(byName)).toEqual(['Armchair', 'Shelf 2', 'Shelf 10', 'sofa']);
    const names = searchCatalog(CATALOG, '').map((c) => c.name);
    expect(names).toEqual([...names].sort(byName));
    expect(names.length).toBe(CATALOG.length);
  });
  it('finds pieces by the start of any word, and by kind', () => {
    expect(matches('Round rug', 'rug')).toBe(true);
    expect(matches('Umbrella plant', 'umb pla')).toBe(true);
    expect(matches('Bathtub', 'sofa')).toBe(false);
    const rugs = searchCatalog(CATALOG, 'rug').map((c) => c.name);
    expect(rugs).toEqual(expect.arrayContaining(['Rug', 'Round rug', 'Shag rug']));
    // the runner is a rug by kind, after the ones named rug
    expect(rugs.indexOf('Runner')).toBeGreaterThan(rugs.indexOf('Shag rug'));
    expect(searchCatalog(CATALOG, 'zzzz')).toEqual([]);
  });
});

describe('copy and paste', () => {
  it('a copy has its own id and everything else the same', () => {
    const f = { ...piece('Armchair'), color: '#123456' };
    const c = copyOf(house([f]), f);
    expect(c.id).not.toBe(f.id);
    expect(c).toMatchObject({ name: f.name, color: '#123456', size: f.size, at: f.at });
  });
  it('each paste lands a step further on, and stays in the room', () => {
    const f = piece('Armchair', [1, 1]);
    let h = house([f]);
    const ids: string[] = [];
    for (let n = 1; n <= 12; n++) { const r = pasteInto(h, f, n); h = r.plan as typeof h; ids.push(r.id); }
    expect(new Set(ids).size).toBe(12);
    const first = h.furniture.find((x) => x.id === ids[0])!;
    expect(first.at[0]).toBeCloseTo(1.3);
    expect(first.at[1]).toBeCloseTo(1.3);
    for (const x of h.furniture) for (const [px, pz] of footprint(x)) {
      expect(px).toBeGreaterThanOrEqual(-0.02); expect(px).toBeLessThanOrEqual(4.02);
      expect(pz).toBeGreaterThanOrEqual(-0.02); expect(pz).toBeLessThanOrEqual(3.02);
    }
  });
});

describe('bounding boxes hug the piece', () => {
  it('the umbrella plant can stand close to a wall', () => {
    const f = piece('Umbrella plant');
    const e = extent(f);
    // the leaves don't fill the whole 70 cm square the plant is sized to
    expect(e.max[0] - e.min[0]).toBeLessThan(0.6);
    // its middle 25 cm from the wall still fits, whatever its leaves' seed (each plant's leaves vary with its id)
    const seen = new Set<number>();
    for (let i = 0; seen.size < 9973 && i < 200000; i++) {
      const id = 'u' + i, sd = seedOf(id);
      if (seen.has(sd)) continue;
      seen.add(sd);
      expect(fits(house(), { ...f, id, at: [0.25, 1.5] }, 0), `seed ${sd}`).toBe(true);
    }
  });
  it('every piece\u2019s box holds all its parts and stays within its size', () => {
    for (const c of CATALOG) {
      const f = placeFurniture(c, 0, [0, 0], 0), e = extent(f);
      // across the floor, which is what placing and fitting use
      for (const a of [0, 2]) {
        expect(e.min[a]).toBeGreaterThanOrEqual(-f.size[a] / 2 - 0.06);
        expect(e.max[a]).toBeLessThanOrEqual(f.size[a] / 2 + 0.06);
        expect(e.max[a]).toBeGreaterThan(e.min[a]);
      }
    }
  });
});

describe('bathtub', () => {
  it('has a spout and a showerhead out of the wall at its short end, and no deck faucet option', () => {
    expect(TAPPED).not.toContain('bathtub');
    const f = piece('Bathtub');
    const parts = furnitureParts(f);
    const end = f.size[0] / 2;
    // on the end wall, centred across the width: the shower up high, the spout just above the rim
    const atEnd = (p: { c: number[] }) => Math.abs(p.c[0] - end) < 0.35 && Math.abs(p.c[2]) < 0.05;
    expect(parts.some((p) => p.metal && p.c[1] > f.size[1] + 0.8 && atEnd(p))).toBe(true);
    expect(parts.some((p) => p.metal && p.c[1] > f.size[1] && p.c[1] < f.size[1] + 0.4 && atEnd(p))).toBe(true);
    // nothing on the long back wall any more
    expect(parts.some((p) => p.metal && p.c[1] > f.size[1] && Math.abs(p.c[2] + f.size[2] / 2) < 0.1)).toBe(false);
  });
});
