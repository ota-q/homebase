/**
 * Soft shapes made of simple ones melted together, like a stuffed toy sewn in one piece: ellipsoids and tapered
 * rods (round cones) joined with a smooth blend, so a limb swells into the body instead of meeting it at a seam.
 * Turned into one closed, smooth mesh (surface nets over a signed distance field), coloured in soft-edged regions.
 */

export type V3 = [number, number, number];

/** One shape: an ellipsoid (centre, radii), or a rod from `a` (radius `ra`) to `b` (radius `rb`) rounded at both
 *  ends, flattened front to back by `sz` (1 = round). `color` paints what it brings (none: the piece's colour);
 *  `k` is how far it melts into what came before, m. */
export type Prim =
  | { t: 'ell'; c: V3; r: V3; color?: string; k?: number }
  | { t: 'rod'; a: V3; b: V3; ra: number; rb: number; sz?: number; color?: string; k?: number }
  /** a flat slab facing front, its outline circles [x, y, r] (or ovals [x, y, rx, ry]) blended over `k2`, from z−hz to z+hz, edges rounded by `re` */
  /** a flat slab facing front, its outline a closed polygon of [x, y] points, from z−hz to z+hz, edges rounded by `re` */
  | { t: 'outline'; pts: [number, number][]; z: number; hz: number; re: number; color?: string; k?: number }
  | { t: 'slab'; circles: ([number, number, number] | [number, number, number, number])[]; z: number; hz: number; re: number; k2: number; color?: string; k?: number };

/** A colour laid over the surface where it falls inside a region (shape unchanged): an ellipsoid, or a band of heights. */
export type Paint = { color: string; edge?: number } & ({ t: 'ell'; c: V3; r: V3 } | { t: 'band'; y0: number; y1: number });

export interface BlobSpec {
  prims: Prim[];
  paints?: Paint[];
  /** how much shapes melt together unless a shape says otherwise, m */
  k: number;
  /** the size of the grid the surface is found on, m (finer is smoother and slower) */
  cell: number;
}

const len3 = (x: number, y: number, z: number) => Math.sqrt(x * x + y * y + z * z);

/** Distance to an ellipsoid (a close bound, exact on a sphere). */
function ell(px: number, py: number, pz: number, c: V3, r: V3): number {
  const x = px - c[0], y = py - c[1], z = pz - c[2];
  const k0 = len3(x / r[0], y / r[1], z / r[2]), k1 = len3(x / (r[0] * r[0]), y / (r[1] * r[1]), z / (r[2] * r[2]));
  return k1 < 1e-9 ? -Math.min(r[0], r[1], r[2]) : (k0 * (k0 - 1)) / k1;
}

/** Distance to a round cone from a (radius r1) to b (radius r2). */
function roundCone(px: number, py: number, pz: number, a: V3, b: V3, r1: number, r2: number): number {
  const bax = b[0] - a[0], bay = b[1] - a[1], baz = b[2] - a[2];
  const l2 = bax * bax + bay * bay + baz * baz;
  if (l2 < 1e-12) return len3(px - a[0], py - a[1], pz - a[2]) - Math.max(r1, r2);
  const rr = r1 - r2, a2 = l2 - rr * rr, il2 = 1 / l2;
  const pax = px - a[0], pay = py - a[1], paz = pz - a[2];
  const y = pax * bax + pay * bay + paz * baz, z = y - l2;
  const qx = pax * l2 - bax * y, qy = pay * l2 - bay * y, qz = paz * l2 - baz * y;
  const x2 = qx * qx + qy * qy + qz * qz, y2 = y * y * l2, z2 = z * z * l2;
  const k = Math.sign(rr) * rr * rr * x2;
  if (Math.sign(z) * a2 * z2 > k) return Math.sqrt(x2 + z2) * il2 - r2;
  if (Math.sign(y) * a2 * y2 < k) return Math.sqrt(x2 + y2) * il2 - r1;
  return (Math.sqrt(x2 * a2 * il2) + y * rr) * il2 - r1;
}

