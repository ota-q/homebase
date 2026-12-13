// Synthetic "LiDAR" rooms for tests: walls, floor, ceiling and furniture as triangles, sampled
// like a real scan, with noise, gaps, stray points and no floor visible under furniture.
import { poseSamples, rng, SampleBuilder, type Samples } from '../src/lib/samples';
import type { Pose } from '../src/lib/align';

export type Box = { x0: number; x1: number; z0: number; z1: number; h: number };
export interface RoomSpec { outline: [number, number][]; height: number; furniture: Box[]; innerWalls?: Box[] }

export const L_ROOM: RoomSpec = {
  outline: [[0, 0], [6, 0], [6, 3], [3.5, 3], [3.5, 5], [0, 5]],
  height: 2.6,
  furniture: [
    { x0: 1, x1: 3, z0: 0.4, z1: 1.3, h: 0.85 }, // sofa against nothing, crossing the overlap
    { x0: 4.4, x1: 5.4, z0: 1, z1: 1.8, h: 0.75 }, // table island
    { x0: 0.05, x1: 0.45, z0: 3.2, z1: 4.6, h: 2.0 }, // bookcase
    { x0: 2.9, x1: 3.45, z0: 3.6, z1: 4.1, h: 0.5 }, // side table in the corner nook
    { x0: 2.1, x1: 2.5, z0: 4.55, z1: 5, h: 0.9 }, // cabinet against the far wall
  ],
};

export type Tri = number[]; // 9 numbers

export function quadH(x0: number, x1: number, z0: number, z1: number, y: number, up: boolean): Tri[] {
  const a = [x0, y, z0], b = [x0, y, z1], c = [x1, y, z0], d = [x1, y, z1];
  return up ? [[...a, ...b, ...c], [...c, ...b, ...d]] : [[...a, ...c, ...b], [...c, ...d, ...b]];
}
export function quadV(ax: number, az: number, bx: number, bz: number, y0: number, y1: number): Tri[] {
  return [[ax, y0, az, bx, y0, bz, bx, y1, bz], [ax, y0, az, bx, y1, bz, ax, y1, az]];
}
export function boxTris(b: Box, withTop = true): Tri[] {
  const t: Tri[] = withTop ? quadH(b.x0, b.x1, b.z0, b.z1, b.h, true) : [];
  t.push(...quadV(b.x0, b.z0, b.x1, b.z0, 0, b.h), ...quadV(b.x1, b.z0, b.x1, b.z1, 0, b.h), ...quadV(b.x1, b.z1, b.x0, b.z1, 0, b.h), ...quadV(b.x0, b.z1, b.x0, b.z0, 0, b.h));
  return t;
}

/** Split an axis-aligned polygon's interior into rectangles (works for the simple test shapes). */
function rects(outline: [number, number][]): [number, number, number, number][] {
  const xs = [...new Set(outline.map((p) => p[0]))].sort((a, b) => a - b), zs = [...new Set(outline.map((p) => p[1]))].sort((a, b) => a - b);
  const inside = (x: number, z: number) => {
    let c = false;
    for (let i = 0, j = outline.length - 1; i < outline.length; j = i++) {
      const [xi, zi] = outline[i], [xj, zj] = outline[j];
      if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c;
    }
    return c;
  };
  const out: [number, number, number, number][] = [];
  for (let i = 0; i < xs.length - 1; i++)
    for (let j = 0; j < zs.length - 1; j++)
      if (inside((xs[i] + xs[i + 1]) / 2, (zs[j] + zs[j + 1]) / 2)) out.push([xs[i], xs[i + 1], zs[j], zs[j + 1]]);
  return out;
}

export function roomSamples(spec: RoomSpec, seed = 1): Samples {
  const tris: Tri[] = [];
  for (const [x0, x1, z0, z1] of rects(spec.outline)) tris.push(...quadH(x0, x1, z0, z1, 0, true), ...quadH(x0, x1, z0, z1, spec.height, false));
  spec.outline.forEach(([ax, az], i) => {
    const [bx, bz] = spec.outline[(i + 1) % spec.outline.length];
    tris.push(...quadV(ax, az, bx, bz, 0, spec.height));
  });
  for (const f of spec.furniture) tris.push(...boxTris(f));
  for (const w of spec.innerWalls ?? []) tris.push(...boxTris({ ...w, h: spec.height }, false));
  const sb = new SampleBuilder(0.025, seed);
  for (const t of tris) sb.addTriangle(t[0], t[1], t[2], t[3], t[4], t[5], t[6], t[7], t[8]);
  const under = [...spec.furniture, ...(spec.innerWalls ?? [])];
  // the scanner never sees the floor under furniture or inside walls
  return filter(sb.build(), (x, y, z) => !(y < 0.01 && under.some((b) => x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1)));
}

export function filter(s: Samples, keep: (x: number, y: number, z: number, i: number) => boolean): Samples {
  const idx: number[] = [];
  for (let i = 0; i < s.count; i++) if (keep(s.p[3 * i], s.p[3 * i + 1], s.p[3 * i + 2], i)) idx.push(i);
  const p = new Float32Array(idx.length * 3), n = new Float32Array(idx.length * 3), a = new Float32Array(idx.length);
  idx.forEach((i, k) => { p.set(s.p.subarray(3 * i, 3 * i + 3), 3 * k); n.set(s.n.subarray(3 * i, 3 * i + 3), 3 * k); a[k] = s.a[i]; });
  return { p, n, a, count: idx.length };
}

