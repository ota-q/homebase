import type { Pose } from './align';
import { band, concatPoints, condense, features, poseToRigid, transformPoints, type Features, type Points2, type Rigid2 } from './features';
import { Grid, PointIndex } from './grid';
import type { Samples } from './samples';

/**
 * Automatic stitching of level scans.
 *
 * Scans from LiDAR are already level, so only a turn around the vertical axis plus a move is
 * solved, in 2D from above:
 *  1. Rough turn: rooms are mostly square, so each scan's main wall direction gives four
 *     candidate turns (more are tried when walls aren't square).
 *  2. Rough move: for each turn, every offset is scored by how well the walls overlap, minus a
 *     penalty where one scan's walls land on floor the other scan saw as open.
 *  3. Fine search around the best few candidates on a 5 cm grid.
 *  4. Refinement (ICP) that slides wall points onto the other scan's wall surfaces.
 * Height comes from matching the floors.
 */

export type Quality = 'anchor' | 'good' | 'check' | 'failed';

export interface StitchResult {
  id: string;
  pose: Pose;
  quality: Quality;
  /** Average distance between matched wall surfaces after aligning, cm. */
  errorCm?: number;
  /** Share of this scan's walls that matched the others (0..1). */
  overlap?: number;
  /** Another, different placement scored almost as well. */
  ambiguous?: boolean;
  /** The matched walls all run one way, so the scan could slide along them. */
  slides?: boolean;
}

export interface StitchInput { id: string; samples: Samples; pose: Pose }

interface Candidate { t: Rigid2; score: number }

const deg = Math.PI / 180;
const WALL_FULL = 0.3;
/** Penalty for a wall landing on floor the other scan saw as open: physically impossible, so it weighs more than a match. */
const CLASH = 1.5; // m² of wall per metre of cell width that counts as a fully occupied cell

/** Reference maps at one cell size: soft wall occupancy, hard walls, and floor seen as open. */
function refMaps(ref: Features, cell: number) {
  const walls = Grid.around([ref.wall, ref.floor], cell, 1);
  walls.addAll(ref.wall, 1 / (cell * WALL_FULL));
  const hard = walls.map((v) => Math.min(1, v));
  const soft = hard.dilate(1);
  const floor = walls.like();
  floor.addAll(ref.floor, 1 / (cell * cell));
  const near = hard.map((v) => (v > 0.15 ? 1 : 0)).dilate(1);
  const free = floor.like();
  for (let k = 0; k < free.v.length; k++) free.v[k] = floor.v[k] > 0.3 && !near.v[k] ? 1 : 0;
  return { soft, hard, free };
}

/** The moving scan reduced to weighted cell centres: walls, and floor seen as open. */
function movingCells(m: Features, cell: number, maxFree = 2500) {
  const g = Grid.around([m.wall, m.floor], cell, cell);
  const w = g.like();
  w.addAll(m.wall, 1 / (cell * WALL_FULL));
  const f = g.like();
  f.addAll(m.floor, 1 / (cell * cell));
  const near = w.map((v) => (v > 0.15 ? 1 : 0)).dilate(1);
  const wall: number[] = [], free: number[] = [];
  for (let j = 0; j < g.nz; j++)
    for (let i = 0; i < g.nx; i++) {
      const k = j * g.nx + i;
      if (w.v[k] > 0.15) wall.push(g.cx(i), g.cz(j), Math.min(1, w.v[k]));
      else if (f.v[k] > 0.3 && !near.v[k]) free.push(g.cx(i), g.cz(j), 1);
    }
  // thin out open floor; survivors stand for the rest
  const stride = Math.max(1, Math.ceil(free.length / 3 / maxFree));
  const freeThin: number[] = [];
  for (let k = 0; k < free.length / 3; k += stride) freeThin.push(free[3 * k], free[3 * k + 1], stride);
  return { wall, free: freeThin };
}

