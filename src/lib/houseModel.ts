import type { FloorFinish } from './floors';
import { signedArea, type Floorplan, type HomeStyle, type PlanLevel, type PlanRoom, type Pt, type WallLook } from './floorplan';
import { stairShape } from './stairs';
import { BAR_GAP, HARDWARE_FINISHES, cutsWall, paneCounts, slideOf, stackItems, stileOf, type Stair, type StairFinish, type WallItem, DOOR_SWING } from './openings';

/**
 * The clean house as simple solids, from the plan alone (no scan needed): walls with their doors,
 * windows, mirrors and railings, stairs, and what each floor and ceiling is. Pure data, so it can
 * be tested; the 3D view turns it into meshes.
 */

export type Material = 'wall' | 'trim' | 'glass' | 'frosted' | 'frame' | 'door' | 'doorWood' | 'doorMetal' | 'mirror' | 'rail' | 'hardware' | 'keyhole' | 'stair' | 'stairConcrete' | 'stairWhite' | 'stairBlack';

/** A box: centre (world), size (along its own x, y, z), tilted `rz` (its x end up) and then turned `ry` around the vertical. `color` repaints it. */
export interface Solid { c: [number, number, number]; s: [number, number, number]; ry: number; rz?: number; /** a prism: this footprint (x/z about c) from the bottom of its box to the top, in place of the box */ poly?: Pt[]; /** a cylinder, its axis along its local x or z, `s` its box */ cyl?: 'x' | 'z'; /** its edges rounded off this much, m */ round?: number; /** part of a door on the wishlist: the door's id */ wish?: string; m: Material; color?: string; /** a wall's facing, other than paint */ look?: WallLook; /** mirrors: which way (local ±z) faces the room */ face?: 1 | -1; /** the wall it's part of (see WallEdge) */ edge?: string }

/** One wall of a room, as drawn: from a to b along the room's outline, `out` the way out of the room, from y0 up to y1. */
export interface WallEdge { key: string; a: Pt; b: Pt; out: Pt; y0: number; y1: number }

export interface Surface {
  /** outline and holes, world x/z */
  outline: Pt[];
  holes: Pt[][];
  y: number;
  kind: 'floor' | 'deck' | 'slab' | 'ceiling' | 'zone';
  /** the room's finish, for floors, decks and slabs */
  finish?: FloorFinish;
}

export const WALL = 0.1; // drawn wall thickness, m (outside the measured surface, so rooms keep their true size)
export const SLAB = 0.2; // drawn thickness of an upper floor, m
const SKIRT = 0.08, SKIRT_D = 0.014, CASING = 0.07;

type Edge = { a: Pt; b: Pt; top: number };

/** Is this upper-floor wall already there, as the top of a taller wall from the floor below? */
function coveredBy(lower: Edge[], e: Edge) {
  const ux = e.b[0] - e.a[0], uz = e.b[1] - e.a[1], L = Math.hypot(ux, uz);
  return lower.some((w) => {
    if (w.top < e.top - 0.15) return false;
    const vx = w.b[0] - w.a[0], vz = w.b[1] - w.a[1], V = Math.hypot(vx, vz);
    if (Math.abs(ux * vz - uz * vx) / (L * V) > 0.05) return false;
    return [e.a, e.b].every((p) => {
      const t = ((p[0] - w.a[0]) * vx + (p[1] - w.a[1]) * vz) / V;
      const d = Math.abs((p[0] - w.a[0]) * vz - (p[1] - w.a[1]) * vx) / V;
      return d < 0.12 && t > -0.12 && t < V + 0.12;
    });
  });
}

/** Typical ceiling height of a room: the median of its full-height walls. */
export function roomCeiling(room: PlanRoom, level: PlanLevel): number {
  const h = room.heights.filter((v) => v >= 1.3).sort((a, b) => a - b);
  return h.length ? h[Math.floor(h.length / 2)] : level.height;
}

/** The loop pushed outward by `d` (mitred corners), so floors and ceilings run in under the walls and leave no seam for
 *  light. `d` may be given per edge (edge i runs from point i to i+1). */
export function offsetLoop(loop: Pt[], d: number | number[]): Pt[] {
  const n = loop.length, s = signedArea(loop) > 0 ? 1 : -1, dd = (i: number) => (typeof d === 'number' ? d : d[i] ?? 0);
  const norm = (i: number): Pt => {
    const a = loop[i], b = loop[(i + 1) % n], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [(s * (b[1] - a[1])) / L, (-s * (b[0] - a[0])) / L];
  };
  return loop.map((p, i) => {
    const o0 = norm((i - 1 + n) % n), o1 = norm(i), c = o0[0] * o1[0] + o0[1] * o1[1], d0 = dd((i - 1 + n) % n), d1 = dd(i);
    if (1 + c < 0.2 || 1 - c * c < 1e-6) return [p[0] + o1[0] * d1, p[1] + o1[1] * d1];
    // the point d0 out from the wall before and d1 out from this one
    const a = (d0 - c * d1) / (1 - c * c), b = (d1 - c * d0) / (1 - c * c);
    return [p[0] + o0[0] * a + o1[0] * b, p[1] + o0[1] * a + o1[1] * b];
  });
}

