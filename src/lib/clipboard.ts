import type { Lamp } from '../db/schema';
import type { Floorplan } from './floorplan';
import { newFurnitureId, type Furniture } from './furniture';
import { moveWithin, roomAt } from './furnitureMove';

type House = Floorplan & { furniture?: Furniture[] };

/** A copy of a piece with its own id, at `at` (or where it was), kept inside the room it lands in. */
export function copyOf(plan: House, f: Furniture, at: [number, number] = f.at): Furniture {
  const room = roomAt(plan, f.level, at) >= 0 ? roomAt(plan, f.level, at) : roomAt(plan, f.level, f.at);
  const q = moveWithin(plan, { ...f, at: f.at }, at, room);
  return { ...structuredClone(f), id: newFurnitureId(), at: [Math.round(q[0] * 1000) / 1000, Math.round(q[1] * 1000) / 1000] };
}

/**
 * Paste: the copied piece set down beside where it was copied from, a step further along each time it's pasted
 * again (so repeated pastes don't stack on top of each other). Returns the new plan and the new piece's id.
 */
export function pasteInto(plan: House, f: Furniture, times: number): { plan: House; id: string } {
  const step = 0.3 * times, a = plan.angle ?? 0;
  // along the plan's own axes, so a paste lines up with the grid
  const to: [number, number] = [f.at[0] + step * (Math.cos(a) - Math.sin(a)), f.at[1] + step * (Math.sin(a) + Math.cos(a))];
  const level = Math.min(f.level, Math.max(0, plan.levels.length - 1));
  const piece = copyOf(plan, { ...f, level }, to);
  return { plan: { ...plan, furniture: [...(plan.furniture ?? []), piece] }, id: piece.id };
}

/**
 * A pasted light: the copied one with its own id, a step further along each time. A light facing a way (a sconce on
 * a wall, a strip) steps along beside itself, so it stays on its wall; any other along the plan's own axes.
 */
export function pasteLamp(l: Lamp, times: number, planAngle: number, id: string): Lamp {
  const step = 0.3 * times;
  const [dx, dz] = l.yaw !== undefined ? [Math.cos(l.yaw) * step, -Math.sin(l.yaw) * step] : [step * (Math.cos(planAngle) - Math.sin(planAngle)), step * (Math.sin(planAngle) + Math.cos(planAngle))];
  const r = (v: number) => Math.round(v * 1000) / 1000;
  const name = /\(copy( \d+)?\)$/.test(l.name) ? l.name : `${l.name} (copy)`;
  return {
    ...structuredClone(l), id, name,
    position: [r(l.position[0] + dx), l.position[1], r(l.position[2] + dz)],
    ...(l.target ? { target: [r(l.target[0] + dx), l.target[1], r(l.target[2] + dz)] as [number, number, number] } : {}),
  };
}
