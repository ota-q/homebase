/**
 * Moving the 3D view from the on-screen pad, as plain sums on the camera and the point it turns round, so they can be
 * tested without a canvas. Positions are [x, y, z]; y is up.
 */
export type V3 = [number, number, number];

const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const len = (a: V3) => Math.hypot(a[0], a[1], a[2]);

/** The view slid across the screen: `right` and `up` as shares of how far away it's looking (the camera and its point together). */
export function slide(cam: V3, target: V3, right: number, up: number): { cam: V3; target: V3 } {
  const f = sub(target, cam), d = len(f) || 1;
  // the screen's right is level; its up is up the screen, tipped back as far as the view looks down
  const fx = f[0] / d, fy = f[1] / d, fz = f[2] / d, h = Math.hypot(fx, fz) || 1;
  const r: V3 = [-fz / h, 0, fx / h];
  const u: V3 = [r[1] * fz - r[2] * fy, r[2] * fx - r[0] * fz, r[0] * fy - r[1] * fx];
  const m: V3 = [(r[0] * right + u[0] * up) * d, (r[1] * right + u[1] * up) * d, (r[2] * right + u[2] * up) * d];
  return { cam: add(cam, m), target: add(target, m) };
}

/** The view turned round its point (`turn`, radians, about the upright) and tilted (`tilt`, radians: positive looks down more). */
export function orbit(cam: V3, target: V3, turn: number, tilt: number): V3 {
  const o = sub(cam, target), d = len(o) || 1;
  let az = Math.atan2(o[0], o[2]), pol = Math.acos(Math.max(-1, Math.min(1, o[1] / d)));
  az += turn;
  // never straight down or up through the floor: 3° short of overhead, 5° short of level from below
  pol = Math.max(0.05, Math.min(Math.PI / 2 + 0.6, pol - tilt));
  return add(target, [d * Math.sin(pol) * Math.sin(az), d * Math.cos(pol), d * Math.sin(pol) * Math.cos(az)]);
}

/** The view brought closer (`k` < 1) or further (`k` > 1), never nearer than 30 cm or further than 150 m. */
export function zoom(cam: V3, target: V3, k: number): V3 {
  const o = sub(cam, target), d = len(o) || 1, to = Math.max(0.3, Math.min(150, d * k)) / d;
  return add(target, [o[0] * to, o[1] * to, o[2] * to]);
}