export function houseModel(plan: Floorplan): { solids: Solid[]; surfaces: Surface[]; edges: WallEdge[] } {
  const solids: Solid[] = [], surfaces: Surface[] = [], edges: WallEdge[] = [];
  const below: Edge[] = [];
  const style = plan.style ?? {};
  const through = openingsOf(plan);
  let nth = 0;
  plan.levels.forEach((lvl, li) => {
    const yL = lvl.y, nextY = plan.levels[li + 1]?.y;
    const mine: Edge[] = [];
    // every room's walls on this floor, with their finish, so a shared wall can show each room its own
    const facing: (Facing & { ri: number })[] = wallsOf(lvl, li, style);
    // and the floor above's: a tall wall here (a double-height room) that runs up past that floor shows a room up
    // there, on its far side, that room's own finish (that room's wall, hidden inside this one, isn't drawn); and a
    // wall here under a room up there, on the same side, stops at that floor (the room above has its own wall there)
    const above = nextY === undefined ? [] : wallsOf(plan.levels[li + 1], li + 1, style).map((f) => ({ ...f, ri: -1, y0: nextY - yL }));
    facing.push(...above);
    lvl.rooms.forEach((room, ri) => {
      // each room's walls and floor sit a hair apart from the next room's, so where two rooms' walls or
      // floors overlap (a shared wall, a doorway) no two faces share a plane and flicker as the view moves
      const hair = JITTER * (nth++ % 6);
      const outdoor = room.kind === 'balcony';
      // a stairwell through this floor over each flight that climbs to it from below
      const wells = li > 0 ? (plan.levels[li - 1].stairs ?? []).filter((st) => Math.abs(plan.levels[li - 1].y + st.rise - yL) < 0.3).map(stairFootprint).filter((c) => c.every((q) => inside(room.outline, q))) : [];
      // floors and ceilings reach in under the walls: no gap at the edges for light to leak through (not past an
      // opening with no wall, such as where a balcony meets the room whose wall it shares)
      const under = offsetLoop(room.outline, room.outline.map((_, i) => ((room.heights[i] ?? 0) < 0.05 ? 0 : WALL * 0.95)));
      surfaces.push({ outline: under, holes: [...room.holes, ...wells], y: yL + hair / 4, kind: outdoor ? 'deck' : li > 0 ? 'slab' : 'floor', finish: room.floor });
      const ceil = roomCeiling(room, lvl);
      if (!outdoor && (nextY === undefined || yL + ceil < nextY - 0.05)) surfaces.push({ outline: under, holes: room.holes, y: yL + ceil - hair / 4, kind: 'ceiling' });
      [room.outline, ...room.holes].forEach((loop, k) => {
        const hs = underAbove(loop, k > 0, k === 0 ? room.heights : room.holeHeights[k - 1] ?? [], above, nextY === undefined ? undefined : nextY - yL);
        // older plans (and scans) can have a window over a door: it goes above the door
        const items = stackItems((room.items ?? []).filter((it) => it.loop === k - 1), (it) => hs[it.edge] ?? lvl.height);
        walls(loop, hs, items, yL, li > 0 ? below : [], solids, through, { paint: room.paint ?? style.wall, edge: (i) => room.wallPaint?.[`${k - 1}:${i}`], look: (i) => room.wallLook?.[`${k - 1}:${i}`] ?? room.look, facing: facing.filter((f) => f.ri !== ri), trim: style.trim, frame: style.frame, door: style.door, rail: style.rail, indoor: !outdoor, hair, key: `${li}:${ri}:${k}`, edges });
        loop.forEach((a, i) => mine.push({ a, b: loop[(i + 1) % loop.length], top: yL + (hs[i] ?? 0) }));
      });
    });
    // floor zones lie on the room's floor, a few millimetres up, in their own finish (each later one over the last)
    (lvl.zones ?? []).forEach((z, k) => { if (z.floor && z.outline.length >= 3) surfaces.push({ outline: z.outline, holes: [], y: yL + 0.003 + k * 0.0006, kind: 'zone', finish: z.floor }); });
    for (const st of lvl.stairs ?? []) stairs(st, yL, solids, lvl, style.rail);
    below.push(...mine);
  });
  return { solids, surfaces, edges };
}

/** A wall another room on the same floor has along the same line, its room on the far side: its finish for that wall. */
interface Facing { /** its key (see WallEdge) */ key: string; a: Pt; u: Pt; L: number; out: Pt; H: number; color?: string; look?: WallLook; /** a wall on the floor above: where its floor is, over this wall's */ y0?: number; /** the side its room is on (`out` points away from it round a room, into it round a hole) */ room?: Pt }

/** Every room's walls on a floor, each with its finish. */
function wallsOf(lvl: PlanLevel, li: number, style: HomeStyle): (Facing & { ri: number })[] {
  const res: (Facing & { ri: number })[] = [];
  lvl.rooms.forEach((room, ri) => [room.outline, ...room.holes].forEach((loop, k) => {
    const hs = k === 0 ? room.heights : room.holeHeights[k - 1] ?? [], ccw = signedArea(loop) > 0;
    loop.forEach((a, i) => {
      const b = loop[(i + 1) % loop.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (L < 0.05 || (hs[i] ?? 0) < 0.05) return;
      const u: Pt = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], look = room.wallLook?.[`${k - 1}:${i}`] ?? room.look;
      const out: Pt = ccw ? [u[1], -u[0]] : [-u[1], u[0]];
      res.push({ ri, key: `${li}:${ri}:${k}:${i}`, a, u, L, out, room: k === 0 ? [-out[0], -out[1]] : out, H: hs[i] ?? 0, color: room.wallPaint?.[`${k - 1}:${i}`] ?? room.paint ?? style.wall, ...(look && look.kind !== 'paint' ? { look } : {}) });
    });
  }));
  return res;
}

/**
 * A loop's wall heights, each wall that runs up past the floor above (`ceil` over this floor) cut down to it where a
 * room up there has a wall along the same line on the same side: that room is over this one, and its own wall
 * stands there, so this one would poke up into it in front of that wall's finish.
 */
function underAbove(loop: Pt[], hole: boolean, hs: number[], above: Facing[], ceil: number | undefined): number[] {
  if (ceil === undefined || !above.length) return hs;
  const ccw = signedArea(loop) > 0;
  return hs.map((H, i) => {
    if (H <= ceil + 0.05) return H;
    const a = loop[i], b = loop[(i + 1) % loop.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (L < 0.05) return H;
    const u: Pt = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], out: Pt = ccw ? [u[1], -u[0]] : [-u[1], u[0]], side: Pt = hole ? out : [-out[0], -out[1]];
    let covered = 0;
    for (const f of above) {
      if (!f.room || f.room[0] * side[0] + f.room[1] * side[1] < 0.98) continue;
      const off = (p: Pt) => (p[0] - a[0]) * out[0] + (p[1] - a[1]) * out[1];
      const fb: Pt = [f.a[0] + f.u[0] * f.L, f.a[1] + f.u[1] * f.L];
      if (Math.abs(off(f.a)) > 0.12 || Math.abs(off(fb)) > 0.12) continue;
      const along = (p: Pt) => (p[0] - a[0]) * u[0] + (p[1] - a[1]) * u[1];
      covered += Math.max(0, Math.min(L, Math.max(along(f.a), along(fb))) - Math.max(0, Math.min(along(f.a), along(fb))));
    }
    return covered >= L * 0.9 ? ceil : H;
  });
}
interface Paints { /** neighbours' walls on this floor (see sharedSkin) */ facing?: Facing[]; paint?: string; edge?: (i: number) => string | undefined; look?: (i: number) => WallLook | undefined; trim?: string; frame?: string; door?: string; rail?: string; indoor: boolean; hair?: number; /** this loop's walls: their keys start with this, and each is listed in `edges` */ key?: string; edges?: WallEdge[] }
/** Step between neighbouring rooms' wall faces, m (see `hair`). */
const JITTER = 0.0008;

/** A part of a door's handle: across the leaf w0..w1 (from the hinge), b..t up, `depth` through it, centred `off` out
 *  through its outer face (negative: the room side), a box or a cylinder along the leaf (x) or through it (z). */
type HandlePart = (w0: number, w1: number, b: number, t: number, m: Material, depth: number, off: number, cyl?: 'x' | 'z') => void;