/** Distance to a slab: its outline (circles melted together, flat) pushed out front to back, its edges rounded. */
function slab(p: Extract<Prim, { t: 'slab' }>, x: number, y: number, z: number): number {
  let d2 = Infinity;
  for (const [cx, cy, r, ry = r] of p.circles) { const e = (Math.hypot((x - cx) / r, (y - cy) / ry) - 1) * Math.min(r, ry); d2 = d2 === Infinity ? e : smin(d2, e, p.k2); }
  const a = d2 + p.re, b = Math.abs(z - p.z) - p.hz + p.re;
  return Math.min(Math.max(a, b), 0) + Math.hypot(Math.max(a, 0), Math.max(b, 0)) - p.re;
}

/** Signed distance to a closed polygon in x, y (negative inside). */
function polyDist(pts: [number, number][], x: number, y: number): number {
  let d = Infinity, s = 1;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [ax, ay] = pts[j], [bx, by] = pts[i], ex = bx - ax, ey = by - ay, wx = x - ax, wy = y - ay;
    const t = Math.max(0, Math.min(1, (wx * ex + wy * ey) / (ex * ex + ey * ey || 1)));
    d = Math.min(d, Math.hypot(wx - ex * t, wy - ey * t));
    if ((ay > y) !== (by > y) && x < ax + ((y - ay) * ex) / ey) s = -s;
  }
  return s * d;
}

/** The fine grid an outline's distances are read from, side `step` m: its corner, size and values. */
interface Lattice { x0: number; y0: number; step: number; nx: number; ny: number; v: Float32Array }
const lattices = new WeakMap<Extract<Prim, { t: 'outline' }>, Lattice>();
/** How far apart the grid's points are, m: well under the grid the mesh is found on (4.5 mm), so it can't be seen. */
const LATTICE_STEP = 0.002, LATTICE_PAD = 0.04;

/**
 * Distance to an outline, read off a fine grid worked out once (a guitar body's outline has 200 corners, and the
 * mesh asks for millions of distances: seconds, worked out every time). Exact outside the grid.
 */
function outlineDist(p: Extract<Prim, { t: 'outline' }>, x: number, y: number): number {
  let L = lattices.get(p);
  if (!L) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const [px, py] of p.pts) { x0 = Math.min(x0, px); y0 = Math.min(y0, py); x1 = Math.max(x1, px); y1 = Math.max(y1, py); }
    x0 -= LATTICE_PAD; y0 -= LATTICE_PAD; x1 += LATTICE_PAD; y1 += LATTICE_PAD;
    const nx = Math.ceil((x1 - x0) / LATTICE_STEP) + 1, ny = Math.ceil((y1 - y0) / LATTICE_STEP) + 1;
    const v = new Float32Array(nx * ny);
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) v[i + nx * j] = polyDist(p.pts, x0 + i * LATTICE_STEP, y0 + j * LATTICE_STEP);
    lattices.set(p, L = { x0, y0, step: LATTICE_STEP, nx, ny, v });
  }
  const u = (x - L.x0) / L.step, w = (y - L.y0) / L.step, i = Math.floor(u), j = Math.floor(w);
  if (i < 0 || j < 0 || i >= L.nx - 1 || j >= L.ny - 1) return polyDist(p.pts, x, y);
  const fu = u - i, fw = w - j, k = i + L.nx * j, v = L.v;
  return (v[k] * (1 - fu) + v[k + 1] * fu) * (1 - fw) + (v[k + L.nx] * (1 - fu) + v[k + L.nx + 1] * fu) * fw;
}

