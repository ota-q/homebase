import { blobBounds, frontZ, type BlobSpec, type Paint, type Prim, type V3 } from './blob';
import type { Part } from './furniture';

/** Plush toys: a little red octopus, a pink starfish in green shorts, a fire spirit with flames on top. */
export type PlushKind = 'tako' | 'patrick' | 'calcifer';
export const PLUSHES: Record<PlushKind, string> = { tako: 'Octopus (Tako)', patrick: 'Starfish (Patrick)', calcifer: 'Fire (Calcifer)' };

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
  if (kind === 'patrick') return patrick(w, h, d);
  return calcifer(w, h, d);
}

/** A round head swelling down into a skirt, eight plump legs curling up at their tips, a cream belly, bead eyes. */
function tako(w: number, h: number, d: number): Part[] {
  const prims: Prim[] = [
    { t: 'ell', c: [0, h * 0.6, 0], r: [w * 0.4, h * 0.36, d * 0.41] },
    { t: 'ell', c: [0, h * 0.28, 0], r: [w * 0.33, h * 0.18, d * 0.33] },
  ];
  const rl = Math.min(w, d) * 0.12, rt = rl * 0.72;
  for (let i = 0; i < 8; i++) {
    const a = Math.PI / 2 + ((i - 3.5) * Math.PI * 2) / 8, ca = Math.cos(a), sa = Math.sin(a);
    const at = (r: number, y: number): V3 => [ca * w * r, y, sa * d * r];
    // from under the skirt out along the floor, the tip turned up
    prims.push({ t: 'rod', a: at(0.1, h * 0.2), b: at(0.34, rt + 0.002), ra: rl * 1.1, rb: rt, k: 0.05 });
    prims.push({ t: 'rod', a: at(0.34, rt + 0.002), b: at(0.43, rt * 1.9), ra: rt, rb: rt * 0.62, k: 0.02 });
  }
  const paints: Paint[] = [{ t: 'ell', c: [0, h * 0.3, d * 0.36], r: [w * 0.27, h * 0.17, d * 0.2], color: '#f4e4c4', edge: 0.01 }];
  const { part, front } = soft(prims, paints, 0.04, w, h);
  const ey = h * 0.58, ex = w * 0.13, er = Math.min(w, h) * 0.032;
  const parts = [part, ...eye(-ex, ey, front(-ex, ey), er), ...eye(ex, ey, front(ex, ey), er)];
  const my = ey - h * 0.055;
  parts.push({ kind: 'torus', c: [0, my + h * 0.015, front(0, my) + 0.001], s: [w * 0.025, 0.0028, Math.PI * 0.7], tone: 1, color: EYE, rot: [0, 0, Math.PI * 1.15] });
  return parts;
}

/** A plump starfish in one piece: a pointed head, arms and legs swelling out of the body, green shorts with purple flowers. */
function patrick(w: number, h: number, d: number): Part[] {
  const fl = Math.min(1, (d * 0.42) / (w * 0.2));
  const prims: Prim[] = [
    // belly, the head tapering up to a soft point
    { t: 'ell', c: [0, h * 0.36, 0], r: [w * 0.23, h * 0.2, d * 0.42] },
    { t: 'rod', a: [0, h * 0.42, 0], b: [0, h * 0.9, 0], ra: w * 0.19, rb: w * 0.055, sz: fl * 0.8, k: 0.05 },
  ];
  for (const sx of [-1, 1]) {
    // arms out and a little down, ending in a round point
    prims.push({ t: 'rod', a: [sx * w * 0.12, h * 0.56, 0], b: [sx * w * 0.42, h * 0.43, 0], ra: w * 0.11, rb: w * 0.055, sz: fl * 0.75, k: 0.045 });
    // stubby legs, feet on the floor
    const rf = w * 0.1;
    prims.push({ t: 'rod', a: [sx * w * 0.1, h * 0.26, 0], b: [sx * w * 0.16, rf + 0.002, 0], ra: w * 0.13, rb: rf, sz: fl * 0.85, k: 0.04 });
  }
  const top = (x: number, y: number): V3 => [x * w, y * h, d * 0.42];
  const paints: Paint[] = [
    { t: 'band', y0: h * 0.17, y1: h * 0.37, color: '#9ccf4a', edge: 0.006 },
    ...([[0.04, 0.3], [-0.14, 0.23], [0.15, 0.21], [-0.05, 0.19]] as const).map(([x, y]): Paint => ({ t: 'ell', c: top(x, y), r: [w * 0.035, h * 0.028, d * 0.6], color: '#7b4fa3', edge: 0.004 })),
    // an open mouth with a pink tongue in it
    { t: 'ell', c: top(0, 0.49), r: [w * 0.1, h * 0.04, d * 0.6], color: '#6b2430', edge: 0.004 },
    { t: 'ell', c: top(0, 0.465), r: [w * 0.055, h * 0.018, d * 0.6], color: '#e8858f', edge: 0.004 },
  ];
  const { part, front } = soft(prims, paints, 0.05, w, h);
  const parts = [part];
  const ey = h * 0.63, ex = w * 0.055, er = Math.min(w, h) * 0.05;
  for (const sx of [-1, 1]) {
    parts.push(...eye(sx * ex, ey, front(sx * ex, ey), er * 0.42, er));
    const by = ey + er * 1.55, bx = sx * ex * 1.2;
    parts.push({ kind: 'box', c: [bx, by, front(bx, by) - 0.002], s: [er * 0.95, er * 0.2, 0.008], tone: 1, round: 0.002, color: '#2a1e22', rot: [0, 0, sx * -0.25] });
  }
  return parts;
}

