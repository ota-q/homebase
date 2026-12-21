import { describe, expect, it } from 'vitest';
import type { Floorplan } from '../src/lib/floorplan';
import { addItem, findItem, itemNear } from '../src/lib/planEdit';
import { stackItems, type WallItem } from '../src/lib/openings';
import { houseModel } from '../src/lib/houseModel';

const plan = (): Floorplan => ({ angle: 0, levels: [{ y: 0, height: 2.6, rooms: [{ outline: [[0, 0], [6, 0], [6, 4], [0, 4]], holes: [], heights: [2.6, 2.6, 2.6, 2.6], holeHeights: [], area: 24, perimeter: 20 }] }] });
const ref = { level: 0, room: 0, loop: -1 };
const overlap = (p: WallItem, q: WallItem) => Math.min(p.d + p.width / 2, q.d + q.width / 2) > Math.max(p.d - p.width / 2, q.d - q.width / 2) + 0.02
  && Math.min(p.sill + p.height, q.sill + q.height) > Math.max(p.sill, q.sill) + 0.005;

describe('a window put in on a window', () => {
  it('stands on it, in line and as wide, under the ceiling', () => {
    const a = addItem(plan(), ref, 0, 3, 'window');
    const b = addItem(a.plan, ref, 0, 3.2, 'window');
    const items = b.plan.levels[0].rooms[0].items!;
    const lo = items.find((x) => x.id === a.id)!, hi = items.find((x) => x.id === b.id)!;
    expect(hi.d).toBeCloseTo(lo.d);
    expect(hi.width).toBeCloseTo(lo.width);
    expect(hi.sill).toBeCloseTo(lo.sill + lo.height);
    expect(hi.sill + hi.height).toBeLessThanOrEqual(2.6 - 0.1);
    expect(overlap(lo, hi)).toBe(false);
  });
  it('goes under it when there is no room above', () => {
    let p = addItem(plan(), ref, 0, 3, 'window');
    const top = p.id;
    p = { ...p, plan: { ...p.plan, levels: [{ ...p.plan.levels[0], rooms: [{ ...p.plan.levels[0].rooms[0], items: p.plan.levels[0].rooms[0].items!.map((x) => ({ ...x, sill: 1.4, height: 1 })) }] }] } };
    const b = addItem(p.plan, ref, 0, 3, 'window');
    const items = b.plan.levels[0].rooms[0].items!;
    const t = items.find((x) => x.id === top)!, u = items.find((x) => x.id === b.id)!;
    expect(u.sill + u.height).toBeCloseTo(t.sill);
    expect(overlap(t, u)).toBe(false);
  });
});

describe('windows saved in the same place', () => {
  const two = (): Floorplan => {
    const p = plan();
    const w = (id: string): WallItem => ({ id, kind: 'window', loop: -1, edge: 0, d: 3, width: 1.2, height: 0.7, sill: 0.9 });
    p.levels[0].rooms[0].items = [w('a'), w('b')];
    return p;
  };
  it('are drawn one above the other, sharing a frame', () => {
    const items = stackItems(two().levels[0].rooms[0].items!, () => 2.6);
    expect(overlap(items[0], items[1])).toBe(false);
    expect(items[1].sill).toBeCloseTo(1.6);
    expect(items[0].capped).toBe(true);
    expect(items[1].stacked).toBe(true);
    // no glass drawn twice in one place
    const glass = houseModel(two()).solids.filter((s) => s.m === 'glass').map((s) => s.c.map((v) => v.toFixed(3)).join());
    expect(new Set(glass).size).toBe(glass.length);
  });
  it('can each be picked where they are drawn', () => {
    const p = two();
    expect(itemNear(p, 0, [3, 0], 1.2)?.item.id).toBe('a');
    expect(itemNear(p, 0, [3, 0], 1.95)?.item.id).toBe('b');
    expect(findItem(p, 0, 'b')?.item.sill).toBeCloseTo(1.6);
  });
});

describe('a window over a door', () => {
  it('is picked by a tap on it, not the door just below', () => {
    const d = addItem(plan(), ref, 0, 2, 'door');
    const w = addItem(d.plan, ref, 0, 2, 'window');
    const win = findItem(w.plan, 0, w.id)!.item;
    expect(itemNear(w.plan, 0, [2, 0], win.sill + 0.04)?.item.id).toBe(w.id);
  });
});