/** Distance to one shape. */
export function primDist(p: Prim, x: number, y: number, z: number): number {
  if (p.t === 'ell') return ell(x, y, z, p.c, p.r);
  if (p.t === 'slab') return slab(p, x, y, z);
  if (p.t === 'outline') {
    const a = outlineDist(p, x, y) + p.re, b = Math.abs(z - p.z) - p.hz + p.re;
    return Math.min(Math.max(a, b), 0) + Math.hypot(Math.max(a, 0), Math.max(b, 0)) - p.re;
  }
  const s = p.sz ?? 1;
  if (s === 1) return roundCone(x, y, z, p.a, p.b, p.ra, p.rb);
  // flattened front to back: measured in a space stretched along z, and scaled back (a close bound)
  return roundCone(x, y, z / s, [p.a[0], p.a[1], p.a[2] / s], [p.b[0], p.b[1], p.b[2] / s], p.ra, p.rb) * Math.min(1, s);
}

/** Two distances melted together over `k` (polynomial smooth minimum). */
function smin(a: number, b: number, k: number): number {
  if (k <= 0) return Math.min(a, b);
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
}

/** Distance to the whole shape (negative inside). */
export function blobDist(s: BlobSpec, x: number, y: number, z: number): number {
  let d = Infinity;
  for (const p of s.prims) {
    const e = primDist(p, x, y, z);
    d = d === Infinity ? e : smin(d, e, p.k ?? s.k);
  }
  return d;
}

/** The box the shape fits in (a little slack for the melting). */
export function blobBounds(s: BlobSpec): { min: V3; max: V3 } {
  const min: V3 = [Infinity, Infinity, Infinity], max: V3 = [-Infinity, -Infinity, -Infinity];
  const grow = (c: V3, r: V3) => { for (let i = 0; i < 3; i++) { min[i] = Math.min(min[i], c[i] - r[i]); max[i] = Math.max(max[i], c[i] + r[i]); } };
  for (const p of s.prims) {
    if (p.t === 'ell') grow(p.c, p.r);
    else if (p.t === 'outline') for (const [x, y] of p.pts) grow([x, y, p.z], [0, 0, p.hz]);
    else if (p.t === 'slab') for (const [x, y, r, ry = r] of p.circles) grow([x, y, p.z], [r, ry, p.hz]);
    else { const sz = p.sz ?? 1; grow(p.a, [p.ra, p.ra, p.ra * sz]); grow(p.b, [p.rb, p.rb, p.rb * sz]); }
  }
  return { min, max };
}

/** Where the surface is, going in from the front at (x, y): its z, or undefined if the line misses the shape. */
export function frontZ(s: BlobSpec, x: number, y: number): number | undefined {
  const b = blobBounds(s);
  let z0 = b.max[2] + 0.05, z1 = z0;
  const step = s.cell / 2;
  for (; z1 > b.min[2] - 0.05; z1 -= step) if (blobDist(s, x, y, z1) < 0) break;
  if (z1 <= b.min[2] - 0.05) return undefined;
  z0 = z1 + step;
  for (let i = 0; i < 30; i++) { const m = (z0 + z1) / 2; if (blobDist(s, x, y, m) < 0) z1 = m; else z0 = m; }
  return (z0 + z1) / 2;
}

