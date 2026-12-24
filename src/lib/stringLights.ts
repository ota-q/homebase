import type { Lamp } from '../db/schema';

/**
 * String lights: a cable fixed at anchors (a wall, the ceiling, a railing), hanging slack between each pair, with
 * bulbs spaced evenly along it. The anchors are kept relative to the lamp's position (the first anchor), so moving
 * the lamp moves the whole string.
 */
export type Vec = [number, number, number];
export type StringBulb = 'globe' | 'frosted';
export const STRING_BULBS: Record<StringBulb, string> = { globe: 'Clear globe', frosted: 'Small frosted' };
/** How far apart the bulbs are unless set, m: big clear globes, or little frosted ones closer together. */
export const BULB_SPACING: Record<StringBulb, number> = { globe: 0.3, frosted: 0.15 };
/** Bulb radius, m. */
export const BULB_RADIUS: Record<StringBulb, number> = { globe: 0.024, frosted: 0.011 };
/** How much a span droops at its middle unless set, as a share of its length. */
export const STRING_SAG = 0.08;
/** Real lights along a string: about one every this many metres, and never more than `MAX_STRING_LIGHTS`. */
export const STRING_LIGHT_EVERY = 2.5, MAX_STRING_LIGHTS = 3;

export const bulbOf = (l: Pick<Lamp, 'bulb'>): StringBulb => l.bulb ?? 'globe';
export const spacingOf = (l: Pick<Lamp, 'bulb' | 'spacing'>) => Math.max(0.05, l.spacing ?? BULB_SPACING[bulbOf(l)]);
export const sagOf = (l: Pick<Lamp, 'sag'>) => Math.max(0, Math.min(0.4, l.sag ?? STRING_SAG));

/** The anchors where they are (world). */
export const anchorsOf = (l: Pick<Lamp, 'points' | 'position'>): Vec[] =>
  (l.points ?? []).map((p) => [l.position[0] + p[0], l.position[1] + p[1], l.position[2] + p[2]]);

/** The cable as a line through the anchors, each span drooping in a curve (a parabola: near enough a hanging cable's). */
export function cablePath(anchors: Vec[], sag: number, steps = 16): Vec[] {
  if (anchors.length < 2) return anchors.slice();
  const out: Vec[] = [anchors[0]];
  for (let i = 0; i < anchors.length - 1; i++) {
    const a = anchors[i], b = anchors[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    // a span running mostly up and down hangs straighter
    const level = Math.hypot(b[0] - a[0], b[2] - a[2]) / (L || 1), drop = sag * L * level;
    for (let k = 1; k <= steps; k++) {
      const t = k / steps;
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - 4 * drop * t * (1 - t), a[2] + (b[2] - a[2]) * t]);
    }
  }
  return out;
}

const lengthOf = (path: Vec[]) => path.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - path[i][0], p[1] - path[i][1], p[2] - path[i][2]), 0);

/** Points `spacing` apart along the path, the first and last half a spacing in from its ends. */
export function alongPath(path: Vec[], spacing: number, max = 400): Vec[] {
  if (path.length === 1) return [path[0]];
  const total = lengthOf(path), n = Math.min(max, Math.max(1, Math.floor(total / spacing)));
  const first = (total - (n - 1) * spacing) / 2;
  return atDistances(path, Array.from({ length: n }, (_, k) => first + k * spacing));
}

/** Points at these distances along the path (in order). */
function atDistances(path: Vec[], ds: number[]): Vec[] {
  const out: Vec[] = [];
  let i = 0, walked = 0;
  for (const d of ds) {
    while (i < path.length - 2) {
      const seg = Math.hypot(path[i + 1][0] - path[i][0], path[i + 1][1] - path[i][1], path[i + 1][2] - path[i][2]);
      if (walked + seg >= d) break;
      walked += seg; i++;
    }
    const a = path[i], b = path[i + 1] ?? a, seg = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) || 1, t = Math.max(0, Math.min(1, (d - walked) / seg));
    out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]);
  }
  return out;
}

/** Where the bulbs hang (world). */
export function stringBulbs(l: Pick<Lamp, 'points' | 'position' | 'sag' | 'spacing' | 'bulb'>): Vec[] {
  const path = cablePath(anchorsOf(l), sagOf(l));
  return path.length ? alongPath(path, spacingOf(l)) : [];
}

/** The few real lights that stand in for all the bulbs (lighting each bulb would be far too slow), spread along it. */
export function stringLightSpots(l: Pick<Lamp, 'points' | 'position' | 'sag'>): Vec[] {
  const path = cablePath(anchorsOf(l), sagOf(l));
  if (path.length < 2) return path.slice(0, 1);
  const total = lengthOf(path), n = Math.max(1, Math.min(MAX_STRING_LIGHTS, Math.round(total / STRING_LIGHT_EVERY)));
  return atDistances(path, Array.from({ length: n }, (_, k) => (total * (k + 0.5)) / n));
}

/** The string's length along the cable, m. */
export const stringLength = (l: Pick<Lamp, 'points' | 'position' | 'sag'>) => lengthOf(cablePath(anchorsOf(l), sagOf(l)));

/** An anchor added at `at` (world); the first sets where the lamp is. */
export function addAnchor(l: Pick<Lamp, 'points' | 'position'>, at: Vec): Pick<Lamp, 'points' | 'position'> {
  const r = (v: number) => Math.round(v * 1000) / 1000;
  if (!l.points?.length) return { position: [r(at[0]), r(at[1]), r(at[2])], points: [[0, 0, 0]] };
  return { position: l.position, points: [...l.points, [r(at[0] - l.position[0]), r(at[1] - l.position[1]), r(at[2] - l.position[2])]] };
}

/** Anchor `i` moved to `at` (world), the others staying put (the first anchor is where the lamp is). */
export function moveAnchor(l: Pick<Lamp, 'points' | 'position'>, i: number, at: Vec): Pick<Lamp, 'points' | 'position'> {
  const world = anchorsOf(l);
  world[i] = at;
  return rebase(world);
}

/** Anchor `i` taken out. */
export function removeAnchor(l: Pick<Lamp, 'points' | 'position'>, i: number): Pick<Lamp, 'points' | 'position'> {
  const world = anchorsOf(l).filter((_, k) => k !== i);
  return world.length ? rebase(world) : { position: l.position, points: [] };
}

function rebase(world: Vec[]): Pick<Lamp, 'points' | 'position'> {
  const r = (v: number) => Math.round(v * 1000) / 1000, o = world[0];
  return { position: [r(o[0]), r(o[1]), r(o[2])], points: world.map((p) => [r(p[0] - o[0]), r(p[1] - o[1]), r(p[2] - o[2])] as Vec) };
}
