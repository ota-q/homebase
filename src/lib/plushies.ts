import { blobBounds, frontZ, type BlobSpec, type Paint, type Prim, type V3 } from './blob';
import type { Part } from './furniture';

/** Plush toys: a little red octopus, an apricot starfish, a drop of flame. */
export type PlushKind = 'tako' | 'star' | 'flame';
export const PLUSHES: Record<PlushKind, string> = { tako: 'Octopus (Tako)', star: 'Starfish', flame: 'Flame' };

const EYE = '#16171a', WHITE = '#f7f6f2';

const ball = (c: V3, s: V3, color?: string, extra: Partial<Part> = {}): Part => ({ kind: 'ball', c, s, tone: 1, soft: true, ...(color ? { color } : {}), ...extra });

/**
 * A toy's body as one soft shape (its parts melted together, sewn in one piece) in plush fabric, and where its
 * front is: `front(x, y)` gives the z of its surface there, so eyes sit on it.
 */
function soft(prims: Prim[], paints: Paint[], k: number, w: number, h: number) {
  const spec: BlobSpec = { prims, paints, k, cell: +(Math.max(w, h) / 90).toFixed(4) };
  const b = blobBounds(spec);
  const c: V3 = [0, 0, 0], s: V3 = [0, 0, 0];
  for (let i = 0; i < 3; i++) { c[i] = (b.min[i] + b.max[i]) / 2; s[i] = (b.max[i] - b.min[i]) / 2; }
  const part: Part = { kind: 'ball', c, s, tone: 1, soft: true, cloth: 'plush', blob: spec };
  const front = (x: number, y: number) => frontZ(spec, x, y) ?? 0;
  return { part, front };
}

/** An eye on a front: a white with a black pupil and a glint (`white` > 0), or a plain black bead; set into the fabric a little. */
function eye(x: number, y: number, z: number, r: number, white = 0): Part[] {
  if (!white) return [ball([x, y, z - r * 0.15], [r, r * 1.2, r * 0.5], EYE)];
  return [
    ball([x, y, z - white * 0.12], [white, white * 1.15, white * 0.4], WHITE),
    ball([x * 0.96, y - white * 0.12, z + white * 0.2], [r, r * 1.15, r * 0.45], EYE),
    ball([x * 0.96 - r * 0.3, y - white * 0.12 + r * 0.45, z + white * 0.2 + r * 0.4], [r * 0.28, r * 0.28, r * 0.15], WHITE),
  ];
}

export function plushParts(kind: PlushKind, w: number, h: number, d: number): Part[] {
  if (kind === 'tako') return tako(w, h, d);
  // the starfish and fire plushies saved before had other names
  if (kind === 'star' || (kind as string) === 'patrick') return star(w, h, d);
  return flame(w, h, d);
}

/** A round ball of an octopus, eight little nub legs peeping out round its bottom, a cream belly, bead eyes. */
function tako(w: number, h: number, d: number): Part[] {
  const prims: Prim[] = [{ t: 'ell', c: [0, h * 0.5, 0], r: [w * 0.43, h * 0.47, d * 0.43] }];
  const rn = Math.min(w, d) * 0.1;
  for (let i = 0; i < 8; i++) {
    const a = Math.PI / 2 + ((i - 3.5) * Math.PI * 2) / 8, ca = Math.cos(a), sa = Math.sin(a);
    const at = (r: number, y: number): V3 => [ca * w * r, y, sa * d * r];
    // a short round nub from under the body, out onto the floor
    prims.push({ t: 'rod', a: at(0.22, h * 0.16), b: at(0.4, rn + 0.002), ra: rn * 1.15, rb: rn, k: 0.025 });
  }
  const paints: Paint[] = [{ t: 'ell', c: [0, h * 0.3, d * 0.4], r: [w * 0.26, h * 0.17, d * 0.2], color: '#f4e4c4', edge: 0.01 }];
  const { part, front } = soft(prims, paints, 0.04, w, h);
  const ey = h * 0.58, ex = w * 0.13, er = Math.min(w, h) * 0.032;
  const parts = [part, ...eye(-ex, ey, front(-ex, ey), er), ...eye(ex, ey, front(ex, ey), er)];
  const my = ey - h * 0.055;
  parts.push({ kind: 'torus', c: [0, my + h * 0.015, front(0, my) + 0.001], s: [w * 0.025, 0.0028, Math.PI * 0.7], tone: 1, color: EYE, rot: [0, 0, Math.PI * 1.15] });
  return parts;
}