/** Score many integer offsets for one turn. Returns a score per offset. */
function scoreOffsets(
  maps: ReturnType<typeof refMaps>,
  cells: ReturnType<typeof movingCells>,
  phi: number, base: { x: number; z: number },
  di0: number, di1: number, dj0: number, dj1: number,
): { scores: Float32Array; w: number } {
  const { soft, hard, free } = maps, nx = soft.nx, nz = soft.nz, c = Math.cos(phi), s = Math.sin(phi);
  const idx = (list: number[]) => {
    const n = list.length / 3, I = new Int32Array(n), J = new Int32Array(n), W = new Float32Array(n);
    for (let k = 0; k < n; k++) {
      const x = list[3 * k], z = list[3 * k + 1];
      I[k] = soft.ix(c * x - s * z + base.x);
      J[k] = soft.jz(s * x + c * z + base.z);
      W[k] = list[3 * k + 2];
    }
    return { I, J, W, n };
  };
  const wl = idx(cells.wall), fl = idx(cells.free);
  const w = di1 - di0 + 1, scores = new Float32Array(w * (dj1 - dj0 + 1));
  for (let dj = dj0; dj <= dj1; dj++)
    for (let di = di0; di <= di1; di++) {
      let sc = 0;
      for (let k = 0; k < wl.n; k++) {
        const i = wl.I[k] + di, j = wl.J[k] + dj;
        if (i < 0 || j < 0 || i >= nx || j >= nz) continue;
        const q = j * nx + i;
        sc += wl.W[k] * (soft.v[q] - CLASH * free.v[q]);
      }
      for (let k = 0; k < fl.n; k++) {
        const i = fl.I[k] + di, j = fl.J[k] + dj;
        if (i < 0 || j < 0 || i >= nx || j >= nz) continue;
        sc -= CLASH * fl.W[k] * hard.v[j * nx + i];
      }
      scores[(dj - dj0) * w + (di - di0)] = sc;
    }
  return { scores, w };
}

/** Global search: every turn candidate × every offset that overlaps the reference. */
function globalSearch(ref: Features, mov: Features): Candidate[] {
  const square = ref.squareness > 0.3 && mov.squareness > 0.3;
  const phis: number[] = [];
  if (square) {
    for (let k = 0; k < 4; k++) for (const e of [-2, 0, 2]) phis.push(ref.theta - mov.theta + k * Math.PI / 2 + e * deg);
  } else for (let a = 0; a < 360; a += 4) phis.push(a * deg);
  const cell = square ? 0.2 : 0.3;
  const maps = refMaps(ref, cell), cells = movingCells(mov, cell, square ? 1500 : 600);
  const found: Candidate[] = [];
  for (const phi of phis) {
    // offsets that make the moving scan's cells land somewhere on the reference grid
    const c = Math.cos(phi), s = Math.sin(phi);
    let i0 = Infinity, i1 = -Infinity, j0 = Infinity, j1 = -Infinity;
    for (let k = 0; k < cells.wall.length; k += 3) {
      const i = maps.soft.ix(c * cells.wall[k] - s * cells.wall[k + 1]), j = maps.soft.jz(s * cells.wall[k] + c * cells.wall[k + 1]);
      i0 = Math.min(i0, i); i1 = Math.max(i1, i); j0 = Math.min(j0, j); j1 = Math.max(j1, j);
    }
    if (!(i1 >= i0)) continue;
    const di0 = -i1, di1 = maps.soft.nx - i0, dj0 = -j1, dj1 = maps.soft.nz - j0;
    const { scores, w } = scoreOffsets(maps, cells, phi, { x: 0, z: 0 }, di0, di1, dj0, dj1);
    // keep the top few distinct peaks for this turn
    const order = [...scores.keys()].sort((a, b) => scores[b] - scores[a]);
    const kept: number[] = [];
    for (const q of order) {
      if (kept.length >= 3 || scores[q] <= 0) break;
      const qi = q % w, qj = Math.floor(q / w);
      if (kept.every((p) => Math.hypot((p % w) - qi, Math.floor(p / w) - qj) >= 4)) kept.push(q);
    }
    for (const q of kept) found.push({ t: { phi, tx: (q % w + di0) * cell, tz: (Math.floor(q / w) + dj0) * cell }, score: scores[q] });
  }
  // the same placement found from neighbouring turns counts once
  const distinct: Candidate[] = [];
  for (const c of found.sort((a, b) => b.score - a.score)) {
    if (distinct.length >= 10) break;
    if (distinct.every((d) => differs(d.t, c.t))) distinct.push(c);
  }
  return distinct;
}

