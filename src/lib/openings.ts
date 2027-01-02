import type { Pt } from './floorplan';

/**
 * Finding doors, windows, mirrors and stairs in the scans of one level. Everything here works in
 * the plan's turned frame (main walls along the axes), on the level's samples.
 */

export type WallItemKind = 'window' | 'door' | 'sliding' | 'barn' | 'mirror' | 'railing' | 'opening';

/** Something in or on a wall: placed by its centre, `d` metres from the wall's start. */
export interface WallItem {
  /** Worked out when walls are built, never stored: a window that is the transom over door `over`, and a door's
   *  top when a transom sits above it (`topped`, m from the floor). */
  over?: string;
  /** Moved or resized by hand: a window over a door is then not made its transom (in line with it, as wide). */
  own?: boolean;
  topped?: number;
  /** Worked out when walls are built, never stored: a window standing on another window (`stacked`, so no sill of its
   *  own), and a window with one standing on it (`capped`, so no trim across its top). */
  stacked?: boolean;
  capped?: boolean;
  id: string;
  kind: WallItemKind;
  /** -1 = the room's outline, 0, 1… = one of its holes. */
  loop: number;
  /** Wall (edge) index in that loop. */
  edge: number;
  d: number;
  width: number;
  /** Bottom of the item above the floor (windows, mirrors), m. */
  sill: number;
  /** Height of the item itself, m. */
  height: number;
  /** Set when found in the scans rather than placed by hand. */
  auto?: boolean;
  /** Locked in place: it can't be dragged or nudged along its wall (its size and look can still change). */
  locked?: boolean;
  /** Doors: on the wishlist (not bought yet), drawn see-through yellow with sparkles, like a wishlist piece. */
  wish?: boolean;
  /** Doors: hinges at the far end of the opening (a barn door slides the other way; a slider's other panel moves). */
  hingeEnd?: boolean;
  /** Doors swing (or a barn door hangs) on the far side of the wall, away from this room. */
  outward?: boolean;
  /** Windows: how the glass is divided. */
  panes?: PaneStyle;
  /** Windows with custom panes: how many across and how many down. */
  cols?: number;
  rows?: number;
  /** Paint for this door or frame, instead of the home's. */
  color?: string;
  /** Doors: how far the leaf stands open, degrees (0 = shut). Drawn a little open when unset. */
  swing?: number;
  /** Sliding and barn doors: how far open they're slid, 0 (shut) to 1 (all the way). Unset: a sliding door shut, a barn door half open. */
  slide?: number;
  /** Doors: what the leaf is made of; unset = painted. */
  make?: DoorMake;
  /** Glass doors: how wide the frame round the pane is, m (unset: 6 cm). Wider leaves room for a handle bored through it. */
  stile?: number;
  /** Doors: the handle (unset = a plain pull bar) and its finish (unset = brushed steel). */
  hardware?: DoorHardware;
  hardwareFinish?: HardwareFinish;
  /** Railings: glass panels (default), bars, or black bars under a wooden handrail. */
  rail?: 'glass' | 'frosted' | 'bars' | 'woodbars';
  /** Glass railings: how many panes along it (unset: one per 1.2 m). */
  railPanes?: number;
  /** Railings with bars: space between bars, m. */
  barGap?: number;
}

/** A glass door's frame round its pane, m: as drawn when unset, and the narrowest and widest it can be. */
export const STILE = 0.06, STILE_MIN = 0.03, STILE_MAX = 0.25;
/** A glass door's frame width, kept to what fits its leaf (the pane never narrower than 10 cm). */
export const stileOf = (it: Pick<WallItem, 'stile' | 'width'>) => Math.max(STILE_MIN, Math.min(STILE_MAX, (it.width - 0.11) / 2, it.stile ?? STILE));

