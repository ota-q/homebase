import { describe, expect, it } from 'vitest';
import type { Floorplan } from '../src/lib/floorplan';
import { CATALOG, furnitureParts, placeFurniture, type Furniture } from '../src/lib/furniture';
import { addItem, moveRoom } from '../src/lib/planEdit';
import { houseModel } from '../src/lib/houseModel';
import { OVER_DOOR } from '../src/lib/openings';

const room = { outline: [[0, 0], [4, 0], [4, 3], [0, 3]] as [number, number][], holes: [], heights: [2.6, 2.6, 2.6, 2.6], holeHeights: [], area: 12, perimeter: 14 };
const plan = (): Floorplan => ({ angle: 0, levels: [{ y: 0, height: 2.6, rooms: [{ ...room }] }] });
const ref = { level: 0, room: 0, loop: -1 };

describe('a window on a door', () => {
  it('goes above the door, as wide as it', () => {
    const d = addItem(plan(), ref, 0, 1, 'door');
    const w = addItem(d.plan, ref, 0, 1.1, 'window');
    const items = w.plan.levels[0].rooms[0].items!;
    const door = items.find((x) => x.kind === 'door')!, win = items.find((x) => x.kind === 'window')!;
    expect(win.sill).toBeCloseTo(door.sill + door.height + OVER_DOOR, 3);
    expect(win.sill + win.height).toBeLessThanOrEqual(2.6);
    expect(win.d).toBe(door.d);
    expect(win.width).toBe(door.width);
  });
  it('is lifted when an older plan has them overlapping', () => {
    const p = plan();
    p.levels[0].rooms[0].items = [
      { id: 'd', kind: 'door', loop: -1, edge: 0, d: 1, width: 0.9, height: 2.04, sill: 0 },
      { id: 'w', kind: 'window', loop: -1, edge: 0, d: 1.2, width: 1.2, height: 1.2, sill: 0.9 },
    ];
    const glass = houseModel(p).solids.filter((s) => s.m === 'glass');
    expect(glass.length).toBeGreaterThan(0);
    for (const g of glass) expect(g.c[1] - g.s[1] / 2).toBeGreaterThan(2.04);
  });
});

describe('moving a room', () => {
  it('takes its stairs and furniture along', () => {
    const p = { ...plan(), furniture: [placeFurniture(CATALOG[0], 0, [2, 1.5]), placeFurniture(CATALOG[0], 0, [9, 9])] };
    p.levels[0].stairs = [{ id: 's', at: [1, 1], angle: 0, width: 0.9, length: 3, rise: 2.6 }];
    const q = moveRoom(p, 0, 0, [1, -0.5]);
    expect(q.levels[0].rooms[0].outline[0]).toEqual([1, -0.5]);
    expect(q.levels[0].stairs![0].at).toEqual([2, 0.5]);
    expect(q.furniture[0].at).toEqual([3, 1]);
    expect(q.furniture[1].at).toEqual([9, 9]);
  });
});

describe('new furniture', () => {
  it('builds every catalogue piece from finite parts', () => {
    // pieces drawn from a 3D model (the wall oven) have no simple parts
    for (const c of CATALOG.filter((x) => !x.ikea)) {
      const parts = furnitureParts(c);
      expect(parts.length, c.name).toBeGreaterThan(0);
      for (const p of parts) for (const v of [...p.c, ...p.s]) expect(Number.isFinite(v), c.name).toBe(true);
    }
  });
  it('keeps the bed headboard low', () => {
    const bed: Furniture = placeFurniture(CATALOG.find((c) => c.id === 'bedq')!, 0, [0, 0]);
    const top = Math.max(...furnitureParts(bed).map((p) => p.c[1] + p.s[1] / 2));
    expect(top).toBeLessThan(1.0);
  });
  it('hangs wall pieces off the floor', () => {
    expect(placeFurniture(CATALOG.find((c) => c.id === 'wallshelf')!, 0, [0, 0]).lift).toBe(1.4);
    expect(placeFurniture(CATALOG.find((c) => c.id === 'fridge')!, 0, [0, 0]).lift).toBeUndefined();
  });
});
