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
