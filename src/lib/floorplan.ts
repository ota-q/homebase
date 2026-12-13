import { features, type Points2 } from './features';
import { Grid } from './grid';
import type { Samples } from './samples';

/**
 * Clean floor plan from (stitched) scans.
 *
 *  1. Turn everything so the main walls run along the grid axes.
 *  2. Mark every 2.5 cm cell where the scans saw something between floor and ceiling.
 *  3. Fill gaps left under furniture, but keep gaps walled up to the ceiling (interior walls, columns).
 *  4. Trace each room's outline, straighten it, square off nearly-square walls, and fit each wall
 *     to the measured wall surface so lengths are accurate to a few cm.
 */

export type Pt = [number, number]; // x, z in metres (world)

export interface PlanRoom {
  /** Outline, counter-clockwise seen from above with x right and z up. */
  outline: Pt[];
  /** Interior walls or columns standing inside the outline. */
  holes: Pt[][];
  area: number;
  perimeter: number;
}

export interface Floorplan {
  rooms: PlanRoom[];
  floorY: number;
  /** Floor to ceiling, metres. */
  height: number;
  /** Main wall direction, radians. */
  angle: number;
}

export interface PlanOptions {
  cell?: number;
  /** Smallest room kept, m². */
  minRoom?: number;
  /** How far the outline may stray from the traced edge when straightening, m. */
  tolerance?: number;
  /** Walls within this many degrees of square are squared off. */
  squareWithin?: number;
}

const rot = (x: number, z: number, a: number): Pt => [Math.cos(a) * x - Math.sin(a) * z, Math.sin(a) * x + Math.cos(a) * z];

export function buildFloorplan(s: Samples, opts: PlanOptions = {}): Floorplan {
  const cell = opts.cell ?? 0.025, minRoom = opts.minRoom ?? 1, tol = opts.tolerance ?? 0.08, squareWithin = (opts.squareWithin ?? 12) * Math.PI / 180;
  const f = features(s);
  const angle = f.theta;

  // 1+2. occupancy of everything between floor and just under the ceiling, turned to line up
  // with the axes. Upward-facing surfaces (floor, furniture tops) get small gaps closed; walls
  // don't, so the unscanned gap inside an interior wall survives.
  const c = Math.cos(-angle), sn = Math.sin(-angle);
  let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
  const keep: number[] = [];
  for (let i = 0; i < s.count; i++) {
    const y = s.p[3 * i + 1];
    if (y < f.floorY - 0.05 || y > f.ceilY - 0.15) continue;
    keep.push(i);
    const x = c * s.p[3 * i] - sn * s.p[3 * i + 2], z = sn * s.p[3 * i] + c * s.p[3 * i + 2];
    x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z);
  }
  const m = 4 * cell;
  const g = new Grid(x0 - m, z0 - m, cell, Math.ceil((x1 - x0 + 2 * m) / cell) + 1, Math.ceil((z1 - z0 + 2 * m) / cell) + 1);
  const flat = g.like(), other = g.like();
  for (const i of keep) {
    const x = c * s.p[3 * i] - sn * s.p[3 * i + 2], z = sn * s.p[3 * i] + c * s.p[3 * i + 2];
    (s.n[3 * i + 1] > 0.7 ? flat : other).add(x, z, 1);
  }
  const flatClosed = flat.map((v) => (v > 0 ? 1 : 0)).dilate(1).erode(1);
  const filled = g.like();
  for (let k = 0; k < g.v.length; k++) filled.v[k] = flatClosed.v[k] || other.v[k] > 0 ? 1 : 0;
  const wall = turn(f.wall, -angle), tall = turn(f.tall, -angle);
  const tallG = g.like();
  tallG.addAll(tall, 1);
  const tallNear = tallG.map((v) => (v > 0 ? 1 : 0)).dilate(2);

  // 3. fill holes unless walled to the ceiling; drop specks
  // remove one-cell spikes from stray points along the outline, then fill unseen floor
  filled.v.set(filled.erode(1).dilate(1).v);
  fillHoles(filled, tallNear, 0.4);
  const comp = components(filled, true);
  const minCells = minRoom / (cell * cell);
  for (let k = 0; k < filled.v.length; k++) if (comp.label[k] && comp.size[comp.label[k]] < minCells) filled.v[k] = 0;
  const label = components(filled, true).label;

  // 4. outlines
  const loops = traceLoops(filled, label);
  const wallIndex = bucket(wall, 0.25);
  const rooms: PlanRoom[] = [];
  const outer = new Map<number, Pt[]>(), holes = new Map<number, Pt[][]>();
  for (const loop of loops) {
    const clean = cleanLoop(loop.pts.map(([i, j]) => [g.x0 + i * cell, g.z0 + j * cell] as Pt), wall, wallIndex, tol, squareWithin);
    if (clean.length < 3) continue;
    const back = clean.map(([x, z]) => rot(x, z, angle));
    if (loop.hole && Math.abs(signedArea(clean)) < 0.02) continue;
    if (loop.hole) holes.set(loop.comp, [...(holes.get(loop.comp) ?? []), back]);
    else outer.set(loop.comp, back);
  }
  for (const [c, outline] of outer) {
    const hs = holes.get(c) ?? [];
    const area = Math.abs(signedArea(outline)) - hs.reduce((t, h) => t + Math.abs(signedArea(h)), 0);
    if (area < minRoom) continue;
    rooms.push({ outline, holes: hs, area, perimeter: perimeter(outline) });
  }
  rooms.sort((a, b) => b.area - a.area);
  return { rooms, floorY: f.floorY, height: f.ceilY - f.floorY, angle };
}

