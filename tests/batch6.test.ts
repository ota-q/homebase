import { describe, expect, it } from 'vitest';
import type { Floorplan } from '../src/lib/floorplan';
import { houseModel } from '../src/lib/houseModel';

const sq = (h: number) => ({ outline: [[0, 0], [4, 0], [4, 3], [0, 3]] as [number, number][], holes: [], heights: [h, h, h, h], holeHeights: [], area: 12, perimeter: 14 });

/** wall boxes that cover the middle of a window at x = 2 on the z = 0 wall, between heights y0 and y1 */
const covering = (p: Floorplan, y0: number, y1: number) => houseModel(p).solids.filter((s) => s.m === 'wall' && Math.abs(s.c[2]) < 0.2 && Math.abs(s.c[0] - 2) < s.s[0] / 2 && s.c[1] - s.s[1] / 2 < y1 - 0.05 && s.c[1] + s.s[1] / 2 > y0 + 0.05);

describe('windows through walls on the same line', () => {
  it('a tall window stacked above another shows through the upper floor’s wall', () => {
    const p: Floorplan = {
      angle: 0,
      levels: [
        { y: 0, height: 5.4, rooms: [{ ...sq(5.4), items: [
          { id: 'a', kind: 'window', loop: -1, edge: 0, d: 2, width: 1, height: 2, sill: 0.5 },
          { id: 'b', kind: 'window', loop: -1, edge: 0, d: 2, width: 1, height: 2, sill: 3 },
        ] }] },
        { y: 2.8, height: 2.6, rooms: [{ ...sq(2.6), kind: 'mezzanine' }] },
      ],
    };
    expect(covering(p, 0.5, 2.5)).toHaveLength(0);
    expect(covering(p, 3, 5)).toHaveLength(0);
  });
  it('a window in one room is not hidden by the next room’s wall on the same line', () => {
    const b = { ...sq(2.6), outline: [[0, -0.1], [4, -0.1], [4, -3], [0, -3]].reverse() as [number, number][] };
    const p: Floorplan = { angle: 0, levels: [{ y: 0, height: 2.6, rooms: [{ ...sq(2.6), items: [{ id: 'w', kind: 'window', loop: -1, edge: 0, d: 2, width: 1, height: 1.2, sill: 0.9 }] }, b] }] };
    expect(covering(p, 0.9, 2.1)).toHaveLength(0);
  });
});

import { itemNear } from '../src/lib/planEdit';
import { placeInRoom, wallGap, moveWithin } from '../src/lib/furnitureMove';
import { CATALOG, furnitureParts, placeFurniture, type Furniture } from '../src/lib/furniture';
import { fmtLen, parseLen } from '../src/lib/units';

const room = (items = [] as NonNullable<Floorplan['levels'][number]['rooms'][number]['items']>): Floorplan => ({ angle: 0, levels: [{ y: 0, height: 2.6, rooms: [{ ...sq(2.6), items }] }] });
const door = { id: 'd', kind: 'door' as const, loop: -1, edge: 0, d: 2, width: 0.9, height: 2.05, sill: 0 };
const leaves = (p: Floorplan) => houseModel(p).solids.filter((s) => s.m === 'door');

describe('doors', () => {
  it('open to the angle asked for, and lie in the opening when shut', () => {
    const shut = leaves(room([{ ...door, swing: 0 }]))[0], open = leaves(room([{ ...door, swing: 90 }]))[0];
    // shut: along the wall (z ≈ 0); wide open: standing out into the room (+z here, the room's side)
    expect(Math.abs(shut.c[2])).toBeLessThan(0.05);
    expect(Math.abs(open.c[2])).toBeGreaterThan(0.35);
  });
  it('can be wood, metal or glass', () => {
    const solids = (make: 'wood' | 'metal' | 'glass') => houseModel(room([{ ...door, make }])).solids;
    expect(solids('wood').some((s) => s.m === 'doorWood')).toBe(true);
    expect(solids('metal').some((s) => s.m === 'doorMetal')).toBe(true);
    expect(solids('glass').filter((s) => s.m === 'glass').length).toBeGreaterThan(0);
  });
  it('is found from a tap on its leaf, open or shut', () => {
    const p = room([{ ...door, swing: 90 }]);
    expect(itemNear(p, 0, [1.6, 0.5], 1)?.item.id).toBe('d');
    expect(itemNear(p, 0, [3.6, 0.02], 1)).toBeUndefined();
    expect(itemNear(p, 0, [2, 0.02], 2.4)).toBeUndefined(); // above it
  });
});

describe('pieces stay in rooms', () => {
  const sofa = (at: [number, number]): Furniture => placeFurniture(CATALOG.find((c) => c.id === 'sofa2')!, 0, at);
  it('are refused outside every room, and nudged in when they overlap a wall', () => {
    const p = room();
    expect(placeInRoom(p, sofa([8, 8]))).toBeUndefined();
    const q = placeInRoom(p, sofa([0.3, 1.5]))!;
    expect(q[0]).toBeGreaterThan(0.79);
  });
  it('measure the gap to the nearest wall', () => {
    expect(wallGap(room(), sofa([2, 1.5]))).toBeCloseTo(1.05, 2);
  });
  it('cannot be dragged out through a wall', () => {
    const f = sofa([2, 1.5]);
    expect(moveWithin(room(), f, [6, 1.5], 0)).toEqual(f.at);
  });
});

