import { describe, expect, it } from 'vitest';
import type { Floorplan, PlanRoom, Pt } from '../src/lib/floorplan';
import { addItem, findItem, landsWhere, updateItem } from '../src/lib/planEdit';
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
  it('is not taken over a door it would overlap (it would become its transom)', () => {
    const p = updateItem(plan(), 0, 'w1', { d: 2.4 });
    expect(findItem(p, 0, 'w1')!.item.d).toBe(2.5);
    expect(landsWhere(p, 0, 'w1', 2.4)).toBe(false);
  });
  it('a window tapped onto the door (its transom) can be dragged clear of it, and its sill set', () => {
    const r = addItem(plan(), { level: 0, room: 0, loop: -1 }, 0, 2.5, 'window');
    expect(findItem(r.plan, 0, r.id)!.item.sill).toBeGreaterThan(2.1);
    const p = updateItem(r.plan, 0, r.id, { d: 3.8 });
    expect(landsWhere(p, 0, r.id, 3.8)).toBe(true);
    const q = updateItem(p, 0, r.id, { sill: 1 });
    expect(findItem(q, 0, r.id)!.item.sill).toBe(1);
  });
});