function turn(p: Points2, a: number): Points2 {
  const c = Math.cos(a), s = Math.sin(a), o: Points2 = { x: new Float64Array(p.count), z: new Float64Array(p.count), w: p.w.slice(0, p.count), nx: new Float64Array(p.count), nz: new Float64Array(p.count), count: p.count };
  for (let k = 0; k < p.count; k++) {
    o.x[k] = c * p.x[k] - s * p.z[k]; o.z[k] = s * p.x[k] + c * p.z[k];
    o.nx[k] = c * p.nx[k] - s * p.nz[k]; o.nz[k] = s * p.nx[k] + c * p.nz[k];
  }
  return o;
}

/** Connected regions (4-neighbour for filled cells, 8-neighbour for empty ones). */
function components(g: Grid, value: boolean) {
  const { nx, nz } = g, label = new Int32Array(nx * nz), size: number[] = [0], touchesEdge: boolean[] = [false];
  const nb = value ? [[1, 0], [-1, 0], [0, 1], [0, -1]] : [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
  const stack: number[] = [];
  for (let start = 0; start < nx * nz; start++) {
    if (label[start] || (g.v[start] > 0) !== value) continue;
    const id = size.length;
    size.push(0); touchesEdge.push(false);
    label[start] = id; stack.push(start);
    while (stack.length) {
      const k = stack.pop()!, i = k % nx, j = (k - i) / nx;
      size[id]++;
      if (i === 0 || j === 0 || i === nx - 1 || j === nz - 1) touchesEdge[id] = true;
      for (const [di, dj] of nb) {
        const ii = i + di, jj = j + dj;
        if (ii < 0 || jj < 0 || ii >= nx || jj >= nz) continue;
        const q = jj * nx + ii;
        if (!label[q] && (g.v[q] > 0) === value) { label[q] = id; stack.push(q); }
      }
    }
  }
  return { label, size, touchesEdge };
}

/** Fill enclosed empty areas (unseen floor under furniture) unless their rim is walled up to the ceiling. */
function fillHoles(g: Grid, tall: Grid, tallShare: number) {
  const { label, size, touchesEdge } = components(g, false);
  const rim = new Float64Array(size.length), rimTall = new Float64Array(size.length);
  const { nx, nz } = g;
  for (let j = 0; j < nz; j++)
    for (let i = 0; i < nx; i++) {
      const k = j * nx + i;
      if (!g.v[k]) continue;
      // a filled cell next to a hole is part of that hole's rim
      const seen = new Set<number>();
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const l = label[(j + dj) * nx + i + di];
        if (l && !touchesEdge[l] && !seen.has(l)) { seen.add(l); rim[l]++; if (tall.v[k]) rimTall[l]++; }
      }
    }
  for (let k = 0; k < g.v.length; k++) {
    const l = label[k];
    if (l && !touchesEdge[l] && rimTall[l] < tallShare * rim[l]) g.v[k] = 1;
  }
}

