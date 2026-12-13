import { perimeter, rot, signedArea, type Floorplan, type PlanLevel, type PlanRoom, type Pt } from './floorplan';

/**
 * Editing a floor plan by hand. Every operation is pure: it returns a new plan and leaves the old
 * one untouched, so undo is just keeping the old plan.
 *
 * A loop is a room's outline (`loop: -1`) or one of its holes (`loop: 0, 1…`). Edge i runs from
 * point i to point i+1, and has height `heights[i]`.
 */
export interface LoopRef { level: number; room: number; loop: number }

export const MIN_EDGE = 0.05;

export function loopOf(plan: Floorplan, r: LoopRef): { pts: Pt[]; heights: number[] } | undefined {
  const room = plan.levels[r.level]?.rooms[r.room];
  if (!room) return undefined;
  if (r.loop < 0) return { pts: room.outline, heights: room.heights };
  const pts = room.holes[r.loop];
  return pts ? { pts, heights: room.holeHeights[r.loop] } : undefined;
}

/** Area and perimeter worked out again from the shape. */
export function measured(room: PlanRoom): PlanRoom {
  const area = Math.abs(signedArea(room.outline)) - room.holes.reduce((t, h) => t + Math.abs(signedArea(h)), 0);
  return { ...room, area, perimeter: perimeter(room.outline) };
}

function withRooms(plan: Floorplan, level: number, rooms: PlanRoom[]): Floorplan {
  return { ...plan, levels: plan.levels.map((l, i) => (i === level ? { ...l, rooms } : l)) };
}

function withLoop(plan: Floorplan, r: LoopRef, pts: Pt[], heights: number[]): Floorplan {
  const rooms = plan.levels[r.level].rooms.map((room, i) => {
    if (i !== r.room) return room;
    if (r.loop < 0) return measured({ ...room, outline: pts, heights });
    return measured({
      ...room,
      holes: room.holes.map((h, k) => (k === r.loop ? pts : h)),
      holeHeights: room.holeHeights.map((h, k) => (k === r.loop ? heights : h)),
    });
  });
  return withRooms(plan, r.level, rooms);
}

const sub = (a: Pt, b: Pt): Pt => [a[0] - b[0], a[1] - b[1]];
const len = (v: Pt) => Math.hypot(v[0], v[1]);

/** Where the line through p along u meets the line through q along v; undefined if they're (nearly) parallel. */
function meet(p: Pt, u: Pt, q: Pt, v: Pt): Pt | undefined {
  const d = u[0] * v[1] - u[1] * v[0];
  if (Math.abs(d) < 1e-6 * len(u) * len(v)) return undefined;
  const t = ((q[0] - p[0]) * v[1] - (q[1] - p[1]) * v[0]) / d;
  return [p[0] + t * u[0], p[1] + t * u[1]];
}

/** Length of edge i, metres. */
export function edgeLength(pts: Pt[], i: number): number {
  return len(sub(pts[(i + 1) % pts.length], pts[i]));
}

/** Put one corner somewhere else. */
export function moveVertex(plan: Floorplan, r: LoopRef, i: number, p: Pt): Floorplan {
  const l = loopOf(plan, r);
  if (!l) return plan;
  return withLoop(plan, r, l.pts.map((q, k) => (k === i ? p : q)), l.heights);
}

/**
 * Slide a wall sideways by `by` metres along its normal (positive = to the left of its direction,
 * which is into the room for an outline). Its ends slide along the neighbouring walls, so they
 * stay attached and keep their direction.
 */
export function moveEdge(plan: Floorplan, r: LoopRef, i: number, by: number): Floorplan {
  const l = loopOf(plan, r);
  if (!l) return plan;
  const n = l.pts.length, ia = i, ib = (i + 1) % n;
  const a = l.pts[ia], b = l.pts[ib], u = sub(b, a), L = len(u);
  if (L < 1e-9) return plan;
  const off: Pt = [(-u[1] / L) * by, (u[0] / L) * by];
  const a2: Pt = [a[0] + off[0], a[1] + off[1]], b2: Pt = [b[0] + off[0], b[1] + off[1]];
  const prev = l.pts[(ia - 1 + n) % n], next = l.pts[(ib + 1) % n];
  const na = meet(a2, u, prev, sub(a, prev)) ?? a2;
  const nb = meet(b2, u, next, sub(next, b)) ?? b2;
  return withLoop(plan, r, l.pts.map((q, k) => (k === ia ? na : k === ib ? nb : q)), l.heights);
}

