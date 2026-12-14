import type { Floorplan, Pt } from './floorplan';
import { rot } from './floorplan';
import { footprint, type Furniture } from './furniture';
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
  const c = footprint({ ...f, size: [Math.max(0.01, f.size[0] - 0.02), f.size[1], Math.max(0.01, f.size[2] - 0.02)] });
  return c.every((p) => inRoom(r, p)) && inRoom(r, f.at);
}

/** Snaps a point to a 0.1 m grid in the plan's turned frame, starting from `origin` (turned frame) so it lines up with the walls. */
export function snapToGrid(p: Pt, planAngle: number, step = 0.1, origin: Pt = [0, 0]): Pt {
  const [x, z] = rot(p[0], p[1], -planAngle);
  return rot(origin[0] + Math.round((x - origin[0]) / step) * step, origin[1] + Math.round((z - origin[1]) / step) * step, planAngle);
}

/**
 * Where a dragged piece goes: `to` if it still fits in its room, else as far as it can slide
 * along the wall it bumped into, else where it was.
 */
export function moveWithin(plan: Floorplan, f: Furniture, to: Pt, room: number): Pt {
  if (room < 0) return to;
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

/** Is a point (world x/z) near the middle of the piece: the inner part of its footprint? */
export function nearCentre(f: Furniture, p: Pt, share = 0.6): boolean {
  const c = Math.cos(f.angle), s = Math.sin(f.angle), dx = p[0] - f.at[0], dz = p[1] - f.at[1];
  const x = c * dx - s * dz, z = s * dx + c * dz;
  const hw = Math.max(0.12, (f.size[0] / 2) * share), hd = Math.max(0.12, (f.size[2] / 2) * share);
  return Math.abs(x) <= hw && Math.abs(z) <= hd;
}