/** Fine search on a 5 cm grid around a candidate. */
function localSearch(maps: ReturnType<typeof refMaps>, cells: ReturnType<typeof movingCells>, start: Rigid2, rangeM: number, rangeDeg: number): Candidate {
  const r = Math.round(rangeM / maps.soft.cell);
  let best: Candidate = { t: start, score: -Infinity };
  for (let e = -rangeDeg; e <= rangeDeg + 1e-9; e += 0.5) {
    const phi = start.phi + e * deg;
    const { scores, w } = scoreOffsets(maps, cells, phi, { x: start.tx, z: start.tz }, -r, r, -r, r);
    scores.forEach((sc, q) => {
      if (sc > best.score) best = { t: { phi, tx: start.tx + (q % w - r) * maps.soft.cell, tz: start.tz + (Math.floor(q / w) - r) * maps.soft.cell }, score: sc };
    });
  }
  return best;
}

function thin(p: Points2, max: number): Points2 {
  if (p.count <= max) return p;
  const stride = p.count / max, o = { ...p, x: new Float64Array(max), z: new Float64Array(max), y: new Float64Array(max), w: new Float64Array(max), nx: new Float64Array(max), nz: new Float64Array(max), count: max };
  for (let k = 0; k < max; k++) {
    const i = Math.floor(k * stride);
    o.x[k] = p.x[i]; o.z[k] = p.z[i]; o.y[k] = p.y[i]; o.nx[k] = p.nx[i]; o.nz[k] = p.nz[i]; o.w[k] = p.w[i] * stride;
  }
  return o;
}

