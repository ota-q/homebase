import { rot, type Floorplan, type FloorZone, type Pt } from './floorplan';
import { rectangle } from './planEdit';

/**
 * Floor zones: areas of a level's floor marked out without walls, so an open-plan room can have a kitchen in tile
 * and a living area in oak, or a named reading corner, without drawing rooms. Each has its own name and floor.
 */

let n = 0;
const newZoneId = () => `z${Date.now().toString(36)}${(n++).toString(36)}`;
const r3 = (v: number) => Math.round(v * 1000) / 1000;

/** The area inside an outline, m². */
export function zoneArea(outline: Pt[]): number {
  let a = 0;
  outline.forEach((p, i) => { const q = outline[(i + 1) % outline.length]; a += p[0] * q[1] - q[0] * p[1]; });
  return Math.abs(a) / 2;
}

/** Is p inside the outline? */
export function inZone(z: Pick<FloorZone, 'outline'>, p: Pt): boolean {
  let inside = false;
  const o = z.outline;
  for (let i = 0, j = o.length - 1; i < o.length; j = i++) {
    const [xi, zi] = o[i], [xj, zj] = o[j];
    if ((zi > p[1]) !== (zj > p[1]) && p[0] < ((xj - xi) * (p[1] - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

/** The zone at a point on a level (the last drawn, on top, when they overlap), or -1. */
export function zoneAt(plan: Floorplan, level: number, p: Pt): number {
  const zs = plan.levels[level]?.zones ?? [];
  for (let k = zs.length - 1; k >= 0; k--) if (inZone(zs[k], p)) return k;
  return -1;
}

const withZones = (plan: Floorplan, level: number, f: (zs: FloorZone[]) => FloorZone[]): Floorplan => ({
  ...plan, levels: plan.levels.map((l, i) => (i === level ? { ...l, zones: f(l.zones ?? []) } : l)),
});

/** A new zone, `w` × `d` m, centred where tapped and square to the walls. */
export function addZone(plan: Floorplan, level: number, c: Pt, w = 2, d = 2): { plan: Floorplan; id: string } {
  if (!plan.levels[level]) return { plan, id: '' };
  const id = newZoneId(), outline = rectangle(plan, c, w, d).map(([x, z]) => [r3(x), r3(z)] as Pt);
  return { plan: withZones(plan, level, (zs) => [...zs, { id, outline }]), id };
}

export function setZone(plan: Floorplan, level: number, id: string, patch: Partial<Omit<FloorZone, 'id'>>): Floorplan {
  return withZones(plan, level, (zs) => zs.map((z) => (z.id === id ? { ...z, ...patch } : z)));
}

export function deleteZone(plan: Floorplan, level: number, id: string): Floorplan {
  return withZones(plan, level, (zs) => zs.filter((z) => z.id !== id));
}

/** Move a whole zone by `by` (world). */
export function moveZone(plan: Floorplan, level: number, id: string, by: Pt): Floorplan {
  return withZones(plan, level, (zs) => zs.map((z) => (z.id === id ? { ...z, outline: z.outline.map((p) => [r3(p[0] + by[0]), r3(p[1] + by[1])] as Pt) } : z)));
}

/**
 * Move one corner of a zone to `to`. A rectangle stays a rectangle: the corners on either side follow along the
 * walls' directions, so dragging a corner resizes it square to the room.
 */
export function moveZoneCorner(plan: Floorplan, level: number, id: string, i: number, to: Pt): Floorplan {
  return withZones(plan, level, (zs) => zs.map((z) => {
    if (z.id !== id) return z;
    const o = z.outline.map((p) => rot(p[0], p[1], -plan.angle)), q = rot(to[0], to[1], -plan.angle), n4 = o.length;
    const square = n4 === 4 && o.every((p, k) => { const a = o[(k + 1) % 4]; return Math.abs(p[0] - a[0]) < 1e-3 || Math.abs(p[1] - a[1]) < 1e-3; });
    const next = o.map((p) => [...p] as Pt);
    next[i] = q;
    if (square) {
      // the neighbours share x with one side and z with the other
      const prev = (i + 3) % 4, nxt = (i + 1) % 4;
      if (Math.abs(o[prev][0] - o[i][0]) < 1e-3) next[prev][0] = q[0]; else next[prev][1] = q[1];
      if (Math.abs(o[nxt][0] - o[i][0]) < 1e-3) next[nxt][0] = q[0]; else next[nxt][1] = q[1];
    }
    return { ...z, outline: next.map((p) => rot(p[0], p[1], plan.angle)).map(([x, y]) => [r3(x), r3(y)] as Pt) };
  }));
}
