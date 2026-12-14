import type { FloorFinish } from './floors';
import { signedArea, type Floorplan, type PlanLevel, type PlanRoom, type Pt } from './floorplan';
import { cutsWall, type Stair, type StairFinish, type WallItem } from './openings';

/**
 * The clean house as simple solids, from the plan alone (no scan needed): walls with their doors,
 * windows, mirrors and railings, stairs, and what each floor and ceiling is. Pure data, so it can
 * be tested; the 3D view turns it into meshes.
 */

export type Material = 'wall' | 'glass' | 'frame' | 'door' | 'mirror' | 'rail' | 'stair' | 'stairConcrete' | 'stairWhite' | 'stairBlack';

/** A box: centre (world), size (along its own x, y, z), tilted `rz` (its x end up) and then turned `ry` around the vertical. */
export interface Solid { c: [number, number, number]; s: [number, number, number]; ry: number; rz?: number; m: Material }

export interface Surface {
  /** outline and holes, world x/z */
  outline: Pt[];
  holes: Pt[][];
  y: number;
  kind: 'floor' | 'deck' | 'slab' | 'ceiling';
  /** the room's finish, for floors, decks and slabs */
  finish?: FloorFinish;
}

export const WALL = 0.1; // drawn wall thickness, m (outside the measured surface, so rooms keep their true size)
export const SLAB = 0.2; // drawn thickness of an upper floor, m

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

export function houseModel(plan: Floorplan): { solids: Solid[]; surfaces: Surface[] } {
  const solids: Solid[] = [], surfaces: Surface[] = [];
  const below: Edge[] = [];
  plan.levels.forEach((lvl, li) => {
    const yL = lvl.y, nextY = plan.levels[li + 1]?.y;
    const mine: Edge[] = [];
    lvl.rooms.forEach((room) => {
      const outdoor = room.kind === 'balcony';
      // a stairwell through this floor over each flight that climbs to it from below
      const wells = li > 0 ? (plan.levels[li - 1].stairs ?? []).filter((st) => Math.abs(plan.levels[li - 1].y + st.rise - yL) < 0.3).map(stairFootprint).filter((c) => c.every((q) => inside(room.outline, q))) : [];
      surfaces.push({ outline: room.outline, holes: [...room.holes, ...wells], y: yL, kind: outdoor ? 'deck' : li > 0 ? 'slab' : 'floor', finish: room.floor });
      const ceil = roomCeiling(room, lvl);
      if (!outdoor && (nextY === undefined || yL + ceil < nextY - 0.05)) surfaces.push({ outline: room.outline, holes: room.holes, y: yL + ceil, kind: 'ceiling' });
      [room.outline, ...room.holes].forEach((loop, k) => {
        const hs = k === 0 ? room.heights : room.holeHeights[k - 1];
        const items = (room.items ?? []).filter((it) => it.loop === k - 1);
        walls(loop, hs, items, yL, li > 0 ? below : [], solids);
        loop.forEach((a, i) => mine.push({ a, b: loop[(i + 1) % loop.length], top: yL + (hs[i] ?? 0) }));
      });
    });
    for (const st of lvl.stairs ?? []) stairs(st, yL, solids, stairWall(st, lvl));
    below.push(...mine);
  });
  return { solids, surfaces };
}

