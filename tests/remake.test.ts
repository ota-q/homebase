import { describe, expect, it } from 'vitest';
import { buildFloorplan, condoWindows, type Floorplan } from '../src/lib/floorplan';
import { mergeSamples } from '../src/lib/samples';
import { quadH, quadV, roomSamples, roughen, samplesFromTris, wallWithHoles, type Tri } from './synthetic';

describe('remake from scans', () => {
  it('keeps a wardrobe that stops short of the ceiling as furniture, not a wall', () => {
    const plan = buildFloorplan(roughen(roomSamples({
      outline: [[0, 0], [5, 0], [5, 4], [0, 4]], height: 2.6,
      furniture: [
        { x0: 2, x1: 3.2, z0: 1.6, z1: 2.2, h: 2.25 }, // free-standing tall shelf
        { x0: 0, x1: 1.8, z0: 3.4, z1: 4, h: 2.3 }, // wardrobe against the wall
      ],
    }), 41));
    const room = plan.levels[0].rooms[0];
    expect(plan.levels[0].rooms).toHaveLength(1);
    expect(room.holes).toHaveLength(0);
    expect(room.outline).toHaveLength(4);
    expect(room.area).toBeCloseTo(20, 0);
  });

  it('keeps two empty rooms side by side, even though they look alike', () => {
    const a = roomSamples({ outline: [[0, 0], [4, 0], [4, 3], [0, 3]], height: 2.5, furniture: [] }, 3);
    const b = roomSamples({ outline: [[4.12, 0], [8.12, 0], [8.12, 3], [4.12, 3]], height: 2.5, furniture: [] }, 4);
    const plan = buildFloorplan(roughen(mergeSamples([a, b]), 42));
    expect(plan.levels[0].rooms).toHaveLength(2);
  });

  it('finds a condo balcony: a step down, with a roof (the balcony above) and glass railings', () => {
    const H = 2.6, t: Tri[] = [...quadH(0, 5, 0, 4, 0, true), ...quadH(0, 5, 0, 4, H, false)];
    t.push(...quadV(0, 0, 5, 0, 0, H), ...quadV(5, 0, 5, 4, 0, H), ...quadV(0, 4, 0, 0, 0, H));
    t.push(...wallWithHoles(5, 4, 0, 4, H, [{ t0: 1, t1: 3.4, y0: 0, y1: 2.1 }])); // sliding door at x 1.6..4
    // outside: the wall's outer face, the deck 10 cm lower, the slab of the balcony above, railings
    t.push(...wallWithHoles(0, 4.15, 5, 4.15, H, [{ t0: 1, t1: 3.4, y0: -0.1, y1: 2.1 }]));
    t.push(...quadH(0, 5, 4.15, 6, -0.1, true), ...quadH(0, 5, 4.15, 6, 2.5, false));
    t.push(...quadV(0, 6, 5, 6, -0.1, 0.95), ...quadV(0, 4.15, 0, 6, -0.1, 0.95), ...quadV(5, 4.15, 5, 6, -0.1, 0.95));
    const plan = buildFloorplan(roughen(samplesFromTris(t, 51), 52));
    const rooms = plan.levels[0].rooms;
    const inside = rooms.filter((r) => r.kind !== 'balcony'), out = rooms.filter((r) => r.kind === 'balcony');
    expect(inside).toHaveLength(1);
    expect(inside[0].area).toBeCloseTo(20, 0);
    expect(out).toHaveLength(1);
    expect(out[0].area).toBeGreaterThan(7.5);
  });

  it('never calls the room you scanned from a balcony, even with no ceiling seen', () => {
    const t: Tri[] = [...quadH(0, 6, 0, 5, 0, true)]; // double height: the roof is out of the scanner's reach
    t.push(...quadV(0, 0, 6, 0, 0, 4), ...quadV(6, 0, 6, 5, 0, 4), ...quadV(6, 5, 0, 5, 0, 4), ...quadV(0, 5, 0, 0, 0, 4));
    const rooms = buildFloorplan(roughen(samplesFromTris(t, 61), 62)).levels[0].rooms;
    expect(rooms).toHaveLength(1);
    expect(rooms[0].kind).toBe('room');
  });

  it('in a condo, keeps windows to the outside walls only', () => {
    const plan: Floorplan = {
      angle: 0,
      levels: [{
        y: 0, height: 2.6,
        rooms: [{
          outline: [[0, 0], [6, 0], [6, 4], [0, 4]], holes: [], heights: [2.6, 2.6, 2.6, 2.6], holeHeights: [], area: 24, perimeter: 20,
          items: [
            // edge 0 runs along z=0: the top of the plan; edge 1 along x=6: the right
            { id: 'a', kind: 'sliding', loop: -1, edge: 0, d: 2, width: 2.4, sill: 0, height: 2.1, auto: true },
            { id: 'b', kind: 'window', loop: -1, edge: 0, d: 4.5, width: 1.2, sill: 0.9, height: 1.2, auto: true },
            { id: 'c', kind: 'window', loop: -1, edge: 1, d: 2, width: 1.2, sill: 0.9, height: 1.2, auto: true }, // a TV, really
            { id: 'd', kind: 'door', loop: -1, edge: 2, d: 3, width: 0.9, sill: 0, height: 2.04, auto: true },
            { id: 'e', kind: 'window', loop: -1, edge: 3, d: 2, width: 1, sill: 0.9, height: 1.2 }, // tagged by hand: stays
          ],
        }],
      }],
    };
    const ids = (p: Floorplan) => (p.levels[0].rooms[0].items ?? []).map((i) => i.id).sort();
    expect(ids(condoWindows(plan))).toEqual(['a', 'b', 'd', 'e']);
    expect(ids(condoWindows(plan, ['right']))).toEqual(['c', 'd', 'e']);
  });
});
