import type { FloorFinish } from './floors';
import { perimeter, rot, signedArea, type Floorplan, type PlanLevel, type PlanRoom, type Pt, type WallLook } from './floorplan';
import { stairShape } from './stairs';
import { ITEM_DEFAULTS, isDoorway, stackItems, windowSpot, type Stair, type WallItem, type WallItemKind } from './openings';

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
  const split = len(sub(q, a));
  const next = remapPaint(withLoop(plan, r, pts, heights), r, (e) => (e < i ? [e] : e > i ? [e + 1] : [i, i + 1]));
  return remapItems(next, r, (it) =>
    it.edge < i ? it : it.edge > i ? { ...it, edge: it.edge + 1 } : it.d < split ? it : { ...it, edge: i + 1, d: it.d - split });
}

/** Re-key one loop's single-wall paints after its corners change (edges mapped to undefined lose theirs). */
function remapPaint(plan: Floorplan, r: LoopRef, f: (edge: number) => number[]): Floorplan {
  const room = plan.levels[r.level]?.rooms[r.room];
  if (!room?.wallPaint && !room?.wallLook && !room?.wallLock) return plan;
  const remap = <T,>(src: Record<string, T> | undefined) => {
    if (!src) return undefined;
    const out: Record<string, T> = {};
    for (const [k, c] of Object.entries(src)) {
      const [loop, edge] = k.split(':').map(Number);
      if (loop !== r.loop) { out[k] = c; continue; }
      for (const e of f(edge)) out[`${loop}:${e}`] ??= c;
    }
    return out;
  };
  const wallPaint = remap(room.wallPaint), wallLook = remap(room.wallLook), wallLock = remap(room.wallLock);
  return withRooms(plan, r.level, plan.levels[r.level].rooms.map((x, i) => (i === r.room ? { ...x, ...(wallPaint ? { wallPaint } : {}), ...(wallLook ? { wallLook } : {}), ...(wallLock ? { wallLock } : {}) } : x)));
}

/** Lock one wall of a room in place (edge `edge` of loop `loop`, -1 the outline), or unlock it. */
export function lockWall(plan: Floorplan, level: number, room: number, loop: number, edge: number, on: boolean): Floorplan {
  return withRooms(plan, level, plan.levels[level].rooms.map((x, i) => {
    if (i !== room) return x;
    const wallLock = { ...(x.wallLock ?? {}) };
    if (on) wallLock[`${loop}:${edge}`] = true;
    else delete wallLock[`${loop}:${edge}`];
    return { ...x, wallLock: Object.keys(wallLock).length ? wallLock : undefined };
  }));
}

/** Whether a wall is locked in place. */
export function wallLocked(plan: Floorplan, r: LoopRef, edge: number): boolean {
  return !!plan.levels[r.level]?.rooms[r.room]?.wallLock?.[`${r.loop}:${edge}`];
}

/** Whether a corner is held by a locked wall on either side of it. */
export function cornerLocked(plan: Floorplan, r: LoopRef, i: number): boolean {
  const n = loopOf(plan, r)?.pts.length ?? 0;
  return n > 0 && (wallLocked(plan, r, i) || wallLocked(plan, r, (i - 1 + n) % n));
}

/** Whether a room is held in place: one of its walls, or a door or window in it, is locked. */
export function roomLocked(plan: Floorplan, level: number, room: number): boolean {
  const r = plan.levels[level]?.rooms[room];
  return !!r && (Object.keys(r.wallLock ?? {}).length > 0 || !!r.items?.some((it) => it.locked));
}

/**
 * Face walls with concrete, tile, wallpaper or wood (or back to paint): one wall of a room (edge of loop), or,
 * with edge undefined, all the room's walls (single walls set before follow the room again).
 */
export function setWallLook(plan: Floorplan, level: number, room: number, loop: number, edge: number | undefined, look: WallLook | undefined): Floorplan {
  return withRooms(plan, level, plan.levels[level].rooms.map((x, i) => {
    if (i !== room) return x;
    if (edge === undefined) return { ...x, look: look && look.kind !== 'paint' ? look : undefined, wallLook: undefined };
    const wallLook = { ...(x.wallLook ?? {}) };
    if (look) wallLook[`${loop}:${edge}`] = look;
    else delete wallLook[`${loop}:${edge}`];
    return { ...x, wallLook };
  }));
}

/** Paint one wall of a room (edge `edge` of loop `loop`, -1 the outline), or clear it with undefined. */
export function paintWall(plan: Floorplan, level: number, room: number, loop: number, edge: number, color: string | undefined): Floorplan {
  return withRooms(plan, level, plan.levels[level].rooms.map((x, i) => {
    if (i !== room) return x;
    const wallPaint = { ...(x.wallPaint ?? {}) };
    if (color) wallPaint[`${loop}:${edge}`] = color;
    else delete wallPaint[`${loop}:${edge}`];
    return { ...x, wallPaint };
  }));
}

