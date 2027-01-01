import type { CandleStyle, Lamp, LampFixture, LunaMode, TrackHead } from '../db/schema';
import type { Floorplan, Pt } from './floorplan';
import { roomCeiling, WALL } from './houseModel';
import { inRoom, levelAt, nearestWall } from './planEdit';

export const FIXTURES: Record<LampFixture, { label: string; hint: string }> = {
  bulb: { label: 'Bulb', hint: 'A bare bulb where you tap' },
  table: { label: 'Table lamp', hint: 'Tap a table or shelf' },
  mushroom: { label: 'Glass table lamp', hint: 'Tap a table or shelf: milky glass, a tapered shade on a round base, glowing all over' },
  desk: { label: 'Desk lamp', hint: 'Tap a desk: an angled arm reaches over it' },
  floor: { label: 'Floor lamp', hint: 'Tap the floor' },
  pendant: { label: 'Hanging', hint: 'Hangs from the ceiling over where you tap' },
  paper: { label: 'Paper lantern', hint: 'Hangs from the ceiling over where you tap' },
  lantern: { label: 'Paper lantern, no cord', hint: 'Tap the floor, a table or a shelf: a paper globe resting on it, lit from inside, with no cord' },
  concrete: { label: 'Concrete pendant', hint: 'Hangs from the ceiling over where you tap, on a black cord' },
  strip: { label: 'Light strip', hint: 'Tap a wall, under a cabinet or a shelf edge' },
  puck: { label: 'LED puck', hint: 'Tap the underside of a cabinet or shelf (shines down), a floor or shelf top (shines up), or a wall (shines out of it)' },
  dome: { label: 'Colour puck light', hint: 'Tap a wall, the ceiling, under a shelf, or a desk or shelf top: a frosted dome on a dark base, 10 cm across, in any colour or fading round them all' },
  sconce: { label: 'Wall sconce', hint: 'Tap a wall' },
  updown: { label: 'Up & down wall light', hint: 'Tap a wall: a wooden block flat on it, shining up and down the wall (tapped elsewhere, it goes on the nearest wall)' },
  pot: { label: 'Pot light', hint: 'Recessed in the ceiling over where you tap' },
  sunset: { label: 'Sunset lamp', hint: 'Tap a floor or table to stand it (it shines up), or a wall to fix it sideways' },
  luna: { label: 'LIFX Luna', hint: 'Tap a wall to fix it there, upright or across (tapped elsewhere, it goes on the nearest wall)' },
  galaxy: { label: 'Galaxy projector', hint: 'Tap a floor, table or shelf: it throws a drifting nebula and stars up onto the ceiling' },
  candle: { label: 'Candle', hint: 'Tap a table, shelf or the floor: a candle with a flickering flame (light it or put it out on its card)' },
  salt: { label: 'Salt lamp', hint: 'Tap a table, shelf or the floor: a glowing pink rock of salt on a wooden base' },
  blob: { label: 'Silicone night light', hint: 'Tap a table, shelf or the floor: a soft round glowing blob with little ears and a face' },
  string: { label: 'String lights', hint: 'Tap each spot the string is fixed to (a wall, the ceiling, a railing or a hook), then Done' },
  stake: { label: 'Stake spotlight', hint: 'Tap the ground or a planter: a black spot on a spike, aimed up at the wall or plant nearest it' },
  flood: { label: 'Flood light', hint: 'Tap the ground to stand it, aimed at the nearest wall, or a wall to fix it there, shining out and down' },
  track: { label: 'Track light', hint: 'A rail on the ceiling over where you tap, with spots and pendants hung on it' },
};

/** Coloured light presets, besides white at a colour temperature. */
export const LIGHT_COLORS: [string, string][] = [
  ['Red', '#ff3b30'], ['Amber', '#ff9f0a'], ['Yellow', '#ffd60a'], ['Green', '#30d158'],
  ['Teal', '#40c8e0'], ['Blue', '#0a84ff'], ['Purple', '#bf5af2'], ['Pink', '#ff5fa2'],
];