/**
 * A door's handle, at `y` up, near its free edge (the leaf `W` wide), on both faces: a plain pull bar; a lever on a
 * round rose; a round knob on a rose; or a front door's: a lever, with a deadbolt above it, its key cylinder and a
 * keyhole outside and a thumb turn inside.
 */
function doorHandle(it: WallItem, W: number, y: number, part: HandlePart) {
  const kind = it.hardware ?? 'bar', x = W - 0.065, F = 0.02; // F: half the leaf's thickness
  if (kind === 'bar') { part(W - 0.1, W - 0.06, y - 0.02, y + 0.02, 'rail', 0.1, 0); return; }
  const round = (cx: number, cy: number, dia: number, z0: number, len: number, s: number, m: Material = 'hardware') =>
    part(cx - dia / 2, cx + dia / 2, cy - dia / 2, cy + dia / 2, m, len, s * (z0 + len / 2), 'z');
  for (const s of [1, -1]) {
    if (kind === 'knob') {
      round(x, y, 0.062, F, 0.008, s);
      round(x, y, 0.022, F + 0.008, 0.032, s);
      round(x, y, 0.056, F + 0.036, 0.026, s);
      round(x, y, 0.046, F + 0.062, 0.004, s);
      continue;
    }
    // a lever: its rose, a neck out from it, and the bar turned back towards the hinge
    round(x, y, 0.056, F, 0.009, s);
    round(x, y, 0.02, F + 0.009, 0.048, s);
    part(x - 0.125, x + 0.012, y - 0.0095, y + 0.0095, 'hardware', 0.019, s * (F + 0.057 - 0.0095), 'x');
    if (kind === 'entry') {
      // the deadbolt 15 cm up: a rose with the key cylinder and its keyhole outside, a thumb turn inside
      const dy = y + 0.15;
      round(x, dy, 0.06, F, 0.009, s);
      if (s > 0) {
        round(x, dy, 0.032, F + 0.009, 0.012, s);
        part(x - 0.0025, x + 0.0025, dy - 0.009, dy + 0.006, 'keyhole', 0.002, F + 0.022);
      } else {
        round(x, dy, 0.024, F + 0.009, 0.01, s);
        part(x - 0.006, x + 0.006, dy - 0.022, dy + 0.022, 'hardware', 0.012, -(F + 0.019 + 0.006));
      }
    }
  }
}

/** Subtracts intervals from [lo, hi]. */
function subtract(lo: number, hi: number, cuts: [number, number][]): [number, number][] {
  let out: [number, number][] = [[lo, hi]];
  for (const [a, b] of cuts) {
    out = out.flatMap(([p, q]) => (b <= p || a >= q ? [[p, q]] : [...(a > p ? [[p, a]] : []), ...(b < q ? [[b, q]] : [])]) as [number, number][]);
  }
  return out.filter(([p, q]) => q - p > 0.01);
}

/** Every opening in every wall, in world terms: so a wall running along the same line (a neighbouring room's,
 * or the floor above's in front of a tall window) is cut through there too, instead of hiding it. */
interface Through { a: Pt; u: Pt; t0: number; t1: number; y0: number; y1: number }
function openingsOf(plan: Floorplan): Through[] {
  const out: Through[] = [];
  for (const lvl of plan.levels) for (const room of lvl.rooms) {
    const loops = [room.outline, ...room.holes], hs = (k: number) => (k < 0 ? room.heights : room.holeHeights[k] ?? []);
    for (const it of stackItems(room.items ?? [], (x) => hs(x.loop)[x.edge] ?? lvl.height)) {
      if (!cutsWall(it.kind) || it.kind === 'railing') continue;
      const loop = loops[it.loop + 1];
      if (!loop) continue;
      const a = loop[it.edge], b = loop[(it.edge + 1) % loop.length];
      if (!a || !b) continue;
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (L < 1e-6) continue;
      out.push({ a, u: [(b[0] - a[0]) / L, (b[1] - a[1]) / L], t0: it.d - it.width / 2, t1: it.d + it.width / 2, y0: lvl.y + it.sill, y1: lvl.y + it.sill + it.height });
    }
  }
  return out;
}

/** The openings that pass through a wall from a along u (length L, floor at yL), in its own terms. */
function throughHere(list: Through[], a: Pt, u: Pt, L: number, yL: number): { t0: number; t1: number; lo: number; hi: number }[] {
  const out: { t0: number; t1: number; lo: number; hi: number }[] = [];
  for (const o of list) {
    if (Math.abs(u[0] * o.u[1] - u[1] * o.u[0]) > 0.03) continue; // not parallel
    const dx = o.a[0] - a[0], dz = o.a[1] - a[1];
    if (Math.abs(-u[1] * dx + u[0] * dz) > WALL * 2.5) continue; // not on the same line
    const p = (t: number) => (o.a[0] + o.u[0] * t - a[0]) * u[0] + (o.a[1] + o.u[1] * t - a[1]) * u[1];
    const t0 = Math.min(p(o.t0), p(o.t1)), t1 = Math.max(p(o.t0), p(o.t1));
    if (t1 <= 0.01 || t0 >= L - 0.01) continue;
    out.push({ t0, t1, lo: o.y0 - yL, hi: o.y1 - yL });
  }
  return out;
}