interface Loop { pts: Pt[]; hole: boolean; comp: number }

/**
 * Outlines along cell edges, with filled cells on the left: outer outlines run counter-clockwise
 * and holes clockwise. Where two cells touch only at a corner, the outline turns left, keeping them apart.
 */
function traceLoops(g: Grid, label: Int32Array): Loop[] {
  const { nx, nz } = g, filled = (i: number, j: number) => i >= 0 && j >= 0 && i < nx && j < nz && g.v[j * nx + i] > 0;
  const key = (i: number, j: number) => j * (nx + 1) + i;
  const out = new Map<number, { to: Pt; comp: number; used: boolean }[]>();
  const add = (a: Pt, b: Pt, comp: number) => {
    const k = key(a[0], a[1]);
    if (!out.has(k)) out.set(k, []);
    out.get(k)!.push({ to: b, comp, used: false });
  };
  for (let j = 0; j < nz; j++)
    for (let i = 0; i < nx; i++) {
      if (!filled(i, j)) continue;
      const c = label[j * nx + i];
      if (!filled(i, j - 1)) add([i, j], [i + 1, j], c);
      if (!filled(i + 1, j)) add([i + 1, j], [i + 1, j + 1], c);
      if (!filled(i, j + 1)) add([i + 1, j + 1], [i, j + 1], c);
      if (!filled(i - 1, j)) add([i, j + 1], [i, j], c);
    }
  const loops: Loop[] = [];
  for (const [k0, edges] of out)
    for (const e0 of edges) {
      if (e0.used) continue;
      const start: Pt = [k0 % (nx + 1), Math.floor(k0 / (nx + 1))];
      const pts: Pt[] = [start];
      let cur = start, e = e0;
      for (let guard = 0; guard < 4 * nx * nz; guard++) {
        e.used = true;
        const dx = e.to[0] - cur[0], dz = e.to[1] - cur[1];
        cur = e.to;
        if (cur[0] === start[0] && cur[1] === start[1]) break;
        pts.push(cur);
        const options = out.get(key(cur[0], cur[1]))!.filter((o) => !o.used);
        // prefer turning left, then straight, then right
        const turnOf = (o: { to: Pt }) => {
          const ex = o.to[0] - cur[0], ez = o.to[1] - cur[1], cross = dx * ez - dz * ex;
          return cross > 0 ? 0 : cross === 0 ? 1 : 2;
        };
        options.sort((a, b) => turnOf(a) - turnOf(b));
        if (!options.length) break;
        e = options[0];
      }
      loops.push({ pts: dropCollinear(pts), hole: signedArea(pts) < 0, comp: e0.comp });
    }
  return loops;
}

export function signedArea(p: Pt[]): number {
  let a = 0;
  for (let i = 0; i < p.length; i++) {
    const [x1, z1] = p[i], [x2, z2] = p[(i + 1) % p.length];
    a += x1 * z2 - x2 * z1;
  }
  return a / 2;
}

export const perimeter = (p: Pt[]) => p.reduce((t, a, i) => t + Math.hypot(p[(i + 1) % p.length][0] - a[0], p[(i + 1) % p.length][1] - a[1]), 0);

function dropCollinear(p: Pt[], eps = 1e-9): Pt[] {
  const o: Pt[] = [];
  for (let i = 0; i < p.length; i++) {
    const a = o.length ? o[o.length - 1] : p[(i - 1 + p.length) % p.length], b = p[i], c = p[(i + 1) % p.length];
    const cross = (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]);
    if (Math.abs(cross) > eps) o.push(b);
  }
  return o;
}

/**
 * Visvalingam–Whyatt on a closed loop: repeatedly drop the corner that adds the least area.
 * Small notches and spikes from patchy data go; real corners and steps along long walls stay,
 * however deep the noise is. Returns the indices kept.
 */
