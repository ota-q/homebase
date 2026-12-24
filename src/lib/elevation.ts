import { rot, type Floorplan, type Pt, type Side } from './floorplan';
import { fabricColor, furnitureParts, type Furniture } from './furniture';
import { FINISHES } from './finishes';
import { stackItems, type WallItem } from './openings';
import { inRoom } from './planEdit';

/**
 * Side elevations, drawn flat: x runs across the view, y is height (m). The whole home from
 * outside, or one room from inside with its furniture standing in front of the wall.
 */
export interface ElevShape {
  kind: 'wall' | 'item' | 'part' | 'line';
  /** x across, y up, metres */
  pts: Pt[];
  fill?: string;
  /** what it is (wall item kind, furniture name) */
  what?: string;
  ellipse?: boolean;
  /** rounded corners, m */
  round?: number;
}

export interface Elevation { shapes: ElevShape[]; x0: number; x1: number; y0: number; y1: number; empty: boolean }

/** Outward direction of each side, in the plan's turned frame (screen y = z, so "top" is −z). */
const OUT: Record<Side, Pt> = { top: [0, -1], right: [1, 0], bottom: [0, 1], left: [-1, 0] };

const ITEM_FILL: Partial<Record<WallItem['kind'], string>> = { window: '#9fb8cc', sliding: '#9fb8cc', mirror: '#d5dde6', door: '#b9b3aa', barn: '#a68f74', opening: '#1b1d21' };

function tint(hex: string, tone: number): string {
  const n = parseInt(hex.replace('#', '').padEnd(6, '0').slice(0, 6), 16);
  const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => Math.round(tone < 1 ? v * tone : v + (255 - v) * Math.min(1, tone - 1)));
  return `#${c.map((v) => Math.max(0, Math.min(255, v)).toString(16).padStart(2, '0')).join('')}`;
}

/**
 * The elevation of `side`: with `room` ≥ 0, that room on `level` seen from inside, looking at its wall on that side;
 * otherwise every floor from outside, looking at that side of the home.
 */
export function elevation(plan: Floorplan & { furniture?: Furniture[] }, side: Side, level = 0, room = -1): Elevation {
  const n = OUT[side], inside = room >= 0;
  // looking along f; x grows to the viewer's right
  const f: Pt = inside ? n : [-n[0], -n[1]], r: Pt = [-f[1], f[0]];
  const T = (p: Pt) => rot(p[0], p[1], -plan.angle);
  const across = (p: Pt) => { const q = T(p); return q[0] * r[0] + q[1] * r[1]; };
  const depth = (p: Pt) => { const q = T(p); return q[0] * f[0] + q[1] * f[1]; }; // farther is larger
  const drawn: { d: number; shapes: ElevShape[] }[] = [];
  const style = plan.style ?? {};
  const levels = inside ? [level] : plan.levels.map((_, i) => i);
  let xs: number[] = [], ys: number[] = [];

  for (const li of levels) {
    const lvl = plan.levels[li];
    if (!lvl) continue;
    lvl.rooms.forEach((rm, ri) => {
      if (inside && ri !== room) return;
      const hs = rm.heights, items = stackItems(rm.items ?? [], (it) => (it.loop < 0 ? hs[it.edge] : rm.holeHeights[it.loop]?.[it.edge]) ?? lvl.height);
      const loop = rm.outline;
      loop.forEach((a, i) => {
        const b = loop[(i + 1) % loop.length], h = hs[i] ?? lvl.height;
        if (h < 0.05) return;
        const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (L < 0.02) return;
        // the wall's outward side, by looking just past it
        const u: Pt = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], m: Pt = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
        let o: Pt = [u[1], -u[0]];
        if (inRoom(rm, [m[0] + o[0] * 0.05, m[1] + o[1] * 0.05])) o = [-o[0], -o[1]];
        // facing this side? (in the turned frame, where the sides are)
        const on = T(o);
        if (on[0] * n[0] + on[1] * n[1] < 0.5) return;
        const xa = across(a), xb = across(b), y0 = lvl.y;
        if (Math.abs(xb - xa) < 0.01) return;
        const wall: ElevShape = { kind: 'wall', pts: [[xa, y0], [xb, y0], [xb, y0 + h], [xa, y0 + h]], fill: rm.wallPaint?.[`-1:${i}`] ?? rm.paint ?? style.wall ?? '#e9e9ea', what: h < 1.3 ? 'low wall' : 'wall' };
        const shapes = [wall];
        for (const it of items.filter((x) => x.loop < 0 && x.edge === i)) {
          const p0: Pt = [a[0] + u[0] * (it.d - it.width / 2), a[1] + u[1] * (it.d - it.width / 2)], p1: Pt = [a[0] + u[0] * (it.d + it.width / 2), a[1] + u[1] * (it.d + it.width / 2)];
          const x0 = across(p0), x1 = across(p1), lo = it.kind === 'railing' ? h : it.sill, hi = it.kind === 'railing' ? h + it.height : it.sill + it.height;
          const fill = it.kind === 'railing' ? (it.rail === 'bars' ? style.rail ?? '#2c2f34' : '#9fb8cc') : it.kind === 'door' || it.kind === 'barn' ? it.color ?? style.door ?? ITEM_FILL[it.kind] : ITEM_FILL[it.kind];
          shapes.push({ kind: 'item', what: it.kind, pts: [[x0, y0 + lo], [x1, y0 + lo], [x1, y0 + hi], [x0, y0 + hi]], fill });
        }
        drawn.push({ d: depth(m), shapes });
        xs.push(xa, xb);
        ys.push(y0, y0 + h);
      });
    });
  }

  // furniture in the room, in front of its walls
  if (inside) {
    const rm = plan.levels[level]?.rooms[room], y = plan.levels[level]?.y ?? 0;
    for (const fu of (plan.furniture ?? []).filter((x) => x.level === level && rm && inRoom(rm, x.at))) {
      drawn.push({ d: depth(fu.at) - 1e3, shapes: pieceShapes(fu, y, across, depth) });
    }
  }

  drawn.sort((p, q) => q.d - p.d);
  const shapes = drawn.flatMap((x) => x.shapes);
  for (const s of shapes) for (const [x, yy] of s.pts) { xs.push(x); ys.push(yy); }
  if (!xs.length) { xs = [0, 4]; ys = [0, 2.6]; }
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  shapes.unshift({ kind: 'line', pts: [[x0 - 0.5, y0], [x1 + 0.5, y0]] });
  return { shapes, x0, x1, y0, y1, empty: !drawn.length };
}

