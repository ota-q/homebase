import { describe, expect, it } from 'vitest';
import type { Floorplan, PlanRoom, Pt } from '../src/lib/floorplan';
import { addItem, findItem, landsWhere, onItem, updateItem } from '../src/lib/planEdit';
import type { WallItem } from '../src/lib/openings';

const room = (outline: Pt[], h: number, items: WallItem[]): PlanRoom => ({ outline, holes: [], heights: outline.map(() => h), holeHeights: [], area: 0, perimeter: 0, items });
// a 5 m wall, 2.8 m high, with a door in the middle
const plan = (): Floorplan => ({
  angle: 0,
  levels: [{ y: 0, height: 2.8, rooms: [room([[0, 0], [5, 0], [5, 4], [0, 4]], 2.8, [
    { id: 'dr', kind: 'door', loop: -1, edge: 0, d: 2.5, width: 0.9, sill: 0, height: 2.1 },
    { id: 'w1', kind: 'window', loop: -1, edge: 0, d: 0.8, width: 0.8, sill: 0.9, height: 1.2 },
  ])] }],
});

describe('dragging a window along its wall', () => {
  it('lands where it is dragged on clear wall', () => {
    const p = updateItem(plan(), 0, 'w1', { d: 1.4 });
    expect(landsWhere(p, 0, 'w1', 1.4)).toBe(true);
  });
  it('is not taken over a door it would overlap (it would be lifted above it)', () => {
    const p = updateItem(plan(), 0, 'w1', { d: 2.4 });
    expect(findItem(p, 0, 'w1')!.item.sill).toBeGreaterThan(2.1);
    expect(landsWhere(p, 0, 'w1', 2.4, 0.9)).toBe(false);
  });
  it('a transom (a window tapped onto the door) made narrower is its own window, and goes beside the door', () => {
    const r = addItem(plan(), { level: 0, room: 0, loop: -1 }, 0, 2.5, 'window');
    const t = findItem(r.plan, 0, r.id)!.item;
    expect(t.over).toBe('dr');
    expect(t.width).toBeCloseTo(0.9);
    // narrower: still above the door, but as narrow as it's made
    let p = updateItem(r.plan, 0, r.id, { width: 0.45 });
    expect(findItem(p, 0, r.id)!.item.width).toBe(0.45);
    expect(findItem(p, 0, r.id)!.item.over).toBeUndefined();
    // then beside the door, at the sill asked for
    p = updateItem(p, 0, r.id, { d: 3.3, sill: 0.1, height: 2 });
    expect(landsWhere(p, 0, r.id, 3.3, 0.1)).toBe(true);
  });
  it('a window tapped onto the door (its transom) can be dragged clear of it, and its sill set', () => {
    const r = addItem(plan(), { level: 0, room: 0, loop: -1 }, 0, 2.5, 'window');
    expect(findItem(r.plan, 0, r.id)!.item.sill).toBeGreaterThan(2.1);
    const p = updateItem(r.plan, 0, r.id, { d: 3.8 });
    expect(landsWhere(p, 0, r.id, 3.8)).toBe(true);
    const q = updateItem(p, 0, r.id, { sill: 1 });
    expect(findItem(q, 0, r.id)!.item.sill).toBe(1);
  });
  it('a second window put onto the door (which has its window already) is one of its own, not one inside the other', () => {
    const ref = { level: 0, room: 0, loop: -1 };
    const a = addItem(plan(), ref, 0, 2.5, 'window');
    const b = addItem(a.plan, ref, 0, 2.6, 'window');
    const ta = findItem(b.plan, 0, a.id)!.item, tb = findItem(b.plan, 0, b.id)!.item;
    expect(ta.over).toBe('dr');
    expect(tb.over).toBeUndefined();
    expect(tb.own).toBe(true);
    // a press on the second, where it is, finds it (it can be grabbed and dragged off)
    expect(onItem(b.plan, 0, b.id, [tb.d, 0], tb.sill + tb.height / 2)).toBe(true);
    expect(onItem(b.plan, 0, b.id, [tb.d + 1.5, 0], tb.sill + tb.height / 2)).toBe(false);
  });
});
