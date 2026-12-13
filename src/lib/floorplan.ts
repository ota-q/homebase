import { detectLevels, features, points2, type Points2 } from './features';
import { Grid } from './grid';
import { detectStairs, detectWallItems, type LevelPoints, type Stair, type WallItem } from './openings';

export type { Stair, WallItem, WallItemKind } from './openings';

let nextId = 0;
const autoId = (p: string) => `${p}${Date.now().toString(36)}${(nextId++).toString(36)}`;
import type { Samples } from './samples';

/**
 * Clean floor plans from (stitched) scans, one per floor level.
 *
 *  1. Find the floor levels (ground floor, loft…) and the main wall direction; turn everything so
 *     the main walls run along the grid axes.
 *  2. Per level, start from floor you could walk on: floor the scans saw, not crossing anything low
 *     standing on it. The biggest such area is the room. Reflections in mirrors and things seen
 *     through windows are never reached, because a wall stands between them and this floor.
 *  3. Grow from that floor for up to a metre over whatever the scans saw (furniture, the wall
 *     surface), stopping at walls taller than furniture (over 2.1 m).
 *  4. Fill gaps left under furniture, but keep gaps walled above furniture height (interior walls, columns).
 *     Areas whose edges are mostly unwalled (ground seen through a window) are dropped.
 *  5. Trace each room's outline, straighten it, square off nearly-square walls, fit each wall to the
 *     measured wall surface, and measure each wall's height.
 */

export type Pt = [number, number]; // x, z in metres (world)

export interface PlanRoom {
  /** Outline, counter-clockwise seen from above with x right and z up. */
  outline: Pt[];
  /** Interior walls or columns standing inside the outline. */
  holes: Pt[][];
  /** Height of each outline wall (edge i runs from point i to i+1), metres above the level's floor. */
  heights: number[];
  holeHeights: number[][];
  area: number;
  perimeter: number;
  /** Doors, windows, mirrors and railings in its walls. */
  items?: WallItem[];
  name?: string;
  /** Outdoor space (balcony, terrace): no ceiling, drawn as a deck. */
  kind?: 'room' | 'balcony';
}

/** What the scans saw on a level, top-down, for the editor's background. Cells are in the plan's turned frame. */
export interface Evidence {
  x0: number;
  z0: number;
  cell: number;
  nx: number;
  nz: number;
  /** per cell: 0 nothing, 1 something (furniture…), 2 floor, 3 wall */
  data: Uint8Array;
}

export interface PlanLevel {
  /** Floor height, metres. */
  y: number;
  /** Typical wall height on this level, metres. */
  height: number;
  rooms: PlanRoom[];
  /** Stairs climbing from this level. */
  stairs?: Stair[];
  evidence?: Evidence;
}

export interface Floorplan {
  levels: PlanLevel[];
  /** Main wall direction, radians: the plan's turned frame is the world turned by −angle. */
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
  /** How far furniture and wall surfaces may reach out from seen floor, m. */
  reach?: number;
}

export const rot = (x: number, z: number, a: number): Pt => [Math.cos(a) * x - Math.sin(a) * z, Math.sin(a) * x + Math.cos(a) * z];

export function buildFloorplan(s: Samples, opts: PlanOptions = {}): Floorplan {
  const f = features(s);
  const angle = f.theta;
  let ys = detectLevels(s);
  if (!ys.length) ys = [f.floorY];
  // turned copies of x and z, once
  const c = Math.cos(-angle), sn = Math.sin(-angle);
  const tx = new Float32Array(s.count), tz = new Float32Array(s.count), nx = new Float32Array(s.count), nz = new Float32Array(s.count);
  for (let i = 0; i < s.count; i++) {
    const x = s.p[3 * i], z = s.p[3 * i + 2];
    tx[i] = c * x - sn * z; tz[i] = sn * x + c * z;
    const a = s.n[3 * i], b = s.n[3 * i + 2];
    nx[i] = c * a - sn * b; nz[i] = sn * a + c * b;
  }
  const levels = ys.map((y, k) => buildLevel(s, { tx, tz, nx, nz }, y, angle, opts, ys[k + 1] ?? y + 3.5)).filter((l) => l.rooms.length);
  return { levels, angle };
}

type Turned = { tx: Float32Array; tz: Float32Array; nx: Float32Array; nz: Float32Array };

