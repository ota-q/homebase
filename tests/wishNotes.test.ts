import { describe, expect, it } from 'vitest';
import type { Floorplan } from '../src/lib/floorplan';
import type { Furniture } from '../src/lib/furniture';
import type { HomeNote, Lamp } from '../src/db/schema';
import { houseModel } from '../src/lib/houseModel';
import { noteAt } from '../src/scene/StickyNotes';

// a 4 × 3 room with a door in its bottom wall
const plan = (wish?: boolean): Floorplan => ({
  angle: 0,
  levels: [{ y: 0, height: 2.5, rooms: [{ outline: [[0, 0], [4, 0], [4, 3], [0, 3]], holes: [], heights: [2.5, 2.5, 2.5, 2.5], holeHeights: [], area: 12, perimeter: 14,
    items: [{ id: 'd', kind: 'door', loop: -1, edge: 0, d: 2, width: 0.9, sill: 0, height: 2.1, swing: 0, ...(wish ? { wish } : {}) }] }] }],
} as Floorplan);

describe('a door on the wishlist', () => {
  it('has its leaf marked with the door, and nothing else', () => {
    expect(houseModel(plan()).solids.some((s) => s.wish)).toBe(false);
    const s = houseModel(plan(true)).solids, w = s.filter((x) => x.wish);
    expect(w.length).toBeGreaterThan(0);
    expect(w.every((x) => x.wish === 'd')).toBe(true);
    // the leaf (a door-sized part) is among them; the walls and frame are not
    expect(w.some((x) => x.s[1] > 1.9 && x.s[0] > 0.7)).toBe(true);
    expect(w.some((x) => x.m === 'wall' || x.m === 'trim')).toBe(false);
  });
});

describe('a note stuck on a thing', () => {
  const base: HomeNote = { id: 'n', text: '', at: [9, 9, 9], level: 0, color: '#ffe680', createdAt: 0, updatedAt: 0 };
  const sofa = { id: 'f', name: 'Sofa', at: [1, 2], size: [2, 0.8, 0.9], level: 0, angle: 0 } as unknown as Furniture;
  const house = { ...plan(), furniture: [sofa] };
  it('sits on top of its piece, wherever the piece is now', () => {
    const at = noteAt({ ...base, on: { kind: 'piece', id: 'f' } }, house, []);
    expect(at[0]).toBe(1); expect(at[2]).toBe(2); expect(at[1]).toBeGreaterThan(0.8);
    const moved = noteAt({ ...base, on: { kind: 'piece', id: 'f' } }, { ...house, furniture: [{ ...sofa, at: [3, 1] }] }, []);
    expect([moved[0], moved[2]]).toEqual([3, 1]);
  });
  it('by its light, and where it was stuck for anything else (or a thing since deleted)', () => {
    const lamp = { id: 'l', position: [2, 2.4, 1] } as unknown as Lamp;
    expect(noteAt({ ...base, on: { kind: 'lamp', id: 'l' } }, house, [lamp])[0]).toBe(2);
    expect(noteAt({ ...base, on: { kind: 'item', id: 'd' } }, house, [])).toEqual([9, 9, 9]);
    expect(noteAt({ ...base, on: { kind: 'piece', id: 'gone' } }, house, [])).toEqual([9, 9, 9]);
    expect(noteAt(base, house, [])).toEqual([9, 9, 9]);
  });
});

describe('the shared house', () => {
  it('never carries the wishlist', async () => {
    const { sharedFile, withoutWishes } = await import('../src/lib/shareHouse');
    const f = { id: 'f', name: 'Sofa', wish: true } as unknown as Furniture;
    const house = { name: 'Home', plan: { ...plan(true), furniture: [f, { ...f, id: 'g', wish: undefined }] }, lamps: [{ id: 'l', wish: true } as unknown as Lamp] };
    const out = sharedFile(house as never, false);
    expect(out).not.toContain('"wish"');
    const back = withoutWishes(house as never) as unknown as { plan: { furniture: Furniture[] } };
    expect(back.plan.furniture.map((x) => x.id)).toEqual(['f', 'g']);
  });
});

describe('sinks come without a tap (to add your own)', async () => {
  const { CATALOG, furnitureParts } = await import('../src/lib/furniture');
  it.each(['sink', 'vanity', 'basin'])('%s', (id) => {
    const t = CATALOG.find((c) => c.id === id)!;
    const parts = furnitureParts({ ...t, size: t.size } as never);
    const h = t.size[1];
    // nothing stands up above the basin's rim (a tap would), and no curved gooseneck
    const rim = id === 'vanity' ? h + 0.135 : id === 'basin' ? Math.min(0.16, h * 0.5) + 0.01 : h + 0.01;
    expect(parts.some((p) => p.kind === 'torus')).toBe(false);
    // (plates lie turned flat, their height along another axis: left out)
    expect(Math.max(...parts.filter((p) => !p.rot).map((p) => p.c[1] + p.s[1] / 2))).toBeLessThanOrEqual(rim);
  });
  it('the curved-tap bathroom sink is gone from the catalogue', () => expect(CATALOG.some((c) => c.id === 'vanitycurved')).toBe(false));
});
