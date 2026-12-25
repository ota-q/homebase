import { describe, expect, it } from 'vitest';
import type { Floorplan } from '../src/lib/floorplan';
import { houseModel } from '../src/lib/houseModel';
import type { DoorHardware } from '../src/lib/openings';

// a 4 × 3 room with a door in its bottom wall (z = 0), its outside at −z
const plan = (hardware?: DoorHardware): Floorplan => ({
  angle: 0,
  levels: [{ y: 0, height: 2.5, rooms: [{ outline: [[0, 0], [4, 0], [4, 3], [0, 3]], holes: [], heights: [2.5, 2.5, 2.5, 2.5], holeHeights: [], area: 12, perimeter: 14,
    items: [{ id: 'd', kind: 'door', loop: -1, edge: 0, d: 2, width: 0.9, sill: 0, height: 2.1, swing: 0, ...(hardware ? { hardware } : {}) }] }] }],
} as Floorplan);
const hw = (p: Floorplan) => houseModel(p).solids.filter((s) => s.m === 'hardware' || s.m === 'keyhole');

describe('door handles', () => {
  it('a plain bar by default', () => {
    expect(hw(plan())).toHaveLength(0);
    expect(houseModel(plan()).solids.some((s) => s.m === 'rail')).toBe(true);
  });
  it.each(['lever', 'knob'] as const)('a %s on both faces, round parts round', (k) => {
    const s = hw(plan(k));
    expect(s.some((x) => x.cyl)).toBe(true);
    // on both faces of the door: some parts each side of the wall's line (the door shut, in the wall)
    const zs = s.map((x) => x.c[2]);
    expect(Math.max(...zs) - Math.min(...zs)).toBeGreaterThan(0.08);
  });
  it('a front door has a deadbolt over its lever, the keyhole outside', () => {
    const s = hw(plan('entry'));
    const lever = Math.min(...s.map((x) => x.c[1])), key = s.find((x) => x.m === 'keyhole')!;
    expect(key.c[1]).toBeGreaterThan(lever + 0.1);
    // the room is at +z, the wall runs out to −z: the keyhole is on the far (outside) face
    const doorMid = s.reduce((t, x) => t + x.c[2], 0) / s.length;
    expect(key.c[2]).toBeLessThan(doorMid);
  });
});