/** The ceiling over a point: the room's ceiling height on its level, else the level's. */
export function ceilingOver(plan: Floorplan, level: number, p: Pt): number {
  const lvl = plan.levels[level];
  if (!lvl) return 2.5;
  const r = lvl.rooms.find((x) => inRoom(x, p));
  const above = plan.levels[level + 1]?.y;
  const h = r ? roomCeiling(r, lvl) : lvl.height;
  return Math.min(lvl.y + h, above ?? Infinity);
}

/**
 * Where a lamp of this kind goes for a tap at `hit` on a surface facing `n` (unit, world):
 * the light's position plus what it's fixed to.
 */
export function placeLamp(fixture: LampFixture, plan: Floorplan | undefined, hit: [number, number, number], n: [number, number, number]): Pick<Lamp, 'position' | 'mount' | 'yaw' | 'length' | 'sideways' | 'tilt'> {
  const [x, y, z] = hit, p: Pt = [x, z];
  const level = plan ? levelAt(plan, y) : 0;
  const ceil = plan ? ceilingOver(plan, level, p) : 2.5;
  const onWall = Math.abs(n[1]) < 0.6;
  const facing = Math.atan2(n[0], n[2]); // yaw of the wall's face
  switch (fixture) {
    case 'table': return { position: [x, y + 0.42, z], mount: y };
    case 'candle': return { position: [x, y + CANDLE_FLAME.pillar, z], mount: y };
    case 'salt': return { position: [x, y + SALT_LIGHT, z], mount: y };
    case 'mushroom': return { position: [x, y + MUSHROOM_LIGHT, z], mount: y };
    case 'blob': return { position: [x, y + BLOB_LIGHT, z], mount: y };
    case 'lantern': return { position: [x, y + LANTERN_LIGHT, z], mount: y };
    case 'updown': {
      // flat on the wall tapped (or the nearest), its middle at the height tapped, else 1.6 m up
      const floorY = plan?.levels[level]?.y ?? 0, half = UPDOWN_SIZE[1] / 2;
      const wy = onWall ? Math.min(Math.max(y, floorY + half + 0.1), ceil - half - 0.15) : floorY + 1.6;
      const { at, yaw } = onNearWall(plan, level, p, n, onWall, UPDOWN_SIZE[2] / 2);
      return { position: [at[0], wy, at[1]], mount: undefined, yaw };
    }
    // the head over where you tap, its base a little behind, square to the main walls
    case 'desk': return { position: [x, y + 0.36, z], mount: y, yaw: -(plan?.angle ?? 0) };
    case 'floor': return { position: [x, (plan?.levels[level]?.y ?? y) + 1.5, z], mount: plan?.levels[level]?.y ?? y };
    case 'pendant': return { position: [x, Math.max(y + 0.9, ceil - 0.7), z], mount: ceil };
    case 'concrete': return { position: [x, Math.max(y + 0.9, ceil - 0.75), z], mount: ceil };
    case 'paper': return { position: [x, Math.max(y + 0.9, ceil - 0.65), z], mount: ceil };
    case 'pot': return { position: [x, ceil - 0.03, z], mount: ceil };
    // a ceiling rail square to the main walls (three turns the other way to the plan)
    case 'track': return { position: [x, ceil - 0.02, z], mount: ceil, yaw: -(plan?.angle ?? 0), length: 1.5 };
    case 'sunset': {
      if (onWall) {
        // fixed to the wall at the height tapped (kept off the floor and ceiling), shining straight out of it
        const floorY = plan?.levels[level]?.y ?? 0, wy = Math.min(Math.max(y, floorY + 0.3), ceil - 0.25);
        return { position: [x + n[0] * 0.1, wy, z + n[2] * 0.1], yaw: facing, sideways: true, mount: undefined };
      }
      // on its stand, the head 32 cm up, tipped towards the nearest wall so the circle lands on it
      return { position: [x, y + SUNSET_STAND, z], mount: y, yaw: plan ? towardsWall(plan, level, p) : 0, sideways: false, tilt: SUNSET_TILT };
    }
    case 'stake':
      // pushed into the ground where you tap, its head a hand up, aimed up at the nearest wall
      return { position: [x, y + STAKE_HEAD, z], mount: y, yaw: plan ? towardsWall(plan, level, p) : 0, sideways: false, tilt: STAKE_TILT };
    case 'flood': {
      if (onWall) {
        // on its bracket on the wall, at the height tapped (2.2 m off the floor by default), aimed out and down
        const floorY = plan?.levels[level]?.y ?? 0, wy = Math.min(Math.max(y, floorY + 0.4), ceil - 0.2);
        return { position: [x + n[0] * 0.08, wy, z + n[2] * 0.08], yaw: facing, sideways: true, mount: undefined, tilt: FLOOD_WALL_TILT };
      }
      return { position: [x, y + FLOOD_HEAD, z], mount: y, yaw: plan ? towardsWall(plan, level, p) : 0, sideways: false, tilt: FLOOD_TILT };
    }
    case 'galaxy': {
      // on what you tap, tipped a little away from the nearest wall, so it throws over the room; tapped on a wall, it
      // stands on the floor just in front of it
      if (onWall) {
        const floorY = plan?.levels[level]?.y ?? 0;
        return { position: [x + n[0] * 0.3, floorY + GALAXY_STAND, z + n[2] * 0.3], mount: floorY, yaw: facing, sideways: false, tilt: GALAXY_TILT };
      }
      const yaw = plan ? towardsWall(plan, level, p) + Math.PI : 0;
      return { position: [x, y + GALAXY_STAND, z], mount: y, yaw, sideways: false, tilt: GALAXY_TILT };
    }
    // stands on what you tap, its lit face turned away from the nearest wall, into the room
    case 'luna': {
      // fixed flat to a wall: the one tapped, at the height tapped, or the nearest at 1.3 m off the floor; always on
      // the room's side of the wall, even when it was tapped from outside
      const floorY = plan?.levels[level]?.y ?? 0, k = LUNA_SIZE[2] / 2 + 0.004;
      const half = LUNA_SIZE[1] / 2, wy = onWall ? Math.min(Math.max(y, floorY + half + 0.1), ceil - half - 0.05) : floorY + 1.3;
      const { at, yaw } = onNearWall(plan, level, p, n, onWall, k);
      return { position: [at[0], wy, at[1]], mount: undefined, yaw, sideways: true };
    }
    case 'puck': case 'dome': {
      // on a wall it lies flat against it, shining straight out
      const [dn, upk, wk] = PUCK_GAP[fixture];
      if (onWall) return { position: [x + n[0] * wk, y, z + n[2] * wk], yaw: facing, sideways: true, mount: undefined };
      return n[1] < -0.6 ? { position: [x, y - dn, z], mount: y, sideways: false } : { position: [x, y + upk, z], mount: y, sideways: false };
    }
    case 'sconce': {
      if (onWall) return { position: [x + n[0] * 0.12, Math.min(Math.max(y, (plan?.levels[level]?.y ?? 0) + 1.6), ceil - 0.3), z + n[2] * 0.12], yaw: facing };
      const w = plan ? nearestWall(plan, level, p, 3) : undefined;
      return { position: [x, (plan?.levels[level]?.y ?? 0) + 1.7, z], yaw: w ? facing : 0 };
    }
    case 'strip': {
      // runs along the wall it's on (or the nearest), just off its face
      // a strip's length is its local x; turned by the wall's facing it runs along the wall (three turns the other way to the plan)
      const along = onWall ? facing : -(plan?.angle ?? 0);
      // stuck flat on the wall (half its thickness out)
      const off = onWall ? 0.006 : 0;
      return { position: [x + n[0] * off, y + (n[1] < -0.6 ? -0.012 : 0.012), z + n[2] * off], yaw: along, length: 1.5, mount: y };
    }
    default: return { position: [x + n[0] * 0.2, y + n[1] * 0.2, z + n[2] * 0.2] };
  }
}