export type DoorMake = 'painted' | 'wood' | 'glass' | 'metal';
export type DoorHardware = 'bar' | 'lever' | 'knob' | 'entry';
export const DOOR_HARDWARE: Record<DoorHardware, string> = { bar: 'Bar', lever: 'Lever', knob: 'Knob', entry: 'Front door' };
export type HardwareFinish = 'steel' | 'black' | 'brass';
export const HARDWARE_FINISHES: Record<HardwareFinish, [string, string]> = { steel: ['Steel', '#c4c6c9'], black: ['Black', '#1f2023'], brass: ['Brass', '#b8955c'] };
export const DOOR_MAKES: Record<DoorMake, string> = { painted: 'Painted', wood: 'Wood', glass: 'Glass', metal: 'Metal' };
/** How far a door stands open when nobody has set it, degrees. */
export const DOOR_SWING = 24;
/** How far a sliding or barn door is slid open, 0–1 (a barn door is drawn half open when nobody has set it). */
export const slideOf = (it: Pick<WallItem, 'kind' | 'slide'>): number => Math.max(0, Math.min(1, it.slide ?? (it.kind === 'barn' ? 0.45 : 0)));

export type PaneStyle = 'single' | 'double' | 'triple' | 'grid' | 'transom' | 'custom';
export const PANE_STYLES: Record<Exclude<PaneStyle, 'custom'>, string> = { single: 'One pane', double: 'Two', triple: 'Three', grid: 'Grid', transom: 'Transom' };

/** How many panes across and down a window has. */
export function paneCounts(it: Pick<WallItem, 'panes' | 'cols' | 'rows' | 'width' | 'height'>): { cols: number; rows: number; transom?: boolean } {
  switch (it.panes ?? 'single') {
    case 'double': return { cols: 2, rows: 1 };
    case 'triple': return { cols: 3, rows: 1 };
    case 'grid': return { cols: Math.max(2, Math.round(it.width / 0.35)), rows: Math.max(2, Math.round(it.height / 0.35)) };
    case 'transom': return { cols: 1, rows: 1, transom: true };
    case 'custom': return { cols: Math.max(1, Math.min(12, Math.round(it.cols ?? 1))), rows: Math.max(1, Math.min(12, Math.round(it.rows ?? 1))) };
    default: return { cols: 1, rows: 1 };
  }
}

/** Bar spacing for railings, m (gap between bars, centre to centre). */
export const BAR_GAP = 0.11;

export interface Stair {
  id: string;
  /** Centre of the stair's footprint (world x, z). */
  at: Pt;
  width: number;
  /** Footprint length along the climb. */
  length: number;
  /** Direction of the climb (world), radians: 0 = +x. */
  angle: number;
  /** How high it climbs from its level's floor. */
  rise: number;
  /** solid: closed steps down to the floor; open: treads on two stringers, no risers; floating: treads alone, out of the wall */
  style?: StairStyle;
  /** which side runs along a wall (looking up the stairs); found from the plan when unset */
  wall?: 'left' | 'right' | 'none';
  railing?: 'none' | 'glass' | 'frosted' | 'rail' | 'bars' | 'woodbars';
  /** Glass railings: panes along each flight (unset: one). */
  panes?: number;
  /** Railing bars: space between them, m. */
  barGap?: number;
  /** A corner landing: the stairs turn 90° to the left or right (looking up) partway. */
  turn?: 'left' | 'right';
  /** Steps before the landing (corner stairs); half way when unset. */
  landingAfter?: number;
  /** Corner stairs: turn on three pie-slice steps (winders) instead of a square landing. */
  winders?: boolean;
  finish?: StairFinish;
  /** Paint for the treads, instead of the finish's own colour. */
  color?: string;
  /** Paint for the railings and handrails; unset: the home's rail colour, or one that stands out from the treads. */
  railColor?: string;
  /** Locked in place: it can't be dragged, nudged, turned or resized (its look can still change). */
  locked?: boolean;
  auto?: boolean;
}

export type StairStyle = 'solid' | 'open' | 'floating';
export type StairFinish = 'wood' | 'concrete' | 'white' | 'black';
export const STAIR_STYLES: Record<StairStyle, string> = { solid: 'Solid', open: 'Open risers', floating: 'Floating' };
export const STAIR_FINISHES: Record<StairFinish, string> = { wood: 'Wood', concrete: 'Concrete', white: 'White', black: 'Black' };

