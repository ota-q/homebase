import type { Pose } from './align';

/**
 * Surface samples: an even sprinkle of points over a scan's triangles, each with the triangle's
 * normal and the area it stands for. Even density makes later steps independent of how finely
 * the scanning app meshed each surface. Plain typed arrays, so they can go to a Web Worker.
 */
export interface Samples {
  /** x, y, z per sample (metres) */
  p: Float32Array;
  /** unit normal per sample */
  n: Float32Array;
  /** surface area each sample stands for (m²) */
  a: Float32Array;
  count: number;
}

/** Small seeded random generator, so sampling (and tests) are repeatable. */
export function rng(seed = 1) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Builds Samples from triangles at about one point per `spacing`² of surface. */
export class SampleBuilder {
  private p: number[] = [];
  private n: number[] = [];
  private a: number[] = [];
  private readonly cellArea: number;
  private readonly rand: () => number;

  constructor(spacing = 0.025, seed = 1, private readonly max = 400_000) {
    this.cellArea = spacing * spacing;
    this.rand = rng(seed);
  }

  addTriangle(ax: number, ay: number, az: number, bx: number, by: number, bz: number, cx: number, cy: number, cz: number) {
    const ux = bx - ax, uy = by - ay, uz = bz - az, vx = cx - ax, vy = cy - ay, vz = cz - az;
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const len = Math.hypot(nx, ny, nz);
    if (!(len > 1e-12)) return;
    const area = len / 2;
    nx /= len; ny /= len; nz /= len;
    const expected = area / this.cellArea;
    // Small triangles are kept with a probability; big ones get several points.
    let k = Math.floor(expected);
    if (this.rand() < expected - k) k++;
    if (!k) return;
    const w = expected < 1 ? this.cellArea : area / k;
    for (let i = 0; i < k; i++) {
      let r1 = this.rand(), r2 = this.rand();
      if (r1 + r2 > 1) { r1 = 1 - r1; r2 = 1 - r2; }
      this.p.push(ax + ux * r1 + vx * r2, ay + uy * r1 + vy * r2, az + uz * r1 + vz * r2);
      this.n.push(nx, ny, nz);
      this.a.push(w);
    }
  }

  build(): Samples {
    let count = this.a.length;
    let { p, n, a } = this;
    if (count > this.max) {
      // thin out evenly and let the survivors stand for more area
      const keep = this.max / count, r = rng(7);
      const P: number[] = [], N: number[] = [], A: number[] = [];
      for (let i = 0; i < count; i++) {
        if (r() >= keep) continue;
        P.push(p[3 * i], p[3 * i + 1], p[3 * i + 2]);
        N.push(n[3 * i], n[3 * i + 1], n[3 * i + 2]);
        A.push(a[i] / keep);
      }
      p = P; n = N; a = A; count = A.length;
    }
    return { p: Float32Array.from(p), n: Float32Array.from(n), a: Float32Array.from(a), count };
  }
}


/** Apply a level pose (three.js convention) to samples. */
export function poseSamples(s: Samples, pose: Pose): Samples {
  const c = Math.cos(pose.yaw), si = Math.sin(pose.yaw);
  const p = new Float32Array(s.p.length), n = new Float32Array(s.n.length);
  for (let i = 0; i < s.count; i++) {
    const x = s.p[3 * i], y = s.p[3 * i + 1], z = s.p[3 * i + 2];
    p[3 * i] = c * x + si * z + pose.x;
    p[3 * i + 1] = y + pose.y;
    p[3 * i + 2] = -si * x + c * z + pose.z;
    const nx = s.n[3 * i], nz = s.n[3 * i + 2];
    n[3 * i] = c * nx + si * nz;
    n[3 * i + 1] = s.n[3 * i + 1];
    n[3 * i + 2] = -si * nx + c * nz;
  }
  return { p, n, a: s.a.slice(), count: s.count };
}

export function mergeSamples(list: Samples[]): Samples {
  const count = list.reduce((t, s) => t + s.count, 0);
  const p = new Float32Array(count * 3), n = new Float32Array(count * 3), a = new Float32Array(count);
  let o = 0;
  for (const s of list) {
    p.set(s.p.subarray(0, s.count * 3), o * 3);
    n.set(s.n.subarray(0, s.count * 3), o * 3);
    a.set(s.a.subarray(0, s.count), o);
    o += s.count;
  }
  return { p, n, a, count };
}