/**
 * Where something fixed flat to a wall goes, its middle `k` out from the wall's face: on the wall tapped, or the
 * nearest one, always on the room's side of it (even when tapped from outside). `yaw` turns its front (+z) out of it.
 */
function onNearWall(plan: Floorplan | undefined, level: number, p: Pt, n: [number, number, number], onWall: boolean, k: number): { at: Pt; yaw: number } {
  const w = plan && nearestWall(plan, level, p, onWall ? 0.4 : 3);
  if (plan && w) {
    const r = plan.levels[level].rooms[w.ref.room], loop = w.ref.loop < 0 ? r.outline : r.holes[w.ref.loop];
    const a = loop[w.edge], b = loop[(w.edge + 1) % loop.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const u: Pt = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], q: Pt = [a[0] + u[0] * w.d, a[1] + u[1] * w.d];
    let m: Pt = [-u[1], u[0]];
    if (!inRoom(r, [q[0] + m[0] * 0.05, q[1] + m[1] * 0.05])) m = [-m[0], -m[1]];
    return { at: [q[0] + m[0] * k, q[1] + m[1] * k], yaw: Math.atan2(m[0], m[1]) };
  }
  return { at: [p[0] + n[0] * k, p[1] + n[2] * k], yaw: onWall ? Math.atan2(n[0], n[2]) : 0 };
}

