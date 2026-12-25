import { describe, expect, it } from 'vitest';
import { houseModel, WALL } from '../src/lib/houseModel';
import type { Floorplan } from '../src/lib/floorplan';

const room = (outline: [number, number][], extra: object = {}) => ({ outline, holes: [], heights: outline.map(() => 2.5), holeHeights: [], items: [], area: 0, perimeter: 0, ...extra });
// two rooms side by side sharing the wall at x = 2: A (0..2) tiles it, B (2..4) paints its side dark
const plan = (): Floorplan => ({
  levels: [{ y: 0, height: 2.5, rooms: [
    room([[0, 0], [2, 0], [2, 3], [0, 3]], { wallLook: { '-1:1': { kind: 'tile', color: '#3e4551', pattern: 'subway', size: 0.3 } } }),
    room([[2, 0], [4, 0], [4, 3], [2, 3]], { wallPaint: { '-1:3': '#262626' } }),
  ] }],
} as unknown as Floorplan);

describe('shared walls', () => {
  it("each room sees its own finish on a wall it shares: the neighbour's wall wears it on the face in that room", () => {
    const { solids } = houseModel(plan());
    // B's wall runs out from x = 2 into A; its far face, at x = 2 - WALL, is the one A sees: A's tile
    const inA = solids.filter((s) => s.m === 'wall' && Math.abs(s.c[0] - (2 - WALL)) < 0.01);
    expect(inA.some((s) => s.look?.kind === 'tile')).toBe(true);
    // and A's wall, out into B, shows B's paint on its far face
    const inB = solids.filter((s) => s.m === 'wall' && Math.abs(s.c[0] - (2 + WALL)) < 0.01);
    expect(inB.some((s) => s.color === '#262626')).toBe(true);
  });
  it('a wall no one shares gets no skin', () => {
    const { solids } = houseModel(plan());
    expect(solids.filter((s) => s.m === 'wall' && s.s[2] < 0.01 && Math.abs(s.c[0]) > 3.5).length).toBe(0);
  });
});
