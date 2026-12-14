import { describe, expect, it } from 'vitest';
import type { Floorplan } from '../src/lib/floorplan';
import type { Furniture } from '../src/lib/furniture';
import { angleFor, fits, moveWithin, nearCentre, snapToGrid, turnOf } from '../src/lib/furnitureMove';
import { placeLamp } from '../src/lib/lamps';

const plan: Floorplan = { angle: 0.3, levels: [{ y: 0, height: 2.6, rooms: [{ outline: [[0, 0], [4, 0], [4, 3], [0, 3]], holes: [], heights: [2.6, 2.6, 2.6, 2.6], holeHeights: [], area: 12, perimeter: 14 }] }] };
const flat: Floorplan = { ...plan, angle: 0 };
const sofa: Furniture = { id: 'f', name: 'Sofa', shape: 'sofa', level: 0, at: [2, 1.5], angle: 0, size: [2, 0.8, 0.9], color: '#888' };

describe('turning furniture', () => {
  it('measures turns from the main walls and snaps', () => {
    const a = angleFor(0, plan.angle);
    expect(turnOf({ ...sofa, angle: a }, plan.angle)).toBe(0);
    expect(turnOf({ ...sofa, angle: angleFor(97, plan.angle, 45) }, plan.angle)).toBe(90);
    expect(turnOf({ ...sofa, angle: angleFor(359, plan.angle) }, plan.angle)).toBe(359);
  });
});

describe('dragging furniture', () => {
  it('stops at the wall and slides along it', () => {
    expect(fits(flat, sofa, 0)).toBe(true);
    const to = moveWithin(flat, sofa, [3.8, 2.9], 0);
    // can't pass the right wall (x ≤ 3) or the far wall (z ≤ 2.55)
    expect(to[0]).toBeLessThanOrEqual(3.01);
    expect(to[1]).toBeLessThanOrEqual(2.56);
    expect(to[0]).toBeGreaterThan(2.9);
  });
  it('only grabs near the middle with Move', () => {
    expect(nearCentre(sofa, [2.1, 1.6])).toBe(true);
    expect(nearCentre(sofa, [2.95, 1.9])).toBe(false);
  });
  it('snaps to the turned grid', () => {
    const p = snapToGrid([1.234, 0.567], 0);
    expect(p[0]).toBeCloseTo(1.2, 6);
    expect(p[1]).toBeCloseTo(0.6, 6);
  });
});

describe('placing lamps', () => {
  it('hangs pendants and recesses pot lights from the room ceiling', () => {
    const pend = placeLamp('pendant', flat, [2, 0, 1.5], [0, 1, 0]);
    expect(pend.mount).toBeCloseTo(2.6, 6);
    expect(pend.position[1]).toBeCloseTo(1.9, 6);
    expect(placeLamp('pot', flat, [2, 0, 1.5], [0, 1, 0]).position[1]).toBeCloseTo(2.57, 6);
  });
  it('stands floor lamps on the floor and puts sconces on the wall', () => {
    expect(placeLamp('floor', flat, [1, 0, 1], [0, 1, 0]).mount).toBe(0);
    const sc = placeLamp('sconce', flat, [2, 1.2, 0], [0, 0, 1]);
    expect(sc.position[2]).toBeCloseTo(0.12, 6);
    expect(sc.position[1]).toBeCloseTo(1.6, 6);
  });
});
