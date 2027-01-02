import type { Floorplan, Pt } from './floorplan';
import { rot } from './floorplan';
import { footprint, laidSize, type Furniture } from './furniture';
import { inRoom } from './planEdit';

const deg = (r: number) => (r * 180) / Math.PI;
const norm360 = (d: number) => ((Math.round(d) % 360) + 360) % 360;

/** A piece's turn measured from the plan's main walls, degrees 0–359 (three's rotation runs the other way to the plan's). */
export const turnOf = (f: Furniture, planAngle: number) => norm360(deg(-f.angle - planAngle));

/** The rotation that gives a turn of `degrees` from the main walls, snapped to `snap` degrees (0 = free). */
export function angleFor(degrees: number, planAngle: number, snap = 0): number {
  const d = snap > 0 ? Math.round(degrees / snap) * snap : degrees;
  return -((d * Math.PI) / 180) - planAngle;
}

/** The room a point stands in on a level, or -1. */
export const roomAt = (plan: Floorplan, level: number, p: Pt) => (plan.levels[level]?.rooms ?? []).findIndex((r) => inRoom(r, p));

/** Does the whole footprint stay inside this room (and off its columns)? */
export function fits(plan: Floorplan, f: Furniture, room: number): boolean {
  const r = plan.levels[f.level]?.rooms[room];
  if (!r) return true;
  // a thin shrink so pieces can stand right against a wall
  const c = footprint(f, 0.01);
  return c.every((p) => inRoom(r, p)) && inRoom(r, f.at);
}

/** How far a piece reaches out of a room: the summed distance of its corners (and middle) outside it, m; 0 when it fits. */
export function outside(plan: Floorplan, f: Furniture, room: number): number {
  const r = plan.levels[f.level]?.rooms[room];
  if (!r) return 0;
  const loops = [r.outline, ...r.holes];
  const edgeDist = (p: Pt) => Math.min(...loops.flatMap((l) => l.map((a, i) => segDist(p, a, l[(i + 1) % l.length]))));
  return [...footprint(f, 0.01), f.at].reduce((sum, p) => sum + (inRoom(r, p) ? 0 : edgeDist(p)), 0);
}

/** Snaps a point to a 0.1 m grid in the plan's turned frame, starting from `origin` (turned frame) so it lines up with the walls. */
export function snapToGrid(p: Pt, planAngle: number, step = 0.1, origin: Pt = [0, 0]): Pt {
  const [x, z] = rot(p[0], p[1], -planAngle);
  return rot(origin[0] + Math.round((x - origin[0]) / step) * step, origin[1] + Math.round((z - origin[1]) / step) * step, planAngle);
}

/** Distance between a point and a segment. */
function segDist(p: Pt, a: Pt, b: Pt): number {
  const dx = b[0] - a[0], dz = b[1] - a[1], L2 = dx * dx + dz * dz || 1;
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / L2));
  return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dz);
}

/** The gap between a piece and the nearest wall (or column) of the room it stands in, m; undefined outside rooms. */
export function wallGap(plan: Floorplan, f: Furniture): number | undefined {
  return outlineWallGap(plan, f.level, f.at, footprint(f));
}

/** The gap between an outline on the floor (fp, around `at`) and the nearest wall of the room `at` is in, m. */
export function outlineWallGap(plan: Floorplan, level: number, at: Pt, fp: Pt[]): number | undefined {
  const room = plan.levels[level]?.rooms[roomAt(plan, level, at)];
  if (!room) return undefined;
  // reaching into (or through) a wall: right up against it
  if (fp.some((c) => !inRoom(room, c))) return 0;
  const edges = (pts: Pt[]) => pts.map((a, i) => [a, pts[(i + 1) % pts.length]] as [Pt, Pt]);
  let best = Infinity;
  for (const loop of [room.outline, ...room.holes]) {
    for (const [a, b] of edges(loop)) {
      for (const c of fp) best = Math.min(best, segDist(c, a, b));
      for (const [c, d] of edges(fp)) best = Math.min(best, segDist(a, c, d), segDist(b, c, d));
    }
  }
  return best;
}

