import { describe, expect, it } from 'vitest';
import type { Floorplan, Pt } from '../src/lib/floorplan';
import {
  addHole, addLevel, addRoom, deleteHole, deleteRoom, deleteVertex, edgeLength, inRoom, insertVertex,
  moveEdge, moveVertex, setEdgeHeight, setEdgeLength, snapCorner, type LoopRef,
  addItem, updateItem, deleteItem, findItem, nearestWall, itemCentre, addStair, stairCorners, setRoom,
} from '../src/lib/planEdit';

// an L: 6×3 plus 3×2 on top of the left half, counter-clockwise
const L: Pt[] = [[0, 0], [6, 0], [6, 3], [3, 3], [3, 5], [0, 5]];
const plan = (): Floorplan => ({
  angle: 0,
  levels: [{ y: 0, height: 2.6, rooms: [{ outline: L, holes: [], heights: L.map(() => 2.6), holeHeights: [], area: 24, perimeter: 22 }] }],
});
const O: LoopRef = { level: 0, room: 0, loop: -1 };
const room = (p: Floorplan) => p.levels[0].rooms[0];
const close = (a: Pt[], b: Pt[]) => a.forEach((p, i) => { expect(p[0]).toBeCloseTo(b[i][0], 6); expect(p[1]).toBeCloseTo(b[i][1], 6); });

describe('plan editing', () => {
  it('moves a corner and recomputes the area', () => {
    const p = moveVertex(plan(), O, 1, [7, 0]);
    expect(room(p).outline[1]).toEqual([7, 0]);
    expect(room(p).area).toBeCloseTo(25.5, 6);
    expect(room(plan()).outline[1]).toEqual([6, 0]); // untouched
  });

  it('slides a wall out, keeping its neighbours attached and square', () => {
    // wall 1 runs (6,0)→(6,3); its left is into the room, so −0.5 pushes it out to x = 6.5
    const p = moveEdge(plan(), O, 1, -0.5);
    close(room(p).outline, [[0, 0], [6.5, 0], [6.5, 3], [3, 3], [3, 5], [0, 5]]);
    expect(room(p).area).toBeCloseTo(25.5, 6);
  });

  it('sets a wall length by moving the next wall with it', () => {
    const p = setEdgeLength(plan(), O, 0, 6.4); // bottom wall 6 → 6.4 m
    close(room(p).outline, [[0, 0], [6.4, 0], [6.4, 3], [3, 3], [3, 5], [0, 5]]);
    expect(edgeLength(room(p).outline, 0)).toBeCloseTo(6.4, 6);
    const q = setEdgeLength(plan(), O, 2, 2); // top of the wide part, 3 → 2 m: the step moves right
    close(room(q).outline, [[0, 0], [6, 0], [6, 3], [4, 3], [4, 5], [0, 5]]);
  });

  it('adds and removes corners, keeping wall heights lined up', () => {
    let p = setEdgeHeight(plan(), O, 2, 1);
    p = insertVertex(p, O, 2);
    expect(room(p).outline).toHaveLength(7);
    expect(room(p).outline[3]).toEqual([4.5, 3]);
    expect(room(p).heights.slice(1, 5)).toEqual([2.6, 1, 1, 2.6]);
    p = deleteVertex(p, O, 3);
    close(room(p).outline, L);
    expect(room(p).heights).toEqual([2.6, 2.6, 1, 2.6, 2.6, 2.6]);
    let tri = plan();
    for (let k = 0; k < 5; k++) tri = deleteVertex(tri, O, 0);
    expect(room(tri).outline).toHaveLength(3);
  });

  it('adds and deletes rooms, holes and levels', () => {
    let p = addRoom(plan(), 0, [8, 1.5], 2, 3);
    expect(p.levels[0].rooms).toHaveLength(2);
    expect(p.levels[0].rooms[1].area).toBeCloseTo(6, 6);
    p = addHole(p, 0, 0, [1, 1], 0.4, 0.4);
    expect(room(p).area).toBeCloseTo(24 - 0.16, 6);
    expect(inRoom(room(p), [1, 1])).toBe(false);
    expect(inRoom(room(p), [2, 2])).toBe(true);
    p = deleteHole(p, { level: 0, room: 0, loop: 0 });
    expect(room(p).area).toBeCloseTo(24, 6);
    p = deleteRoom(p, 0, 1);
    expect(p.levels[0].rooms).toHaveLength(1);
    p = addLevel(p, 2.8, 2.4);
    expect(p.levels.map((l) => l.y)).toEqual([0, 2.8]);
  });

  it('lines up rectangles and snapping with a turned plan', () => {
    const a = 0.3, turned: Floorplan = { ...plan(), angle: a };
    const r = addRoom(turned, 0, [0, 0], 2, 1).levels[0].rooms[1];
    expect(r.area).toBeCloseTo(2, 6);
    const [p0, p1] = r.outline;
    expect(Math.atan2(p1[1] - p0[1], p1[0] - p0[0])).toBeCloseTo(a, 6); // first wall runs along the plan's main direction
    const s = snapCorner(turned, [Math.cos(a) * 1.03 - Math.sin(a) * 2, Math.sin(a) * 1.03 + Math.cos(a) * 2], [[Math.cos(a) * 1, Math.sin(a) * 1]]);
    const back = [Math.cos(-a) * s[0] - Math.sin(-a) * s[1], Math.sin(-a) * s[0] + Math.cos(-a) * s[1]];
    expect(back[0]).toBeCloseTo(1, 6);
    expect(back[1]).toBeCloseTo(2, 6);
  });
});