/** Rewrite the wall items of one loop (dropping those mapped to undefined). */
function remapItems(plan: Floorplan, r: LoopRef, f: (it: WallItem) => WallItem | undefined): Floorplan {
  const room = plan.levels[r.level]?.rooms[r.room];
  if (!room?.items?.length) return plan;
  const items = room.items.flatMap((it) => (it.loop === r.loop ? (f(it) ?? []) : [it]));
  return withRooms(plan, r.level, plan.levels[r.level].rooms.map((x, k) => (k === r.room ? { ...x, items } : x)));
}

/** Remove a corner; the two walls it joined become one (as tall as the taller). Keeps at least a triangle. */
export function deleteVertex(plan: Floorplan, r: LoopRef, i: number): Floorplan {
  const l = loopOf(plan, r);
  if (!l || l.pts.length <= 3) return plan;
  const n = l.pts.length, before = (i - 1 + n) % n;
  const pts = l.pts.filter((_, k) => k !== i);
  const heights = l.heights.map((h, k) => (k === before ? Math.max(h, l.heights[i]) : h)).filter((_, k) => k !== i);
  // items on the two joined walls move onto the new one, where they were
  const A = l.pts[before], B = l.pts[(i + 1) % n], u = sub(B, A), U = len(u) || 1;
  const merged = before > i ? before - 1 : before;
  const next = remapPaint(withLoop(plan, r, pts, heights), r, (e) => (e === before || e === i ? [merged] : [e > i ? e - 1 : e]));
  return remapItems(next, r, (it) => {
    if (it.edge !== before && it.edge !== i) return { ...it, edge: it.edge > i ? it.edge - 1 : it.edge };
    const p = itemCentre(l.pts, it);
    return { ...it, edge: merged, d: ((p[0] - A[0]) * u[0] + (p[1] - A[1]) * u[1]) / U };
  });
}

