import * as THREE from 'three';

/** Where one ray of a beam landed: the point, the surface's normal (towards the beam), how far it went. */
export interface Hit { point: THREE.Vector3; n: THREE.Vector3; distance: number }

/** How much further one corner of a cell may land than another before the cell counts as torn (the beam running
 *  off one surface onto a far one, through a doorway, say) and is left out. Across a room's corner it's continuous. */
export const TEAR = 1.5;

/**
 * A beam's grid of rays, laid over whatever they hit, as a mesh: (n + 1) × (n + 1) hits, row by row, each with the
 * texture coordinate of its place in the beam. Cells with a ray that hit nothing, or torn across a jump in distance,
 * are left out; every point stands `lift` off its surface so it isn't lost in it.
 */
export function drapeGeometry(hits: (Hit | undefined)[], n: number, lift = 0.006): { position: Float32Array; uv: Float32Array; index: number[] } {
  const k = n + 1, position = new Float32Array(k * k * 3), uv = new Float32Array(k * k * 2), index: number[] = [];
  hits.forEach((h, i) => {
    const a = i % k, b = Math.floor(i / k);
    uv[i * 2] = a / n; uv[i * 2 + 1] = b / n;
    if (!h) return;
    position[i * 3] = h.point.x + h.n.x * lift; position[i * 3 + 1] = h.point.y + h.n.y * lift; position[i * 3 + 2] = h.point.z + h.n.z * lift;
  });
  const tri = (p: number, q: number, r: number) => {
    const hs = [hits[p], hits[q], hits[r]];
    if (hs.some((h) => !h)) return;
    const ds = hs.map((h) => h!.distance);
    if (Math.max(...ds) > Math.min(...ds) * TEAR) return;
    index.push(p, q, r);
  };
  for (let b = 0; b < n; b++) for (let a = 0; a < n; a++) {
    const i = b * k + a;
    tri(i, i + 1, i + k + 1);
    tri(i, i + k + 1, i + k);
  }
  return { position, uv, index };
}

/** The rays of a beam along `dir` (unit), spreading `spread` (the tangent of its half-angle) each way, in an n × n grid. */
export function beamRays(dir: THREE.Vector3, spread: number, n: number): THREE.Vector3[] {
  const helper = Math.abs(dir.y) < 0.95 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
  const u = helper.clone().cross(dir).normalize(), v = dir.clone().cross(u).normalize(), out: THREE.Vector3[] = [];
  for (let b = 0; b <= n; b++) for (let a = 0; a <= n; a++) {
    const x = (a / n) * 2 - 1, y = (b / n) * 2 - 1;
    out.push(dir.clone().addScaledVector(u, x * spread).addScaledVector(v, y * spread).normalize());
  }
  return out;
}