describe('planMask', () => {
  it('keeps the room and its walls, drops what is outside or below', async () => {
    const { planMask } = await import('../src/lib/planMask');
    const m = planMask(plan());
    expect(m.inside(1, 1, 1)).toBe(true);
    expect(m.inside(6.1, 1, 1)).toBe(true); // the wall surface
    expect(m.inside(4.5, 1, 4)).toBe(false); // the missing corner of the L
    expect(m.inside(8, 1, 1)).toBe(false); // through a mirror
    expect(m.inside(1, -2, 1)).toBe(false); // the street below
    expect(m.inside(1, 3.5, 1)).toBe(false); // above the roof
  });
});

describe('doors and windows in walls', () => {
  it('places items on walls, keeps them on the wall, and follows corner edits', () => {
    // a window 1 m from the start of the 6 m bottom wall (edge 0)
    let { plan: p, id } = addItem(plan(), O, 0, 1, 'window');
    expect(findItem(p, 0, id)!.item).toMatchObject({ kind: 'window', edge: 0, d: 1, width: 1.2, sill: 0.9 });
    p = updateItem(p, 0, id, { d: 10 }); // pushed past the end: stops at the corner
    expect(findItem(p, 0, id)!.item.d).toBeCloseTo(6 - 0.6, 6);
    p = updateItem(p, 0, id, { d: 4 });
    // add a corner at x = 2 on the same wall: the window (centre x = 4) moves to the second half
    p = insertVertex(p, O, 0, [2, 0]);
    let it = findItem(p, 0, id)!.item;
    expect(it.edge).toBe(1);
    expect(it.d).toBeCloseTo(2, 6);
    expect(itemCentre(room(p).outline, it)).toEqual([4, 0]);
    // and back: delete that corner, the window stays where it is
    p = deleteVertex(p, O, 1);
    it = findItem(p, 0, id)!.item;
    expect(it.edge).toBe(0);
    expect(it.d).toBeCloseTo(4, 6);
    p = deleteItem(p, 0, id);
    expect(room(p).items).toHaveLength(0);
  });

  it('a railing takes the whole wall; the nearest wall is found from a tap', () => {
    const { plan: p, id } = addItem(plan(), O, 2, 0, 'railing'); // (6,3)→(3,3)
    expect(findItem(p, 0, id)!.item).toMatchObject({ width: 3, d: 1.5 });
    const w = nearestWall(plan(), 0, [4.5, 3.2])!;
    expect(w.edge).toBe(2);
    expect(w.d).toBeCloseTo(1.5, 6);
    expect(nearestWall(plan(), 0, [2, 2])).toBeUndefined();
  });

  it('stairs and room tags', () => {
    let p = addLevel(plan(), 2.7);
    const { plan: q, id } = addStair(p, 0, [2, 2]);
    p = q;
    const st = p.levels[0].stairs!.find((s) => s.id === id)!;
    expect(st.rise).toBeCloseTo(2.7, 6);
    expect(stairCorners(st)).toHaveLength(4);
    p = setRoom(p, 0, 0, { name: 'Living', kind: 'balcony' });
    expect(room(p)).toMatchObject({ name: 'Living', kind: 'balcony' });
  });
});
