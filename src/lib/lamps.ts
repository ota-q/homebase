import type { Lamp, LampFixture } from '../db/schema';
import type { Floorplan, Pt } from './floorplan';
import { roomCeiling } from './houseModel';
import { inRoom, levelAt, nearestWall } from './planEdit';

export const FIXTURES: Record<LampFixture, { label: string; hint: string }> = {
  bulb: { label: 'Bulb', hint: 'A bare bulb where you tap' },
  table: { label: 'Table lamp', hint: 'Tap a table or shelf' },
  desk: { label: 'Desk lamp', hint: 'Tap a desk: an angled arm reaches over it' },
  floor: { label: 'Floor lamp', hint: 'Tap the floor' },
  pendant: { label: 'Hanging', hint: 'Hangs from the ceiling over where you tap' },
  paper: { label: 'Paper lantern', hint: 'Hangs from the ceiling over where you tap' },
  strip: { label: 'Light strip', hint: 'Tap a wall, under a cabinet or a shelf edge' },
  puck: { label: 'LED puck', hint: 'Tap the underside of a cabinet or shelf, or a floor spot' },
  sconce: { label: 'Wall sconce', hint: 'Tap a wall' },
  pot: { label: 'Pot light', hint: 'Recessed in the ceiling over where you tap' },
  sunset: { label: 'Sunset lamp', hint: 'Tap a floor or table to stand it (it shines up), or a wall to fix it sideways' },
  track: { label: 'Track light', hint: 'A rail of spots on the ceiling over where you tap, along the walls' },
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
    // the head over where you tap, its base a little behind, square to the main walls
    case 'desk': return { position: [x, y + 0.36, z], mount: y, yaw: -(plan?.angle ?? 0) };
    case 'floor': return { position: [x, (plan?.levels[level]?.y ?? y) + 1.5, z], mount: plan?.levels[level]?.y ?? y };
    case 'pendant': return { position: [x, Math.max(y + 0.9, ceil - 0.7), z], mount: ceil };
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
    case 'puck': return n[1] < -0.6 ? { position: [x, y - 0.015, z], mount: y } : { position: [x, y + 0.02, z], mount: y };
    case 'sconce': {
      if (onWall) return { position: [x + n[0] * 0.12, Math.min(Math.max(y, (plan?.levels[level]?.y ?? 0) + 1.6), ceil - 0.3), z + n[2] * 0.12], yaw: facing };
      const w = plan ? nearestWall(plan, level, p, 3) : undefined;
      return { position: [x, (plan?.levels[level]?.y ?? 0) + 1.7, z], yaw: w ? facing : 0 };
    }
    case 'strip': {
      // runs along the wall it's on (or the nearest), just off its face
      // a strip's length is its local x; turned by the wall's facing it runs along the wall (three turns the other way to the plan)
      const along = onWall ? facing : -(plan?.angle ?? 0);
      const off = onWall ? 0.03 : 0;
      return { position: [x + n[0] * off, y + (n[1] < -0.6 ? -0.012 : 0.012), z + n[2] * off], yaw: along, length: 1.5, mount: y };
    }
    default: return { position: [x + n[0] * 0.2, y + n[1] * 0.2, z + n[2] * 0.2] };
  }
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

/** Is the lamp fixed to a wall or standing against one (within 20 cm of its face)? */
export function lampAgainstWall(plan: Floorplan, l: Pick<Lamp, 'position' | 'mount'>): boolean {
  const [x, y, z] = l.position, level = levelAt(plan, Math.min(y, l.mount ?? y) + 0.01);
  return !!nearestWall(plan, level, [x, z], 0.2);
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