function buildLevel(s: Samples, t: Turned, yL: number, angle: number, opts: PlanOptions, yNext: number): PlanLevel {
  const cell = opts.cell ?? 0.025, minRoom = opts.minRoom ?? 1, tol = opts.tolerance ?? 0.08;
  const squareWithin = (opts.squareWithin ?? 12) * Math.PI / 180, reach = opts.reach ?? 1;
  const N = s.count, ny = (i: number) => s.n[3 * i + 1], yy = (i: number) => s.p[3 * i + 1];

  // what each sample is, on this level
  let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
  const band: number[] = [];
  for (let i = 0; i < N; i++) {
    const y = yy(i);
    if (y < yL - 0.05 || y > yL + 2.1) continue; // up to where head-height walls start (tops of tall furniture count)
    band.push(i);
    x0 = Math.min(x0, t.tx[i]); x1 = Math.max(x1, t.tx[i]); z0 = Math.min(z0, t.tz[i]); z1 = Math.max(z1, t.tz[i]);
  }
  if (!band.length) return { y: yL, height: 2.4, rooms: [] };
  const m = 4 * cell;
  const g = new Grid(x0 - m, z0 - m, cell, Math.ceil((x1 - x0 + 2 * m) / cell) + 1, Math.ceil((z1 - z0 + 2 * m) / cell) + 1);
  const floor = g.like(), low = g.like(), tallG = g.like(), occ = g.like();
  const wallList: number[] = [];
  for (const i of band) {
    const y = yy(i), x = t.tx[i], z = t.tz[i], up = ny(i), vertical = Math.abs(up) < 0.5;
    occ.add(x, z, 1);
    if (up > 0.9 && Math.abs(y - yL) < 0.06) floor.add(x, z, 1);
    if (vertical && y > yL + 0.05 && y < yL + 0.9) low.add(x, z, 1);
    if (Math.abs(up) < 0.35 && y > yL + 0.1) wallList.push(i);
  }
  // walls taller than furniture (taken from above the occupancy band), and what has a ceiling over it
  const ceilG = g.like();
  const near: number[] = []; // samples around this level, for doors, windows and stairs
  for (let i = 0; i < N; i++) {
    const y = yy(i);
    if (Math.abs(ny(i)) < 0.5 && y > yL + 2.1 && y < yL + 2.7) tallG.add(t.tx[i], t.tz[i], 1);
    if (ny(i) < -0.9 && y > yL + 1.8 && y < yL + 7) ceilG.add(t.tx[i], t.tz[i], 1);
    if (y > yL - 4 && y < Math.max(yL + 2.6, yNext)) near.push(i);
  }
  const roofed = ceilG.map((v) => (v > 0 ? 1 : 0)).dilate(2);
  const pts: LevelPoints = { tx: t.tx, tz: t.tz, y: yy, ny, area: (i) => s.a[i], idx: near, yL };
  const wall = points2(wallList.length);
  wallList.forEach((i, k) => {
    wall.x[k] = t.tx[i]; wall.z[k] = t.tz[i]; wall.w[k] = s.a[i];
    const l = Math.hypot(t.nx[i], t.nz[i]) || 1;
    wall.nx[k] = t.nx[i] / l; wall.nz[k] = t.nz[i] / l;
  });
  // wall heights are measured from every vertical surface above this floor, however high
  const hl: number[] = [];
  for (let i = 0; i < N; i++) if (Math.abs(ny(i)) < 0.5 && yy(i) > yL + 0.1 && yy(i) < yL + 8) hl.push(i);
  const hp = points2(hl.length), hy = new Float64Array(hl.length);
  hl.forEach((i, k) => {
    hp.x[k] = t.tx[i]; hp.z[k] = t.tz[i]; hp.w[k] = s.a[i]; hy[k] = yy(i) - yL;
    const l = Math.hypot(t.nx[i], t.nz[i]) || 1;
    hp.nx[k] = t.nx[i] / l; hp.nz[k] = t.nz[i] / l;
  });

  // 2. walkable floor: seen floor (small gaps closed) that nothing low stands on
  const floorClosed = floor.map((v) => (v > 0 ? 1 : 0)).dilate(1).erode(1);
  const barrier = low.map((v) => (v > 0 ? 1 : 0)).dilate(1);
  const walk = g.like();
  for (let k = 0; k < walk.v.length; k++) walk.v[k] = floorClosed.v[k] && !barrier.v[k] ? 1 : 0;
  const wc = components(walk, true);
  const biggest = Math.max(0, ...wc.size.slice(1));
  // keep the main floor, and other floor areas almost as big (rooms whose connecting door wasn't scanned)
  // ... and smaller ones with no ceiling over them (a balcony scanned on its own); those still need
  // walls or railings round most of their edge, checked below
  const roofShare = new Float64Array(wc.size.length);
  for (let k = 0; k < walk.v.length; k++) if (wc.label[k] && roofed.v[k]) roofShare[wc.label[k]]++;
  const keepComp = wc.size.map((n, id) => id > 0 && n * cell * cell >= minRoom && (n >= 0.5 * biggest || (n * cell * cell >= 2 && roofShare[id] < 0.25 * n)));

  // 3. grow over furniture and wall surfaces, at most `reach`, never out of a head-height wall
  const tall = tallG.map((v) => (v > 0 ? 1 : 0)).dilate(1);
  const seen = occ.map((v) => (v > 0 ? 1 : 0)).dilate(1).erode(1); // close one-cell gaps in patchy surfaces
  const filled = g.like(), dist = new Int32Array(g.v.length).fill(-1);
  const queue: number[] = [];
  for (let k = 0; k < g.v.length; k++) if (keepComp[wc.label[k]]) { filled.v[k] = 1; dist[k] = 0; queue.push(k); }
  const maxSteps = Math.round(reach / cell);
  for (let q = 0; q < queue.length; q++) {
    const k = queue[q];
    if (dist[k] >= maxSteps || (dist[k] > 0 && tall.v[k])) continue;
    const i = k % g.nx;
    for (const nb of [k + 1, k - 1, k + g.nx, k - g.nx]) {
      if (nb < 0 || nb >= g.v.length || dist[nb] >= 0 || !seen.v[nb]) continue;
      if ((nb === k + 1 && i === g.nx - 1) || (nb === k - 1 && i === 0)) continue;
      dist[nb] = dist[k] + 1; filled.v[nb] = 1; queue.push(nb);
    }
  }

  // 4. drop one-cell spikes, fill unseen floor unless walled to head height, drop specks
  filled.v.set(filled.erode(1).dilate(1).v);
  fillHoles(filled, tallG.map((v) => (v > 0 ? 1 : 0)).dilate(2), 0.4);
  const comp = components(filled, true);
  const minCells = minRoom / (cell * cell);
  for (let k = 0; k < filled.v.length; k++) if (comp.label[k] && comp.size[comp.label[k]] < minCells) filled.v[k] = 0;
  const label = components(filled, true).label;

  // 5. outlines, then wall heights
  const loops = traceLoops(filled, label);
  const wallIndex = bucket(wall, 0.25), heightIndex = bucket(hp, 0.25);
  const rooms: PlanRoom[] = [];
  const outer = new Map<number, { pts: Pt[]; turned: Pt[]; h: number[]; items: Omit<WallItem, 'id' | 'loop'>[]; outdoor: boolean }>();
  const holes = new Map<number, { pts: Pt[]; h: number[] }[]>();
  // share of each final area with a ceiling over it
  const fl = components(filled, true);
  const roof = new Float64Array(fl.size.length);
  for (let k = 0; k < filled.v.length; k++) if (fl.label[k] && roofed.v[k]) roof[fl.label[k]]++;
  const allHeights: number[] = [];
  for (const loop of loops) {
    const clean = cleanLoop(loop.pts.map(([i, j]) => [g.x0 + i * cell, g.z0 + j * cell] as Pt), wall, wallIndex, tol, squareWithin);
    if (clean.length < 3) continue;
    if (loop.hole && Math.abs(signedArea(clean)) < 0.02) continue;
    const h = clean.map((a, k) => edgeHeight(hp, hy, heightIndex, a, clean[(k + 1) % clean.length]));
    // a room has walls: drop areas that are mostly open at the edge (ground seen through a window)
    if (!loop.hole) {
      let walled = 0, total = 0;
      clean.forEach((a, k) => {
        const b = clean[(k + 1) % clean.length], len = Math.hypot(b[0] - a[0], b[1] - a[1]);
        total += len;
        if (h[k] >= 0.8) walled += len;
      });
      const outdoor = roof[loop.comp] < 0.25 * fl.size[loop.comp];
      if (walled < (outdoor ? 0.5 : 0.3) * total) continue;
    }
    allHeights.push(...h.filter((v) => v > 0));
    const merged = mergeStraight(clean, h);
    const back = { pts: merged.pts.map(([x, z]) => rot(x, z, angle)), h: merged.h };
    if (loop.hole) holes.set(loop.comp, [...(holes.get(loop.comp) ?? []), back]);
    else outer.set(loop.comp, { ...back, turned: merged.pts, items: detectWallItems(merged.pts, merged.h, pts), outdoor: roof[loop.comp] < 0.25 * fl.size[loop.comp] });
  }
  allHeights.sort((a, b) => a - b);
  const typical = allHeights.length ? allHeights[Math.floor(allHeights.length / 2)] : 2.4;
  const fix = (h: number[]) => h.map((v) => (v > 0 ? v : typical));
  // an outdoor area is a balcony only if a door from indoors opens onto it; otherwise it's
  // something seen through glass (a reflection, the neighbours' terrace)
  const doors: Pt[] = [];
  for (const o of outer.values()) {
    if (o.outdoor) continue;
    for (const it of o.items) {
      if (it.kind !== 'door' && it.kind !== 'sliding') continue;
      const a = o.turned[it.edge], b = o.turned[(it.edge + 1) % o.turned.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      doors.push([a[0] + ((b[0] - a[0]) * it.d) / L, a[1] + ((b[1] - a[1]) * it.d) / L]);
    }
  }
  const nearLoop = (loop: Pt[], p: Pt, r: number) => loop.some((a, i) => {
    const b = loop[(i + 1) % loop.length], dx = b[0] - a[0], dz = b[1] - a[1];
    const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / (dx * dx + dz * dz || 1)));
    return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dz) < r;
  });
  for (const [c, o] of outer) {
    if (o.outdoor && !doors.some((d) => nearLoop(o.turned, d, 0.5))) continue;
    const hs = holes.get(c) ?? [];
    const area = Math.abs(signedArea(o.pts)) - hs.reduce((t, h) => t + Math.abs(signedArea(h.pts)), 0);
    if (area < minRoom) continue;
    rooms.push({
      outline: o.pts, holes: hs.map((h) => h.pts), heights: fix(o.h), holeHeights: hs.map((h) => fix(h.h)), area, perimeter: perimeter(o.pts),
      items: o.items.map((it) => ({ ...it, id: autoId('w'), loop: -1 })),
      kind: o.outdoor ? 'balcony' : 'room',
    });
  }
  rooms.sort((a, b) => b.area - a.area);
  const stairs = detectStairs(pts, yNext).map((st) => ({ ...st, id: autoId('s'), at: rot(st.at[0], st.at[1], angle), angle: st.angle + angle }));
  return { y: yL, height: typical, rooms, stairs, evidence: evidence(g, floor, low, tallG, occ) };
}

