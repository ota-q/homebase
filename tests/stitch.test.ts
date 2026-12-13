import { describe, expect, it } from 'vitest';
import { autoStitch, refineScan } from '../src/lib/stitch';
import { features } from '../src/lib/features';
import type { Pose } from '../src/lib/align';
import { filter, L_ROOM, roomSamples, roughen, toLocal } from './synthetic';

const deg = Math.PI / 180;
const world = roomSamples(L_ROOM);
const ID: Pose = { x: 0, y: 0, z: 0, yaw: 0 };

/** Distance a few room points end up from where they truly are, using the solved pose. */
function poseError(found: Pose, truth: Pose) {
  let worst = 0;
  for (const [x, z] of [[0, 0], [6, 3], [3, 5], [5, 1]]) {
    // world → local with truth, then local → world with found
    const c = Math.cos(truth.yaw), s = Math.sin(truth.yaw), wx = x - truth.x, wz = z - truth.z;
    const lx = c * wx - s * wz, lz = s * wx + c * wz;
    const C = Math.cos(found.yaw), S = Math.sin(found.yaw);
    worst = Math.max(worst, Math.hypot(C * lx + S * lz + found.x - x, -S * lx + C * lz + found.z - z));
  }
  return worst;
}

describe('features', () => {
  it('finds floor, ceiling and the main wall direction', () => {
    const f = features(world);
    expect(f.floorY).toBeCloseTo(0, 1);
    expect(f.ceilY).toBeCloseTo(2.6, 1);
    expect(Math.abs(f.theta)).toBeLessThan(0.5 * deg);
    expect(f.squareness).toBeGreaterThan(0.9);
  });
});

describe('autoStitch', () => {
  it('stitches two rough scans with ~1.2 m overlap, from any starting position', () => {
    const truth: Pose = { x: 2.1, y: 0.04, z: -1.4, yaw: 35 * deg };
    const a = roughen(filter(world, (x) => x < 3.8), 11);
    const b = toLocal(roughen(filter(world, (x) => x > 2.6), 12), truth);
    const [anchor, res] = autoStitch([{ id: 'a', samples: a, pose: ID }, { id: 'b', samples: b, pose: ID }], 'a');
    expect(anchor.quality).toBe('anchor');
    expect(res.quality).toBe('good');
    expect(Math.abs(res.pose.yaw - truth.yaw)).toBeLessThan(0.5 * deg);
    expect(poseError(res.pose, truth)).toBeLessThan(0.03);
    expect(res.pose.y).toBeCloseTo(truth.y, 1);
    expect(res.errorCm!).toBeLessThan(2.5);
  });

  it('chains three scans where the last only overlaps the middle one', () => {
    const tB: Pose = { x: -1, y: 0, z: 2, yaw: -100 * deg }, tC: Pose = { x: 3, y: 0, z: 1, yaw: 170 * deg };
    const a = roughen(filter(world, (x) => x < 2.8), 21);
    const b = toLocal(roughen(filter(world, (x) => x > 1.8 && x < 4.8), 22), tB);
    const c = toLocal(roughen(filter(world, (x) => x > 3.6), 23), tC);
    const res = autoStitch([{ id: 'c', samples: c, pose: ID }, { id: 'a', samples: a, pose: ID }, { id: 'b', samples: b, pose: ID }], 'a');
    const byId = Object.fromEntries(res.map((r) => [r.id, r]));
    expect(byId.b.quality).not.toBe('failed');
    expect(byId.c.quality).not.toBe('failed');
    expect(poseError(byId.b.pose, tB)).toBeLessThan(0.03);
    expect(poseError(byId.c.pose, tC)).toBeLessThan(0.03);
  });

  it('refuses to place a scan that shares nothing with the others', () => {
    const a = roughen(filter(world, (x, _y, z) => x < 2 && z < 2.5), 31);
    const b = roughen(filter(world, (x, _y, z) => x > 4.5 && z < 2.5), 32);
    const [, res] = autoStitch([{ id: 'a', samples: a, pose: ID }, { id: 'b', samples: b, pose: { x: 9, y: 0, z: 9, yaw: 1 } }], 'a');
    expect(res.quality).not.toBe('good');
  });
});

describe('sliding', () => {
  it('flags an overlap where every wall runs the same way', () => {
    const corridor = roomSamples({ outline: [[0, 0], [10, 0], [10, 1.6], [0, 1.6]], height: 2.5, furniture: [] });
    // no end walls in either scan: nothing stops a slide along the corridor
    const a = roughen(filter(corridor, (x) => x > 2 && x < 6), 51);
    const b = roughen(filter(corridor, (x) => x > 4 && x < 8), 52);
    const [, res] = autoStitch([{ id: 'a', samples: a, pose: ID }, { id: 'b', samples: b, pose: { x: 0.3, y: 0, z: 0, yaw: 0 } }], 'a');
    expect(res.quality).not.toBe('good');
  });
});

describe('refineScan', () => {
  it('snaps a hand-nudged scan into place', () => {
    const truth: Pose = { x: 0.5, y: 0, z: 0.3, yaw: 20 * deg };
    const a = roughen(filter(world, (x) => x < 3.8), 41);
    const b = toLocal(roughen(filter(world, (x) => x > 2.6), 42), truth);
    const nudged = { ...truth, x: truth.x + 0.18, z: truth.z - 0.12, yaw: truth.yaw + 3 * deg };
    const res = refineScan({ id: 'b', samples: b, pose: nudged }, [{ id: 'a', samples: a, pose: ID }]);
    expect(poseError(res.pose, truth)).toBeLessThan(0.02);
  });
});
