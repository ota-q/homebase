import { describe, expect, it } from 'vitest';
import type { Floorplan } from '../src/lib/floorplan';
import { houseModel, wallsFacing } from '../src/lib/houseModel';

// two rooms side by side along x, 4 m deep: their front walls (z = 0) run along one line
const room = (x0: number, x1: number) => ({ outline: [[x0, 0], [x1, 0], [x1, 4], [x0, 4]] as [number, number][], holes: [], heights: [2.6, 2.6, 2.6, 2.6], holeHeights: [], area: 16, perimeter: 16 });
const plan: Floorplan = { angle: 0, levels: [{ y: 0, height: 2.6, rooms: [room(0, 4), room(4, 8)] }] };

describe('only the nearest wall see-through', () => {
  const { edges, solids } = houseModel(plan);
  const line = (keys: string[]) => keys.map((k) => edges.find((e) => e.key === k)!);
  it('keeps each wall apart, tagged with the wall it belongs to', () => {
    expect(edges.length).toBe(8);
    expect(solids.filter((s) => s.m === 'wall').every((s) => s.edge && edges.some((e) => e.key === s.edge))).toBe(true);
  });
  it('picks the side of the house nearest the camera: every wall along that line', () => {
    const keys = wallsFacing(edges, [3, 4, -6]);
    expect(keys.length).toBe(2);
    for (const e of line(keys)) { expect(e.a[1]).toBe(0); expect(e.b[1]).toBe(0); }
  });
  it('follows the camera round', () => {
    const keys = wallsFacing(edges, [14, 4, 2]);
    expect(line(keys).every((e) => e.a[0] === 8 && e.b[0] === 8)).toBe(true);
  });
  it('makes nothing see-through when looking round inside a room', () => {
    expect(wallsFacing(edges, [2, 1.6, 2], plan).length).toBe(0);
    // above the house, looking down into it, the nearest side still goes
    expect(wallsFacing(edges, [3, 6, -2], plan).length).toBe(2);
  });
  it('past a corner, picks the wall facing the camera, not the one side-on to it', () => {
    // off the right end, a little in front of the front walls: the end wall (x = 8) faces the camera
    const keys = wallsFacing(edges, [17, 4, -0.3], plan);
    expect(line(keys).every((e) => e.a[0] === 8 && e.b[0] === 8)).toBe(true);
  });
});
