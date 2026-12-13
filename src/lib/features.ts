import type { Samples } from './samples';

/**
 * What the stitcher and floor-plan builder need from a scan, seen from above (x, z):
 * wall points with their horizontal normals, floor points, the floor and ceiling heights,
 * and the main wall direction.
 */
export interface Features {
  floorY: number;
  ceilY: number;
  /** Main wall direction (radians, in the x→z plane, folded into −45°..45°). */
  theta: number;
  /** 0..1: how strongly the walls follow two square directions. */
  squareness: number;
  wall: Points2;
  floor: Points2;
  /** Wall points near the ceiling: tells real walls and columns apart from furniture. */
  tall: Points2;
}

/** 2D points with weights (area, m²) and optional unit normals. */
export interface Points2 {
  x: Float64Array;
  z: Float64Array;
  w: Float64Array;
  nx: Float64Array;
  nz: Float64Array;
  count: number;
}

export function points2(count: number): Points2 {
  return { x: new Float64Array(count), z: new Float64Array(count), w: new Float64Array(count), nx: new Float64Array(count), nz: new Float64Array(count), count };
}

/** Height (m) with the most horizontal surface facing `dir` (+1 up, −1 down) within [lo, hi]. */
function dominantHeight(s: Samples, dir: 1 | -1, lo: number, hi: number, prefer: 'low' | 'high'): number | undefined {
  const bin = 0.02, nb = Math.max(1, Math.ceil((hi - lo) / bin));
  const h = new Float64Array(nb);
  for (let i = 0; i < s.count; i++) {
    if (s.n[3 * i + 1] * dir < 0.9) continue;
    const y = s.p[3 * i + 1];
    if (y < lo || y >= hi) continue;
    h[Math.floor((y - lo) / bin)] += s.a[i];
  }
  // smooth over neighbouring bins so noise doesn't split a surface
  const sm = h.map((_, i) => (h[i - 1] ?? 0) + h[i] + (h[i + 1] ?? 0));
  const max = Math.max(...sm);
  if (!(max > 0.5)) return undefined; // less than half a square metre: not a real floor/ceiling
  const order = [...sm.keys()];
  if (prefer === 'high') order.reverse();
  // The lowest (or highest) strong surface, so a big table doesn't win over the floor.
  const k = order.find((i) => sm[i] >= 0.5 * max)!;
  // weighted mean within the peak for sub-bin accuracy
  let sw = 0, sy = 0;
  for (let j = Math.max(0, k - 1); j <= Math.min(nb - 1, k + 1); j++) { sw += h[j]; sy += h[j] * (lo + (j + 0.5) * bin); }
  return sy / sw;
}

function percentileY(s: Samples, q: number): number {
  const ys = Array.from({ length: s.count }, (_, i) => s.p[3 * i + 1]).sort((a, b) => a - b);
  return ys[Math.min(ys.length - 1, Math.floor(q * ys.length))] ?? 0;
}

export function features(s: Samples): Features {
  let minY = Infinity, maxY = -Infinity;
  for (let i = 0; i < s.count; i++) { const y = s.p[3 * i + 1]; if (y < minY) minY = y; if (y > maxY) maxY = y; }
  if (!s.count) { minY = 0; maxY = 0; }
  const floorY = dominantHeight(s, 1, minY - 0.01, Math.min(maxY, minY + 1.2), 'low') ?? percentileY(s, 0.02);
  const ceilY = dominantHeight(s, -1, floorY + 1.8, maxY + 0.01, 'high') ?? Math.max(floorY + 2.2, percentileY(s, 0.99));

  let nw = 0, nf = 0, nt = 0;
  const kind = new Uint8Array(s.count);
  for (let i = 0; i < s.count; i++) {
    const y = s.p[3 * i + 1], ny = s.n[3 * i + 1];
    if (Math.abs(ny) < 0.35 && y > floorY + 0.08 && y < ceilY - 0.12) {
      kind[i] = 1; nw++;
      if (y > ceilY - 0.5) { kind[i] = 3; nt++; }
    } else if (ny > 0.9 && Math.abs(y - floorY) < 0.06) { kind[i] = 2; nf++; }
  }
  const wall = points2(nw + nt), floor = points2(nf), tall = points2(nt);
  let iw = 0, jf = 0, kt = 0, C = 0, S = 0, W = 0;
  for (let i = 0; i < s.count; i++) {
    const k = kind[i];
    if (!k) continue;
    const x = s.p[3 * i], z = s.p[3 * i + 2], a = s.a[i];
    if (k === 2) { floor.x[jf] = x; floor.z[jf] = z; floor.w[jf] = a; floor.nx[jf] = 0; floor.nz[jf++] = 0; continue; }
    let nx = s.n[3 * i], nz = s.n[3 * i + 2];
    const l = Math.hypot(nx, nz) || 1;
    nx /= l; nz /= l;
    wall.x[iw] = x; wall.z[iw] = z; wall.w[iw] = a; wall.nx[iw] = nx; wall.nz[iw++] = nz;
    if (k === 3) { tall.x[kt] = x; tall.z[kt] = z; tall.w[kt] = a; tall.nx[kt] = nx; tall.nz[kt++] = nz; }
    // 4× angle folds the four square directions onto one, so their average is the main direction
    const ang = 4 * Math.atan2(nz, nx);
    C += a * Math.cos(ang); S += a * Math.sin(ang); W += a;
  }
  wall.count = iw; floor.count = jf; tall.count = kt;
  orientTowardFloor(wall, floor);
  orientTowardFloor(tall, floor);
  return { floorY, ceilY, theta: Math.atan2(S, C) / 4, squareness: W ? Math.hypot(C, S) / W : 0, wall, floor, tall };
}