/**
 * Join walls that carry straight on through a corner (left where the outline was traced around
 * something), unless their heights differ (a railing meeting a full wall).
 */
function mergeStraight(pts: Pt[], h: number[]): { pts: Pt[]; h: number[] } {
  let P = pts, H = h;
  // a tiny jog (under 5 cm) between two walls running the same way is noise: drop it
  for (let i = 0; i < P.length && P.length > 4; i++) {
    const n = P.length, a = P[(i - 1 + n) % n], b = P[i], c = P[(i + 1) % n], d = P[(i + 2) % n];
    if (Math.hypot(c[0] - b[0], c[1] - b[1]) >= 0.05) continue;
    const ux = b[0] - a[0], uz = b[1] - a[1], vx = d[0] - c[0], vz = d[1] - c[1];
    const lu = Math.hypot(ux, uz), lv = Math.hypot(vx, vz);
    if ((ux * vx + uz * vz) / (lu * lv || 1) < 0.999) continue;
    const hp = H[(i - 1 + n) % n], hn = H[(i + 1) % n];
    if (Math.abs(hp - hn) >= 0.25) continue;
    const drop = new Set([i, (i + 1) % n]);
    H = H.map((v, k) => (k === (i - 1 + n) % n ? Math.max(hp, hn) : v)).filter((_, k) => !drop.has(k));
    P = P.filter((_, k) => !drop.has(k));
    i = -1;
  }
  // a short cut across a corner (under 20 cm, between walls that meet at an angle): make it a corner
  for (let i = 0; i < P.length && P.length > 3; i++) {
    const n = P.length, a = P[(i - 1 + n) % n], b = P[i], c = P[(i + 1) % n], d = P[(i + 2) % n];
    if (Math.hypot(c[0] - b[0], c[1] - b[1]) >= 0.2) continue;
    const ux = b[0] - a[0], uz = b[1] - a[1], vx = d[0] - c[0], vz = d[1] - c[1];
    const cross = ux * vz - uz * vx, lu = Math.hypot(ux, uz), lv = Math.hypot(vx, vz);
    if (Math.abs(cross) < 0.5 * lu * lv) continue;
    const t = ((c[0] - b[0]) * vz - (c[1] - b[1]) * vx) / cross;
    const X: Pt = [b[0] + t * ux, b[1] + t * uz];
    if (Math.hypot(X[0] - b[0], X[1] - b[1]) > 0.3 || Math.hypot(X[0] - c[0], X[1] - c[1]) > 0.3) continue;
    const ci = (i + 1) % n;
    P = P.map((p, k) => (k === i ? X : p)).filter((_, k) => k !== ci);
    H = H.filter((_, k) => k !== i);
    i = -1;
  }
  for (let changed = true; changed && P.length > 3; ) {
    changed = false;
    for (let i = 0; i < P.length && P.length > 3; i++) {
      const n = P.length, a = P[(i - 1 + n) % n], b = P[i], c = P[(i + 1) % n];
      const ux = b[0] - a[0], uz = b[1] - a[1], vx = c[0] - b[0], vz = c[1] - b[1];
      const lu = Math.hypot(ux, uz), lv = Math.hypot(vx, vz);
      const sin = (ux * vz - uz * vx) / (lu * lv || 1), cos = (ux * vx + uz * vz) / (lu * lv || 1);
      const hp = H[(i - 1 + n) % n], hi = H[i];
      const sameHeight = (hp <= 0 && hi <= 0) || Math.abs(hp - hi) < 0.25;
      if (cos > 0 && Math.abs(sin) < 0.02 && sameHeight) {
        H = H.map((v, k) => (k === (i - 1 + n) % n ? Math.max(hp, hi) : v)).filter((_, k) => k !== i);
        P = P.filter((_, k) => k !== i);
        changed = true;
        i--;
      }
    }
  }
  // walls within half a degree of the grid are put exactly on it
  P = P.map((p) => [p[0], p[1]] as Pt);
  for (let i = 0; i < P.length; i++) {
    const a = P[i], b = P[(i + 1) % P.length], dx = b[0] - a[0], dz = b[1] - a[1];
    if (Math.abs(dz) < 0.009 * Math.abs(dx)) a[1] = b[1] = (a[1] + b[1]) / 2;
    else if (Math.abs(dx) < 0.009 * Math.abs(dz)) a[0] = b[0] = (a[0] + b[0]) / 2;
  }
  return { pts: P, h: H };
}