/**
 * Where a new piece can stand: where it was put if it fits in the room there, else the nearest spot
 * that does (it's nudged in off the walls). Undefined when the spot isn't in a room at all.
 */
export function placeInRoom(plan: Floorplan, f: Furniture): Pt | undefined {
  const room = roomAt(plan, f.level, f.at);
  if (room < 0) return undefined;
  if (fits(plan, f, room)) return f.at;
  for (let r = 0.05; r <= 2; r += 0.05) {
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2, p: Pt = [f.at[0] + Math.cos(a) * r, f.at[1] + Math.sin(a) * r];
      if (fits(plan, { ...f, at: p }, room)) return [Math.round(p[0] * 1000) / 1000, Math.round(p[1] * 1000) / 1000];
    }
  }
  return f.at; // bigger than the room: leave it where it was put
}

/**
 * Where a dragged piece goes: `to` if it still fits in its room, else as far as it can slide
 * along the wall it bumped into, else where it was.
 */
export function moveWithin(plan: Floorplan, f: Furniture, to: Pt, room: number): Pt {
  // a piece left outside every room (from before pieces were kept in) can be brought in; once in, it stays in
  if (room < 0) {
    const r = roomAt(plan, f.level, to);
    return r < 0 || fits(plan, { ...f, at: to }, r) ? to : f.at;
  }
  // a piece that doesn't fit where it is (pushed into a wall, or the room was redrawn round it) moves freely as long
  // as it gets no further out of its room: otherwise every move would be refused and it would be stuck
  const here = outside(plan, f, room);
  if (here > 0) {
    if (fits(plan, { ...f, at: to }, room)) return to;
    // or it's come right into another room
    const other = roomAt(plan, f.level, to);
    if (other >= 0 && other !== room && fits(plan, { ...f, at: to }, other)) return to;
    return outside(plan, { ...f, at: to }, room) <= here + 1e-6 ? to : f.at;
  }
  const tryAt = (p: Pt) => fits(plan, { ...f, at: p }, room);
  if (tryAt(to)) return to;
  // slide along the plan's axes (walls mostly run that way)
  const [fx, fz] = rot(f.at[0], f.at[1], -plan.angle), [tx, tz] = rot(to[0], to[1], -plan.angle);
  for (const q of [rot(tx, fz, plan.angle), rot(fx, tz, plan.angle)]) if (tryAt(q)) return q;
  // close the gap in a few steps
  let lo = 0, hi = 1;
  for (let k = 0; k < 8; k++) {
    const m = (lo + hi) / 2, q: Pt = [f.at[0] + (to[0] - f.at[0]) * m, f.at[1] + (to[1] - f.at[1]) * m];
    if (tryAt(q)) lo = m; else hi = m;
  }
  return [f.at[0] + (to[0] - f.at[0]) * lo, f.at[1] + (to[1] - f.at[1]) * lo];
}

/**
 * How long a press on a piece, a room or stairs must be held still before dragging moves it (ms), and how far
 * (px) it may wander meanwhile. Dragged sooner, it moves the view instead, so grabbing the floor never shoves furniture.
 */
export const HOLD_MS = 500;
export const HOLD_SLOP = 6;

/** Is a point (world x/z) near the middle of the piece: the inner part of its footprint? */
export function nearCentre(f: Furniture, p: Pt, share = 0.6): boolean {
  const c = Math.cos(f.angle), s = Math.sin(f.angle), dx = p[0] - f.at[0], dz = p[1] - f.at[1];
  const x = c * dx - s * dz, z = s * dx + c * dz;
  const [w, , d] = laidSize(f), hw = Math.max(0.12, (w / 2) * share), hd = Math.max(0.12, (d / 2) * share);
  return Math.abs(x) <= hw && Math.abs(z) <= hd;
}

/** Closer to a wall than this (a quarter of an inch, m) and a piece is against it: see-through walls take it with them. */
export const AGAINST = 0.00635;

/** Does the piece stand against a wall (or hang on one): within a quarter of an inch of a wall of its room? */
export function againstWall(plan: Floorplan, f: Furniture): boolean {
  const g = wallGap(plan, f);
  return g !== undefined && g <= AGAINST;
}