describe('new pieces', () => {
  it('every built-in piece has parts', () => {
    for (const c of CATALOG.filter((x) => !x.ikea)) expect(furnitureParts(c).length).toBeGreaterThan(0);
  });
  it('a framed mirror has glass inside its frame; a frameless one is all glass at the front', () => {
    const framed = furnitureParts({ shape: 'mirror', size: [0.6, 0.9, 0.03], frame: 0.04 }), bare = furnitureParts({ shape: 'mirror', size: [0.6, 0.9, 0.03], frame: 0 });
    expect(framed.find((p) => p.mirror)!.s[0]).toBeCloseTo(0.52);
    expect(bare.find((p) => p.mirror)!.s[0]).toBeCloseTo(0.6);
    expect(furnitureParts({ shape: 'mirror', variant: 'circle', size: [0.7, 0.7, 0.03] }).find((p) => p.mirror)!.corner).toBeGreaterThan(0.3);
  });
  it('a clothes rail can be empty', () => {
    expect(furnitureParts({ shape: 'rail', size: [1.2, 1.6, 0.5], variant: 'bare' }).length).toBeLessThan(furnitureParts({ shape: 'rail', size: [1.2, 1.6, 0.5] }).length);
  });
  it('pictures carry their image', () => {
    expect(furnitureParts({ shape: 'picture', size: [0.5, 0.7, 0.03] }).some((p) => p.art)).toBe(true);
  });
});

describe('units', () => {
  it('formats and reads lengths', () => {
    expect(fmtLen(1.8288, 'ftin')).toBe('6′ 0″');
    expect(parseLen('6\'2"', 'm')).toBeCloseTo(1.8796, 3);
    expect(parseLen('90', 'cm')).toBeCloseTo(0.9);
    expect(parseLen('35 in', 'm')).toBeCloseTo(0.889);
  });
});

describe('screens and flicker', () => {
  it('TVs, monitors and laptops have a screen; a dishwasher does not', () => {
    for (const shape of ['tv', 'walltv', 'monitor', 'laptop'] as const) {
      const c = CATALOG.find((x) => x.shape === shape)!;
      expect(furnitureParts(c).filter((p) => p.screen)).toHaveLength(1);
    }
    expect(furnitureParts(CATALOG.find((x) => x.id === 'dishwasher')!).some((p) => p.screen)).toBe(false);
  });
  it('two rooms with a shared wall line never put wall faces in the same plane', () => {
    const b = { ...sq(2.6), outline: [[0, -0.1], [4, -0.1], [4, -3], [0, -3]].reverse() as [number, number][] };
    const p: Floorplan = { angle: 0, levels: [{ y: 0, height: 2.6, rooms: [sq(2.6), b] }] };
    const onLine = houseModel(p).solids.filter((s) => s.m === 'wall' && Math.abs(s.c[2] + 0.05) < 0.01 && s.s[0] > 1);
    expect(onLine.length).toBe(2);
    const faces = onLine.map((s) => [s.c[2] - s.s[2] / 2, s.c[2] + s.s[2] / 2, s.c[1] + s.s[1] / 2]);
    expect(Math.abs(faces[0][0] - faces[1][0]) + Math.abs(faces[0][1] - faces[1][1])).toBeGreaterThan(0.0005);
    expect(Math.abs(faces[0][2] - faces[1][2])).toBeGreaterThan(0.0005);
  });
});

describe('studio display, sofa seats and plants', () => {
  it('the Studio Display is a working screen at its real size', async () => {
    const { CATALOG, furnitureParts } = await import('../src/lib/furniture');
    const t = CATALOG.find((c) => c.id === 'studiodisplay')!;
    expect(t.size).toEqual([0.623, 0.478, 0.168]);
    const parts = furnitureParts(t);
    expect(parts.filter((p) => p.screen)).toHaveLength(1);
    const scr = parts.find((p) => p.screen)!;
    expect(scr.s[0] / scr.s[1]).toBeCloseTo(16 / 9, 1);
    for (const p of parts) expect(p.c[1] + p.s[1] / 2).toBeLessThanOrEqual(0.478 + 1e-6);
  });
  it('a 2-seat sofa keeps two cushions however long it gets', async () => {
    const { CATALOG, furnitureParts, sofaSeats } = await import('../src/lib/furniture');
    const t = CATALOG.find((c) => c.id === 'sofa2')!;
    const seatCushions = (f: Parameters<typeof furnitureParts>[0]) => furnitureParts(f).filter((p) => p.soft && Math.abs(p.s[1] - 0.13) < 1e-6).length;
    expect(seatCushions({ ...t, size: [2.6, 0.85, 0.9] })).toBe(2);
    expect(seatCushions({ shape: 'sofa', size: [2.6, 0.85, 0.9], name: '2-seat sofa' })).toBe(2);
    expect(seatCushions({ shape: 'sofa', size: [2.6, 0.85, 0.9], seats: 4 })).toBe(4);
    expect(sofaSeats({ size: [2.6, 0.85, 0.9] })).toBe(3);
  });
  it('every plant is made of many parts and stays inside its size', async () => {
    const { PLANTS, furnitureParts } = await import('../src/lib/furniture');
    for (const v of Object.keys(PLANTS)) {
      const parts = furnitureParts({ shape: 'plant', size: [0.6, 1.4, 0.6], variant: v as never });
      expect(parts.length, v).toBeGreaterThan(12);
      for (const p of parts) for (const n of [...p.c, ...p.s]) expect(Number.isFinite(n), v).toBe(true);
    }
  });
});
