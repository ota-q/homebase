import { describe, expect, it } from 'vitest';
import { houseModel } from '../src/lib/houseModel';
import type { Floorplan } from '../src/lib/floorplan';

const room = (outline: [number, number][], h: number, extra = {}) => ({ outline, holes: [], heights: outline.map(() => h), holeHeights: [], area: 0, perimeter: 0, ...extra });

describe('walls from the floor below that run up past the next floor', () => {
  it('stop at that floor under a room up there, so its own wall (and finish) shows', () => {
    // a 3.7 m tall room below, a tiled bathroom over it on a floor 2.85 m up, their back walls on the same line
    const plan = { angle: 0, levels: [
      { y: 0, height: 3.7, rooms: [room([[0, 0], [2, 0], [2, 2], [0, 2]], 3.7)] },
      { y: 2.85, height: 2.25, rooms: [room([[0, 0], [3, 0], [3, 2], [0, 2]], 2.25, { wallLook: { '-1:0': { kind: 'tile', pattern: 'subway' } } })] },
    ] } as unknown as Floorplan;
    const { solids } = houseModel(plan);
    const below = solids.filter((s) => s.m === 'wall' && s.edge === '0:0:0:0');
    expect(below.length).toBeGreaterThan(0);
    for (const s of below) expect(s.c[1] + s.s[1] / 2).toBeLessThanOrEqual(2.85 + 1e-6);
    const tiled = solids.filter((s) => s.m === 'wall' && s.edge === '1:0:0:0');
    expect(tiled.some((s) => s.look?.kind === 'tile')).toBe(true);
  });
  it('a double-height room keeps its tall wall where nothing up there is on its side', () => {
    const plan = { angle: 0, levels: [
      { y: 0, height: 5, rooms: [room([[0, 0], [4, 0], [4, 3], [0, 3]], 5)] },
      { y: 2.85, height: 2.25, rooms: [room([[0, 3], [4, 3], [4, 5], [0, 5]], 2.25, { wallPaint: { '-1:0': '#000000' } })] },
    ] } as unknown as Floorplan;
    const { solids } = houseModel(plan);
    // the tall wall along y = 3, under nothing on its own side, stays 5 m tall
    const tall = solids.filter((s) => s.m === 'wall' && s.edge === '0:0:0:2');
    expect(Math.max(...tall.map((s) => s.c[1] + s.s[1] / 2))).toBeGreaterThan(4.9);
    // and above the upstairs floor, its face in the upstairs room shows that room's paint
    expect(solids.some((s) => s.edge === '1:0:0:0' && s.color === '#000000')).toBe(true);
  });
});