function simplifyClosed(p: Pt[], minArea: number): number[] {
  const n = p.length;
  const prev = Int32Array.from({ length: n }, (_, i) => (i - 1 + n) % n), next = Int32Array.from({ length: n }, (_, i) => (i + 1) % n);
  const alive = new Uint8Array(n).fill(1);
  const area = (i: number) => {
    const a = p[prev[i]], b = p[i], c = p[next[i]];
    return Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])) / 2;
  };
  const A = Float64Array.from({ length: n }, (_, i) => area(i));
  for (let left = n; left > 3; left--) {
    let m = -1;
    for (let i = 0; i < n; i++) if (alive[i] && (m < 0 || A[i] < A[m])) m = i;
    if (A[m] >= minArea) break;
    alive[m] = 0;
    next[prev[m]] = next[m];
    prev[next[m]] = prev[m];
    A[prev[m]] = area(prev[m]);
    A[next[m]] = area(next[m]);
  }
  return [...alive.keys()].filter((i) => alive[i]);
}

interface Line { px: number; pz: number; dx: number; dz: number; w: number; end: Pt }

function bucket(p: Points2, cell: number) {
  const g = Grid.around([p], cell, cell), m = new Map<number, number[]>();
  for (let k = 0; k < p.count; k++) {
    const c = g.jz(p.z[k]) * g.nx + g.ix(p.x[k]);
    if (!m.has(c)) m.set(c, []);
    m.get(c)!.push(k);
  }
  return { g, m };
}

/**
 * Wall points along a traced edge (room on its left) whose normal faces across it. Only a thin band
 * on the room side counts, so the far face of a thin interior wall doesn't pull the line across.
 */
function wallNear(wall: Points2, idx: ReturnType<typeof bucket>, ax: number, az: number, bx: number, bz: number, inside: number, outside: number): number[] {
  const reach = Math.max(inside, outside);
  const { g, m } = idx, L = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / L, uz = (bz - az) / L, trim = L > 0.5 ? 0.12 : L * 0.2;
  const out: number[] = [];
  const i0 = g.ix(Math.min(ax, bx) - reach), i1 = g.ix(Math.max(ax, bx) + reach), j0 = g.jz(Math.min(az, bz) - reach), j1 = g.jz(Math.max(az, bz) + reach);
  for (let j = j0; j <= j1; j++)
    for (let i = i0; i <= i1; i++)
      for (const k of m.get(j * g.nx + i) ?? []) {
        const rx = wall.x[k] - ax, rz = wall.z[k] - az, along = rx * ux + rz * uz, across = rx * -uz + rz * ux;
        if (along < trim || along > L - trim || across > inside || across < -outside) continue;
        if (Math.abs(wall.nx[k] * -uz + wall.nz[k] * ux) < 0.85) continue;
        out.push(k);
      }
  return out;
}

function weightedMedian(v: number[], w: number[]): number {
  const o = v.map((x, i) => [x, w[i]]).sort((a, b) => a[0] - b[0]);
  const half = w.reduce((a, b) => a + b, 0) / 2;
  let acc = 0;
  for (const [x, ww] of o) { acc += ww; if (acc >= half) return x; }
  return o[o.length - 1]?.[0] ?? 0;
}