/** A piece as flat shapes: each part's outline seen from the side, far parts first. */
function pieceShapes(f: Furniture, y: number, across: (p: Pt) => number, depth: (p: Pt) => number): ElevShape[] {
  const c = Math.cos(f.angle), s = Math.sin(f.angle), lift = y + (f.lift ?? 0);
  const world = (x: number, z: number): Pt => [f.at[0] + c * x + s * z, f.at[1] - s * x + c * z];
  const parts = furnitureParts(f), hard = parts.some((p) => !p.soft && !p.pot), takes = parts.map((p) => !p.pot && (hard ? !p.soft : true));
  return parts
    .map((p, i) => {
      // half sizes in the piece's frame; a cylinder turned about x lies on its side
      let [hx, hy, hz] = p.kind === 'box' || p.kind === 'plate' ? [p.s[0] / 2, p.s[1] / 2, p.s[2] / 2] : p.kind === 'ball' ? p.s : p.kind === 'lathe' ? [p.s[0], p.s[1] / 2, p.s[2]]
        : p.kind === 'torus' ? [p.s[0] + p.s[1], p.s[0] + p.s[1], p.s[1]] : p.rx ? [p.s[0], p.s[0], p.s[1] / 2] : [p.s[0], p.s[1] / 2, p.s[0]];
      // a turned part (a leaf): the extent of its turned box
      if (p.rot) [hx, hy, hz] = turnedExtent(p.rot, p.kind === 'cyl' ? [p.s[0], p.s[1] / 2, p.s[0]] : [hx, hy, hz]);
      const corners = [[-hx, -hz], [hx, -hz], [hx, hz], [-hx, hz]].map(([x, z]) => world(p.c[0] + x, p.c[2] + z));
      const ax = corners.map(across), xa = Math.min(...ax), xb = Math.max(...ax), ya = lift + p.c[1] - hy, yb = lift + p.c[1] + hy;
      const ownTop = !!p.worktop && !!f.top;
      const fin = ownTop ? (f.top!.finish ? FINISHES[f.top!.finish] : undefined) : f.finish && takes[i] ? FINISHES[f.finish] : undefined;
      const fill = p.glass ? (p.glass === 'frosted' ? '#e3e9ec' : '#cfe0e8') : p.fabric ? tint(fabricColor(f, p.fabric), p.tone) : p.pot && f.pot ? tint(f.pot, p.tone) : p.color ? tint(p.color, p.tone) : fin ? tint(fin.base, Math.max(0.75, p.tone)) : tint(ownTop ? f.top!.color ?? f.color : f.color, p.tone);
      const sh: ElevShape = { kind: 'part', what: f.name, fill, pts: [[xa, ya], [xb, ya], [xb, yb], [xa, yb]], ellipse: p.kind === 'ball' || (p.kind === 'lathe' && (p.sq ?? 2) <= 2 && !!p.rot), ...(p.round ? { round: p.round } : {}) };
      return { d: depth(world(p.c[0], p.c[2])), sh };
    })
    .sort((p, q) => q.d - p.d)
    .map((x) => x.sh);
}

/** Half sizes, along x, y and z, of a box with half sizes `h` turned by three's Euler angles (x, y, z order). */
function turnedExtent([a, b, c]: [number, number, number], h: [number, number, number]): [number, number, number] {
  const ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), cc = Math.cos(c), sc = Math.sin(c);
  // R = Rx(a) · Ry(b) · Rz(c)
  const R = [
    [cb * cc, -cb * sc, sb],
    [ca * sc + sa * sb * cc, ca * cc - sa * sb * sc, -sa * cb],
    [sa * sc - ca * sb * cc, sa * cc + ca * sb * sc, ca * cb],
  ];
  return R.map((row) => Math.abs(row[0]) * h[0] + Math.abs(row[1]) * h[1] + Math.abs(row[2]) * h[2]) as [number, number, number];
}