function walls(loop: Pt[], heights: number[], items: WallItem[], yL: number, below: Edge[], out: Solid[], through: Through[], paints: Paints) {
  const ccw = signedArea(loop) > 0, n = loop.length;
  // at a convex corner the wall runs on past the corner to close it; at an inside corner it stops
  const convex = loop.map((b, i) => {
    const a = loop[(i - 1 + n) % n], c = loop[(i + 1) % n];
    const cross = (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]);
    return ccw ? cross > 0 : cross < 0;
  });
  loop.forEach((a, i) => {
    const b = loop[(i + 1) % n], H = heights[i] ?? 0, dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz);
    if (L < 1e-6) return;
    const onEdge = items.filter((it) => it.edge === i);
    if ((H < 0.05 && !onEdge.length) || (!onEdge.length && coveredBy(below, { a, b, top: yL + H }))) return;
    const ux = dx / L, uz = dz / L;
    // outward = right of the direction for a counter-clockwise loop
    const ox = ccw ? uz : -uz, oz = ccw ? -ux : ux;
    const ry = Math.atan2(-dz, dx), edge = paints.key !== undefined ? `${paints.key}:${i}` : undefined;
    if (edge) paints.edges?.push({ key: edge, a, b, out: [ox, oz], y0: yL, y1: yL + H });
    const colorOf = (m: Material, own?: string) => own ?? (m === 'wall' ? paints.edge?.(i) ?? paints.paint : m === 'trim' ? paints.trim : m === 'frame' ? paints.frame : m === 'door' ? paints.door : m === 'doorWood' ? undefined : m === 'doorMetal' ? undefined : m === 'rail' ? paints.rail : undefined);
    /** a box on this wall: along t0..t1, heights y0..y1, from `off` to `off + depth` outward (negative = into the room) */
    const box: BoxFn = (t0, t1, y0, y1, m, off = 0, depth = WALL, color, skin) => {
      if (t1 - t0 < 1e-4 || y1 - y0 < 1e-4) return;
      const t = (t0 + t1) / 2, o = off + depth / 2, c = skin ? skin.color : colorOf(m, color);
      const look = skin ? skin.look : m === 'wall' && !color ? paints.look?.(i) : undefined;
      // the room is against `outward`; a solid's local +z points (−uz, ux) in the world
      const face = m === 'mirror' ? ((-ox * -uz + -oz * ux) >= 0 ? 1 : -1) : undefined;
      out.push({ c: [a[0] + ux * t + ox * o, yL + (y0 + y1) / 2, a[1] + uz * t + oz * o], s: [t1 - t0, y1 - y0, depth], ry, m, ...(c ? { color: c } : {}), ...(look && look.kind !== 'paint' ? { look } : {}), ...(face ? { face } : {}), ...(skin ? { edge: skin.key } : edge && (m === 'wall' || m === 'trim') ? { edge } : {}) });
    };
    let wishing: string | undefined;
    // a leaf turned about a vertical hinge on this wall (an open door)
    const leaf: LeafFn = (th, dir, side, ang, w0, w1, y0, y1, depth, m, color, off = 0, cyl) => {
      const sgn = side > WALL / 2 ? 1 : -1; // swings to the outside or into the room
      // the hinge line sits just inside the wall's face, so a shut leaf fills the opening
      const hx = a[0] + ux * th + ox * (side - (sgn * 0.04) / 2), hz = a[1] + uz * th + oz * (side - (sgn * 0.04) / 2);
      const lx = Math.cos(ang) * ux * dir + Math.sin(ang) * ox * sgn, lz = Math.cos(ang) * uz * dir + Math.sin(ang) * oz * sgn;
      const c = colorOf(m, color), mid = (w0 + w1) / 2;
      // the leaf's local +z (through it) is (−lz, lx) in the world; `off` moves a part out through the leaf's outer face
      // (the one away from the room when it's shut), whichever way it has swung
      const out1 = off * dir * (-uz * ox + ux * oz);
      out.push({ c: [hx + lx * mid - lz * out1, yL + (y0 + y1) / 2, hz + lz * mid + lx * out1], s: [w1 - w0, y1 - y0, depth], ry: Math.atan2(-lz, lx), m, ...(c ? { color: c } : {}), ...(cyl ? { cyl } : {}), ...(wishing ? { wish: wishing } : {}) });
    };
    // runs a hair past both ends so neighbouring walls overlap: no seam at the corners
    // at an outside corner both walls reach round it, one 1.5 mm and the other 3 mm short of the full
    // thickness, so the end of one never lies in the plane of the other's face (that flickers)
    // (not round a corner onto an opening with no wall, where it would stand out into the next room as a post)
    const stands = (k: number) => (heights[k] ?? 0) >= 0.05;
    const start = convex[i] && stands((i - 1 + n) % n) ? -(WALL - 0.003) : -0.004, end = L + (convex[(i + 1) % n] && stands((i + 1) % n) ? WALL - 0.0015 : 0.004);
    const hair = paints.hair ?? 0;
    // what each item takes out of the wall, as a rectangle: items may sit side by side or one above another
    const holes = onEdge
      .filter((it) => cutsWall(it.kind))
      .map((it) => ({ t0: Math.max(start, it.d - it.width / 2), t1: Math.min(end, it.d + it.width / 2), lo: it.kind === 'railing' ? 0 : it.sill, hi: it.kind === 'railing' ? H + 1 : it.sill + it.height }));
    // and openings in other walls along this same line (only where they reach into this wall's height)
    for (const h of throughHere(through, a, [ux, uz], L, yL)) if (h.hi > 0.01 && h.lo < H - 0.01) holes.push({ t0: Math.max(start, h.t0), t1: Math.min(end, h.t1), lo: h.lo, hi: h.hi });
    const xs = [...new Set([start, end, ...holes.flatMap((h) => [h.t0, h.t1])].filter((x) => x >= start && x <= end))].sort((p, q) => p - q);
    for (let k = 0; k + 1 < xs.length; k++) {
      const p = xs[k], q = xs[k + 1], m = (p + q) / 2;
      if (q - p < 1e-4 || H < 0.05) continue;
      const cut = holes.filter((h) => h.t0 < m && m < h.t1).map((h) => [h.lo, h.hi] as [number, number]);
      for (const [y0, y1] of subtract(0, H, cut)) {
        box(p, q, y0, y1 >= H - 1e-6 ? H - hair : y1, 'wall', 0, WALL - hair);
        // a wall shared with the room beyond: its far face (which stands in that room) in that room's own finish
        for (const sk of sharedSkin(paints.facing, a, [ux, uz], [ox, oz], p, q)) {
          const lo = Math.max(y0, sk.y0 ?? 0), top = Math.min(y1 >= H - 1e-6 ? H - hair : y1, (sk.y0 ?? 0) + sk.H);
          if (top - lo > 0.01) box(sk.t0, sk.t1, lo, top, 'wall', WALL - hair, SKIN, undefined, sk);
        }
        // skirting along the room side where the wall meets the floor
        if (paints.indoor && y0 < 0.01 && H >= 1.3 && q - p > 0.05) box(Math.max(p, 0), Math.min(q, L), 0, Math.min(SKIRT, y1), 'trim', -SKIRT_D, SKIRT_D);
      }
    }
    // a door on the wishlist: its leaf and handle are marked, to be drawn as not bought yet
    for (const it of onEdge) { wishing = it.wish ? it.id : undefined; itemSolids(it, box, leaf, paints.indoor); }
    wishing = undefined;
  });
}

type BoxFn = (t0: number, t1: number, y0: number, y1: number, m: Material, off?: number, depth?: number, color?: string, skin?: { key: string; color?: string; look?: WallLook }) => void;

/** How thick the skin on a shared wall's far face is, m. */
const SKIN = 0.002;

/**
 * Where this stretch (t0..t1 along a wall from `a`, direction `u`, outward `out`) is shared with a neighbour's wall:
 * one along the same line whose room lies on the far side. Each overlap, with that wall's height and finish.
 */