const norm360 = (d: number) => ((Math.round(d) % 360) + 360) % 360;

/** A lamp's turn measured from the plan's main walls, degrees 0–359 (three turns the other way to the plan). */
export const lampTurn = (l: Pick<Lamp, 'yaw'>, planAngle: number) => norm360(((-(l.yaw ?? 0) - planAngle) * 180) / Math.PI);

/**
 * Turn a lamp to `degrees` from the main walls (snapped to `snap`, 0 = free), about its own light.
 * An aimed light's target swings round with it.
 */
export function turnLamp(l: Pick<Lamp, 'yaw' | 'position' | 'target'>, degrees: number, planAngle: number, snap = 0): Pick<Lamp, 'yaw' | 'target'> {
  const d = snap > 0 ? Math.round(degrees / snap) * snap : degrees;
  const yaw = -((norm360(d) * Math.PI) / 180) - planAngle, by = yaw - (l.yaw ?? 0);
  if (!l.target) return { yaw };
  const [x, , z] = l.position, dx = l.target[0] - x, dz = l.target[2] - z, c = Math.cos(by), s = Math.sin(by);
  const r = (n: number) => Math.round(n * 1000) / 1000;
  // three's rotation.y: x' = x cos + z sin, z' = −x sin + z cos
  return { yaw, target: [r(x + dx * c + dz * s), l.target[1], r(z - dx * s + dz * c)] };
}

// ---- stake spotlights and flood lights

/** How high a stake spotlight's head stands above the ground, m. */
export const STAKE_HEAD = 0.2;
/** How high a flood light's pivot stands over what it stands on, m. */
export const FLOOD_HEAD = 0.14;
/** How far each is tipped from straight up, new, degrees: a stake spot looks up a wall, a flood light at it, and one on a wall out and down. */
export const STAKE_TILT = 35;
export const FLOOD_TILT = 70;
export const FLOOD_WALL_TILT = 125;
/** Half the angle of each one's beam, radians. */
export const BEAM: Record<'stake' | 'flood', number> = { stake: 0.32, flood: 0.85 };

/** Which way an aimed light's beam leaves its head, in its own (turned) frame: up, tipped `tilt` degrees towards its front (+z). */
export function aimDir(l: Pick<Lamp, 'tilt' | 'fixture'>): [number, number, number] {
  const t = ((l.tilt ?? (l.fixture === 'flood' ? FLOOD_TILT : STAKE_TILT)) * Math.PI) / 180;
  return [0, Math.cos(t), Math.sin(t)];
}

// ---- sunset lamps

/** How high a sunset lamp's head stands above what it stands on, m. */
export const SUNSET_STAND = 0.32;
/** How far a new standing sunset lamp's head tips from straight up, degrees. */
export const SUNSET_TILT = 40;
/** The circle grows this much wider for every metre it's thrown. */
export const SUNSET_SPREAD = 0.62;