/** Point-to-wall ICP: slide the moving wall points onto the reference wall surfaces. */
export function refineIcp(index: PointIndex, movWall: Points2, start: Rigid2, iterations = 25) {
  const mov = thin(condense(movWall), 6000);
  let t = { ...start };
  for (let it = 0; it < iterations; it++) {
    const maxD = it < 6 ? 0.2 : it < 12 ? 0.1 : 0.06;
    const p = transformPoints(mov, t);
    let cx = 0, cz = 0, sw = 0;
    for (let k = 0; k < p.count; k++) { cx += p.x[k] * p.w[k]; cz += p.z[k] * p.w[k]; sw += p.w[k]; }
    cx /= sw; cz /= sw;
    const A = new Float64Array(9), b = new Float64Array(3);
    let used = 0;
    for (let k = 0; k < p.count; k++) {
      const pl = index.plane(p.x[k], p.z[k], p.nx[k], p.nz[k], maxD);
      if (!pl) continue;
      const { nx, nz } = pl;
      const r = (p.x[k] - pl.x) * nx + (p.z[k] - pl.z) * nz;
      const J = [-(p.z[k] - cz) * nx + (p.x[k] - cx) * nz, nx, nz];
      const w = p.w[k] * (Math.abs(r) < 0.02 ? 1 : 0.02 / Math.abs(r)); // Huber: tame outliers
      for (let a = 0; a < 3; a++) {
        b[a] -= w * J[a] * r;
        for (let c = 0; c < 3; c++) A[3 * a + c] += w * J[a] * J[c];
      }
      used++;
    }
    if (used < 10) break;
    const tr = A[0] + A[4] + A[8];
    for (let a = 0; a < 3; a++) A[4 * a] += 1e-6 * tr + 1e-12; // damping: a long straight wall can't fix sliding along it
    const d = solve3(A, b);
    if (!d) break;
    const [dphi, dx, dz] = d, c = Math.cos(dphi), s = Math.sin(dphi);
    const ox = t.tx - cx, oz = t.tz - cz;
    t = { phi: t.phi + dphi, tx: c * ox - s * oz + cx + dx, tz: s * ox + c * oz + cz + dz };
    if (Math.abs(dphi) < 1e-5 && Math.hypot(dx, dz) < 1e-4 && it > 12) break;
  }
  // how well it fits: matched share and average distance to the wall surface
  const p = transformPoints(mov, t);
  let inW = 0, allW = 0, e2 = 0, sxx = 0, sxz = 0, szz = 0;
  for (let k = 0; k < p.count; k++) {
    allW += p.w[k];
    const pl = index.plane(p.x[k], p.z[k], p.nx[k], p.nz[k], 0.05);
    if (!pl) continue;
    const r = (p.x[k] - pl.x) * pl.nx + (p.z[k] - pl.z) * pl.nz;
    inW += p.w[k]; e2 += p.w[k] * r * r;
    sxx += p.w[k] * pl.nx * pl.nx; sxz += p.w[k] * pl.nx * pl.nz; szz += p.w[k] * pl.nz * pl.nz;
  }
  // How well the matched walls pin the move in every direction: near 0 when they all run one way,
  // so the scan could slide along them.
  const tr = sxx + szz, det = sxx * szz - sxz * sxz, disc = Math.sqrt(Math.max(0, tr * tr / 4 - det));
  const pinned = tr > 0 ? (tr / 2 - disc) / (tr / 2 + disc) : 0;
  return { t, overlap: allW ? inW / allW : 0, errorCm: inW ? Math.sqrt(e2 / inW) * 100 : Infinity, pinned };
}

function solve3(A: Float64Array, b: Float64Array): number[] | undefined {
  const m = [[A[0], A[1], A[2], b[0]], [A[3], A[4], A[5], b[1]], [A[6], A[7], A[8], b[2]]];
  for (let c = 0; c < 3; c++) {
    let p = c;
    for (let r = c + 1; r < 3; r++) if (Math.abs(m[r][c]) > Math.abs(m[p][c])) p = r;
    if (Math.abs(m[p][c]) < 1e-14) return undefined;
    [m[c], m[p]] = [m[p], m[c]];
    for (let r = 0; r < 3; r++) {
      if (r === c) continue;
      const f = m[r][c] / m[c][c];
      for (let k = c; k < 4; k++) m[r][k] -= f * m[c][k];
    }
  }
  return [m[0][3] / m[0][0], m[1][3] / m[1][1], m[2][3] / m[2][2]];
}

const differs = (a: Rigid2, b: Rigid2) => {
  const da = Math.abs(((a.phi - b.phi + 3 * Math.PI) % (2 * Math.PI)) - Math.PI);
  return Math.hypot(a.tx - b.tx, a.tz - b.tz) > 0.3 || da > 5 * deg;
};

/**
 * Share of walls that land on floor the other scan saw as open, in either direction, relative to
 * the moving scan's wall area. A right placement has almost none (only moved furniture); a wrong
 * one that happens to match some walls usually puts another wall straight across an open room.
 */