function sharedSkin(facing: Facing[] | undefined, a: Pt, u: Pt, out: Pt, t0: number, t1: number): { key: string; t0: number; t1: number; H: number; y0?: number; color?: string; look?: WallLook }[] {
  if (!facing?.length) return [];
  const res: { key: string; t0: number; t1: number; H: number; y0?: number; color?: string; look?: WallLook }[] = [];
  for (const f of facing) {
    // facing the other way, on (near enough) the same line
    if (f.out[0] * out[0] + f.out[1] * out[1] > -0.98) continue;
    const off = (p: Pt) => (p[0] - a[0]) * out[0] + (p[1] - a[1]) * out[1];
    const fb: Pt = [f.a[0] + f.u[0] * f.L, f.a[1] + f.u[1] * f.L];
    if (Math.abs(off(f.a)) > 0.06 || Math.abs(off(fb)) > 0.06) continue;
    const along = (p: Pt) => (p[0] - a[0]) * u[0] + (p[1] - a[1]) * u[1];
    const s0 = Math.max(t0, Math.min(along(f.a), along(fb))), s1 = Math.min(t1, Math.max(along(f.a), along(fb)));
    if (s1 - s0 > 0.02) res.push({ key: f.key, t0: s0, t1: s1, H: f.H, ...(f.y0 !== undefined ? { y0: f.y0 } : {}), color: f.color, ...(f.look ? { look: f.look } : {}) });
  }
  return res;
}
/** hinge at `th` along the wall, leaf running `dir` (±1) along it, at `side` (0 = room face, WALL = outside face), opened `ang` */
type LeafFn = (th: number, dir: number, side: number, ang: number, w0: number, w1: number, y0: number, y1: number, depth: number, m: Material, color?: string, off?: number, cyl?: 'x' | 'z') => void;

function itemSolids(it: WallItem, box: BoxFn, leaf: LeafFn, indoor: boolean) {
  const t0 = it.d - it.width / 2, t1 = it.d + it.width / 2, y0 = it.sill, y1 = it.sill + it.height, f = 0.05, col = it.color;
  // casings on the room face give openings some depth
  const casing = (top: boolean, bottom: boolean) => {
    if (!indoor) return;
    box(t0 - CASING, t0, bottom ? y0 - CASING : y0, top ? y1 + CASING : y1, 'trim', -0.018, 0.018);
    box(t1, t1 + CASING, bottom ? y0 - CASING : y0, top ? y1 + CASING : y1, 'trim', -0.018, 0.018);
    if (top) box(t0 - CASING, t1 + CASING, y1, y1 + CASING, 'trim', -0.018, 0.018);
  };
  switch (it.kind) {
    case 'window': {
      if (it.over) {
        // a transom: in the door's own frame (the door draws the frame and trim round both), its glass in the
        // middle of the wall and its bars at the frame's depth, so it lines up with the door face for face
        box(t0, t1, y0, y1, 'glass', WALL / 2 - 0.006, 0.012);
        const pc = paneCounts(it), bar = 0.03;
        for (let k = 1; k < pc.cols; k++) { const t = t0 + ((t1 - t0) * k) / pc.cols; box(t - bar / 2, t + bar / 2, y0, y1, 'frame', -0.01, WALL + 0.02, col); }
        break;
      }
      const fr = (a: number, b: number, c: number, d: number) => box(a, b, c, d, 'frame', WALL / 2 - 0.03, 0.06, col);
      // the frame sits in the middle of the wall's depth, with the opening's sides showing round it
      fr(t0, t1, y0, y0 + f); fr(t0, t1, y1 - f, y1); fr(t0, t0 + f, y0, y1); fr(t1 - f, t1, y0, y1);
      box(t0 + f, t1 - f, y0 + f, y1 - f, 'glass', WALL / 2 - 0.006, 0.012);
      const bar = 0.03, w = t1 - t0, h = y1 - y0;
      const vbar = (t: number) => box(t - bar / 2, t + bar / 2, y0 + f, y1 - f, 'frame', WALL / 2 - 0.02, 0.04, col);
      const hbar = (y: number) => box(t0 + f, t1 - f, y - bar / 2, y + bar / 2, 'frame', WALL / 2 - 0.02, 0.04, col);
      const pc = paneCounts(it);
      for (let k = 1; k < pc.cols; k++) vbar(t0 + (w * k) / pc.cols);
      for (let k = 1; k < pc.rows; k++) hbar(y0 + (h * k) / pc.rows);
      if (pc.transom) hbar(y0 + h * 0.72);
      // an inside sill
      // (not on a window standing on another: the two share the frame between them, with no trim across it)
      if (indoor && y0 > 0.2 && !it.stacked) box(t0 - 0.04, t1 + 0.04, y0 - 0.025, y0, 'trim', -0.045, 0.045 + WALL / 2 - 0.03);
      casing(!it.capped, false);
      break;
    }
    case 'door':
    case 'opening':
    case 'sliding':
    case 'barn': {
      // frame round the opening; with a transom above, the frame and trim run on up round it too, and the
      // head over the door becomes the bar between door and window
      const top = it.topped ?? y1;
      box(t0 - f, t0, y0, top, 'frame', -0.01, WALL + 0.02, col);
      box(t1, t1 + f, y0, top, 'frame', -0.01, WALL + 0.02, col);
      box(t0 - f, t1 + f, y1, y1 + f, 'frame', -0.01, WALL + 0.02, col);
      if (it.topped) box(t0 - f, t1 + f, top, top + f, 'frame', -0.01, WALL + 0.02, col);
      if (it.kind !== 'barn' && indoor) {
        box(t0 - CASING, t0, y0, top + CASING, 'trim', -0.018, 0.018);
        box(t1, t1 + CASING, y0, top + CASING, 'trim', -0.018, 0.018);
        box(t0 - CASING, t1 + CASING, top, top + CASING, 'trim', -0.018, 0.018);
      }
      if (it.kind === 'door') {
        // drawn a little open, so which way it swings shows
        const end = !!it.hingeEnd, side = it.outward ? WALL : 0, ang = (Math.max(0, Math.min(110, it.swing ?? DOOR_SWING)) * Math.PI) / 180;
        const part = (w0: number, w1: number, b: number, t: number, m: Material, depth: number, c: string | undefined, off = 0, cyl?: 'x' | 'z') => leaf(end ? t1 - 0.005 : t0 + 0.005, end ? -1 : 1, side, ang, w0, w1, b, t, depth, m, c, off, cyl);
        const W = it.width - 0.01, B = y0 + 0.01, T = y1 - 0.005;
        const leafM: Material = it.make === 'wood' ? 'doorWood' : it.make === 'metal' ? 'doorMetal' : 'door';
        if (it.make === 'glass') {
          // a glass leaf: a frame round one big pane, as wide as it's set (wide enough, the handle goes through wood)
          const s = stileOf(it), low = Math.max(0.1, s);
          part(0, s, B, T, 'frame', 0.04, col); part(W - s, W, B, T, 'frame', 0.04, col);
          part(s, W - s, B, B + low, 'frame', 0.04, col); part(s, W - s, T - s, T, 'frame', 0.04, col);
          part(s, W - s, B + low, T - s, 'glass', 0.012, undefined);
        } else part(0, W, B, T, leafM, 0.04, col);
        // a handle on the far edge, on both faces
        doorHandle(it, W, y0 + 1.0, (w0, w1, b, t, m, depth, off, cyl) => part(w0, w1, b, t, m, depth, m === 'hardware' ? HARDWARE_FINISHES[it.hardwareFinish ?? 'steel'][1] : undefined, off, cyl));
      }
      if (it.kind === 'sliding') {
        // two panels in two tracks; flipping swaps which one runs in the outer (moving) track
        // the one in the outer track slides open over the other, as far as `slide` says
        const mid = (t0 + t1) / 2, swap = !!it.hingeEnd, by = slideOf(it) * (mid - t0 - 0.02) * (swap ? 1 : -1);
        const panels: [number, number, number][] = [[t0 + (swap ? by : 0), mid + 0.03 + (swap ? by : 0), swap ? 0.06 : 0.02], [mid - 0.03 + (swap ? 0 : by), t1 + (swap ? 0 : by), swap ? 0.02 : 0.06]];
        for (const [A, B, off] of panels) {
          box(A, B, y0, y0 + 0.06, 'frame', off, 0.03, col);
          box(A, B, y1 - 0.06, y1, 'frame', off, 0.03, col);
          box(A, A + 0.05, y0, y1, 'frame', off, 0.03, col);
          box(B - 0.05, B, y0, y1, 'frame', off, 0.03, col);
          box(A + 0.05, B - 0.05, y0 + 0.06, y1 - 0.06, 'glass', off + 0.01, 0.01);
        }
      }
      if (it.kind === 'barn') {
        // the leaf hangs on one face of the wall, slid as far open as it's set, under a rail that runs past the
        // opening far enough to take it all the way open
        const dir = it.hingeEnd ? -1 : 1, side = it.outward ? WALL + 0.015 : -0.05;
        const s0 = t0 + dir * it.width * slideOf(it);
        box(s0, s0 + it.width + 0.05, y0 + 0.02, y1 + 0.04, 'door', side, 0.035, col);
        box(Math.min(t0, t0 + dir * it.width) - 0.05, Math.max(t1, t1 + dir * it.width) + 0.05, y1 + 0.06, y1 + 0.1, 'rail', it.outward ? WALL + 0.01 : -0.04, 0.03);
      }
      break;
    }
    case 'mirror':
      box(t0, t1, y0, y1, 'frame', -0.025, 0.025, col);
      box(t0 + 0.02, t1 - 0.02, y0 + 0.02, y1 - 0.02, 'mirror', -0.03, 0.01);
      break;
    case 'railing': {
      if (it.rail === 'woodbars') {
        // a wooden handrail on black bars running all the way down to the floor, every bar the same, no posts
        const h = it.height, rail = 0.05, nb = Math.max(1, Math.round((t1 - t0) / Math.max(0.04, it.barGap ?? BAR_GAP)));
        for (let k = 0; k <= nb; k++) {
          const t = Math.min(t1 - 0.009, Math.max(t0 + 0.009, t0 + ((t1 - t0) * k) / nb));
          box(t - 0.009, t + 0.009, 0, h - rail, 'rail', WALL / 2 - 0.009, 0.018, BAR_BLACK);
        }
        box(t0, t1, h - rail, h, 'doorWood', WALL / 2 - 0.035, 0.07);
        break;
      }
      // glass railings: a pane between each pair of posts; bars: posts every 1.2 m
      const h = it.height, glassy = it.rail !== 'bars', posts = Math.max(1, glassy && it.railPanes ? Math.round(it.railPanes) : Math.ceil(it.width / 1.2));
      for (let k = 0; k <= posts; k++) {
        const t = t0 + ((t1 - t0) * k) / posts;
        box(Math.max(t0, t - 0.02), Math.min(t1, t + 0.02), 0, h, 'rail', WALL / 2 - 0.02, 0.04, col);
      }
      box(t0, t1, h - 0.04, h, 'rail', WALL / 2 - 0.03, 0.06, col);
      box(t0, t1, 0.08, 0.11, 'rail', WALL / 2 - 0.015, 0.03, col);
      if (it.rail === 'bars') {
        const nb = Math.max(2, Math.round((t1 - t0) / Math.max(0.04, it.barGap ?? BAR_GAP)));
        for (let k = 1; k < nb; k++) { const t = t0 + ((t1 - t0) * k) / nb; box(t - 0.008, t + 0.008, 0.11, h - 0.04, 'rail', WALL / 2 - 0.008, 0.016, col); }
      } else {
        // one long pane behind the posts, unless a number of panes was chosen
        const panes = it.railPanes ? posts : 1;
        for (let k = 0; k < panes; k++) {
          const a = t0 + ((t1 - t0) * k) / panes, b = t0 + ((t1 - t0) * (k + 1)) / panes;
          box(a + (panes > 1 ? 0.025 : 0), b - (panes > 1 ? 0.025 : 0), 0.11, h - 0.04, it.rail === 'frosted' ? 'frosted' : 'glass', WALL / 2 - 0.005, 0.01);
        }
      }
      break;
    }
  }
}