export const ITEM_DEFAULTS: Record<WallItemKind, { width: number; height: number; sill: number; label: string }> = {
  window: { width: 1.2, height: 1.2, sill: 0.9, label: 'Window' },
  door: { width: 0.82, height: 2.04, sill: 0, label: 'Door' },
  sliding: { width: 2.4, height: 2.1, sill: 0, label: 'Sliding glass door' },
  barn: { width: 0.9, height: 2.1, sill: 0, label: 'Barn door' },
  mirror: { width: 0.8, height: 1.4, sill: 0.6, label: 'Mirror' },
  railing: { width: 2, height: 1.0, sill: 0, label: 'Railing' },
  opening: { width: 0.9, height: 2.1, sill: 0, label: 'Opening' },
};

/** Item kinds that take the wall away where they are (you can see or walk through). */
/** What can be tagged on a wall, in menu order. */
export const WALL_KINDS: WallItemKind[] = ['window', 'door', 'sliding', 'barn', 'mirror', 'railing', 'opening'];

export const cutsWall = (k: WallItemKind) => k !== 'mirror';

/** Things you walk through, and things that sit higher on a wall (and may go above them). */
export const isDoorway = (k: WallItemKind) => k === 'door' || k === 'sliding' || k === 'barn' || k === 'opening';
const isUpper = (k: WallItemKind) => k === 'window' || k === 'mirror';

/** Gap between a door's top and a window above it, m. */
export const OVER_DOOR = 0.05;

/**
 * A window (or mirror) that overlaps a door on the same wall goes above it instead, like a transom:
 * its sill moves to just over the door and it keeps within the wall's height. `wallH` gives the
 * height of the wall an item is on. Items that don't overlap are left alone.
 */
export function stackItems(items: WallItem[], wallH: (it: WallItem) => number): WallItem[] {
  const r = (x: number) => Math.round(x * 1000) / 1000;
  // which window is whose transom is worked out afresh each time (a stored plan may carry an old answer)
  items = items.map(({ over: _o, topped: _t, stacked: _s, capped: _c, ...it }) => it);
  const stacked = items.map((it) => {
    if (!isUpper(it.kind)) return it;
    const t0 = it.d - it.width / 2, t1 = it.d + it.width / 2;
    // under it: a doorway it overlaps, or one whose top it rests on (so it follows the door when the door moves)
    const under = items.filter((o) => o !== it && isDoorway(o.kind) && o.loop === it.loop && o.edge === it.edge
      && Math.min(t1, o.d + o.width / 2) - Math.max(t0, o.d - o.width / 2) > 0.02
      && (Math.min(it.sill + it.height, o.sill + o.height) - Math.max(it.sill, o.sill) > 0.005
        || Math.abs(it.sill - (o.sill + o.height + OVER_DOOR)) < 0.03));
    if (!under.length) return it;
    // it rests on the door's head and stays under the door's top trim, below the ceiling
    const sill = Math.max(...under.map((o) => o.sill + o.height)) + OVER_DOOR, top = wallH(it) - OVER_DOOR - 0.08;
    const height = Math.max(0.1, Math.min(it.height, top - sill));
    // a window over one door is its transom: as wide as the door and in line with it (following it when it moves),
    // sharing its frame. One that's been moved or resized by hand (`own`) keeps its own place and width: still above
    // the door while it's over it, but free to be moved off to the side
    const door = under.length === 1 && it.kind === 'window' && !it.own ? under[0] : undefined;
    return { ...it, sill: r(sill), height: r(height), ...(door ? { d: door.d, width: door.width, over: door.id } : {}) };
  });
  const out = settleWindows(stacked, wallH, r);
  // a door with a transom: its frame and trim run on up round the window
  return out.map((it) => {
    if (!isDoorway(it.kind)) return it;
    const tr = out.find((o) => o.over === it.id);
    return tr ? { ...it, topped: r(tr.sill + tr.height) } : it;
  });
}

/** Do two items on a wall overlap, along it and up it? */
const overlaps = (p: WallItem, q: WallItem) => p.loop === q.loop && p.edge === q.edge
  && Math.min(p.d + p.width / 2, q.d + q.width / 2) - Math.max(p.d - p.width / 2, q.d - q.width / 2) > 0.02
  && Math.min(p.sill + p.height, q.sill + q.height) - Math.max(p.sill, q.sill) > 0.005;

/** Space under the ceiling kept free above a window, m (as over a door). */
const UNDER_CEILING = OVER_DOOR + 0.08;

/**
 * Where a window (or mirror) goes that would overlap one already on the wall: standing on top of it if it fits
 * under the ceiling, else under it if it fits above the floor and clear of doors, cut down to the room there is.
 * Undefined when there's no room either way.
 */