/** Straighten a traced outline: simplify, square off, snap each wall onto the measured wall surface. */
function cleanLoop(loop: Pt[], wall: Points2, idx: ReturnType<typeof bucket>, tol: number, squareWithin: number): Pt[] {
  const keep = simplifyClosed(loop, 2 * tol * tol);
  if (keep.length < 3) return [];
  const lines: Line[] = [];
  for (let k = 0; k < keep.length; k++) {
    const a = loop[keep[k]], b = loop[keep[(k + 1) % keep.length]];
    let dx = b[0] - a[0], dz = b[1] - a[1];
    const len = Math.hypot(dx, dz);
    if (len < 1e-9) continue;
    dx /= len; dz /= len;
    // square off walls that are nearly along an axis
    const ang = Math.atan2(dz, dx), snapped = Math.round(ang / (Math.PI / 2)) * (Math.PI / 2);
    if (Math.abs(ang - snapped) < squareWithin) { dx = Math.round(Math.cos(snapped)); dz = Math.round(Math.sin(snapped)); }
    // the traced edge sits on cell borders; move the line onto the measured wall surface
    let px = (a[0] + b[0]) / 2, pz = (a[1] + b[1]) / 2;
    const ax = px - (dx * len) / 2, az = pz - (dz * len) / 2;
    const near = wallNear(wall, idx, ax, az, ax + dx * len, az + dz * len, 0.1, 0.04);
    if (near.length >= 8) {
      const off = weightedMedian(near.map((q) => (wall.x[q] - px) * -dz + (wall.z[q] - pz) * dx), near.map((q) => wall.w[q]));
      px += -dz * off; pz += dx * off;
    }
    lines.push({ px, pz, dx, dz, w: len, end: b });
  }
  // Drop short bits (corner chamfers, jogs from noise) unless they join two parallel walls that
  // really are offset from each other, which is a genuine step in the wall.
  for (let changed = true; changed && lines.length > 3; ) {
    changed = false;
    for (let k = 0; k < lines.length && lines.length > 3; k++) {
      const l = lines[k];
      // short diagonals between square walls are almost always a corner the scanner barely saw
      const diagonal = Math.abs(l.dx) > 1e-6 && Math.abs(l.dz) > 1e-6;
      if (l.w >= (diagonal ? Math.max(2 * tol, 0.3) : 2 * tol)) continue;
      const a = lines[(k - 1 + lines.length) % lines.length], b = lines[(k + 1) % lines.length];
      const parallel = Math.abs(a.dx * b.dx + a.dz * b.dz) > Math.cos(10 * Math.PI / 180);
      if (parallel && Math.abs((b.px - a.px) * -a.dz + (b.pz - a.pz) * a.dx) > 0.04) {
        // a real step between parallel walls (or the end of a thin wall): make it square to them
        const sg = l.dx * -a.dz + l.dz * a.dx < 0 ? -1 : 1;
        l.dx = -a.dz * sg; l.dz = a.dx * sg;
        continue;
      }
      a.end = l.end;
      lines.splice(k, 1);
      changed = true;
    }
  }
  // merge neighbouring lines that are the same wall
  for (let changed = true; changed && lines.length > 3; ) {
    changed = false;
    for (let k = 0; k < lines.length && lines.length > 3; k++) {
      const a = lines[k], b = lines[(k + 1) % lines.length];
      if (a.dx * b.dx + a.dz * b.dz < Math.cos(4 * Math.PI / 180)) continue;
      const off = Math.abs((b.px - a.px) * -a.dz + (b.pz - a.pz) * a.dx);
      if (off > 0.04) continue;
      const W = a.w + b.w;
      const m: Line = { px: (a.px * a.w + b.px * b.w) / W, pz: (a.pz * a.w + b.pz * b.w) / W, dx: a.dx, dz: a.dz, w: W, end: b.end };
      lines.splice(k, 1, m);
      lines.splice((k + 1) % (lines.length), 1);
      changed = true;
    }
  }
  if (lines.length < 3) return [];
  // corners: where neighbouring walls meet; a short connecting wall where they're parallel
  const out: Pt[] = [];
  for (let k = 0; k < lines.length; k++) {
    const a = lines[k], b = lines[(k + 1) % lines.length];
    const den = a.dx * b.dz - a.dz * b.dx;
    const endA = a.end; // the traced corner between the two walls
    const proj = (l: Line, p: Pt): Pt => { const t = (p[0] - l.px) * l.dx + (p[1] - l.pz) * l.dz; return [l.px + l.dx * t, l.pz + l.dz * t]; };
    if (Math.abs(den) > Math.sin(10 * Math.PI / 180)) {
      const t = ((b.px - a.px) * b.dz - (b.pz - a.pz) * b.dx) / den;
      const x: Pt = [a.px + a.dx * t, a.pz + a.dz * t];
      if (Math.hypot(x[0] - endA[0], x[1] - endA[1]) < 0.6) { out.push(x); continue; }
    }
    out.push(proj(a, endA), proj(b, endA));
  }
  // tidy: drop near-duplicate and straight-through points
  const tidy: Pt[] = [];
  for (const p of out) if (!tidy.length || Math.hypot(p[0] - tidy[tidy.length - 1][0], p[1] - tidy[tidy.length - 1][1]) > 0.01) tidy.push(p);
  if (tidy.length > 1 && Math.hypot(tidy[0][0] - tidy[tidy.length - 1][0], tidy[0][1] - tidy[tidy.length - 1][1]) <= 0.01) tidy.pop();
  return dropCollinear(tidy, 1e-6);
}
