import { describe, expect, it } from 'vitest';
import { buildFloorplan, type Pt } from '../src/lib/floorplan';
import { detectLevels } from '../src/lib/features';
import { mergeSamples, poseSamples } from '../src/lib/samples';
import { planSvg } from '../src/lib/planSvg';
import { boxTris, filter, L_ROOM, lift, quadH, quadV, roomSamples, roughen, samplesFromTris, type RoomSpec, type Tri } from './synthetic';

const nearestCorner = (corners: Pt[], p: Pt) => Math.min(...corners.map((c) => Math.hypot(c[0] - p[0], c[1] - p[1])));

describe('buildFloorplan', () => {
  it('turns a rough L-shaped scan with furniture into a clean 6-corner outline', () => {
    const plan = buildFloorplan(roughen(roomSamples(L_ROOM), 5));
    expect(plan.levels).toHaveLength(1);
    const lvl = plan.levels[0], room = lvl.rooms[0];
    expect(lvl.rooms).toHaveLength(1);
    expect(room.outline).toHaveLength(6);
    expect(room.holes).toHaveLength(0); // the table island is furniture, not a wall
    for (const c of L_ROOM.outline) expect(nearestCorner(room.outline, c)).toBeLessThan(0.03);
    expect(room.area).toBeCloseTo(25, 0);
    expect(lvl.height).toBeCloseTo(2.6, 1);
    for (const h of room.heights) expect(h).toBeCloseTo(2.6, 1);
  });

  it('works for rooms that are turned', () => {
    const a = 20 * Math.PI / 180;
    const plan = buildFloorplan(roughen(poseSamples(roomSamples(L_ROOM), { x: 1, y: 0, z: -2, yaw: a }), 6));
    const room = plan.levels[0].rooms[0];
    expect(room.outline).toHaveLength(6);
    const truth = L_ROOM.outline.map(([x, z]): Pt => [Math.cos(a) * x + Math.sin(a) * z + 1, -Math.sin(a) * x + Math.cos(a) * z - 2]);
    for (const c of truth) expect(nearestCorner(room.outline, c)).toBeLessThan(0.03);
  });

  it('keeps an interior wall that stands free between two doorways', () => {
    const spec: RoomSpec = {
      outline: [[0, 0], [8, 0], [8, 4], [0, 4]],
      height: 2.5,
      furniture: [{ x0: 1, x1: 2.5, z0: 1, z1: 2, h: 0.5 }],
      innerWalls: [{ x0: 3.94, x1: 4.06, z0: 0.9, z1: 3.1, h: 2.5 }],
    };
    const plan = buildFloorplan(roughen(roomSamples(spec), 7));
    const rooms = plan.levels[0].rooms;
    expect(rooms).toHaveLength(1);
    expect(rooms[0].holes).toHaveLength(1);
    for (const c of [[3.94, 0.9], [4.06, 0.9], [4.06, 3.1], [3.94, 3.1]] as Pt[]) expect(nearestCorner(rooms[0].holes[0], c)).toBeLessThan(0.04);
  });

  it('ignores the phantom room seen in a mirror', () => {
    // 5×4 room; a mirror on the x=5 wall (z 1..3, from 0.5 m to 2.0 m up) "shows" a reflected room
    // behind the wall: floor, a sofa and walls up to 2.5 m away, as LiDAR records reflections.
    const spec: RoomSpec = { outline: [[0, 0], [5, 0], [5, 4], [0, 4]], height: 2.5, furniture: [{ x0: 3.6, x1: 4.6, z0: 1.2, z1: 2.8, h: 0.8 }] };
    const room = filter(roomSamples(spec), (x, y, z) => !(x > 4.99 && z > 1 && z < 3 && y > 0.5 && y < 2)); // no wall where the mirror is
    const phantomTris: Tri[] = [...quadH(5.1, 7.5, 0.5, 3.5, 0, true), ...boxTris({ x0: 5.4, x1: 6.4, z0: 1.2, z1: 2.8, h: 0.8 }), ...quadV(7.5, 0.5, 7.5, 3.5, 0, 2.5)];
    const phantom = filter(samplesFromTris(phantomTris, 9), (x, y, z) => y > 0 || (x < 7.4 && z > 0.6 && z < 3.4)); // seen through the glass only
    const plan = buildFloorplan(roughen(mergeSamples([room, phantom]), 10));
    const rooms = plan.levels[0].rooms;
    expect(rooms).toHaveLength(1);
    expect(rooms[0].area).toBeCloseTo(20, 0);
    expect(Math.max(...rooms[0].outline.map((p) => p[0]))).toBeLessThan(5.05);
  });

  it('drops a level that is only ground seen through a window', () => {
    const spec: RoomSpec = { outline: [[0, 0], [5, 0], [5, 4], [0, 4]], height: 2.5, furniture: [] };
    const room = filter(roomSamples(spec), (x, y, z) => !(z < 0.01 && x > 1 && x < 4 && y > 0.9 && y < 2.1));
    const street = samplesFromTris(quadH(-1, 7, -9, -3, -3.5, true), 15); // a courtyard 3.5 m below an upper-floor flat
    const plan = buildFloorplan(roughen(mergeSamples([room, street]), 16));
    expect(plan.levels).toHaveLength(1);
    expect(plan.levels[0].rooms[0].area).toBeCloseTo(20, 0);
  });

  it('ignores clutter seen far away through a window', () => {
    const spec: RoomSpec = { outline: [[0, 0], [5, 0], [5, 4], [0, 4]], height: 2.5, furniture: [] };
    const room = filter(roomSamples(spec), (x, y, z) => !(z < 0.01 && x > 1 && x < 4 && y > 0.9 && y < 2.1)); // window opening
    // a tree, a parked car and a patch of pavement below the window, 2–6 m outside
    const outside = samplesFromTris([...boxTris({ x0: 1, x1: 2, z0: -6, z1: -5, h: 4 }), ...boxTris({ x0: 2.5, x1: 6.5, z0: -4, z1: -2.2, h: 1.4 }), ...quadH(0.5, 4.5, -3.5, -1.5, -0.6, true)], 11);
    const plan = buildFloorplan(roughen(mergeSamples([room, outside]), 12));
    const rooms = plan.levels[0].rooms;
    expect(rooms).toHaveLength(1);
    expect(rooms[0].area).toBeCloseTo(20, 0);
  });

  it('makes a plan per floor of a two-storey loft, with the railing as a low wall', () => {
    // ground 8×5 with 5.4 m exterior walls; a mezzanine floor at 2.8 m over x 0..3.2 with a 1 m railing
    // on its open edge; the rest is open to the roof.
    const tris: Tri[] = [...quadH(0, 8, 0, 5, 0, true), ...quadH(0, 8, 0, 5, 5.4, false)];
    const outline: Pt[] = [[0, 0], [8, 0], [8, 5], [0, 5]];
    outline.forEach(([ax, az], i) => { const [bx, bz] = outline[(i + 1) % 4]; tris.push(...quadV(ax, az, bx, bz, 0, 5.4)); });
    tris.push(...quadH(0, 3.2, 0, 5, 2.8, true), ...quadH(0, 3.2, 0, 5, 2.6, false), ...quadV(3.2, 0, 3.2, 5, 2.6, 2.8)); // slab
    tris.push(...quadV(3.2, 0, 3.2, 5, 2.8, 3.8)); // railing
    tris.push(...lift(boxTris({ x0: 0.3, x1: 1.9, z0: 1, z1: 3, h: 0.5 }), 2.8)); // bed upstairs
    tris.push(...boxTris({ x0: 4.5, x1: 6.5, z0: 0.3, z1: 1.2, h: 0.85 })); // sofa downstairs
    const s = roughen(samplesFromTris(tris, 13), 14);
    expect(detectLevels(s).map((y) => Math.round(y * 10) / 10 + 0)).toEqual([0, 2.8]);
    const plan = buildFloorplan(s);
    expect(plan.levels).toHaveLength(2);
    const [down, up] = plan.levels;
    expect(down.rooms[0].area).toBeCloseTo(40, 0);
    expect(up.y).toBeCloseTo(2.8, 1);
    const loft = up.rooms[0];
    expect(loft.area).toBeCloseTo(16, 0);
    for (const c of [[0, 0], [3.2, 0], [3.2, 5], [0, 5]] as Pt[]) expect(nearestCorner(loft.outline, c)).toBeLessThan(0.04);
    // the open edge is the railing (about 1 m); the outside walls go on up to the roof (2.6 m above the loft)
    const railing = loft.outline.findIndex((p, i) => Math.abs(p[0] - 3.2) < 0.05 && Math.abs(loft.outline[(i + 1) % 4][0] - 3.2) < 0.05);
    expect(loft.heights[railing]).toBeCloseTo(1, 1);
    expect(Math.max(...loft.heights)).toBeCloseTo(2.6, 1);
    expect(Math.max(...down.rooms[0].heights)).toBeCloseTo(5.4, 1);
  });
});

describe('planSvg', () => {
  it('draws each wall with its length and labels the room', () => {
    const plan = buildFloorplan(roughen(roomSamples(L_ROOM), 8));
    const svg = planSvg(plan, 0);
    expect(svg.startsWith('<svg')).toBe(true);
    expect(svg.match(/<polygon/g)).toHaveLength(6);
    const labels = [...svg.matchAll(/>(\d+\.\d\d) m</g)].map((m) => +m[1]).sort((a, b) => a - b);
    [2, 2.5, 3, 3.5, 5, 6].forEach((len, i) => expect(Math.abs(labels[i] - len)).toBeLessThanOrEqual(0.025));
    expect(+svg.match(/>(\d+\.\d) m²</)![1]).toBeCloseTo(25, 0);
  });
});
