import { describe, expect, it } from 'vitest';
import type { Floorplan } from '../src/lib/floorplan';
import { houseModel } from '../src/lib/houseModel';
import { footprint, type Furniture } from '../src/lib/furniture';
import { AGAINST } from '../src/lib/furnitureMove';
import { againstWalls, facingWalls, segGap } from '../src/scene/nearWalls';

// a 4 × 3 m room, 0..4 by 0..3
const flat: Floorplan = { angle: 0, levels: [{ y: 0, height: 2.6, rooms: [{ outline: [[0, 0], [4, 0], [4, 3], [0, 3]], holes: [], heights: [2.6, 2.6, 2.6, 2.6], holeHeights: [], area: 12, perimeter: 14 }] }] };
const edges = houseModel(flat).edges;
const counter: Furniture = { id: 'c', name: 'Kitchen counter', shape: 'counter', level: 0, at: [2, 0.31], angle: 0, size: [2.4, 0.9, 0.62], color: '#fff' };
const fades = (f: Furniture, cam: [number, number, number]) => againstWalls(facingWalls(edges, cam), edges, footprint(f), 0.05, AGAINST);

describe('what fades with see-through walls', () => {
  it('measures segments', () => {
    expect(segGap([0, 0], [1, 0], [0.5, -1], [0.5, 1])).toBe(0);
    expect(segGap([0, 0], [1, 0], [0, 0.2], [1, 0.2])).toBeCloseTo(0.2);
  });
  it('a counter against the back wall fades looking through that wall, not looking at it from the front', () => {
    const behind: [number, number, number] = [2, 3, -5], front: [number, number, number] = [2, 3, 9];
    expect(fades(counter, behind)).toBe(true);
    expect(fades(counter, front)).toBe(false);
  });
  it('in a corner, it goes with the wall it touches and not with the one beside it', () => {
    // against the back wall, its end 5 cm off the side wall at x = 0
    const corner = { ...counter, at: [1.25, 0.31] as [number, number] };
    const fromSide: [number, number, number] = [-6, 3, 1.5];
    expect(fades(corner, fromSide)).toBe(false);
    expect(fades({ ...corner, at: [1.2, 0.31] }, fromSide)).toBe(true);
  });
  it('off the wall by more than a quarter inch, it never fades', () => {
    expect(fades({ ...counter, at: [2, 0.31 + 0.01] }, [2, 3, -5])).toBe(false);
  });
});