/** 2D rigid transform: rotate by `phi` (standard x→z sense), then move by (tx, tz). */
export interface Rigid2 { phi: number; tx: number; tz: number }

export function transformPoints(p: Points2, t: Rigid2): Points2 {
  const c = Math.cos(t.phi), s = Math.sin(t.phi), o = points2(p.count);
  for (let i = 0; i < p.count; i++) {
    o.x[i] = c * p.x[i] - s * p.z[i] + t.tx;
    o.z[i] = s * p.x[i] + c * p.z[i] + t.tz;
    o.nx[i] = c * p.nx[i] - s * p.nz[i];
    o.nz[i] = s * p.nx[i] + c * p.nz[i];
    o.w[i] = p.w[i];
  }
  return o;
}

export function concatPoints(list: Points2[]): Points2 {
  const o = points2(list.reduce((t, p) => t + p.count, 0));
  let k = 0;
  for (const p of list) {
    o.x.set(p.x.subarray(0, p.count), k); o.z.set(p.z.subarray(0, p.count), k); o.w.set(p.w.subarray(0, p.count), k);
    o.nx.set(p.nx.subarray(0, p.count), k); o.nz.set(p.nz.subarray(0, p.count), k);
    k += p.count;
  }
  return o;
}

/** Map a scan pose (three.js yaw) to the 2D transform, and back. three's rotation.y by a = 2D rotation by −a. */
export const poseToRigid = (p: { x: number; z: number; yaw: number }): Rigid2 => ({ phi: -p.yaw, tx: p.x, tz: p.z });

/**
 * Make each wall normal face the open room: the side where this scan saw floor. Mesh normals from
 * scanning apps aren't reliable about this, and matching walls must face the same way, or the inside
 * of one corner could "fit" the outside of another.
 */
function orientTowardFloor(wall: Points2, floor: Points2) {
  if (!floor.count) return;
  const cell = 0.1;
  let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
  for (let i = 0; i < floor.count; i++) {
    x0 = Math.min(x0, floor.x[i]); x1 = Math.max(x1, floor.x[i]); z0 = Math.min(z0, floor.z[i]); z1 = Math.max(z1, floor.z[i]);
  }
  const nx = Math.ceil((x1 - x0) / cell) + 1, nz = Math.ceil((z1 - z0) / cell) + 1, g = new Float32Array(nx * nz);
  for (let i = 0; i < floor.count; i++) g[Math.floor((floor.z[i] - z0) / cell) * nx + Math.floor((floor.x[i] - x0) / cell)] += floor.w[i];
  const at = (x: number, z: number) => {
    const i = Math.floor((x - x0) / cell), j = Math.floor((z - z0) / cell);
    return i >= 0 && j >= 0 && i < nx && j < nz && g[j * nx + i] > 0.002 ? 1 : 0;
  };
  for (let k = 0; k < wall.count; k++) {
    let front = 0, back = 0;
    for (const d of [0.12, 0.3, 0.6]) {
      front += at(wall.x[k] + wall.nx[k] * d, wall.z[k] + wall.nz[k] * d);
      back += at(wall.x[k] - wall.nx[k] * d, wall.z[k] - wall.nz[k] * d);
    }
    if (back > front) { wall.nx[k] = -wall.nx[k]; wall.nz[k] = -wall.nz[k]; }
  }
}

/**
 * Merge points into small bins (per cell and facing direction), keeping weighted means.
 * A wall scanned at high density becomes a light, even set of points, which makes fitting fast.
 */
export function condense(p: Points2, cell = 0.025): Points2 {
  const bins = new Map<string, number[]>();
  for (let k = 0; k < p.count; k++) {
    const dir = Math.round(((Math.atan2(p.nz[k], p.nx[k]) + Math.PI) / (2 * Math.PI)) * 8) % 8;
    const key = `${Math.floor(p.x[k] / cell)},${Math.floor(p.z[k] / cell)},${dir}`;
    let b = bins.get(key);
    if (!b) bins.set(key, (b = [0, 0, 0, 0, 0]));
    const w = p.w[k];
    b[0] += w; b[1] += w * p.x[k]; b[2] += w * p.z[k]; b[3] += w * p.nx[k]; b[4] += w * p.nz[k];
  }
  const o = points2(bins.size);
  let i = 0;
  for (const [w, x, z, nx, nz] of bins.values()) {
    const l = Math.hypot(nx, nz) || 1;
    o.w[i] = w; o.x[i] = x / w; o.z[i] = z / w; o.nx[i] = nx / l; o.nz[i++] = nz / l;
  }
  return o;
}