function walls(loop: Pt[], heights: number[], items: WallItem[], yL: number, below: Edge[], out: Solid[]) {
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
    const ry = Math.atan2(-dz, dx);
    /** a box on this wall: along t0..t1, heights y0..y1, from `off` to `off + depth` outward */
    const box = (t0: number, t1: number, y0: number, y1: number, m: Material, off = 0, depth = WALL) => {
      if (t1 - t0 < 1e-4 || y1 - y0 < 1e-4) return;
      const t = (t0 + t1) / 2, o = off + depth / 2;
      out.push({ c: [a[0] + ux * t + ox * o, yL + (y0 + y1) / 2, a[1] + uz * t + oz * o], s: [t1 - t0, y1 - y0, depth], ry, m });
    };
    const start = convex[i] ? -WALL : 0, end = L + (convex[(i + 1) % n] ? WALL : 0);
    const cuts = onEdge
      .filter((it) => cutsWall(it.kind))
      .map((it) => ({ it, t0: Math.max(0, it.d - it.width / 2), t1: Math.min(L, it.d + it.width / 2) }))
      .sort((p, q) => p.t0 - q.t0);
    let cur = start;
    for (const { it, t0, t1 } of cuts) {
      if (t0 > cur) box(cur, t0, 0, H, 'wall');
      const lo = it.kind === 'railing' ? 0 : it.sill, hi = it.kind === 'railing' ? H : Math.min(H, it.sill + it.height);
      if (lo > 0.01) box(Math.max(cur, t0), t1, 0, lo, 'wall');
      if (hi < H - 0.01) box(Math.max(cur, t0), t1, hi, H, 'wall');
      cur = Math.max(cur, t1);
    }
    if (cur < end && H >= 0.05) box(cur, end, 0, H, 'wall');
    for (const it of onEdge) itemSolids(it, box);
  });
}

type BoxFn = (t0: number, t1: number, y0: number, y1: number, m: Material, off?: number, depth?: number) => void;

function itemSolids(it: WallItem, box: BoxFn) {
  const t0 = it.d - it.width / 2, t1 = it.d + it.width / 2, y0 = it.sill, y1 = it.sill + it.height, f = 0.05;
  switch (it.kind) {
    case 'window':
      box(t0, t1, y0, y0 + f, 'frame', -0.01, WALL + 0.02);
      box(t0, t1, y1 - f, y1, 'frame', -0.01, WALL + 0.02);
      box(t0, t0 + f, y0, y1, 'frame', -0.01, WALL + 0.02);
      box(t1 - f, t1, y0, y1, 'frame', -0.01, WALL + 0.02);
      box(t0 + f, t1 - f, y0 + f, y1 - f, 'glass', WALL / 2 - 0.006, 0.012);
      break;
    case 'door':
    case 'opening':
    case 'sliding':
    case 'barn': {
      // frame round the opening
      box(t0 - f, t0, 0, y1, 'frame', -0.01, WALL + 0.02);
      box(t1, t1 + f, 0, y1, 'frame', -0.01, WALL + 0.02);
      box(t0 - f, t1 + f, y1, y1 + f, 'frame', -0.01, WALL + 0.02);
      if (it.kind === 'door') box(t0 + 0.005, t1 - 0.005, 0.01, y1 - 0.005, 'door', WALL / 2 - 0.02, 0.04);
      if (it.kind === 'sliding') {
        const mid = (t0 + t1) / 2;
        for (const [a, b, off] of [[t0, mid + 0.03, 0.02], [mid - 0.03, t1, 0.06]] as const) {
          box(a, b, 0, 0.06, 'frame', off, 0.03);
          box(a, b, y1 - 0.06, y1, 'frame', off, 0.03);
          box(a, a + 0.05, 0, y1, 'frame', off, 0.03);
          box(b - 0.05, b, 0, y1, 'frame', off, 0.03);
          box(a + 0.05, b - 0.05, 0.06, y1 - 0.06, 'glass', off + 0.01, 0.01);
        }
      }
      if (it.kind === 'barn') {
        // the leaf hangs on the room side of the wall, slid half open, under its rail
        box(t0 + it.width * 0.45, t1 + it.width * 0.45 + 0.05, 0.02, y1 + 0.04, 'door', -0.05, 0.035);
        box(t0 - 0.05, t1 + it.width + 0.05, y1 + 0.06, y1 + 0.1, 'rail', -0.04, 0.03);
      }
      break;
    }
    case 'mirror':
      box(t0, t1, y0, y1, 'frame', -0.025, 0.025);
      box(t0 + 0.02, t1 - 0.02, y0 + 0.02, y1 - 0.02, 'mirror', -0.03, 0.01);
      break;
    case 'railing': {
      const h = it.height, posts = Math.max(1, Math.ceil(it.width / 1.2));
      for (let k = 0; k <= posts; k++) {
        const t = t0 + ((t1 - t0) * k) / posts;
        box(Math.max(t0, t - 0.02), Math.min(t1, t + 0.02), 0, h, 'rail', WALL / 2 - 0.02, 0.04);
      }
      box(t0, t1, h - 0.04, h, 'rail', WALL / 2 - 0.03, 0.06);
      box(t0, t1, 0.08, 0.11, 'rail', WALL / 2 - 0.015, 0.03);
      box(t0 + 0.02, t1 - 0.02, 0.11, h - 0.04, 'glass', WALL / 2 - 0.005, 0.01);
      break;
    }
  }
}