/** A stair's footprint (straight or round a landing), world x/z, counter-clockwise like a hole needs. */
function stairFootprint(st: Stair): Pt[] {
  const o = stairShape(st).outline, c = signedArea(o) > 0 ? o : [...o].reverse();
  return offsetLoop(c, 0.05);
}

function inside(loop: Pt[], [x, z]: Pt) {
  let c = false;
  for (let i = 0, j = loop.length - 1; i < loop.length; j = i++) {
    const [xi, zi] = loop[i], [xj, zj] = loop[j];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c;
  }
  return c;
}

const FINISH: Record<StairFinish, Material> = { wood: 'stair', concrete: 'stairConcrete', white: 'stairWhite', black: 'stairBlack' };

/** Which side of a flight runs along a wall (looking up it): set by hand, or the nearer wall within 30 cm. */
export function stairWall(st: Stair, lvl: PlanLevel): 'left' | 'right' | 'none' {
  if (st.wall) return st.wall;
  const ux = Math.cos(st.angle), uz = Math.sin(st.angle), rx = -uz, rz = ux;
  const dist = (side: number) => {
    let best = Infinity;
    for (const t of [-0.3, 0, 0.3]) {
      const px = st.at[0] + ux * t * st.length + rx * side * st.width / 2, pz = st.at[1] + uz * t * st.length + rz * side * st.width / 2;
      for (const room of lvl.rooms)
        [room.outline, ...room.holes].forEach((loop, k) => {
          const hs = k === 0 ? room.heights : room.holeHeights[k - 1];
          loop.forEach((a, i) => {
            if ((hs[i] ?? 0) < 1.3) return;
            const b = loop[(i + 1) % loop.length], dx = b[0] - a[0], dz = b[1] - a[1], L2 = dx * dx + dz * dz || 1;
            const f = Math.max(0, Math.min(1, ((px - a[0]) * dx + (pz - a[1]) * dz) / L2));
            best = Math.min(best, Math.hypot(px - a[0] - f * dx, pz - a[1] - f * dz));
          });
        });
    }
    return best;
  };
  const r = dist(1), l = dist(-1);
  if (Math.min(r, l) > 0.3) return 'none';
  return r < l ? 'right' : 'left';
}