/** A round little fire: a soft body whose top rises into fat flame tongues, each swaying and curling to a round tip, yellow towards the top. */
function calcifer(w: number, h: number, d: number): Part[] {
  const bodyR: V3 = [w * 0.36, h * 0.27, d * 0.44], by = bodyR[1] + 0.002;
  const prims: Prim[] = [{ t: 'ell', c: [0, by, 0], r: bodyR }];
  const fsz = 0.62;
  // [x at the base (of w), how high the tip reaches (of h), how far it leans out (of w), its sway, its thickness (of w)]
  const flames: [number, number, number, number, number][] = [
    [0, 0.99, 0.0, 0.06, 0.15], [-0.15, 0.88, -0.1, -0.05, 0.125], [0.15, 0.9, 0.11, 0.05, 0.125], [-0.27, 0.72, -0.15, 0.04, 0.105], [0.27, 0.74, 0.16, -0.04, 0.105],
  ];
  for (const [fx, reach, lean, sway, th] of flames) {
    const x0 = fx * w, y0 = by + bodyR[1] * 0.1 * Math.sqrt(Math.max(0, 1 - (x0 / bodyR[0]) ** 2)), top = h * reach;
    const r0 = th * w, rs = [r0, r0 * 0.86, r0 * 0.64, r0 * 0.42, r0 * 0.26];
    const ts = [0, 0.3, 0.55, 0.78, 1];
    // a lick of flame: out along its lean, swaying one way then flicking back at its tip
    const pts: V3[] = ts.map((t) => [x0 + lean * w * t + sway * w * Math.sin(t * Math.PI * 1.5), y0 + (top - rs[4] - y0) * t, 0] as V3);
    for (let i = 0; i < 4; i++) prims.push({ t: 'rod', a: pts[i], b: pts[i + 1], ra: rs[i], rb: rs[i + 1], sz: fsz, k: i === 0 ? 0.04 : 0.012 });
  }
  // little licks of flame up the cheeks
  for (const sx of [-1, 1]) prims.push({ t: 'rod', a: [sx * w * 0.32, h * 0.36, 0], b: [sx * w * 0.45, h * 0.55, 0], ra: w * 0.07, rb: w * 0.028, sz: fsz, k: 0.035 });
  const paints: Paint[] = [
    { t: 'band', y0: h * 0.58, y1: h * 1.2, color: '#ffb540', edge: 0.03 },
    { t: 'band', y0: h * 0.78, y1: h * 1.2, color: '#ffea92', edge: 0.03 },
    // a wide open mouth
    { t: 'ell', c: [0, h * 0.17, d * 0.44], r: [w * 0.13, h * 0.05, d * 0.5], color: '#b3171a', edge: 0.005 },
  ];
  const { part, front } = soft(prims, paints, 0.04, w, h);
  const parts = [part];
  const ey = h * 0.34, ex = w * 0.14, er = Math.min(w, h) * 0.085;
  for (const sx of [-1, 1]) parts.push(...eye(sx * ex, ey, front(sx * ex, ey), er * 0.42, er));
  return parts;
}