function clashShare(ref: Features, mov: Features, t: Rigid2, refFree: Grid): number {
  const movFree = freeGrid(mov, 0.05);
  const mw = transformPoints(mov.wall, t);
  let clash = 0, total = 0;
  for (let k = 0; k < mw.count; k++) {
    total += mw.w[k];
    if (refFree.at(refFree.ix(mw.x[k]), refFree.jz(mw.z[k]))) clash += mw.w[k];
  }
  // reference walls in the moving scan's own frame
  const c = Math.cos(-t.phi), s = Math.sin(-t.phi);
  for (let k = 0; k < ref.wall.count; k++) {
    const x = ref.wall.x[k] - t.tx, z = ref.wall.z[k] - t.tz;
    if (movFree.at(movFree.ix(c * x - s * z), movFree.jz(s * x + c * z))) clash += ref.wall.w[k];
  }
  return total ? clash / total : 1;
}

/** Cells where a scan saw open floor, kept a cell away from any wall. */
function freeGrid(f: Features, cell: number): Grid {
  const g = Grid.around([f.wall, f.floor], cell, cell);
  const w = g.like();
  w.addAll(f.wall, 1 / (cell * WALL_FULL));
  const fl = g.like();
  fl.addAll(f.floor, 1 / (cell * cell));
  const near = w.map((v) => (v > 0.15 ? 1 : 0)).dilate(1);
  const out = g.like();
  for (let k = 0; k < out.v.length; k++) out.v[k] = fl.v[k] > 0.3 && !near.v[k] ? 1 : 0;
  return out;
}

export function gradeOf(overlap: number, errorCm: number, ambiguous: boolean, clash = 0, pinned = 1): Quality {
  if (clash > 0.1) return 'failed';
  if (overlap >= 0.12 && errorCm < 2.5 && !ambiguous && clash <= 0.04 && pinned >= 0.04) return 'good';
  if (overlap >= 0.06 && errorCm < 5) return 'check';
  return 'failed';
}

type Registration = { pose: Pose; quality: Quality; overlap: number; errorCm: number; ambiguous: boolean; slides: boolean; clash: number; merit: number };

/** Only the part of a scan between two heights. */
function slice(f: Features, lo: number, hi: number): Features {
  return { ...f, wall: band(f.wall, lo, hi), floor: band(f.floor, lo, hi), tall: band(f.tall, lo, hi) };
}

/**
 * The part of the reference a scan standing at `lo`..`hi` should match. Walls reach a metre lower:
 * seen from downstairs, the outside walls of a loft stop at the underside of its floor.
 */
function storey(f: Features, lo: number, hi: number): Features {
  return { ...f, wall: band(f.wall, lo - 1.1, hi), floor: band(f.floor, lo, lo + 0.25), tall: band(f.tall, lo - 1.1, hi) };
}

const weight = (p: Points2) => { let w = 0; for (let k = 0; k < p.count; k++) w += p.w[k]; return w; };

/**
 * Height offsets worth trying: every way one of the scan's floors could sit on one of the
 * reference's floors, and the two ceilings meeting. Each comes with its support: how much
 * matching floor or ceiling backs it (m²), to choose between offsets the walls fit equally well.
 */
function heightOffsets(ref: Features, mov: Features): { dy: number; support: number }[] {
  const out: { dy: number; support: number }[] = [];
  const add = (dy: number, support: number) => {
    const o = out.find((x) => Math.abs(x.dy - dy) <= 0.15);
    if (o) o.support = Math.max(o.support, support);
    else out.push({ dy, support });
  };
  add(ref.floorY - mov.floorY, 0);
  ref.levels.forEach((l, i) => mov.levels.forEach((m, j) => add(l - m, Math.min(ref.levelArea[i] ?? 0, mov.levelArea[j] ?? 0))));
  // A scan made downstairs never sees the top of the loft floor, but both see the same roof.
  add(ref.ceilY - mov.ceilY, Math.min(ref.ceilArea, mov.ceilArea));
  return out;
}

/**
 * Place one scan (features in its own frame) against the reference (world frame).
 * `mode: 'local'` only searches near the current pose: use it after nudging a scan by hand.
 * Scans can stand on different storeys: each plausible height offset is tried, matching only
 * the slice of the reference at the scan's own height.
 */
