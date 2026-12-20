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
