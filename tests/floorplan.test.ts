import { describe, expect, it } from 'vitest';
import { buildFloorplan, type Pt } from '../src/lib/floorplan';
import { poseSamples } from '../src/lib/samples';
import { L_ROOM, roomSamples, roughen, type RoomSpec } from './synthetic';

const nearestCorner = (corners: Pt[], p: Pt) => Math.min(...corners.map((c) => Math.hypot(c[0] - p[0], c[1] - p[1])));

describe('buildFloorplan', () => {
  it('turns a rough L-shaped scan with furniture into a clean 6-corner outline', () => {
    const plan = buildFloorplan(roughen(roomSamples(L_ROOM), 5));
    expect(plan.rooms).toHaveLength(1);
    const room = plan.rooms[0];
    expect(room.outline).toHaveLength(6);
    expect(room.holes).toHaveLength(0); // the table island is furniture, not a wall
    for (const c of L_ROOM.outline) expect(nearestCorner(room.outline, c)).toBeLessThan(0.03);
    expect(room.area).toBeCloseTo(25, 0);
    expect(plan.height).toBeCloseTo(2.6, 1);
  });

  it('works for rooms that are turned', () => {
    const a = 20 * Math.PI / 180;
    const plan = buildFloorplan(roughen(poseSamples(roomSamples(L_ROOM), { x: 1, y: 0, z: -2, yaw: a }), 6));
    const room = plan.rooms[0];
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
    expect(plan.rooms).toHaveLength(1);
    expect(plan.rooms[0].holes).toHaveLength(1);
    const hole = plan.rooms[0].holes[0];
    for (const c of [[3.94, 0.9], [4.06, 0.9], [4.06, 3.1], [3.94, 3.1]] as Pt[]) expect(nearestCorner(hole, c)).toBeLessThan(0.04);
  });
});

describe('planSvg', () => {
  it('draws each wall with its length and labels the room', async () => {
    const { planSvg } = await import('../src/lib/planSvg');
    const plan = buildFloorplan(roughen(roomSamples(L_ROOM), 8));
    const svg = planSvg(plan);
    expect(svg.startsWith('<svg')).toBe(true);
    expect(svg.match(/<polygon/g)).toHaveLength(6);
    for (const len of ['6.00 m', '3.00 m', '2.50 m', '2.00 m', '3.50 m', '5.00 m']) expect(svg).toContain(len);
    expect(svg).toContain('25.0 m²');
  });
});