/**
 * Stairs: one straight flight, or two round a corner landing. Solid: each step a block down to the floor.
 * Open: treads on two sloping stringers with nothing between the steps. Floating: thick treads alone, out
 * of the wall. Railings (glass, a handrail on posts, or bars) go on each side of a flight that isn't against a wall.
 */
/** The treads' own colour for each finish (as drawn), to keep the railings apart from them. */
const TREAD: Record<StairFinish, string> = { wood: '#a58c6f', concrete: '#9c9c98', white: '#efefed', black: '#26282c' };
const RAIL_DARK = '#2c2f34', RAIL_LIGHT = '#c9ccd0';

const hexRgb = (h: string) => { const n = parseInt(h.replace('#', '').padEnd(6, '0').slice(0, 6), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const luma = (h: string) => { const [r, g, b] = hexRgb(h); return (0.299 * r + 0.587 * g + 0.114 * b) / 255; };
const near = (a: string, b: string) => { const p = hexRgb(a), q = hexRgb(b); return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) < 70; };

/** A stair's railing colour: its own, else the home's rail colour, else dark metal; switched to a light metal
 * when that would come out the same as the treads, so the rails always read apart from the steps. */
export function stairRailColor(st: Stair, homeRail?: string): string {
  if (st.railColor) return st.railColor;
  const tread = st.color ?? TREAD[st.finish ?? 'wood'], want = homeRail ?? RAIL_DARK;
  if (!near(want, tread)) return want;
  return luma(tread) < 0.45 ? RAIL_LIGHT : RAIL_DARK;
}

/** The black of the bars under a wooden handrail. */
const BAR_BLACK = '#1c1d20';

function stairs(st: Stair, yL: number, solids: Solid[], lvl: PlanLevel, homeRail?: string) {
  // the stairs' own paint goes on their treads; railings take their own colour, set apart from the treads
  const railColor = stairRailColor(st, homeRail);
  const out = { push: (x: Solid) => solids.push(x.m === 'rail' ? { ...x, color: railColor } : x.m !== 'glass' && x.m !== 'frosted' && st.color ? { ...x, color: st.color } : x) };
  const shape = stairShape(st), r = shape.riser;
  const style = st.style ?? 'solid', m = FINISH[st.finish ?? 'wood'];
  const railing = st.railing ?? (style === 'solid' ? 'rail' : 'glass');
  const turnSide = st.turn === 'right' ? 1 : st.turn === 'left' ? -1 : 0;
  shape.flights.forEach((f, fi) => {
    if (f.steps < 1 || f.length < 0.01) return;
    const n = f.steps, run = f.length / n, rise = n * r;
    const ux = Math.cos(f.angle), uz = Math.sin(f.angle), rx = -uz, rz = ux, ry = -f.angle;
    const at = (along: number, across: number, y: number): [number, number, number] => [f.at[0] + ux * along + rx * across, y, f.at[1] + uz * along + rz * across];
    const base = yL + f.y0, L = f.length, slope = Math.hypot(Math.max(0, L - run), rise - r), pitch = Math.atan2(rise - r, Math.max(1e-3, L - run));
    for (let k = 0; k < n; k++) {
      const along = -L / 2 + (k + 0.5) * run, top = base + (k + 1) * r;
      if (style === 'solid') {
        // the step down to the floor, and on it a tread with softened edges, its nose just over the step below
        const cap = 0.035;
        out.push({ c: at(along, 0, (yL + top - cap) / 2), s: [run, top - cap - yL, f.width], ry, m });
        out.push({ c: at(along - 0.01, 0, top - cap / 2), s: [run + 0.02, cap, f.width + 0.006], ry, m, round: 0.012 });
      } else {
        const t = style === 'floating' ? 0.07 : 0.045;
        out.push({ c: at(along, 0, top - t / 2), s: [run + 0.03, t, style === 'open' ? f.width - 0.1 : f.width], ry, m, round: 0.012 });
      }
    }
    if (style === 'open') {
      // stringers run under the tread ends, from the first tread to the last
      for (const side of [-1, 1])
        out.push({ c: at(0, side * (f.width / 2 - 0.025), base + (rise + r) / 2 - 0.12), s: [slope + 0.2, 0.25, 0.05], ry, rz: pitch, m: m === 'stair' ? 'stair' : 'rail' });
    }
    if (railing === 'none') return;
    // which side is against a wall: set by hand (looking up), or found for this flight
    const wall = st.wall ?? stairWall({ ...st, at: f.at, angle: f.angle, length: f.length, width: f.width, wall: undefined }, lvl);
    for (const side of [-1, 1]) {
      if ((side === 1 && wall === 'right') || (side === -1 && wall === 'left')) continue;
      // a corner stair's short flight after the landing has no rail on the outer side: it only ever came out as a stub
      if (turnSide && fi === 1 && side === -turnSide) continue;
      // fewer than 3 steps below the landing: no railing on either side of that short flight
      if (turnSide && fi === 0 && n < 3) continue;
      const mid = base + (rise + r) / 2, tan = Math.tan(pitch), cos = Math.cos(pitch);
      const barred = railing === 'bars' || railing === 'woodbars';
      // on solid stairs, bars stand on a board up the side of the steps (a closed stringer), its top a little over
      // the treads' noses; on open stairs, on the stringer; floating treads, each on its own tread
      const board = barred && style === 'solid';
      const off = side * (board ? f.width / 2 + 0.02 : f.width / 2 - 0.02);
      const nose = (along: number) => mid + r / 2 + along * tan;
      if (board) {
        // from the first step (its lower corner at the foot of the stairs, not out in front) to the floor above
        const h = 0.2, a0 = -L / 2 + Math.min(h * Math.sin(pitch), run / 2 - 0.01), a1 = L / 2 - run, c = (a0 + a1) / 2;
        out.push({ c: at(c, off, nose(c) + 0.06 - h / 2 / cos), s: [(a1 - a0) / cos, h, 0.04], ry, rz: pitch, m, round: 0.008 });
      }
      /** where a bar starts: on the board, on the stringer, or else on the tread it's over */
      const footAt = (along: number, step: number) => board ? nose(along) + 0.06 : style === 'open' ? mid - 0.12 + 0.125 / cos + along * tan : base + (step + 1) * r;
      if (railing === 'glass' || railing === 'frosted') {
        // one pane, or several along the flight with a small gap between, each tilted with the stairs
        const S = slope + run, n = Math.max(1, Math.round(st.panes ?? 1));
        for (let k = 0; k < n; k++) {
          const u = -S / 2 + (S * (k + 0.5)) / n;
          out.push({ c: at(u * Math.cos(pitch), off, mid + 0.45 + u * Math.sin(pitch)), s: [S / n - (n > 1 ? 0.03 : 0), 0.9, 0.012], ry, rz: pitch, m: railing });
        }
      }
      else if (railing === 'woodbars') {
        // black bars of one thickness from each tread up to a wooden handrail (their own colours, whatever the stairs')
        const gap = Math.max(0.04, st.barGap ?? BAR_GAP), count = Math.max(2, Math.round(L / gap));
        for (let k = 0; k <= count; k++) {
          const along = -L / 2 + run / 2 + ((L - run) * k) / count, step = Math.min(n - 1, Math.max(0, Math.floor((along + L / 2) / run)));
          // up to the underside of the handrail
          const foot = footAt(along, step), head = mid + 0.925 + along * tan - 0.025 / cos;
          solids.push({ c: at(along, off, (foot + head) / 2), s: [0.018, head - foot, 0.018], ry, m: 'rail', color: BAR_BLACK });
        }
        // the handrail, its edges rounded for the hand
        solids.push({ c: at(0, off, mid + 0.925), s: [slope + run, 0.05, 0.07], ry, rz: pitch, m: 'doorWood', round: 0.018 });
        continue;
      }
      else if (railing === 'bars') {
        // balusters from each tread up to the handrail, spaced as asked
        const gap = Math.max(0.04, st.barGap ?? BAR_GAP), count = Math.max(2, Math.round(L / gap));
        for (let k = 0; k <= count; k++) {
          const along = -L / 2 + run / 2 + ((L - run) * k) / count, step = Math.min(n - 1, Math.max(0, Math.floor((along + L / 2) / run)));
          const foot = footAt(along, step), head = mid + 0.92 + along * tan - 0.02 / cos;
          out.push({ c: at(along, off, (foot + head) / 2), s: [0.018, head - foot, 0.018], ry, m: 'rail' });
        }
      } else for (let k = 0; k < n; k += 3) out.push({ c: at(-L / 2 + (k + 0.5) * run, off, base + (k + 1) * r + 0.45), s: [0.03, 0.9, 0.03], ry, m: 'rail' });
      out.push({ c: at(0, off, mid + 0.92), s: [slope + run, 0.042, 0.042], ry, rz: pitch, m: 'rail', cyl: 'x' });
    }
  });
  const ld = shape.landing;
  if (shape.winders) {
    // pie-slice steps round the corner, each a step up: solid to the floor, or a tread alone; their treads' edges
    // softened like the flights' (solid ones: a rounded tread on top of the block, as on the straight steps)
    const cap = 0.035;
    for (const wd of shape.winders) {
      const top = yL + wd.top, t = style === 'floating' ? 0.07 : style === 'open' ? 0.05 : cap;
      const o = wd.poly[0], xs = wd.poly.map((q) => q[0]), zs = wd.poly.map((q) => q[1]);
      const poly = wd.poly.map((q) => [q[0] - o[0], q[1] - o[1]] as Pt), w = Math.max(...xs) - Math.min(...xs), d = Math.max(...zs) - Math.min(...zs);
      if (style === 'solid') out.push({ c: [o[0], (yL + top - cap) / 2, o[1]], s: [w, top - cap - yL, d], ry: 0, poly, m });
      out.push({ c: [o[0], top - t / 2, o[1]], s: [w, t, d], ry: 0, poly, m, round: 0.012 });
    }
  } else if (ld) {
    const top = yL + ld.top, t = style === 'floating' ? 0.07 : style === 'open' ? 0.05 : 0.035;
    if (style === 'solid') out.push({ c: [ld.at[0], (yL + top - t) / 2, ld.at[1]], s: [ld.size, top - t - yL, ld.size], ry: -ld.angle, m });
    out.push({ c: [ld.at[0], top - t / 2, ld.at[1]], s: [ld.size, t, ld.size], ry: -ld.angle, m, round: 0.012 });
  }
}

/**
 * The walls between the camera and the house nearest it: of the walls the camera is outside, the nearest one, and
 * every other wall on the same line facing the same way (the rest of that side of the house, on every floor). Empty
 * when the camera is inside every wall it's near (looking round inside a room).
 */
export function wallsFacing(edges: WallEdge[], cam: [number, number, number], plan?: Floorplan): string[] {
  const x = cam[0], z = cam[2];
  // standing in a room, there's no wall between you and it
  if (plan?.levels.some((l) => cam[1] >= l.y && cam[1] <= l.y + l.height && l.rooms.some((r) => inside(r.outline, [x, z]) && !r.holes.some((h) => inside(h, [x, z]))))) return [];
  const outside = (e: WallEdge) => (x - e.a[0]) * e.out[0] + (z - e.a[1]) * e.out[1] > 0.02;
  let best: WallEdge | undefined, near = Infinity, facing = -Infinity;
  for (const e of edges) {
    if (!outside(e)) continue;
    const dx = e.b[0] - e.a[0], dz = e.b[1] - e.a[1], L2 = dx * dx + dz * dz || 1e-9;
    const t = Math.max(0, Math.min(1, ((x - e.a[0]) * dx + (z - e.a[1]) * dz) / L2));
    const d = Math.hypot(x - (e.a[0] + t * dx), z - (e.a[1] + t * dz));
    // past the end of two walls that meet at a corner, both are as near: the one facing you is the one in the way
    const mx = x - (e.a[0] + e.b[0]) / 2, mz = z - (e.a[1] + e.b[1]) / 2, f = (mx * e.out[0] + mz * e.out[1]) / (Math.hypot(mx, mz) || 1);
    if (d < near - 0.05 || (d <= near + 0.05 && f > facing)) { near = Math.min(near, d); best = e; facing = f; }
  }
  if (!best) return [];
  const b = best;
  return edges.filter((e) => e.out[0] * b.out[0] + e.out[1] * b.out[1] > 0.98 && Math.abs((e.a[0] - b.a[0]) * b.out[0] + (e.a[1] - b.a[1]) * b.out[1]) < 0.15 && outside(e)).map((e) => e.key);
}

/** How far a point (x, z) is from a wall, and whether it's alongside it (not off past an end). */
export function offWall(e: WallEdge, [x, z]: Pt): { d: number; along: boolean } {
  const dx = e.b[0] - e.a[0], dz = e.b[1] - e.a[1], L2 = dx * dx + dz * dz || 1e-9;
  const t = ((x - e.a[0]) * dx + (z - e.a[1]) * dz) / L2;
  return { d: Math.abs((x - e.a[0]) * e.out[0] + (z - e.a[1]) * e.out[1]), along: t > -0.02 && t < 1.02 };
}