export function windowSpot(it: WallItem, on: WallItem, others: WallItem[], wallH: number): { sill: number; height: number } | undefined {
  const fits = (sill: number, height: number) => height >= 0.2 && !others.some((o) => o !== it && o !== on && overlaps({ ...it, sill, height }, o));
  const up = on.sill + on.height, upH = Math.min(it.height, wallH - UNDER_CEILING - up);
  if (fits(up, upH)) return { sill: up, height: upH };
  const downH = Math.min(it.height, on.sill - 0.1);
  if (fits(on.sill - downH, downH)) return { sill: on.sill - downH, height: downH };
  return undefined;
}

/**
 * Windows and mirrors never overlap each other: one that would (a second window put in on top of the first, or two
 * that ended up in the same place) stands on the one before it, or under it when there's no room above, so each
 * shows and can be picked. A window standing on another shares its frame: no sill of its own, no trim between.
 */
function settleWindows(items: WallItem[], wallH: (it: WallItem) => number, r: (x: number) => number): WallItem[] {
  const out = items.slice();
  out.forEach((it, i) => {
    if (!isUpper(it.kind) || it.over) return;
    const on = out.slice(0, i).find((o) => isUpper(o.kind) && overlaps(it, o));
    if (!on) return;
    const spot = windowSpot(it, on, out, wallH(it));
    if (spot) out[i] = { ...it, sill: r(spot.sill), height: r(spot.height) };
  });
  // which ones stand on which (also when they were put there by hand)
  return out.map((it) => {
    if (!isUpper(it.kind) || it.over) return it;
    const touch = (p: WallItem, q: WallItem) => isUpper(q.kind) && !q.over && q !== p && q.loop === p.loop && q.edge === p.edge
      && Math.min(p.d + p.width / 2, q.d + q.width / 2) - Math.max(p.d - p.width / 2, q.d - q.width / 2) > 0.02;
    const stacked = out.some((q) => touch(it, q) && Math.abs(q.sill + q.height - it.sill) < 0.003);
    const capped = out.some((q) => touch(it, q) && Math.abs(it.sill + it.height - q.sill) < 0.003);
    return stacked || capped ? { ...it, ...(stacked ? { stacked } : {}), ...(capped ? { capped } : {}) } : it;
  });
}

export interface LevelPoints {
  tx: Float32Array;
  tz: Float32Array;
  /** height, and the vertical part of the normal */
  y: (i: number) => number;
  ny: (i: number) => number;
  area: (i: number) => number;
  /** sample indices worth looking at (around this level) */
  idx: number[];
  yL: number;
}

const COL = 0.1, ROW = 0.1;

/**
 * Doors, windows and mirrors along each wall of an outline (turned frame, counter-clockwise).
 * A stretch of wall counts as an opening where the wall surface is missing AND the scanner saw
 * things beyond it (so it was looked through, not just missed). Openings down to the floor are
 * doors (wide ones sliding doors); higher ones are windows, or mirrors when what's seen "beyond"
 * is floor at this level's height, as a reflection of the room is. Low walls become railings.
 */