export function registerScan(ref: Features, mov: Features, current: Pose, mode: 'global' | 'local' = 'global', index?: PointIndex): Registration {
  let offsets = heightOffsets(ref, mov);
  if (mode === 'local') offsets = [offsets.reduce((a, b) => (Math.abs(b.dy - current.y) < Math.abs(a.dy - current.y) ? b : a))];
  const own = slice(mov, mov.floorY - 0.1, mov.ceilY + 0.1);
  const tried: (Registration & { support: number })[] = [];
  for (const { dy, support } of offsets) {
    const lo = mov.floorY + dy - 0.1, hi = mov.ceilY + dy + 0.1;
    const whole = ref.floorY >= lo - 0.3 && ref.ceilY <= hi + 0.3 && Math.abs(dy - (ref.floorY - mov.floorY)) < 0.15;
    const part = whole ? ref : storey(ref, lo, hi);
    if (weight(part.wall) < 0.05 * weight(own.wall) || weight(part.wall) < 0.5) continue;
    tried.push({ ...registerFlat(part, whole ? mov : own, current, mode, whole ? index : undefined, dy), support });
  }
  // Walls run on up through every storey, so they often fit about as well at several heights:
  // among the fits nearly as good as the best, trust the height most floor or ceiling agrees with.
  const top = Math.max(...tried.map((t) => rank[t.quality]));
  const good = tried.filter((t) => rank[t.quality] === top);
  const bestMerit = Math.max(...good.map((t) => t.merit));
  const best = good.filter((t) => t.merit >= bestMerit - 0.1 * Math.abs(bestMerit)).sort((a, b) => b.support - a.support || b.merit - a.merit)[0];
  return best ?? { pose: current, quality: 'failed', overlap: 0, errorCm: Infinity, ambiguous: false, slides: false, clash: 1, merit: -Infinity };
}

function registerFlat(ref: Features, mov: Features, current: Pose, mode: 'global' | 'local', index: PointIndex | undefined, dy: number): Registration {
  const fine = refMaps(ref, 0.05), cells = movingCells(mov, 0.05);
  const starts = mode === 'global' ? globalSearch(ref, mov).map((c) => c.t) : [poseToRigid(current)];
  const refined = starts
    .map((t) => localSearch(fine, cells, t, mode === 'global' ? 0.25 : 0.4, mode === 'global' ? 3 : 6))
    .sort((a, b) => b.score - a.score);
  if (!refined.length) return { pose: current, quality: 'failed', overlap: 0, errorCm: Infinity, ambiguous: false, slides: false, clash: 1, merit: -Infinity };
  // Fully fit the best few distinct placements and judge them on matched walls minus contradictions.
  const distinct: Candidate[] = [];
  for (const c of refined) if (distinct.length < 5 && distinct.every((d) => differs(d.t, c.t))) distinct.push(c);
  const idx = index ?? new PointIndex(condense(ref.wall));
  const fits = distinct
    .filter((c, i) => i === 0 || c.score > 0.5 * distinct[0].score)
    .map((c) => {
      const icp = refineIcp(idx, mov.wall, c.t);
      const clash = clashShare(ref, mov, icp.t, fine.free);
      return { ...icp, clash, merit: icp.overlap - 3 * clash };
    })
    .sort((a, b) => b.merit - a.merit);
  const best = fits[0];
  const rival = fits.find((f) => differs(f.t, best.t));
  const ambiguous = !!rival && best.merit > 0 && rival.merit > 0.85 * best.merit;
  const pose: Pose = { x: best.t.tx, z: best.t.tz, yaw: -best.t.phi, y: dy };
  const slides = best.pinned < 0.04;
  return { pose, overlap: best.overlap, errorCm: best.errorCm, ambiguous, slides, clash: best.clash, merit: best.merit, quality: gradeOf(best.overlap, best.errorCm, ambiguous, best.clash, best.pinned) };
}

