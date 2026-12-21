import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { beamRays, drapeGeometry, type Hit } from '../src/scene/drape';

/** A 3 × 3 m room, 2.5 m high, centred on the origin: where a ray from `o` first meets its ceiling or walls. */
function room(o: THREE.Vector3, d: THREE.Vector3): Hit | undefined {
  const planes: [THREE.Vector3, number][] = [[new THREE.Vector3(0, -1, 0), 2.5], [new THREE.Vector3(-1, 0, 0), 1.5], [new THREE.Vector3(1, 0, 0), 1.5], [new THREE.Vector3(0, 0, -1), 1.5], [new THREE.Vector3(0, 0, 1), 1.5]];
  let best: Hit | undefined;
  for (const [n, k] of planes) {
    // the plane n·p = −k (n points into the room)
    const den = n.dot(d);
    if (den >= -1e-9) continue;
    const t = (-k - n.dot(o)) / den;
    if (t > 0 && (!best || t < best.distance)) best = { point: o.clone().addScaledVector(d, t), n: n.clone(), distance: t };
  }
  return best;
}

const kinds = (hits: (Hit | undefined)[]) => new Set(hits.filter(Boolean).map((h) => `${h!.n.x},${h!.n.y},${h!.n.z}`));

describe('galaxy projector beam', () => {
  const o = new THREE.Vector3(0, 0.15, 0), n = 16;

  it('lands on the ceiling and two walls when tipped 45° towards a corner', () => {
    const d = new THREE.Vector3(1, Math.SQRT2, 1).normalize();
    const hits = beamRays(d, 1, n).map((r) => room(o, r));
    expect(hits.every(Boolean)).toBe(true);
    const k = kinds(hits);
    expect(k.has('0,-1,0')).toBe(true);
    expect(k.has('-1,0,0')).toBe(true);
    expect(k.has('0,0,-1')).toBe(true);
    // one piece, unbroken across the corners
    const g = drapeGeometry(hits, n);
    expect(g.index.length).toBe(n * n * 6);
  });

  it('pointing straight up fills the ceiling and runs down the walls round it', () => {
    const hits = beamRays(new THREE.Vector3(0, 1, 0), 1, n).map((r) => room(o, r));
    expect(kinds(hits).size).toBe(5);
  });

  it('stands each point just off its surface, with the texture across the whole beam', () => {
    const hits = beamRays(new THREE.Vector3(0, 1, 0), 0.3, 2).map((r) => room(o, r));
    const g = drapeGeometry(hits, 2, 0.01);
    expect(g.position[4 * 3 + 1]).toBeCloseTo(2.49);
    expect([...g.uv.slice(0, 2)]).toEqual([0, 0]);
    expect([...g.uv.slice(16, 18)]).toEqual([1, 1]);
  });

  it('leaves out cells with a ray that hit nothing, or torn across a jump to something far off', () => {
    const near: Hit = { point: new THREE.Vector3(), n: new THREE.Vector3(0, -1, 0), distance: 2 };
    const far: Hit = { ...near, distance: 6 };
    expect(drapeGeometry([near, near, near, undefined], 1).index).toEqual([]);
    expect(drapeGeometry([near, near, near, far], 1).index).toEqual([]);
    expect(drapeGeometry([near, near, near, near], 1).index).toHaveLength(6);
  });
});