export function detectWallItems(loop: Pt[], heights: number[], pts: LevelPoints): Omit<WallItem, 'id' | 'loop'>[] {
  const out: Omit<WallItem, 'id' | 'loop'>[] = [];
  const n = loop.length;
  for (let e = 0; e < n; e++) {
    const a = loop[e], b = loop[(e + 1) % n], L = Math.hypot(b[0] - a[0], b[1] - a[1]), H = heights[e] ?? 0;
    if (L < 0.4) continue;
    if (H >= 0.6 && H < 1.3) {
      out.push({ kind: 'railing', edge: e, d: L / 2, width: L, sill: 0, height: H, auto: true });
      continue;
    }
    if (H < 1.3) continue;
    const ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, ox = uz, oz = -ux; // outward = right of a CCW outline
    const nc = Math.ceil(L / COL), nr = Math.min(24, Math.floor(Math.min(H, 2.4) / ROW));
    const wallA = new Float64Array(nc * nr), beyond = new Int32Array(nc), beyondFloor = new Int32Array(nc);
    for (const i of pts.idx) {
      const px = pts.tx[i] - a[0], pz = pts.tz[i] - a[1];
      const t = px * ux + pz * uz;
      if (t < 0 || t >= L) continue;
      const s = px * ox + pz * oz, c = Math.floor(t / COL), y = pts.y(i) - pts.yL, ny = pts.ny(i);
      if (Math.abs(s) < 0.08 && Math.abs(ny) < 0.5) {
        const r = Math.floor(y / ROW);
        if (r >= 0 && r < nr) wallA[c * nr + r] += pts.area(i);
      } else if (s > 0.25 && s < 10) {
        beyond[c]++;
        if (ny > 0.9 && Math.abs(y) < 0.08) beyondFloor[c]++;
      }
    }
    // per column: the open run of rows (the longest stretch with too little wall)
    type Col = { kind: 'door' | 'window' | ''; lo: number; hi: number; mirror: boolean };
    const cols: Col[] = [];
    for (let c = 0; c < nc; c++) {
      const none: Col = { kind: '', lo: 0, hi: 0, mirror: false };
      const tc = (c + 0.5) * COL;
      if (tc < 0.12 || tc > L - 0.12 || beyond[c] < 5) { cols.push(none); continue; }
      let best = [0, 0], run = -1;
      for (let r = 0; r <= nr; r++) {
        const open = r < nr && wallA[c * nr + r] < 0.4 * COL * ROW;
        if (open && run < 0) run = r;
        if (!open && run >= 0) { if (r - run > best[1] - best[0]) best = [run, r]; run = -1; }
      }
      const [lo, hi] = best;
      if (hi - lo < 4) { cols.push(none); continue; }
      const reachesTop = hi >= nr && H > 2.45; // open to the top of what's measured: no head above it
      if (lo <= 2 && hi >= 18) cols.push({ kind: 'door', lo: 0, hi: reachesTop ? Math.min(nr, 21) : hi, mirror: false });
      else if (lo >= 3 && hi - lo >= 4) cols.push({ kind: 'window', lo, hi, mirror: beyondFloor[c] >= 3 });
      else cols.push(none);
    }
    // join neighbouring columns of the same kind (allowing one odd one out)
    for (let c = 0; c < nc; ) {
      const k = cols[c].kind;
      if (!k) { c++; continue; }
      let end = c + 1;
      while (end < nc && (cols[end].kind === k || (end + 1 < nc && cols[end + 1].kind === k && !cols[end].kind))) end++;
      const run = cols.slice(c, end).filter((x) => x.kind === k);
      const width = (end - c) * COL;
      const med = (v: number[]) => v.sort((p, q) => p - q)[Math.floor(v.length / 2)];
      if (k === 'door' && width >= 0.6) {
        const height = Math.max(1.9, med(run.map((x) => x.hi)) * ROW);
        out.push({ kind: width >= 1.4 ? 'sliding' : 'door', edge: e, d: (c + end) * COL / 2, width, sill: 0, height, auto: true });
      } else if (k === 'window' && width >= 0.4) {
        const sill = med(run.map((x) => x.lo)) * ROW, top = med(run.map((x) => x.hi)) * ROW;
        const mirror = run.filter((x) => x.mirror).length >= 0.5 * run.length;
        out.push({ kind: mirror ? 'mirror' : 'window', edge: e, d: (c + end) * COL / 2, width, sill, height: top - sill, auto: true });
      }
      c = end;
    }
  }
  return out;
}

/**
 * Stairs: a run of small level surfaces (treads), each 13–23 cm above the last and stepping
 * 20–40 cm along the same direction, at least four of them. Returns footprints in the turned frame.
 */