/** Gradients to start from, centre to edge. The first is the default. */
export const SUNSET_PRESETS: { name: string; colors: [string, string, string] }[] = [
  { name: 'Rainbow', colors: ['#e6fdff', '#3f6dff', '#ff4fd8'] },
  { name: 'Sunset', colors: ['#ffe9a8', '#ff7b39', '#d6336c'] },
  { name: 'Sunset red', colors: ['#ffd1a1', '#ff4b2b', '#8e1b3a'] },
  { name: 'Golden', colors: ['#fff7da', '#ffc23d', '#ff7a1a'] },
  { name: 'Ocean', colors: ['#e9fffb', '#21c7c7', '#2b3fd6'] },
  { name: 'Moon', colors: ['#ffffff', '#eef1ff', '#b9c5ff'] },
];

export const sunsetColors = (l: Pick<Lamp, 'gradient'>): [string, string, string] => l.gradient ?? SUNSET_PRESETS[0].colors;

/**
 * Which way a sunset lamp's beam leaves its head, in the lamp's own (turned) frame: on its stand, up and tipped
 * `tilt` degrees towards its front (+z); on a wall, straight out of it (+z).
 */
export function sunsetDir(l: Pick<Lamp, 'tilt' | 'sideways'>): [number, number, number] {
  if (l.sideways) return [0, 0, 1];
  const t = ((l.tilt ?? SUNSET_TILT) * Math.PI) / 180;
  return [0, Math.cos(t), Math.sin(t)];
}