/** Features of a scan moved into the world by its pose. */
export function worldFeatures(f: Features, pose: Pose): Features {
  const t = poseToRigid(pose);
  return {
    ...f,
    floorY: f.floorY + pose.y,
    ceilY: f.ceilY + pose.y,
    levels: f.levels.map((l) => l + pose.y),
    theta: f.theta + t.phi,
    wall: transformPoints(f.wall, t, pose.y),
    floor: transformPoints(f.floor, t, pose.y),
    tall: transformPoints(f.tall, t, pose.y),
  };
}

function mergeFeatures(a: Features, b: Features): Features {
  const levels = [...a.levels];
  for (const l of b.levels) if (levels.every((m) => Math.abs(m - l) > 0.3)) levels.push(l);
  levels.sort((x, y) => x - y);
  return {
    ...a,
    floorY: Math.min(a.floorY, b.floorY),
    ceilY: Math.max(a.ceilY, b.ceilY),
    levels,
    levelArea: levels.map((l) => [a, b].reduce((t, f) => t + (f.levelArea[f.levels.findIndex((m) => Math.abs(m - l) <= 0.3)] ?? 0), 0)),
    ceilArea: a.ceilY >= b.ceilY ? a.ceilArea : b.ceilArea,
    wall: concatPoints([a.wall, b.wall]), floor: concatPoints([a.floor, b.floor]), tall: concatPoints([a.tall, b.tall]) };
}

const rank: Record<Quality, number> = { anchor: 3, good: 2, check: 1, failed: 0 };

/**
 * Stitch several scans to an anchor that stays put. Each round places the scan that fits best
 * against everything placed so far, so scans that only overlap a later scan still find their place.
 * Scans that can't be placed confidently keep their current pose.
 */
export function autoStitch(inputs: StitchInput[], anchorId: string, onProgress?: (done: number, total: number) => void): StitchResult[] {
  const local = new Map(inputs.map((i) => [i.id, features(i.samples)]));
  const anchor = inputs.find((i) => i.id === anchorId) ?? inputs[0];
  let ref = worldFeatures(local.get(anchor.id)!, anchor.pose);
  const results: StitchResult[] = [{ id: anchor.id, pose: anchor.pose, quality: 'anchor' }];
  let remaining = inputs.filter((i) => i !== anchor);
  const total = remaining.length;
  while (remaining.length) {
    const index = new PointIndex(condense(ref.wall));
    const tries = remaining.map((i) => ({ input: i, res: registerScan(ref, local.get(i.id)!, i.pose, 'global', index) }));
    tries.sort((a, b) => rank[b.res.quality] - rank[a.res.quality] || b.res.overlap - a.res.overlap);
    const { input, res } = tries[0];
    if (res.quality === 'failed') {
      for (const t of tries) results.push({ id: t.input.id, pose: t.input.pose, quality: 'failed', overlap: t.res.overlap, errorCm: t.res.errorCm });
      break;
    }
    results.push({ id: input.id, pose: res.pose, quality: res.quality, overlap: res.overlap, errorCm: res.errorCm, ambiguous: res.ambiguous, slides: res.slides });
    ref = mergeFeatures(ref, worldFeatures(local.get(input.id)!, res.pose));
    remaining = remaining.filter((i) => i !== input);
    onProgress?.(total - remaining.length, total);
  }
  return results;
}

/** Re-fit one scan near where it is now (after a manual nudge), against the other visible scans. */
export function refineScan(target: StitchInput, others: StitchInput[]): StitchResult {
  const ref = others.map((o) => worldFeatures(features(o.samples), o.pose)).reduce(mergeFeatures);
  const res = registerScan(ref, features(target.samples), target.pose, 'local');
  const keep = res.quality === 'failed';
  return { id: target.id, pose: keep ? target.pose : res.pose, quality: res.quality, overlap: res.overlap, errorCm: res.errorCm, ambiguous: res.ambiguous, slides: res.slides };
}