/**
 * Make wall i exactly `length` long. Its start stays put; its end moves along the wall, and the
 * next wall slides with it (keeping its direction), so the rest of the room keeps its shape.
 */
export function setEdgeLength(plan: Floorplan, r: LoopRef, i: number, length: number): Floorplan {
  const l = loopOf(plan, r);
  if (!l || !(length >= MIN_EDGE)) return plan;
  const n = l.pts.length, a = l.pts[i], b = l.pts[(i + 1) % n], c = l.pts[(i + 2) % n];
  const u = sub(b, a), L = len(u);
  if (L < 1e-9) return plan;
  const b2: Pt = [a[0] + (u[0] / L) * length, a[1] + (u[1] / L) * length];
  const v = sub(c, b), V = len(v);
  // the next wall moves sideways by however far the corner moved across it
  if (V > 1e-9 && Math.abs((u[0] * v[1] - u[1] * v[0]) / (L * V)) > 0.05) {
    const nrm: Pt = [-v[1] / V, v[0] / V];
    const by = (b2[0] - b[0]) * nrm[0] + (b2[1] - b[1]) * nrm[1];
    const moved = moveEdge(plan, r, (i + 1) % n, by);
    // moveEdge slides b along wall i (and c along wall i+2); put b exactly where asked
    return moveVertex(moved, r, (i + 1) % n, b2);
  }
  return moveVertex(plan, r, (i + 1) % n, b2);
}