/** The yaw (three's rotation.y) that turns a lamp's front towards the nearest wall of the room it's in. */
function towardsWall(plan: Floorplan, level: number, p: Pt): number {
  const w = nearestWall(plan, level, p, 50);
  if (!w) return -plan.angle;
  const r = plan.levels[level].rooms[w.ref.room], loop = w.ref.loop < 0 ? r.outline : r.holes[w.ref.loop];
  const a = loop[w.edge], b = loop[(w.edge + 1) % loop.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  const q: Pt = [a[0] + ((b[0] - a[0]) * w.d) / L, a[1] + ((b[1] - a[1]) * w.d) / L];
  // local +z turns to (sin yaw, cos yaw)
  return Math.atan2(q[0] - p[0], q[1] - p[1]);
}

// ---- galaxy projectors

/** How high a galaxy projector's light (the middle of its body) stands above what it stands on, m. */
export const GALAXY_STAND = 0.122;
/** How far a new galaxy projector tips from straight up, degrees. */
export const GALAXY_TILT = 18;
/** Its nebula grows this much wider for every metre it's thrown (it fills much of a ceiling). */
export const GALAXY_SPREAD = 2;

/** Nebula colours, from the brightest wisps to the deep background. The first is the default. */
export const GALAXY_PRESETS: { name: string; colors: [string, string, string] }[] = [
  { name: 'Aurora', colors: ['#d8fff2', '#19d6a8', '#1d4fff'] },
  { name: 'Ocean', colors: ['#e3fbff', '#22b8ff', '#1b2fb8'] },
  { name: 'Nebula', colors: ['#ffd6f5', '#b44dff', '#2a1a9c'] },
  { name: 'Ember', colors: ['#fff0c9', '#ff7a2e', '#8f1d5c'] },
  { name: 'Forest', colors: ['#f0ffd6', '#5bd65a', '#0f6b5a'] },
];
export const galaxyColors = (l: Pick<Lamp, 'gradient'>): [string, string, string] => l.gradient ?? GALAXY_PRESETS[0].colors;

// ---- LED pucks

export type PuckFacing = 'down' | 'up' | 'wall';
/**
 * How far a puck's light sits from what it's fixed to: below a shelf or ceiling, above a top, off a wall. An LED
 * puck's light is its middle; a colour puck's is the face of its base, the dome standing out from there.
 */
export const PUCK_GAP: Record<'puck' | 'dome', [number, number, number]> = { puck: [0.015, 0.02, 0.008], dome: [0.002, 0.002, 0.002] };
/** A colour puck light: across, and from its base to the top of its dome, m. */
export const DOME_SIZE = { w: 0.1, h: 0.035 };
/** Which way a puck shines: down from under a cabinet, up from a floor or shelf, or out of a wall it's fixed to. */
export function puckFacing(l: Pick<Lamp, 'sideways' | 'mount' | 'position'>): PuckFacing {
  if (l.sideways) return 'wall';
  return (l.mount ?? l.position[1]) > l.position[1] ? 'down' : 'up';
}
/**
 * Turn a puck to shine another way, where it is: under the surface it's on (down), on top of it (up), or onto the
 * nearest wall's face, shining out (wall). Undefined when there's no wall near enough to fix it to.
 */
export function facePuck(plan: Floorplan | undefined, l: Lamp, way: PuckFacing): Partial<Lamp> | undefined {
  const [x, y, z] = l.position;
  const [dn, upk, wk] = PUCK_GAP[l.fixture === 'dome' ? 'dome' : 'puck'];
  if (way === 'down') return { sideways: false, mount: Math.round((y + dn) * 1000) / 1000 };
  if (way === 'up') return { sideways: false, mount: Math.round((y - upk) * 1000) / 1000 };
  if (!plan) return undefined;
  const level = levelAt(plan, y), w = nearestWall(plan, level, [x, z], 1.5);
  if (!w) return undefined;
  const room = plan.levels[level].rooms[w.ref.room], loop = w.ref.loop < 0 ? room.outline : room.holes[w.ref.loop];
  const a = loop[w.edge], b = loop[(w.edge + 1) % loop.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  const u: Pt = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], q: Pt = [a[0] + u[0] * w.d, a[1] + u[1] * w.d];
  // the plan's line is the wall's inside face, and the wall is built outwards from it: a puck in the room goes on
  // that face, one outside it on the wall's outer face, a wall's thickness further out
  let n: Pt = [-u[1], u[0]];
  if (!inRoom(room, [q[0] + n[0] * 0.05, q[1] + n[1] * 0.05])) n = [-n[0], -n[1]];
  const out = !inRoom(room, [x, z]) && w.ref.loop < 0, k = out ? WALL + wk : wk;
  if (out) n = [-n[0], -n[1]];
  const r = (v: number) => Math.round(v * 1000) / 1000;
  // flat on the wall, 8 mm off its face, shining out of it
  return { sideways: true, mount: undefined, yaw: Math.atan2(n[0], n[1]), position: [r(q[0] + n[0] * k), y, r(q[1] + n[1] * k)] };
}

// ---- moving lamps

/** Fixed to a wall: sconces, LIFX Lunas, sunset lamps and pucks fixed sideways, and light strips run along a wall's face. */
export function onWallLamp(plan: Floorplan, l: Pick<Lamp, 'fixture' | 'sideways' | 'position' | 'mount'>): boolean {
  const f = l.fixture ?? 'bulb';
  if (f === 'sconce' || f === 'luna' || ((f === 'sunset' || f === 'puck' || f === 'dome' || f === 'flood') && l.sideways)) return true;
  if (f !== 'strip') return false;
  const [x, y, z] = l.position;
  return !!nearestWall(plan, levelAt(plan, Math.min(y, l.mount ?? y) + 0.01), [x, z], 0.06);
}

/**
 * Where a dragged lamp goes for the pointer at `to` (floor plan x, z), at the same height: a lamp on a wall slides
 * along the nearest wall (and turns to face out of it), anything else follows the pointer but stays in its room.
 * An aimed light's target moves with it. Undefined when it can't go there.
 */
export function slideLamp(plan: Floorplan, l: Lamp, to: Pt): Pick<Lamp, 'position' | 'target' | 'yaw'> | undefined {
  // string lights move whole, anchors and all
  if (l.fixture === 'string') return { position: [Math.round(to[0] * 1000) / 1000, l.position[1], Math.round(to[1] * 1000) / 1000] };
  const [x, y, z] = l.position, level = levelAt(plan, Math.min(y, l.mount ?? y) + 0.01);
  const rooms = plan.levels[level]?.rooms ?? [];
  let p: Pt = to, yaw = l.yaw;
  if (onWallLamp(plan, l)) {
    const w = nearestWall(plan, level, to, 3);
    if (!w) return undefined;
    const room = rooms[w.ref.room], loop = w.ref.loop < 0 ? room.outline : room.holes[w.ref.loop];
    const a = loop[w.edge], b = loop[(w.edge + 1) % loop.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const u: Pt = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], q: Pt = [a[0] + u[0] * w.d, a[1] + u[1] * w.d];
    // the wall's face into the room
    let n: Pt = [-u[1], u[0]];
    if (!inRoom(room, [q[0] + n[0] * 0.05, q[1] + n[1] * 0.05])) n = [-n[0], -n[1]];
    const off = nearestWall(plan, level, [x, z], 0.5)?.dist ?? 0.1;
    p = [q[0] + n[0] * off, q[1] + n[1] * off];
    yaw = Math.atan2(n[0], n[1]);
  } else {
    const from = rooms.findIndex((r) => inRoom(r, [x, z]));
    if (from >= 0 && !inRoom(rooms[from], to)) return undefined;
  }
  const r = (v: number) => Math.round(v * 1000) / 1000, dx = p[0] - x, dz = p[1] - z;
  return {
    position: [r(p[0]), y, r(p[1])],
    ...(l.target ? { target: [r(l.target[0] + dx), l.target[1], r(l.target[2] + dz)] as [number, number, number] } : {}),
    ...(yaw !== l.yaw ? { yaw } : {}),
  };
}

// ---- height off the floor

/** Stands on something (a floor, table or shelf below its light), rather than hanging or fixed to a wall. */
const standing = (l: Pick<Lamp, 'mount' | 'position'>) => l.mount !== undefined && l.mount < l.position[1];

/** Recessed in the ceiling or a rail on it: there's no height to choose. */
/** What's on a track light: its own list, or `heads` spots spread evenly, tipped one way then the other. */
export function trackHeads(l: Pick<Lamp, 'length' | 'heads' | 'track'>): TrackHead[] {
  if (l.track) return l.track;
  const L = l.length ?? 1.5, n = Math.max(1, l.heads ?? Math.max(2, Math.round(L / 0.45)));
  return Array.from({ length: n }, (_, k) => ({ kind: 'spot' as const, at: -L / 2 + (L * (k + 0.5)) / n, aim: k % 2 ? 13 : -13 }));
}
export const TRACK_KINDS: Record<TrackHead['kind'], string> = { spot: 'Spot', concrete: 'Concrete pendant', pendant: 'Metal pendant', paper: 'Paper lantern' };
/** A pendant's cord below the rail when it's hung, m. */
export const TRACK_DROP = 0.6;

export const ceilingFixed = (l: Pick<Lamp, 'fixture'>) => l.fixture === 'pot' || l.fixture === 'track' || l.fixture === 'string';

function lampFloor(plan: Floorplan | undefined, l: Pick<Lamp, 'mount' | 'position'>) {
  const [, y] = l.position, low = Math.min(y, l.mount ?? y);
  const level = plan ? levelAt(plan, low + 0.01) : 0;
  return { level, y: plan?.levels[level]?.y ?? 0 };
}

/** How high a lamp is off its floor, m: a standing lamp from its base, anything else (hanging, on a wall) from its light. */
export function lampLift(plan: Floorplan | undefined, l: Pick<Lamp, 'mount' | 'position'>): number {
  const base = standing(l) ? l.mount! : l.position[1];
  return Math.round((base - lampFloor(plan, l).y) * 1000) / 1000;
}

/**
 * Raise or lower a lamp to `h` m off its floor. A standing lamp moves whole (stand and all); a hanging one keeps
 * hanging from the ceiling on a longer or shorter cord. Kept under the ceiling.
 */
export function liftLamp(plan: Floorplan | undefined, l: Lamp, h: number): Pick<Lamp, 'position' | 'mount' | 'target'> {
  const [x, y, z] = l.position, floor = lampFloor(plan, l);
  const ceil = plan ? ceilingOver(plan, floor.level, [x, z]) : floor.y + 2.5;
  const hanging = l.mount !== undefined && l.mount > y;
  const top = hanging ? l.mount! - 0.05 : ceil - 0.03;
  let dy = floor.y + Math.max(0, h) - (standing(l) ? l.mount! : y);
  dy = Math.min(dy, top - y);
  const r = (v: number) => Math.round(v * 1000) / 1000;
  return {
    position: [x, r(y + dy), z],
    mount: standing(l) ? r(l.mount! + dy) : l.mount,
    ...(l.target ? { target: [l.target[0], r(l.target[1] + dy), l.target[2]] as [number, number, number] } : {}),
  };
}

// ---- lamps placed as furniture

/** How high (off its floor) a ceiling fitting goes: up against the ceiling, a long pendant's shade no lower than 1 m below it. */
export function ceilingLift(plan: Floorplan, level: number, at: [number, number], h: number): number {
  const floor = plan.levels[level]?.y ?? 0, ceil = ceilingOver(plan, level, at) - floor;
  return Math.max(0, Math.round((ceil - Math.min(h, 1)) * 100) / 100);
}

// ---- LIFX Luna

/** About the size of a LIFX Luna hung upright: a pill-shaped panel, width, height, depth, m (across: width and height swap). */
export const LUNA_SIZE: [number, number, number] = [0.2, 0.34, 0.045];
export const LUNA_MODES: [LunaMode, string][] = [['colour', 'Colour'], ['gradient', 'Gradient'], ['cloud', 'Cloud'], ['fire', 'Fire']];
/** Clouds' colours to start from: soft blues and pinks drifting over each other. */
export const LUNA_CLOUD: [string, string, string] = ['#bfe6ff', '#6f86ff', '#ff8fd0'];
export const LUNA_FIRE: [string, string, string] = ['#ffd25a', '#ff7a1a', '#c81e05'];
export const lunaMode = (l: Pick<Lamp, 'lunaMode'>): LunaMode => l.lunaMode ?? 'gradient';
/** The three colours its face and light are made of, top to bottom (one colour: the light's own, three times). */
export function lunaColors(l: Pick<Lamp, 'lunaMode' | 'gradient' | 'color'>, white = '#fff1dc'): [string, string, string] {
  const m = lunaMode(l);
  if (m === 'fire') return LUNA_FIRE;
  if (m === 'colour') { const c = l.color ?? white; return [c, c, c]; }
  return l.gradient ?? (m === 'cloud' ? LUNA_CLOUD : sunsetColors(l));
}

// ---- candles and salt lamps

export const CANDLES: Record<CandleStyle, string> = { pillar: 'Pillar', taper: 'Taper', tea: 'Tea light' };
/** How high a candle's flame (its light) is above what it stands on, by style, m. */
export const CANDLE_FLAME: Record<CandleStyle, number> = { pillar: 0.168, taper: 0.322, tea: 0.03 };
/** How high a salt lamp's light (the middle of its rock) is above what it stands on, m. */
export const SALT_LIGHT = 0.13;
/** What a new candle or salt lamp starts as: a dim, very warm light. */
export const GLOW_START: Partial<Record<LampFixture, Partial<Lamp>>> = {
  candle: { intensity: 0.15, kelvin: 1850, castShadow: false, candle: 'pillar' },
  salt: { intensity: 0.4, kelvin: 2000 },
  string: { intensity: 2, kelvin: 2200, castShadow: false },
  mushroom: { intensity: 0.6, kelvin: 2700 },
  updown: { intensity: 1.2, kelvin: 3000 },
  blob: { intensity: 0.25, color: '#ff3b30', castShadow: false },
  dome: { intensity: 0.5, color: '#ff3fd0', fade: true, castShadow: false },
};

/** How high a glass table lamp's light (in its shade) is above what it stands on, m. */
export const MUSHROOM_LIGHT = 0.19;
/** How high a silicone night light's light (its middle) is above what it stands on, m. */
export const BLOB_LIGHT = 0.065;
/** A cordless paper lantern's light: the middle of its globe, half its height over what it rests on. */
export const LANTERN_LIGHT = 0.21;
/** An up & down wall light's block: width, height, depth out from the wall, m (7.87 × 4.3 × 1.3 in). */
export const UPDOWN_SIZE: [number, number, number] = [0.2, 0.109, 0.033];
export const candleStyle = (l: Pick<Lamp, 'candle'>): CandleStyle => l.candle ?? 'pillar';