/** A flight's footprint, world x/z, counter-clockwise like a hole needs. */
function stairFootprint(st: Stair): Pt[] {
  const ux = Math.cos(st.angle), uz = Math.sin(st.angle), l = st.length / 2 + 0.05, w = st.width / 2 + 0.05;
  const c: Pt[] = [[-l, -w], [l, -w], [l, w], [-l, w]].map(([a, b]) => [st.at[0] + ux * a - uz * b, st.at[1] + uz * a + ux * b]);
  return signedArea(c) > 0 ? c : c.reverse();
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
 * A straight flight. Solid: each step a block down to the floor. Open: treads on two sloping
 * stringers with nothing between the steps. Floating: thick treads alone, out of the wall.
 * Railings (glass or a handrail on posts) go on each side that isn't against a wall.
 */
function stairs(st: Stair, yL: number, out: Solid[], wall: 'left' | 'right' | 'none') {
  const n = Math.max(2, Math.round(st.rise / 0.18)), r = st.rise / n, run = st.length / n;
  const ux = Math.cos(st.angle), uz = Math.sin(st.angle), rx = -uz, rz = ux, ry = -st.angle;
  const style = st.style ?? 'solid', m = FINISH[st.finish ?? 'wood'];
  const at = (along: number, across: number, y: number): [number, number, number] => [st.at[0] + ux * along + rx * across, y, st.at[1] + uz * along + rz * across];
  const L = st.length, slope = Math.hypot(L - run, st.rise - r), pitch = Math.atan2(st.rise - r, L - run);
  for (let k = 0; k < n; k++) {
    const along = -L / 2 + (k + 0.5) * run, top = yL + (k + 1) * r;
    if (style === 'solid') out.push({ c: at(along, 0, yL + ((k + 1) * r) / 2), s: [run, (k + 1) * r, st.width], ry, m });
    else {
      const t = style === 'floating' ? 0.07 : 0.045;
      out.push({ c: at(along, 0, top - t / 2), s: [run + 0.03, t, style === 'open' ? st.width - 0.1 : st.width], ry, m });
    }
  }
  if (style === 'open') {
    // stringers run under the tread ends, from the first tread to the last
    for (const side of [-1, 1])
      out.push({ c: at(0, side * (st.width / 2 - 0.025), yL + (st.rise + r) / 2 - 0.12), s: [slope + 0.2, 0.25, 0.05], ry, rz: pitch, m: m === 'stair' ? 'stair' : 'rail' });
  }
  const railing = st.railing ?? (style === 'solid' ? 'rail' : 'glass');
  if (railing === 'none') return;
  for (const side of [-1, 1]) {
    if ((side === 1 && wall === 'right') || (side === -1 && wall === 'left')) continue;
    const off = side * (st.width / 2 - 0.02), mid = yL + (st.rise + r) / 2;
    if (railing === 'glass') out.push({ c: at(0, off, mid + 0.45), s: [slope + run, 0.9, 0.012], ry, rz: pitch, m: 'glass' });
    else for (let k = 0; k < n; k += 3) out.push({ c: at(-L / 2 + (k + 0.5) * run, off, yL + (k + 1) * r + 0.45), s: [0.03, 0.9, 0.03], ry, m: 'rail' });
    out.push({ c: at(0, off, mid + 0.92), s: [slope + run, 0.04, 0.04], ry, rz: pitch, m: 'rail' });
  }
}