/** Noise (σ metres), dropouts and stray points, like a hand-held LiDAR scan. */
export function roughen(s: Samples, seed: number, sigma = 0.01, drop = 0.15, strays = 0.01): Samples {
  const r = rng(seed), gauss = () => Math.sqrt(-2 * Math.log(r() + 1e-12)) * Math.cos(2 * Math.PI * r());
  const kept = filter(s, () => r() > drop);
  for (let i = 0; i < kept.p.length; i++) kept.p[i] += gauss() * sigma;
  const nStray = Math.floor(kept.count * strays);
  const p = new Float32Array((kept.count + nStray) * 3), n = new Float32Array((kept.count + nStray) * 3), a = new Float32Array(kept.count + nStray);
  p.set(kept.p); n.set(kept.n); a.set(kept.a);
  for (let k = kept.count; k < kept.count + nStray; k++) {
    const j = Math.floor(r() * kept.count);
    p[3 * k] = kept.p[3 * j] + (r() - 0.5) * 2; p[3 * k + 1] = kept.p[3 * j + 1] + (r() - 0.5); p[3 * k + 2] = kept.p[3 * j + 2] + (r() - 0.5) * 2;
    const nx = r() - 0.5, ny = r() - 0.5, nz = r() - 0.5, l = Math.hypot(nx, ny, nz);
    n[3 * k] = nx / l; n[3 * k + 1] = ny / l; n[3 * k + 2] = nz / l; a[k] = kept.a[j];
  }
  return { p, n, a, count: kept.count + nStray };
}

/** World samples as a scan would see them in its own frame, given where it truly sits. */
export function toLocal(s: Samples, truth: Pose): Samples {
  const moved = poseSamples(s, { x: -truth.x, y: -truth.y, z: -truth.z, yaw: 0 });
  return poseSamples(moved, { x: 0, y: 0, z: 0, yaw: -truth.yaw });
}

export function samplesFromTris(tris: Tri[], seed = 1): Samples {
  const sb = new SampleBuilder(0.025, seed);
  for (const t of tris) sb.addTriangle(t[0], t[1], t[2], t[3], t[4], t[5], t[6], t[7], t[8]);
  return sb.build();
}

/** Lift a box's triangles (from boxTris) by dy. */
export const lift = (tris: Tri[], dy: number): Tri[] => tris.map((t) => t.map((v, i) => (i % 3 === 1 ? v + dy : v)));

/**
 * A two-storey loft: ground 8×5 with 5.4 m walls, a mezzanine at 2.8 m over x 0..3.2 with a 1 m
 * railing on its open edge, a bed upstairs and a sofa downstairs.
 */
export function loftTris(): Tri[] {
  const tris: Tri[] = [...quadH(0, 8, 0, 5, 0, true), ...quadH(0, 8, 0, 5, 5.4, false)];
  const outline: [number, number][] = [[0, 0], [8, 0], [8, 5], [0, 5]];
  outline.forEach(([ax, az], i) => { const [bx, bz] = outline[(i + 1) % 4]; tris.push(...quadV(ax, az, bx, bz, 0, 5.4)); });
  tris.push(...quadH(0, 3.2, 0, 5, 2.8, true), ...quadH(0, 3.2, 0, 5, 2.6, false), ...quadV(3.2, 0, 3.2, 5, 2.6, 2.8)); // slab
  tris.push(...quadV(3.2, 0, 3.2, 5, 2.8, 3.8)); // railing
  tris.push(...lift(boxTris({ x0: 0.3, x1: 1.9, z0: 1, z1: 3, h: 0.5 }), 2.8)); // bed upstairs
  tris.push(...boxTris({ x0: 4.5, x1: 6.5, z0: 0.3, z1: 1.2, h: 0.85 })); // sofa downstairs
  return tris;
}

/** A wall from a to b, 0..h high, with rectangular holes cut in it (t along the wall, y up). */
export function wallWithHoles(ax: number, az: number, bx: number, bz: number, h: number, holes: { t0: number; t1: number; y0: number; y1: number }[]): Tri[] {
  const L = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / L, uz = (bz - az) / L;
  const at = (t: number): [number, number] => [ax + ux * t, az + uz * t];
  const ts = [...new Set([0, L, ...holes.flatMap((o) => [o.t0, o.t1])])].sort((p, q) => p - q);
  const out: Tri[] = [];
  for (let i = 0; i < ts.length - 1; i++) {
    const t0 = ts[i], t1 = ts[i + 1], mid = (t0 + t1) / 2;
    const cut = holes.filter((o) => o.t0 <= mid && mid <= o.t1).sort((p, q) => p.y0 - q.y0);
    let y = 0;
    const [x0, z0] = at(t0), [x1, z1] = at(t1);
    for (const o of cut) { if (o.y0 > y) out.push(...quadV(x0, z0, x1, z1, y, o.y0)); y = Math.max(y, o.y1); }
    if (y < h) out.push(...quadV(x0, z0, x1, z1, y, h));
  }
  return out;
}

/** A straight flight of `n` steps from (x0, z) climbing along +x, each `rise` up and `run` deep, `w` wide. */
export function stairTris(x0: number, z0: number, w: number, n: number, rise: number, run: number): Tri[] {
  const out: Tri[] = [];
  for (let k = 0; k < n; k++) {
    const x = x0 + k * run, y = (k + 1) * rise;
    out.push(...quadV(x, z0, x, z0 + w, k * rise, y), ...quadH(x, x + run, z0, z0 + w, y, true));
  }
  return out;
}