/** Centre of a wall item, world x/z. */
export function itemCentre(pts: Pt[], it: { edge: number; d: number }): Pt {
  const a = pts[it.edge], b = pts[(it.edge + 1) % pts.length], L = len(sub(b, a)) || 1;
  return [a[0] + ((b[0] - a[0]) * it.d) / L, a[1] + ((b[1] - a[1]) * it.d) / L];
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

/**
 * Move a whole room by `by` (world x/z): its walls, columns and tags, the stairs standing in it,
 * its floor zones, and (on a plan with furniture) the pieces in it. A plain move: no clamping.
 */
const mid = (o: Pt[]): Pt => [o.reduce((a, p) => a + p[0], 0) / o.length, o.reduce((a, p) => a + p[1], 0) / o.length];

export function moveRoom<P extends Floorplan & { furniture?: { level: number; at: Pt }[] }>(plan: P, level: number, room: number, by: Pt): P {
  const r = plan.levels[level]?.rooms[room];
  if (!r || (!by[0] && !by[1])) return plan;
  const mv = (p: Pt): Pt => [Math.round((p[0] + by[0]) * 1000) / 1000, Math.round((p[1] + by[1]) * 1000) / 1000];
  const levels = plan.levels.map((l, i) => (i !== level ? l : {
    ...l,
    rooms: l.rooms.map((x, k) => (k !== room ? x : { ...x, outline: x.outline.map(mv), holes: x.holes.map((h) => h.map(mv)) })),
    stairs: l.stairs?.map((st) => (inRoom(r, st.at) ? { ...st, at: mv(st.at) } : st)),
    // floor zones whose middle is in the room go with it
    zones: l.zones?.map((z) => (inRoom(r, mid(z.outline)) ? { ...z, outline: z.outline.map(mv) } : z)),
  }));
  const furniture = plan.furniture?.map((f) => (f.level === level && inRoom(r, f.at) ? { ...f, at: mv(f.at) } : f));
  return { ...plan, levels, ...(furniture ? { furniture } : {}) };
}

export function deleteHole(plan: Floorplan, r: LoopRef): Floorplan {
  if (r.loop < 0) return deleteRoom(plan, r.level, r.room);
  const rooms = plan.levels[r.level].rooms.map((room, i) =>
    i !== r.room ? room : measured({
      ...room,
      holes: room.holes.filter((_, k) => k !== r.loop),
      holeHeights: room.holeHeights.filter((_, k) => k !== r.loop),
      items: room.items?.filter((it) => it.loop !== r.loop).map((it) => (it.loop > r.loop ? { ...it, loop: it.loop - 1 } : it)),
    }),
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

// ---- doors, windows, mirrors, railings

let seq = 0;
export const newItemId = () => `i${Date.now().toString(36)}${(seq++).toString(36)}`;

/** Item sizes to use when adding one: the built-in ones, or the user's saved defaults. */
export type ItemSizes = Partial<Record<WallItemKind, { width: number; height: number; sill: number }>>;

/** Keep an item on its wall: centre at least half its width from either end. */
function clampOnWall(it: WallItem, L: number): WallItem {
  const width = Math.min(it.width, L);
  return { ...it, width, d: Math.max(width / 2, Math.min(L - width / 2, it.d)) };
}

function withItems(plan: Floorplan, level: number, room: number, f: (items: WallItem[], room: PlanRoom) => WallItem[]): Floorplan {
  const H = plan.levels[level].height;
  return withRooms(plan, level, plan.levels[level].rooms.map((x, k) => {
    if (k !== room) return x;
    // a window put on (or moved onto) a door goes above it
    const wallH = (it: WallItem) => (it.loop < 0 ? x.heights[it.edge] : x.holeHeights[it.loop]?.[it.edge]) ?? H;
    return { ...x, items: stackItems(f(x.items ?? [], x), wallH) };
  }));
}

/** Put a door, window… on a wall, centred `d` metres along it. */
export function addItem(plan: Floorplan, r: LoopRef, edge: number, d: number, kind: WallItemKind, sizes: ItemSizes = {}): { plan: Floorplan; id: string } {
  const l = loopOf(plan, r);
  if (!l) return { plan, id: '' };
  const L = edgeLength(l.pts, edge), def = sizes[kind] ?? ITEM_DEFAULTS[kind];
  const railing = kind === 'railing';
  let it = clampOnWall({ id: newItemId(), kind, loop: r.loop, edge, d: railing ? L / 2 : d, width: railing ? L : def.width, height: def.height, sill: def.sill }, L);
  // a window tapped onto a door: a window above the door, as wide as it
  if (kind === 'window') {
    const door = (plan.levels[r.level].rooms[r.room].items ?? []).find((o) => isDoorway(o.kind) && o.loop === r.loop && o.edge === edge && Math.abs(o.d - d) <= o.width / 2 + 0.05);
    if (door) it = { ...it, d: door.d, width: door.width, height: Math.min(def.height, 0.5) };
    // the door has its window already: this one goes on that (below), not in the same place
    const placed = door && placedItems(plan, r.level, r.room).find((o) => o.over === door.id);
    if (placed) it = { ...it, width: def.width, d, own: true };
  }
  // a window (or mirror) tapped onto another: in line with it and as wide, standing on it (or under it, if there's
  // no room above)
  if (kind === 'window' || kind === 'mirror') {
    const items = plan.levels[r.level].rooms[r.room].items ?? [];
    const on = items.find((o) => (o.kind === 'window' || o.kind === 'mirror') && !o.over && o.loop === r.loop && o.edge === edge && Math.abs(o.d - d) <= o.width / 2 + 0.05);
    if (on) {
      const H = l.heights[edge] ?? plan.levels[r.level].height;
      const lined = { ...it, d: on.d, width: on.width };
      const spot = windowSpot(lined, on, items, H);
      if (spot) it = { ...lined, ...spot };
    }
  }
  return { plan: withItems(plan, r.level, r.room, (items) => [...items, it]), id: it.id };
}

/** A room's doors and windows where they're drawn: a window over a door or on another window stands above it, even
 *  in a plan saved before it was moved there. */
export function placedItems(plan: Floorplan, level: number, room: number): WallItem[] {
  const lvl = plan.levels[level], x = lvl?.rooms[room];
  if (!x?.items?.length) return [];
  return stackItems(x.items, (it) => (it.loop < 0 ? x.heights[it.edge] : x.holeHeights[it.loop]?.[it.edge]) ?? lvl.height);
}

export function findItem(plan: Floorplan, level: number, id: string): { room: number; item: WallItem } | undefined {
  const rooms = plan.levels[level]?.rooms ?? [];
  for (let k = 0; k < rooms.length; k++) {
    const item = rooms[k].items?.some((x) => x.id === id) ? placedItems(plan, level, k).find((x) => x.id === id) : undefined;
    if (item) return { room: k, item };
  }
  return undefined;
}

/** Change an item (kind, size, position along its wall). Sizes stay on the wall. */
export function updateItem(plan: Floorplan, level: number, id: string, patch: Partial<Omit<WallItem, 'id' | 'loop' | 'edge'>>): Floorplan {
  const f = findItem(plan, level, id);
  if (!f) return plan;
  const l = loopOf(plan, { level, room: f.room, loop: f.item.loop });
  if (!l) return plan;
  // a window moved or resized by hand is its own: no longer kept in line with a door under it
  const own = f.item.kind === 'window' && ['d', 'width', 'sill', 'height'].some((k) => k in patch && (patch as Record<string, unknown>)[k] !== (f.item as unknown as Record<string, unknown>)[k]);
  return withItems(plan, level, f.room, (items) => items.map((x) => (x.id === id ? clampOnWall({ ...x, ...patch, ...(own ? { own: true } : {}) }, edgeLength(l.pts, x.edge)) : x)));
}

/**
 * Whether an item moved to `d` (and `sill`) is drawn there, rather than put on top of a door or window it would
 * overlap: a drag skips the spots where it isn't.
 */
export function landsWhere(plan: Floorplan, level: number, id: string, d: number, sill?: number): boolean {
  const got = findItem(plan, level, id)?.item;
  return !!got && Math.abs(got.d - d) < 0.011 && (sill === undefined || Math.abs(got.sill - sill) < 0.011);
}

export function deleteItem(plan: Floorplan, level: number, id: string): Floorplan {
  const f = findItem(plan, level, id);
  return f ? withItems(plan, level, f.room, (items) => items.filter((x) => x.id !== id)) : plan;
}

/** The wall nearest a point on a level (within `maxDist`), and where along it the point falls. */
export function nearestWall(plan: Floorplan, level: number, p: Pt, maxDist = 0.4): { ref: LoopRef; edge: number; d: number; dist: number } | undefined {
  let best: { ref: LoopRef; edge: number; d: number; dist: number } | undefined;
  plan.levels[level]?.rooms.forEach((room, ri) =>
    [room.outline, ...room.holes].forEach((loop, li) =>
      loop.forEach((a, e) => {
        const b = loop[(e + 1) % loop.length], u = sub(b, a), L = len(u);
        if (L < 1e-6) return;
        const t = Math.max(0, Math.min(L, ((p[0] - a[0]) * u[0] + (p[1] - a[1]) * u[1]) / L));
        const dist = Math.hypot(p[0] - a[0] - (u[0] * t) / L, p[1] - a[1] - (u[1] * t) / L);
        if (dist <= maxDist && (!best || dist < best.dist)) best = { ref: { level, room: ri, loop: li - 1 }, edge: e, d: t, dist };
      }),
    ),
  );
  return best;
}

// ---- rooms and stairs

export function setRoom(plan: Floorplan, level: number, room: number, patch: { name?: string; kind?: PlanRoom['kind']; floor?: FloorFinish; paint?: string; wallPaint?: PlanRoom['wallPaint'] }): Floorplan {
  return withRooms(plan, level, plan.levels[level].rooms.map((x, k) => (k === room ? { ...x, ...patch } : x)));
}

function withStairs(plan: Floorplan, level: number, f: (s: Stair[]) => Stair[]): Floorplan {
  return { ...plan, levels: plan.levels.map((l, i) => (i === level ? { ...l, stairs: f(l.stairs ?? []) } : l)) };
}

/**
 * Does a stair's whole footprint stand inside the rooms of its level? Each corner (pulled in 2 cm so a
 * flight can stand against a wall) must be inside a room. A level with no rooms takes stairs anywhere.
 */
export function stairFits(plan: Floorplan, level: number, st: Stair): boolean {
  const rooms = plan.levels[level]?.rooms ?? [];
  if (!rooms.length) return true;
  const pts = stairShape(st).outline;
  const c: Pt = [pts.reduce((a, p) => a + p[0], 0) / pts.length, pts.reduce((a, p) => a + p[1], 0) / pts.length];
  const pulled = pts.map((p): Pt => {
    const dx = c[0] - p[0], dz = c[1] - p[1], L = Math.hypot(dx, dz) || 1, k = Math.min(0.02, L / 2) / L;
    return [p[0] + dx * k, p[1] + dz * k];
  });
  return pulled.every((p) => rooms.some((r) => inRoom(r, p)));
}

/** Add a straight flight centred at `at`, climbing along the plan's main direction to the next floor.
 * It must stand inside a room: when it doesn't fit where tapped it moves to the nearest spot that fits,
 * and when the tap is outside every room (or nothing fits) nothing is added and `id` is empty. */
export function addStair(plan: Floorplan, level: number, at: Pt, turn?: Stair['turn']): { plan: Floorplan; id: string } {
  const lvl = plan.levels[level];
  if (!lvl) return { plan, id: '' };
  const rise = (plan.levels[level + 1]?.y ?? lvl.y + 2.8) - lvl.y;
  const steps = Math.max(3, Math.round(rise / 0.18));
  const st: Stair = { id: newItemId(), at, width: 0.9, length: Math.round((steps - 1) * 0.26 * 100) / 100, angle: plan.angle, rise, ...(turn ? { turn } : {}) };
  if (lvl.rooms.length) {
    if (!lvl.rooms.some((r) => inRoom(r, at))) return { plan, id: '' };
    if (!stairFits(plan, level, st)) {
      // look outwards ring by ring (10 cm steps, up to 6 m) for the nearest centre that fits
      let found: Pt | undefined;
      for (let ring = 1; ring <= 60 && !found; ring++) {
        let best = Infinity;
        for (let i = -ring; i <= ring; i++) for (let j = -ring; j <= ring; j++) {
          if (Math.max(Math.abs(i), Math.abs(j)) !== ring) continue;
          const p: Pt = [Math.round((at[0] + i * 0.1) * 100) / 100, Math.round((at[1] + j * 0.1) * 100) / 100];
          const d = Math.hypot(i, j);
          if (d < best && stairFits(plan, level, { ...st, at: p })) { best = d; found = p; }
        }
      }
      if (!found) return { plan, id: '' };
      st.at = found;
    }
  }
  return { plan: withStairs(plan, level, (s) => [...s, st]), id: st.id };
}

/**
 * Change a stair. A change that would take a flight (which stood inside the rooms) out of them is held
 * back: a move stops at the last spot along the way that still fits, and other changes are refused.
 */
export function updateStair(plan: Floorplan, level: number, id: string, patch: Partial<Omit<Stair, 'id'>>): Floorplan {
  const old = plan.levels[level]?.stairs?.find((x) => x.id === id);
  if (old) {
    const next: Stair = { ...old, ...patch };
    if (!stairFits(plan, level, next) && stairFits(plan, level, old)) {
      const moved = patch.at && (patch.at[0] !== old.at[0] || patch.at[1] !== old.at[1]);
      if (!moved || !stairFits(plan, level, { ...next, at: old.at })) return plan;
      // slide back along the move to the furthest point that fits
      const a = old.at, b = patch.at!;
      let lo = 0, hi = 1;
      for (let i = 0; i < 20; i++) {
        const m = (lo + hi) / 2;
        if (stairFits(plan, level, { ...next, at: [a[0] + (b[0] - a[0]) * m, a[1] + (b[1] - a[1]) * m] })) lo = m; else hi = m;
      }
      if (lo === 0) return plan;
      patch = { ...patch, at: [Math.round((a[0] + (b[0] - a[0]) * lo) * 1000) / 1000, Math.round((a[1] + (b[1] - a[1]) * lo) * 1000) / 1000] };
    }
  }
  return withStairs(plan, level, (s) => s.map((x) => (x.id === id ? { ...x, ...patch, auto: false } : x)));
}

export function deleteStair(plan: Floorplan, level: number, id: string): Floorplan {
  return withStairs(plan, level, (s) => s.filter((x) => x.id !== id));
}

/** A stair's footprint outline (world): four corners for a straight flight, six round a corner landing. */
export function stairCorners(st: Stair): Pt[] {
  return stairShape(st).outline;
}

/** The level a point (world height y) belongs to: the highest whose floor is at most a little above it. */
export function levelAt(plan: Floorplan, y: number): number {
  let k = 0;
  plan.levels.forEach((l, i) => { if (l.y <= y + 0.3) k = i; });
  return k;
}

/** Is there a wall along a–b: on the floor below rising past `top`, or another room's wall on this floor? */
function backedBy(plan: Floorplan, level: number, room: number, a: Pt, b: Pt): boolean {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, m: Pt = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const along = (p: Pt, q: Pt) => {
    const V = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
    if (Math.abs((b[0] - a[0]) * (q[1] - p[1]) - (b[1] - a[1]) * (q[0] - p[0])) / (L * V) > 0.1) return false;
    const t = ((m[0] - p[0]) * (q[0] - p[0]) + (m[1] - p[1]) * (q[1] - p[1])) / V;
    const d = Math.abs((m[0] - p[0]) * (q[1] - p[1]) - (m[1] - p[1]) * (q[0] - p[0])) / V;
    return d < 0.2 && t > 0 && t < V;
  };
  const y = plan.levels[level].y;
  const lower = plan.levels[level - 1];
  if (lower?.rooms.some((r) => r.outline.some((p, i) => r.heights[i] >= y - lower.y + 0.5 && along(p, r.outline[(i + 1) % r.outline.length])))) return true;
  return plan.levels[level].rooms.some((r, k) => k !== room && r.outline.some((p, i) => along(p, r.outline[(i + 1) % r.outline.length])));
}

/**
 * Makes a room a mezzanine: an indoor floor open to the space below. Each edge with no wall
 * under it (from the floor below) and no neighbouring room becomes a railing; the rest stay walls.
 */
export function makeMezzanine(plan: Floorplan, level: number, room: number, rail: 'glass' | 'bars' = 'glass'): Floorplan {
  const r = plan.levels[level]?.rooms[room];
  if (!r) return plan;
  let next = setRoom(plan, level, room, { kind: 'mezzanine', name: r.name ?? 'Mezzanine' });
  const ref = { level, room, loop: -1 };
  r.outline.forEach((a, i) => {
    const b = r.outline[(i + 1) % r.outline.length];
    if (backedBy(plan, level, room, a, b)) return;
    if ((r.items ?? []).some((it) => it.loop === -1 && it.edge === i && it.kind === 'railing')) return;
    next = setEdgeHeight(next, ref, i, 1.0);
    const added = addItem(next, ref, i, 0, 'railing');
    next = updateItem(added.plan, level, added.id, { rail });
  });
  return next;
}

/** Adds a mezzanine (3 × 2 m) on the floor above, over point `p` of this floor; makes that floor if there isn't one. */
export function addMezzanine(plan: Floorplan, level: number, p: Pt): { plan: Floorplan; level: number } {
  let next = plan, up = level + 1;
  if (!plan.levels[up]) {
    const lvl = plan.levels[level];
    next = addLevel(plan, lvl.y + Math.max(2.4, Math.min(3.2, lvl.height / 2 + 0.2)), 2.4);
    up = next.levels.findIndex((l) => l.y > lvl.y);
  }
  next = addRoom(next, up, p, 3, 2);
  return { plan: makeMezzanine(next, up, next.levels[up].rooms.length - 1), level: up };
}

/** Where the baseline grid starts, in the plan's turned frame: the plan's lowest-left corner, so walls sit on grid lines. */
export function gridOrigin(plan: Floorplan): Pt {
  const pts = plan.levels.flatMap((l) => l.rooms.flatMap((r) => r.outline)).map(([x, z]) => rot(x, z, -plan.angle));
  if (!pts.length) return [0, 0];
  return [Math.min(...pts.map((p) => p[0])), Math.min(...pts.map((p) => p[1]))];
}

/**
 * The door, window, opening, mirror or railing at a point in the scene (plan x/z, height y above the
 * level's floor): in or on a wall, or an open door's leaf standing out from it.
 */
/** Whether a point on a level (at height `y` above its floor) is on a given door, window or mirror. */
export function onItem(plan: Floorplan, level: number, id: string, p: Pt, y: number): boolean {
  const f = findItem(plan, level, id), room = f && plan.levels[level].rooms[f.room];
  const pts = f && room && (f.item.loop < 0 ? room.outline : room.holes[f.item.loop]);
  if (!f || !pts) return false;
  const it = f.item, a = pts[it.edge], b = pts[(it.edge + 1) % pts.length], L = len(sub(b, a));
  if (!a || !b || L < 1e-6) return false;
  const ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L;
  const t = (p[0] - a[0]) * ux + (p[1] - a[1]) * uz, across = Math.abs((p[0] - a[0]) * -uz + (p[1] - a[1]) * ux);
  const lo = it.kind === 'railing' ? 0 : it.sill, hi = it.kind === 'railing' ? it.height : it.sill + it.height;
  return y >= lo - 0.05 && y <= hi + 0.05 && Math.abs(t - it.d) <= it.width / 2 + 0.05 && across <= 0.3;
}

export function itemNear(plan: Floorplan, level: number, p: Pt, y: number): { room: number; item: WallItem } | undefined {
  let best: { room: number; item: WallItem; score: number } | undefined;
  plan.levels[level]?.rooms.forEach((room, ri) => {
    for (const it of placedItems(plan, level, ri)) {
      const pts = it.loop < 0 ? room.outline : room.holes[it.loop];
      if (!pts) continue;
      const a = pts[it.edge], b = pts[(it.edge + 1) % pts.length], L = len(sub(b, a));
      if (!a || !b || L < 1e-6) continue;
      const ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L;
      const t = (p[0] - a[0]) * ux + (p[1] - a[1]) * uz, across = Math.abs((p[0] - a[0]) * -uz + (p[1] - a[1]) * ux);
      const lo = it.kind === 'railing' ? 0 : it.sill, hi = it.kind === 'railing' ? it.height : it.sill + it.height;
      if (y < lo - 0.12 || y > hi + 0.12) continue;
      const along = Math.abs(t - it.d) - it.width / 2;
      // a door's leaf can stand a whole width out from the wall
      const reach = it.kind === 'door' || it.kind === 'barn' ? it.width + 0.1 : 0.3;
      if (along > 0.08 || across > reach) continue;
      // one above another (a window on a window, or over a door): the one the tap is actually on, not the one just below
      const score = Math.max(0, along) + across * 0.5 + (y < lo || y > hi ? 0.5 : 0);
      if (!best || score < best.score) best = { room: ri, item: it, score };
    }
  });
  return best && { room: best.room, item: best.item };
}

/**
 * The door, window or opening a line of sight passes through before `maxT` (from `o` along the unit `dir`, in world
 * x, y, z), nearest first: a tap through an open doorway lands on what's beyond, but it was the doorway that was aimed at.
 */
export function itemOnRay(plan: Floorplan, o: [number, number, number], dir: [number, number, number], maxT = Infinity): { level: number; room: number; item: WallItem } | undefined {
  let best: { level: number; room: number; item: WallItem; t: number } | undefined;
  plan.levels.forEach((lvl, li) => lvl.rooms.forEach((room, ri) => {
    for (const it of placedItems(plan, li, ri)) {
      const pts = it.loop < 0 ? room.outline : room.holes[it.loop], a = pts?.[it.edge], b = pts?.[(it.edge + 1) % pts.length];
      if (!a || !b) continue;
      const L = len(sub(b, a));
      if (L < 1e-6) continue;
      const ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, nx = -uz, nz = ux;
      const den = dir[0] * nx + dir[2] * nz;
      if (Math.abs(den) < 1e-6) continue;
      const t = ((a[0] - o[0]) * nx + (a[1] - o[2]) * nz) / den;
      if (t <= 0 || t >= maxT || (best && t >= best.t)) continue;
      const x = o[0] + dir[0] * t, z = o[2] + dir[2] * t, y = o[1] + dir[1] * t - lvl.y;
      const along = (x - a[0]) * ux + (z - a[1]) * uz;
      const lo = it.kind === 'railing' ? 0 : it.sill, hi = it.kind === 'railing' ? it.height : it.sill + it.height;
      if (Math.abs(along - it.d) <= it.width / 2 && y >= lo && y <= hi) best = { level: li, room: ri, item: it, t };
    }
  }));
  return best && { level: best.level, room: best.room, item: best.item };
}

/**
 * Two rooms side by side (a living room and its balcony) each draw their own wall where they meet: two walls back to
 * back, each with its own doors and windows, a wall's thickness apart. A shared wall is a stretch where one room's
 * wall (`drop`) runs along another's (`keep`), facing it, from `t0` to `t1` metres along the `drop` wall.
 */
export interface SharedWall { keep: { room: number; edge: number }; drop: { room: number; edge: number }; t0: number; t1: number }

/** How close two walls' lines may be to count as one wall, m. */
export const SHARED_GAP = 0.25;

/** The shared walls on a level (outline walls only, both still standing). Indoor rooms keep the wall over balconies,
 *  then the taller wall, then the bigger room. */
export function sharedWalls(plan: Floorplan, level: number): SharedWall[] {
  const rooms = plan.levels[level]?.rooms ?? [], out: SharedWall[] = [];
  // a wall stands there, or at least doors or windows do (a balcony's side opened up, its windows left in it)
  const walled = (r: number, e: number) => (rooms[r].heights[e] ?? 0) >= 0.05;
  const used = (r: number, e: number) => walled(r, e) || (rooms[r].items ?? []).some((it) => it.loop === -1 && it.edge === e && it.kind !== 'mirror' && it.kind !== 'railing');
  // the wall that stays: one that stands, then a room's over a balcony's, then the taller, then the bigger room's
  const rank = (r: number, e: number) => [walled(r, e) ? 1 : 0, rooms[r].kind === 'balcony' ? 0 : 1, rooms[r].heights[e] ?? 0, rooms[r].area];
  const wins = (a: number[], b: number[]) => { for (let k = 0; k < a.length; k++) if (Math.abs(a[k] - b[k]) > 1e-6) return a[k] > b[k]; return true; };
  for (let i = 0; i < rooms.length; i++) for (let j = i + 1; j < rooms.length; j++) {
    const A = rooms[i].outline, B = rooms[j].outline;
    A.forEach((a0, ea) => {
      const a1 = A[(ea + 1) % A.length];
      B.forEach((b0, eb) => {
        const b1 = B[(eb + 1) % B.length];
        if (!used(i, ea) || !used(j, eb) || (!walled(i, ea) && !walled(j, eb))) return;
        const LA = len(sub(a1, a0)), LB = len(sub(b1, b0));
        if (LA < 0.1 || LB < 0.1) return;
        const u: Pt = [(a1[0] - a0[0]) / LA, (a1[1] - a0[1]) / LA], v: Pt = [(b1[0] - b0[0]) / LB, (b1[1] - b0[1]) / LB];
        if (Math.abs(u[0] * v[1] - u[1] * v[0]) > 0.03) return; // not parallel
        // the two rooms on either side: their walls run opposite ways (both outlines go round the same way)
        if (Math.sign(signedArea(A)) * Math.sign(signedArea(B)) * (u[0] * v[0] + u[1] * v[1]) > 0) return;
        if (Math.abs((b0[0] - a0[0]) * -u[1] + (b0[1] - a0[1]) * u[0]) > SHARED_GAP) return;
        const keepI = wins(rank(i, ea), rank(j, eb));
        const [dp, kp, kq] = keepI ? [b0, a0, a1] : [a0, b0, b1];
        const dl = keepI ? LB : LA, du = keepI ? v : u;
        const at = (p: Pt) => (p[0] - dp[0]) * du[0] + (p[1] - dp[1]) * du[1];
        const t0 = Math.max(0, Math.min(at(kp), at(kq))), t1 = Math.min(dl, Math.max(at(kp), at(kq)));
        if (t1 - t0 < 0.1) return;
        out.push(keepI ? { keep: { room: i, edge: ea }, drop: { room: j, edge: eb }, t0, t1 } : { keep: { room: j, edge: eb }, drop: { room: i, edge: ea }, t0, t1 });
      });
    });
  }
  return out;
}

/**
 * Makes a shared wall one wall: the `keep` room's. The other room's wall along it is split off and opened up (no wall,
 * so its floor runs on to the kept wall), and its doors, windows and openings there move onto the kept wall where
 * they were, so they line up and stack with the kept wall's own. Doors still open the same way. Mirrors stay.
 */
export function joinWall(plan: Floorplan, level: number, s: SharedWall): Floorplan {
  const dropRef: LoopRef = { level, room: s.drop.room, loop: -1 };
  let next = plan, e = s.drop.edge;
  const l0 = loopOf(next, dropRef);
  if (!l0) return plan;
  const a = l0.pts[e], b = l0.pts[(e + 1) % l0.pts.length], L = len(sub(b, a));
  const at = (t: number): Pt => [a[0] + ((b[0] - a[0]) * t) / L, a[1] + ((b[1] - a[1]) * t) / L];
  if (s.t1 < L - MIN_EDGE) next = insertVertex(next, dropRef, e, at(s.t1));
  if (s.t0 > MIN_EDGE) { next = insertVertex(next, dropRef, e, at(s.t0)); e += 1; }
  const l = loopOf(next, dropRef)!, p = l.pts[e], q = l.pts[(e + 1) % l.pts.length];
  const keepRoom = next.levels[level].rooms[s.keep.room], K = keepRoom.outline;
  const k0 = K[s.keep.edge], k1 = K[(s.keep.edge + 1) % K.length], KL = len(sub(k1, k0)) || 1, ku: Pt = [(k1[0] - k0[0]) / KL, (k1[1] - k0[1]) / KL];
  const flip = (q[0] - p[0]) * ku[0] + (q[1] - p[1]) * ku[1] < 0;
  const moving = (next.levels[level].rooms[s.drop.room].items ?? []).filter((it) => it.loop === -1 && it.edge === e && it.kind !== 'mirror');
  const moved = moving.map((it): WallItem => {
    const c = itemCentre(l.pts, it), d = (c[0] - k0[0]) * ku[0] + (c[1] - k0[1]) * ku[1];
    const door = it.kind === 'door' || it.kind === 'barn' || it.kind === 'sliding';
    return clampOnWall({ ...it, loop: -1, edge: s.keep.edge, d, ...(door ? { outward: !it.outward, hingeEnd: flip ? !it.hingeEnd : it.hingeEnd } : {}) }, KL);
  });
  const ids = new Set(moving.map((it) => it.id));
  next = remapItems(next, dropRef, (it) => (ids.has(it.id) ? undefined : it));
  next = setEdgeHeight(next, dropRef, e, 0);
  return moved.length ? withItems(next, level, s.keep.room, (items) => [...items, ...moved]) : next;
}

/** Joins every shared wall on a level (or only those of one room's wall). */
export function joinWalls(plan: Floorplan, level: number, only?: { room: number; edge: number }): { plan: Floorplan; joined: number } {
  let next = plan, joined = 0, wall = only;
  const mine = (s: SharedWall) => !wall || [s.keep, s.drop].some((w) => w.room === wall!.room && w.edge === wall!.edge);
  // one at a time: each join can split a wall and renumber the room's walls
  for (let k = 0; k < 64; k++) {
    const s = sharedWalls(next, level).find(mine);
    if (!s) break;
    next = joinWall(next, level, s);
    joined++;
    // the kept wall keeps its number, so only that wall's other stretches come next
    if (wall && wall.room === s.drop.room) wall = { ...s.keep };
  }
  return { plan: next, joined };
}

/** Whether a door, window, mirror or railing is locked in place. */
export function itemLocked(plan: Floorplan, level: number, id: string): boolean {
  return !!findItem(plan, level, id)?.item.locked;
}
