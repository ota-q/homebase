import * as THREE from 'three';
import { SampleBuilder, type Samples } from '../lib/samples';
import { fullGeometry } from './loadGlb';

/** Loaded scans by id: the inner group (centring + upright fix) under the outer alignment group. */
export const scanObjects = new Map<string, THREE.Object3D>();

const cache = new Map<string, { tilt: number; samples: Samples }>();

/**
 * An even sprinkle of surface points over a scan, in the scan's own frame (before its alignment),
 * for stitching and floor plans. Cached until the scan's upright fix changes.
 */
export function sampleScan(id: string, tilt: number): Samples {
  const hit = cache.get(id);
  if (hit && hit.tilt === tilt) return hit.samples;
  const inner = scanObjects.get(id);
  if (!inner?.parent) throw new Error('Scan is still loading');
  const outer = inner.parent;
  inner.updateMatrixWorld(true);
  const sb = new SampleBuilder(0.025, 1, 300_000);
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  inner.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const m = new THREE.Matrix4();
    for (let p: THREE.Object3D | null = o; p && p !== outer; p = p.parent) m.premultiply(p.matrix);
    const g = fullGeometry(o), pos = g.attributes.position, idx = g.index;
    const n = idx ? idx.count : pos.count;
    for (let t = 0; t + 2 < n; t += 3) {
      const i0 = idx ? idx.getX(t) : t, i1 = idx ? idx.getX(t + 1) : t + 1, i2 = idx ? idx.getX(t + 2) : t + 2;
      a.fromBufferAttribute(pos, i0).applyMatrix4(m);
      b.fromBufferAttribute(pos, i1).applyMatrix4(m);
      c.fromBufferAttribute(pos, i2).applyMatrix4(m);
      sb.addTriangle(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
    }
  });
  const samples = sb.build();
  cache.set(id, { tilt, samples });
  return samples;
}

export const forgetSamples = (id: string) => cache.delete(id);