export function detectStairs(pts: LevelPoints, top: number): Omit<Stair, 'id'>[] {
  const bin = 0.01, lo = pts.yL + 0.1, hi = Math.min(top - 0.05, pts.yL + 4);
  if (hi <= lo) return [];
  const nb = Math.ceil((hi - lo) / bin);
  const area = new Float64Array(nb);
  const members: number[][] = Array.from({ length: nb }, () => []);
  for (const i of pts.idx) {
    if (pts.ny(i) < 0.9) continue;
    const y = pts.y(i);
    if (y < lo || y >= hi) continue;
    const k = Math.floor((y - lo) / bin);
    area[k] += pts.area(i);
    members[k].push(i);
  }
  // treads: peaks of 0.1–2.5 m² of level surface, with their centres
  type Tread = { y: number; x: number; z: number; idx: number[] };
  const treads: Tread[] = [];
  for (let k = 0; k < nb; k++) {
    const sm = (area[k - 1] ?? 0) + area[k] + (area[k + 1] ?? 0);
    if (sm < 0.1 || sm > 2.5) continue;
    if ((area[k - 1] ?? 0) > area[k] || (area[k + 1] ?? 0) >= area[k]) continue; // local peak only
    const idx = [...(members[k - 1] ?? []), ...members[k], ...(members[k + 1] ?? [])];
    // a tread is compact: most of it within 1.5 m of its centre
    let x = 0, z = 0, w = 0;
    for (const i of idx) { x += pts.tx[i] * pts.area(i); z += pts.tz[i] * pts.area(i); w += pts.area(i); }
    x /= w; z /= w;
    treads.push({ y: lo + (k + 0.5) * bin, x, z, idx });
  }
  // the longest chain of treads climbing in a steady direction
  let best: Tread[] = [];
  for (let s = 0; s < treads.length; s++) {
    for (let t = s + 1; t < treads.length; t++) {
      const dy = treads[t].y - treads[s].y, dx = treads[t].x - treads[s].x, dz = treads[t].z - treads[s].z, run = Math.hypot(dx, dz);
      if (dy < 0.13 || dy > 0.23 || run < 0.2 || run > 0.4) continue;
      const dir = Math.atan2(dz, dx), chain = [treads[s], treads[t]];
      for (let cur = t; ; ) {
        const prev = treads[cur];
        const next = treads.find((q) => {
          const ey = q.y - prev.y, ex = q.x - prev.x, ez = q.z - prev.z, r = Math.hypot(ex, ez);
          return ey >= 0.13 && ey <= 0.23 && r >= 0.2 && r <= 0.4 && Math.abs(Math.atan2(Math.sin(Math.atan2(ez, ex) - dir), Math.cos(Math.atan2(ez, ex) - dir))) < 0.35;
        });
        if (!next) break;
        chain.push(next);
        cur = treads.indexOf(next);
      }
      if (chain.length > best.length) best = chain;
    }
  }
  if (best.length < 4) return [];
  const first = best[0], last = best[best.length - 1];
  const angle = Math.atan2(last.z - first.z, last.x - first.x), ux = Math.cos(angle), uz = Math.sin(angle);
  // footprint across: the spread of the tread points sideways
  const across: number[] = [];
  const along: number[] = [];
  for (const tr of best) for (const i of tr.idx) {
    const px = pts.tx[i] - first.x, pz = pts.tz[i] - first.z;
    across.push(-px * uz + pz * ux);
    along.push(px * ux + pz * uz);
  }
  across.sort((p, q) => p - q);
  along.sort((p, q) => p - q);
  const q = (v: number[], f: number) => v[Math.floor(f * (v.length - 1))];
  const w0 = q(across, 0.02), w1 = q(across, 0.98), l0 = q(along, 0.02), l1 = q(along, 0.98);
  const steps = best.length, riser = (last.y - first.y) / (steps - 1);
  const start = l0, end = l1;
  const cx = first.x + ux * (start + end) / 2 - uz * (w0 + w1) / 2, cz = first.z + uz * (start + end) / 2 + ux * (w0 + w1) / 2;
  const rise = Math.min(top - pts.yL, last.y - pts.yL + riser);
  const width = Math.max(0.6, w1 - w0), length = end - start;
  // floor seen under the upper half of the flight means nothing closes it in: open (floating) steps
  let under = 0;
  for (const i of pts.idx) {
    if (pts.ny(i) < 0.9 || Math.abs(pts.y(i) - pts.yL) > 0.06) continue;
    const px = pts.tx[i] - cx, pz = pts.tz[i] - cz, a = px * ux + pz * uz, b = -px * uz + pz * ux;
    if (a > 0 && a < length / 2 && Math.abs(b) < width / 2) under += pts.area(i);
  }
  const style: StairStyle = under > 0.25 * (length / 2) * width ? 'floating' : 'solid';
  return [{ at: [cx, cz], width, length, angle, rise, style, auto: true }];
}