/** Split wall i in two by adding a corner (at its middle unless a point is given). */
export function insertVertex(plan: Floorplan, r: LoopRef, i: number, p?: Pt): Floorplan {
  const l = loopOf(plan, r);
  if (!l) return plan;
  const a = l.pts[i], b = l.pts[(i + 1) % l.pts.length];
  const q: Pt = p ?? [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const pts = [...l.pts.slice(0, i + 1), q, ...l.pts.slice(i + 1)];
  const heights = [...l.heights.slice(0, i + 1), l.heights[i], ...l.heights.slice(i + 1)];
  return withLoop(plan, r, pts, heights);
}

/** Remove a corner; the two walls it joined become one (as tall as the taller). Keeps at least a triangle. */
export function deleteVertex(plan: Floorplan, r: LoopRef, i: number): Floorplan {
  const l = loopOf(plan, r);
  if (!l || l.pts.length <= 3) return plan;
  const n = l.pts.length, before = (i - 1 + n) % n;
  const pts = l.pts.filter((_, k) => k !== i);
  const heights = l.heights.map((h, k) => (k === before ? Math.max(h, l.heights[i]) : h)).filter((_, k) => k !== i);
  return withLoop(plan, r, pts, heights);
}

/** Set one wall's height (metres above the level's floor). 0 makes it an opening with no wall. */
export function setEdgeHeight(plan: Floorplan, r: LoopRef, i: number, h: number): Floorplan {
  const l = loopOf(plan, r);
  if (!l || !(h >= 0)) return plan;
  return withLoop(plan, r, l.pts, l.heights.map((v, k) => (k === i ? h : v)));
}

export function deleteRoom(plan: Floorplan, level: number, room: number): Floorplan {
  return withRooms(plan, level, plan.levels[level].rooms.filter((_, i) => i !== room));
}

export function deleteHole(plan: Floorplan, r: LoopRef): Floorplan {
  if (r.loop < 0) return deleteRoom(plan, r.level, r.room);
  const rooms = plan.levels[r.level].rooms.map((room, i) =>
    i !== r.room ? room : measured({ ...room, holes: room.holes.filter((_, k) => k !== r.loop), holeHeights: room.holeHeights.filter((_, k) => k !== r.loop) }),
  );
  return withRooms(plan, r.level, rooms);
}

/** Points of a rectangle centred on `c` (world), lined up with the plan's walls, counter-clockwise. */
export function rectangle(plan: Floorplan, c: Pt, w: number, d: number): Pt[] {
  const [tx, tz] = rot(c[0], c[1], -plan.angle);
  const corners: Pt[] = [[tx - w / 2, tz - d / 2], [tx + w / 2, tz - d / 2], [tx + w / 2, tz + d / 2], [tx - w / 2, tz + d / 2]];
  return corners.map(([x, z]) => rot(x, z, plan.angle));
}

/** Add a rectangular room (say, part of the flat the scans missed) to a level. */
export function addRoom(plan: Floorplan, level: number, c: Pt, w = 3, d = 3): Floorplan {
  const lvl = plan.levels[level];
  if (!lvl) return plan;
  const outline = rectangle(plan, c, w, d);
  const room = measured({ outline, holes: [], heights: outline.map(() => lvl.height), holeHeights: [], area: 0, perimeter: 0 });
  return withRooms(plan, level, [...lvl.rooms, room]);
}

/** Add a column or interior wall (a hole) to a room. */
export function addHole(plan: Floorplan, level: number, room: number, c: Pt, w = 0.4, d = 0.4): Floorplan {
  const lvl = plan.levels[level], rm = lvl?.rooms[room];
  if (!rm) return plan;
  const pts = rectangle(plan, c, w, d).reverse(); // holes run clockwise
  const rooms = lvl.rooms.map((x, i) => (i === room ? measured({ ...x, holes: [...x.holes, pts], holeHeights: [...x.holeHeights, pts.map(() => lvl.height)] }) : x));
  return withRooms(plan, level, rooms);
}

/** Add a floor level the scans didn't find (or haven't covered yet), sorted by height. */
export function addLevel(plan: Floorplan, y: number, height = 2.5): Floorplan {
  const levels: PlanLevel[] = [...plan.levels, { y, height, rooms: [] }].sort((a, b) => a.y - b.y);
  return { ...plan, levels };
}

export function deleteLevel(plan: Floorplan, level: number): Floorplan {
  return { ...plan, levels: plan.levels.filter((_, i) => i !== level) };
}

/** Change a level's floor height (everything on it moves up or down with it). */
export function setLevelY(plan: Floorplan, level: number, y: number): Floorplan {
  const levels = plan.levels.map((l, i) => (i === level ? { ...l, y } : l)).sort((a, b) => a.y - b.y);
  return { ...plan, levels };
}

/** Is world point p inside a room's floor (inside its outline, outside its holes)? */
export function inRoom(room: PlanRoom, p: Pt): boolean {
  const inLoop = (l: Pt[]) => {
    let c = false;
    for (let i = 0, j = l.length - 1; i < l.length; j = i++) {
      const [xi, zi] = l[i], [xj, zj] = l[j];
      if (zi > p[1] !== zj > p[1] && p[0] < ((xj - xi) * (p[1] - zi)) / (zj - zi) + xi) c = !c;
    }
    return c;
  };
  return inLoop(room.outline) && !room.holes.some(inLoop);
}

/**
 * Snap a dragged corner: in the plan's turned frame, line it up with the corners next to it
 * (so walls come out straight) when within `tol` metres, else round to `grid`.
 */
export function snapCorner(plan: Floorplan, p: Pt, neighbours: Pt[], tol = 0.08, grid = 0.01): Pt {
  const [x, z] = rot(p[0], p[1], -plan.angle);
  const ts = neighbours.map(([a, b]) => rot(a, b, -plan.angle));
  let sx = Math.round(x / grid) * grid, sz = Math.round(z / grid) * grid, bx = tol, bz = tol;
  for (const [a, b] of ts) {
    if (Math.abs(a - x) < bx) { bx = Math.abs(a - x); sx = a; }
    if (Math.abs(b - z) < bz) { bz = Math.abs(b - z); sz = b; }
  }
  return rot(sx, sz, plan.angle);
}