/** Height of the wall along a (turned-frame) edge: near the top of the vertical surfaces that line it. 0 if unknown. */
function edgeHeight(p: Points2, y: Float64Array, idx: ReturnType<typeof bucket>, a: Pt, b: Pt): number {
  const near = wallNear(p, idx, a[0], a[1], b[0], b[1], 0.12, 0.12, 0.7);
  if (near.length < 10) return 0;
  const v = near.map((k) => y[k]).sort((m, n) => m - n);
  return Math.round(v[Math.floor(0.995 * (v.length - 1))] * 100) / 100;
}

/** Downsample what was seen to 5 cm cells for the editor. */
function evidence(g: Grid, floor: Grid, low: Grid, tall: Grid, occ: Grid): Evidence {
  const f = 2, nx = Math.ceil(g.nx / f), nz = Math.ceil(g.nz / f), data = new Uint8Array(nx * nz);
  for (let j = 0; j < g.nz; j++)
    for (let i = 0; i < g.nx; i++) {
      const k = j * g.nx + i;
      const v = low.v[k] || tall.v[k] ? 3 : floor.v[k] ? 2 : occ.v[k] ? 1 : 0;
      const q = Math.floor(j / f) * nx + Math.floor(i / f);
      if (v > data[q]) data[q] = v;
    }
  return { x0: g.x0, z0: g.z0, cell: g.cell * f, nx, nz, data };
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
function wallNear(wall: Points2, idx: ReturnType<typeof bucket>, ax: number, az: number, bx: number, bz: number, inside: number, outside: number, minDot = 0.85): number[] {
  const reach = Math.max(inside, outside);
  const { g, m } = idx, L = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / L, uz = (bz - az) / L, trim = L > 0.5 ? 0.12 : L * 0.2;
  const out: number[] = [];
  const i0 = g.ix(Math.min(ax, bx) - reach), i1 = g.ix(Math.max(ax, bx) + reach), j0 = g.jz(Math.min(az, bz) - reach), j1 = g.jz(Math.max(az, bz) + reach);
  for (let j = j0; j <= j1; j++)
    for (let i = i0; i <= i1; i++)
      for (const k of m.get(j * g.nx + i) ?? []) {
        const rx = wall.x[k] - ax, rz = wall.z[k] - az, along = rx * ux + rz * uz, across = rx * -uz + rz * ux;
        if (along < trim || along > L - trim || across > inside || across < -outside) continue;
        if (Math.abs(wall.nx[k] * -uz + wall.nz[k] * ux) < minDot) continue;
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