const smooth01 = (e0: number, e1: number, v: number) => { const t = Math.max(0, Math.min(1, (v - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };

export interface BlobMesh {
  position: Float32Array;
  normal: Float32Array;
  /** in metres, laid on along whichever axis the surface faces most (so a fabric's weave keeps its size) */
  uv: Float32Array;
  index: Uint32Array;
  /** the colours used ('' is the piece's own), and each point's share of each, `keys.length` to a point */
  keys: string[];
  weights: Float32Array;
}

/** The shape as one closed, smooth mesh. */
export function blobMesh(s: BlobSpec): BlobMesh {
  const b = blobBounds(s), h = s.cell, pad = 2 * h + s.k;
  const x0 = b.min[0] - pad, y0 = b.min[1] - pad, z0 = b.min[2] - pad;
  const nx = Math.ceil((b.max[0] + pad - x0) / h) + 1, ny = Math.ceil((b.max[1] + pad - y0) / h) + 1, nz = Math.ceil((b.max[2] + pad - z0) / h) + 1;
  const at = (i: number, j: number, k: number) => i + nx * (j + ny * k);
  const val = new Float32Array(nx * ny * nz);
  // the field at every grid point; a block of points well clear of the surface (its middle further from it than its
  // corners are from the middle, with room to spare) all take the middle's value, as only the side of the surface
  // they're on is used there: far fewer distances to work out (a stuffed toy took seconds)
  const B = 4, clear = Math.sqrt(3) * (B / 2) * h * 1.6 + 1e-4;
  for (let k0 = 0; k0 < nz; k0 += B) for (let j0 = 0; j0 < ny; j0 += B) for (let i0 = 0; i0 < nx; i0 += B) {
    const k1 = Math.min(nz, k0 + B + 1), j1 = Math.min(ny, j0 + B + 1), i1 = Math.min(nx, i0 + B + 1);
    const mid = blobDist(s, x0 + ((i0 + i1 - 1) / 2) * h, y0 + ((j0 + j1 - 1) / 2) * h, z0 + ((k0 + k1 - 1) / 2) * h);
    const far = Math.abs(mid) > clear;
    for (let k = k0; k < k1; k++) for (let j = j0; j < j1; j++) for (let i = i0; i < i1; i++) val[at(i, j, k)] = far ? mid : blobDist(s, x0 + i * h, y0 + j * h, z0 + k * h);
  }

  // one point in each cell the surface passes through: the mean of where it crosses the cell's edges
  const vid = new Int32Array(nx * ny * nz).fill(-1), pts: number[] = [];
  const corner = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]];
  const edges = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  const v = new Float64Array(8);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let inside = 0;
    for (let c = 0; c < 8; c++) { v[c] = val[at(i + corner[c][0], j + corner[c][1], k + corner[c][2])]; if (v[c] < 0) inside++; }
    if (inside === 0 || inside === 8) continue;
    let sx = 0, sy = 0, sz = 0, n = 0;
    for (const [p, q] of edges) {
      if ((v[p] < 0) === (v[q] < 0)) continue;
      const t = v[p] / (v[p] - v[q]);
      sx += corner[p][0] + (corner[q][0] - corner[p][0]) * t; sy += corner[p][1] + (corner[q][1] - corner[p][1]) * t; sz += corner[p][2] + (corner[q][2] - corner[p][2]) * t; n++;
    }
    vid[at(i, j, k)] = pts.length / 3;
    pts.push(x0 + (i + sx / n) * h, y0 + (j + sy / n) * h, z0 + (k + sz / n) * h);
  }

  // where the shape's distance is, and which way is out: from the field, a step either side
  const e = h * 0.25;
  const grad = (x: number, y: number, z: number): V3 => {
    const gx = blobDist(s, x + e, y, z) - blobDist(s, x - e, y, z), gy = blobDist(s, x, y + e, z) - blobDist(s, x, y - e, z), gz = blobDist(s, x, y, z + e) - blobDist(s, x, y, z - e);
    const L = len3(gx, gy, gz) || 1;
    return [gx / L, gy / L, gz / L];
  };
  const count = pts.length / 3, position = new Float32Array(pts), normal = new Float32Array(count * 3);
  for (let p = 0; p < count; p++) {
    let x = position[p * 3], y = position[p * 3 + 1], z = position[p * 3 + 2];
    // pulled onto the surface itself, so it's round rather than stepped
    for (let it = 0; it < 2; it++) { const d = blobDist(s, x, y, z), g = grad(x, y, z); x -= g[0] * d; y -= g[1] * d; z -= g[2] * d; }
    const g = grad(x, y, z);
    position.set([x, y, z], p * 3); normal.set(g, p * 3);
  }

  // a four-sided face across every grid edge the surface crosses, between the four cells round it
  const index: number[] = [];
  const quad = (a: number, b: number, c: number, d: number) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return;
    // facing out: the same way as the field's slope there
    const P = (q: number, o: number) => position[q * 3 + o];
    const ux = P(b, 0) - P(a, 0), uy = P(b, 1) - P(a, 1), uz = P(b, 2) - P(a, 2), wx = P(c, 0) - P(a, 0), wy = P(c, 1) - P(a, 1), wz = P(c, 2) - P(a, 2);
    const fx = uy * wz - uz * wy, fy = uz * wx - ux * wz, fz = ux * wy - uy * wx;
    const nx_ = normal[a * 3] + normal[c * 3], ny_ = normal[a * 3 + 1] + normal[c * 3 + 1], nz_ = normal[a * 3 + 2] + normal[c * 3 + 2];
    if (fx * nx_ + fy * ny_ + fz * nz_ >= 0) index.push(a, b, c, a, c, d); else index.push(a, c, b, a, d, c);
  };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    if ((val[at(i, j, k)] < 0) !== (val[at(i + 1, j, k)] < 0)) quad(vid[at(i, j - 1, k - 1)], vid[at(i, j, k - 1)], vid[at(i, j, k)], vid[at(i, j - 1, k)]);
  }
  for (let k = 1; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    if ((val[at(i, j, k)] < 0) !== (val[at(i, j + 1, k)] < 0)) quad(vid[at(i - 1, j, k - 1)], vid[at(i, j, k - 1)], vid[at(i, j, k)], vid[at(i - 1, j, k)]);
  }
  for (let k = 0; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    if ((val[at(i, j, k)] < 0) !== (val[at(i, j, k + 1)] < 0)) quad(vid[at(i - 1, j - 1, k)], vid[at(i, j - 1, k)], vid[at(i, j, k)], vid[at(i - 1, j, k)]);
  }

  // the fabric laid on in metres, along the way each point faces most
  const uv = new Float32Array(count * 2);
  for (let p = 0; p < count; p++) {
    const ax = Math.abs(normal[p * 3]), ay = Math.abs(normal[p * 3 + 1]), az = Math.abs(normal[p * 3 + 2]);
    const x = position[p * 3], y = position[p * 3 + 1], z = position[p * 3 + 2];
    if (az >= ax && az >= ay) uv.set([x, y], p * 2); else if (ax >= ay) uv.set([z, y], p * 2); else uv.set([x, z], p * 2);
  }

  // colours: each shape's own where it's nearest (softly), then the paints over them
  const keys = [''];
  const key = (c?: string) => { const k = c ?? ''; let i = keys.indexOf(k); if (i < 0) { keys.push(k); i = keys.length - 1; } return i; };
  const own = s.prims.map((p) => key(p.color)), painted = (s.paints ?? []).map((p) => key(p.color));
  const K = keys.length, weights = new Float32Array(count * K), w = new Float64Array(K), soft = Math.max(0.002, s.k * 0.12);
  const ds = new Float64Array(s.prims.length);
  for (let p = 0; p < count; p++) {
    const x = position[p * 3], y = position[p * 3 + 1], z = position[p * 3 + 2];
    w.fill(0);
    let dmin = Infinity;
    s.prims.forEach((q, i) => { ds[i] = primDist(q, x, y, z); dmin = Math.min(dmin, ds[i]); });
    let tot = 0;
    s.prims.forEach((_, i) => { const a = Math.exp(-(ds[i] - dmin) / soft); w[own[i]] += a; tot += a; });
    for (let c = 0; c < K; c++) w[c] /= tot;
    (s.paints ?? []).forEach((pt, i) => {
      const edge = pt.edge ?? soft;
      const d = pt.t === 'ell' ? ell(x, y, z, pt.c, pt.r) : Math.max(y - pt.y1, pt.y0 - y);
      const t = smooth01(edge, -edge, d);
      if (t <= 0) return;
      for (let c = 0; c < K; c++) w[c] *= 1 - t;
      w[painted[i]] += t;
    });
    for (let c = 0; c < K; c++) weights[p * K + c] = w[c];
  }
  return { position, normal, uv, index: new Uint32Array(index), keys, weights };
}
