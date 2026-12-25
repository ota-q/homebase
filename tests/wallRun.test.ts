import { describe, expect, it } from 'vitest';
import type { Floorplan, Pt } from '../src/lib/floorplan';
import { inOrder, runBetween, straighten } from '../src/lib/wallRun';
import { loopOf } from '../src/lib/planEdit';

describe('picking walls by their corners', () => {
  it('two corners pick the walls between them the short way round', () => {
    expect(runBetween(6, [1, 3])).toEqual([1, 2]);
    expect(runBetween(6, [5, 1])).toEqual([5, 0]);
    expect(runBetween(6, [2, 3])).toEqual([2]);
  });
  it('more corners pick the stretch that takes them all in', () => expect(runBetween(8, [6, 1, 7])).toEqual([6, 7, 0]));
  it('tells whether walls run on unbroken', () => {
    expect(inOrder(6, [0, 5, 4])).toEqual([4, 5, 0]);
    expect(inOrder(6, [0, 2])).toBeUndefined();
  });
});

describe('making a stretch one straight wall', () => {
  // a room 4 × 3 with an extra corner part way along its bottom and right walls
  const pts: Pt[] = [[0, 0], [2, 0.1], [4, 0], [4, 1.5], [4, 3], [0, 3]];
  const plan = (): Floorplan => ({ angle: 0, levels: [{ y: 0, height: 2.5, rooms: [{ outline: pts, holes: [], heights: pts.map(() => 2.5), holeHeights: [], area: 12, perimeter: 14,
    items: [{ id: 'w', kind: 'window', loop: -1, edge: 1, d: 1, width: 0.8, sill: 0.9, height: 1.2 }] }] }] } as Floorplan);
  it('drops the corners between, keeping its doors and windows', () => {
    const r = straighten(plan(), { level: 0, room: 0, loop: -1 }, runBetween(6, [0, 2]))!;
    const l = loopOf(r.plan, { level: 0, room: 0, loop: -1 })!;
    expect(l.pts).toHaveLength(5);
    expect(r.edge).toBe(0);
    expect(l.pts[0]).toEqual([0, 0]);
    expect(l.pts[1]).toEqual([4, 0]);
    expect(r.plan.levels[0].rooms[0].items![0].edge).toBe(0);
    expect(r.plan.levels[0].rooms[0].items![0].d).toBeGreaterThan(2.5);
  });
  it('round the end of the loop too', () => {
    const r = straighten(plan(), { level: 0, room: 0, loop: -1 }, runBetween(6, [5, 1]))!;
    expect(loopOf(r.plan, { level: 0, room: 0, loop: -1 })!.pts).toHaveLength(5);
  });
});