/** A five-armed starfish standing on two of its arms, apricot with pale freckles, bead eyes and a small smile. */
function star(w: number, h: number, d: number): Part[] {
  const cy = h * 0.5, R = Math.min(w, h) * 0.5, th = d * 0.42;
  const prims: Prim[] = [{ t: 'ell', c: [0, cy, 0], r: [R * 0.36, R * 0.36, th] }];
  for (let i = 0; i < 5; i++) {
    // one arm straight up, the others round it; the two lower ones stand it on the floor
    const a = Math.PI / 2 + (i * Math.PI * 2) / 5, ca = Math.cos(a), sa = Math.sin(a);
    const tip = R * 0.86;
    prims.push({ t: 'rod', a: [ca * R * 0.12, cy + sa * R * 0.12, 0], b: [ca * tip, cy + sa * tip, 0], ra: R * 0.26, rb: R * 0.1, sz: (th / (R * 0.26)) * 0.9, k: 0.04 });
  }
  const paints: Paint[] = ([[-0.5, 0.35], [0.45, 0.4], [-0.15, 0.72], [0.2, -0.5], [-0.4, -0.3], [0.62, -0.05], [-0.68, 0.05], [0.05, 0.62]] as const)
    .map(([x, y]): Paint => ({ t: 'ell', c: [x * R, cy + y * R, th], r: [R * 0.045, R * 0.045, d * 0.6], color: '#ffe2bd', edge: 0.003 }));
  const { part, front } = soft(prims, paints, 0.04, w, h);
  const ey = cy + R * 0.08, ex = R * 0.13, er = R * 0.045;
  const parts = [part, ...eye(-ex, ey, front(-ex, ey), er), ...eye(ex, ey, front(ex, ey), er)];
  const my = ey - R * 0.11;
  parts.push({ kind: 'torus', c: [0, my + R * 0.03, front(0, my) + 0.001], s: [R * 0.05, 0.0028, Math.PI * 0.7], tone: 1, color: EYE, rot: [0, 0, Math.PI * 1.15] });
  return parts;
}

/** A single drop of flame: a round coral body drawing up to one soft tip that curls over, peach towards the top, rosy cheeks. */
function flame(w: number, h: number, d: number): Part[] {
  const bodyR: V3 = [w * 0.42, h * 0.3, d * 0.44], by = bodyR[1] + 0.002;
  const prims: Prim[] = [{ t: 'ell', c: [0, by, 0], r: bodyR }];
  // the tip: up from the body, leaning over to one side at the top
  const pts: V3[] = [[0, by, 0], [w * 0.02, h * 0.55, 0], [w * 0.08, h * 0.76, 0], [w * 0.16, h * 0.9, 0], [w * 0.22, h * 0.97, 0]];
  const rs = [w * 0.36, w * 0.25, w * 0.15, w * 0.08, w * 0.04];
  for (let i = 0; i < 4; i++) prims.push({ t: 'rod', a: pts[i], b: pts[i + 1], ra: rs[i], rb: rs[i + 1], sz: 0.8, k: i === 0 ? 0.05 : 0.02 });
  // a little flick on the other side
  prims.push({ t: 'rod', a: [-w * 0.2, h * 0.45, 0], b: [-w * 0.3, h * 0.66, 0], ra: w * 0.1, rb: w * 0.035, sz: 0.7, k: 0.04 });
  const paints: Paint[] = [
    { t: 'band', y0: h * 0.5, y1: h * 1.2, color: '#ff9a76', edge: 0.04 },
    { t: 'band', y0: h * 0.74, y1: h * 1.2, color: '#ffd3a5', edge: 0.04 },
    ...[-1, 1].map((sx): Paint => ({ t: 'ell', c: [sx * w * 0.2, h * 0.22, d * 0.44], r: [w * 0.06, h * 0.035, d * 0.5], color: '#ff8fa3', edge: 0.006 })),
  ];
  const { part, front } = soft(prims, paints, 0.04, w, h);
  const ey = h * 0.3, ex = w * 0.11, er = Math.min(w, h) * 0.035;
  const parts = [part, ...eye(-ex, ey, front(-ex, ey), er), ...eye(ex, ey, front(ex, ey), er)];
  const my = ey - h * 0.07;
  parts.push({ kind: 'torus', c: [0, my + h * 0.02, front(0, my) + 0.001], s: [w * 0.04, 0.0028, Math.PI * 0.7], tone: 1, color: EYE, rot: [0, 0, Math.PI * 1.15] });
  return parts;
}
