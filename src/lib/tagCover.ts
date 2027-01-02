import type { Pt } from './floorplan';

/** A flat, level surface that can stand between the view and a room tag: a floor, or a ceiling. */
export interface Cover { y: number; outline: Pt[]; holes: Pt[][] }

function inside(o: Pt[], p: Pt): boolean {
  let c = false;
  for (let i = 0, j = o.length - 1; i < o.length; j = i++) {
    const [xi, zi] = o[i], [xj, zj] = o[j];
    if ((zi > p[1]) !== (zj > p[1]) && p[0] < ((xj - xi) * (p[1] - zi)) / (zj - zi) + xi) c = !c;
  }
  return c;
}

/**
 * Is a tag at `tag` hidden from a camera at `cam` by one of `covers`: does the straight line between them pass
 * through one (inside its outline, not through one of its holes)? Surfaces level with the tag itself don't count.
 */
export function covered(cam: [number, number, number], tag: [number, number, number], covers: Cover[]): boolean {
  const lo = Math.min(cam[1], tag[1]), hi = Math.max(cam[1], tag[1]), dy = cam[1] - tag[1];
  if (Math.abs(dy) < 1e-6) return false;
  for (const c of covers) {
    if (c.y <= lo + 0.01 || c.y >= hi - 0.01) continue;
    const t = (c.y - tag[1]) / dy, p: Pt = [tag[0] + (cam[0] - tag[0]) * t, tag[2] + (cam[2] - tag[2]) * t];
    if (inside(c.outline, p) && !c.holes.some((h) => inside(h, p))) return true;
  }
  return false;
}
