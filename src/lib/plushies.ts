import type { Part } from './furniture';

/** Plush toys: a little red octopus, a pink starfish in green shorts, a fire spirit with flames on top. */
export type PlushKind = 'tako' | 'patrick' | 'calcifer';
export const PLUSHES: Record<PlushKind, string> = { tako: 'Octopus (Tako)', patrick: 'Starfish (Patrick)', calcifer: 'Fire (Calcifer)' };

type P = [number, number][];
/** A lathe's radius (0..1) at height t (0..1) up its profile. */
function radiusAt(profile: P, t: number): number {
  for (let i = 1; i < profile.length; i++) {
    const [r0, y0] = profile[i - 1], [r1, y1] = profile[i];
    if (t <= y1) return y1 === y0 ? r1 : r0 + ((r1 - r0) * (t - y0)) / (y1 - y0);
  }
  return profile[profile.length - 1][0];
}

/** A profile with rows added between its points along a smooth curve (Catmull-Rom), so a round body doesn't facet. */
function smooth(P: P, k = 4): P {
  const out: P = [];
  for (let i = 0; i + 1 < P.length; i++) {
    const p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(P.length - 1, i + 2)];
    for (let j = 0; j < k; j++) {
      const t = j / k, t2 = t * t, t3 = t2 * t;
      const f = (a: number, b: number, c: number, d: number) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      out.push([Math.max(0, f(p0[0], p1[0], p2[0], p3[0])), f(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  out.push(P[P.length - 1]);
  return out.map(([r, y]) => [+r.toFixed(3), +y.toFixed(3)] as [number, number]);
}

/**
 * A round body (a lathe of `profile`, `hw` × `hh` × `hd` half-sizes, its bottom at `y0`), and where its front
 * surface is: `front(x, y)` gives z there, so eyes and a mouth sit on it.
 */
function body(rough: P, hw: number, hh: number, hd: number, y0: number) {
  const profile = smooth(rough);
  const part: Part = { kind: 'lathe', c: [0, y0 + hh, 0], s: [hw, 2 * hh, hd], tone: 1, sq: 2, soft: true, profile };
  const front = (x: number, y: number) => {
    const R = radiusAt(profile, Math.max(0, Math.min(1, (y - y0) / (2 * hh))));
    const a = Math.min(0.98, Math.abs(x) / Math.max(1e-3, R * hw));
    return R * hd * Math.sqrt(1 - a * a);
  };
  return { part, front };
}

const ball = (c: [number, number, number], s: [number, number, number], color?: string, extra: Partial<Part> = {}): Part => ({ kind: 'ball', c, s, tone: 1, soft: true, ...(color ? { color } : {}), ...extra });
const EYE = '#16171a', WHITE = '#f7f6f2';

/** Eyes on a front: a white with a black pupil (`white` > 0), or a plain black bead. */
function eye(x: number, y: number, z: number, r: number, white = 0): Part[] {
  if (!white) return [ball([x, y, z], [r, r * 1.15, r * 0.5], EYE)];
  return [ball([x, y, z], [white, white * 1.15, white * 0.35], WHITE), ball([x * 0.98, y - white * 0.1, z + white * 0.3], [r, r * 1.1, r * 0.4], EYE)];
}

export function plushParts(kind: PlushKind, w: number, h: number, d: number): Part[] {
  const parts: Part[] = [];
  if (kind === 'tako') {
    // an egg of a body, a cream belly low on its front, two bead eyes and a little smile, eight stubby legs round its foot
    const egg: P = [[0, 0], [0.62, 0.02], [0.88, 0.1], [0.99, 0.28], [1, 0.42], [0.95, 0.6], [0.82, 0.76], [0.6, 0.9], [0.3, 0.98], [0, 1]];
    const y0 = h * 0.05, { part, front } = body(egg, w * 0.44, (h - y0) / 2, d * 0.44, y0);
    parts.push(part);
    // the belly: a big flattened patch whose cap just shows through the front
    const by = y0 + (h - y0) * 0.28, bz = d * 0.1;
    parts.push(ball([0, by, front(0, by) - bz * 0.55], [w * 0.28, h * 0.15, bz], '#efe6d2'));
    const ey = y0 + (h - y0) * 0.6, ex = w * 0.13;
    parts.push(...eye(-ex, ey, front(ex, ey), Math.min(w, h) * 0.03), ...eye(ex, ey, front(ex, ey), Math.min(w, h) * 0.03));
    const my = ey - h * 0.04;
    parts.push({ kind: 'torus', c: [0, my + h * 0.015, front(0, my) + 0.002], s: [w * 0.025, 0.0025, Math.PI * 0.7], tone: 1, color: EYE, rot: [0, 0, Math.PI * 1.15] });
    for (let k = 0; k < 8; k++) {
      const a = Math.PI / 2 + ((k - 3.5) * Math.PI * 2) / 8, ca = Math.cos(a), sa = Math.sin(a);
      // legs: x along ca, z along sa (the front is +z), each a squashed ball pointing out
      parts.push(ball([ca * w * 0.38, h * 0.045, sa * d * 0.38], [w * 0.1, h * 0.05, w * 0.07], undefined, { rot: [0, -a, 0] }));
    }
    return parts;
  }
  if (kind === 'patrick') {
    // a pointed body in green shorts with purple flowers, stubby arms out to the sides, short legs, big eyes, an open mouth
    const cone: P = [[0, 0], [0.82, 0.01], [0.97, 0.08], [1, 0.2], [0.9, 0.38], [0.7, 0.56], [0.48, 0.74], [0.28, 0.9], [0.12, 0.98], [0, 1]];
    const y0 = h * 0.09, hh = (h - y0) / 2, hw = w * 0.3, hd = d * 0.45, { part, front } = body(cone, hw, hh, hd, y0);
    parts.push(part);
    // shorts: a band of the lower body, a touch bigger
    const shorts: P = [[0.88, 0], [0.99, 0.15], [1.02, 0.5], [0.98, 1]];
    const sh0 = y0 - h * 0.01, sh1 = y0 + 2 * hh * 0.2;
    parts.push({ kind: 'lathe', c: [0, (sh0 + sh1) / 2, 0], s: [hw * 1.04, sh1 - sh0, hd * 1.05], tone: 1, sq: 2, soft: true, profile: shorts, color: '#9ccf4a' });
    for (const [x, y] of [[0.05, 0.35], [-0.6, 0.6], [0.65, 0.25]] as const) {
      const fx = x * hw, fy = sh0 + (sh1 - sh0) * y;
      parts.push(ball([fx, fy, front(fx, fy) * 1.04 + 0.003], [w * 0.05, h * 0.03, 0.006], '#7b4fa3'));
    }
    // legs
    for (const sx of [-1, 1]) parts.push(ball([sx * hw * 0.45, h * 0.05, 0], [w * 0.08, h * 0.06, d * 0.3]));
    // arms: tapered, pointing out and a little down
    // a lathe's axis is up: turned by θ about z it points (−sin θ, cos θ), so ∓(π/2 + droop) points it out and down
    const arm: P = [[1, 0], [0.97, 0.35], [0.75, 0.7], [0.45, 0.92], [0, 1]], len = w * 0.32, droop = 0.4;
    for (const sx of [-1, 1]) {
      const th = -sx * (Math.PI / 2 + droop), dx = -Math.sin(th), dy = Math.cos(th), bx = sx * hw * 0.55, byy = h * 0.52;
      parts.push({ kind: 'lathe', c: [bx + dx * len / 2, byy + dy * len / 2, 0], s: [h * 0.065, len, d * 0.3], tone: 1, sq: 2, soft: true, profile: smooth(arm), rot: [0, 0, th] });
    }
    // eyes, brows, mouth
    const ey = y0 + 2 * hh * 0.62, ex = hw * 0.25, er = Math.min(w, h) * 0.06;
    for (const sx of [-1, 1]) {
      parts.push(...eye(sx * ex, ey, front(ex, ey), er * 0.45, er));
      parts.push({ kind: 'box', c: [sx * ex * 1.15, ey + er * 1.6, front(ex, ey + er * 1.6) - 0.004], s: [er * 0.9, er * 0.18, 0.01], tone: 1, color: '#2a1e22', rot: [0, 0, sx * -0.25] });
    }
    const my = y0 + 2 * hh * 0.42;
    parts.push(ball([0, my, front(0, my) - 0.006], [hw * 0.42, h * 0.045, 0.016], '#6b2430'));
    parts.push(ball([0, my - h * 0.02, front(0, my) - 0.002], [hw * 0.22, h * 0.018, 0.012], '#e8858f'));
    return parts;
  }
  // calcifer: a soft round blob, five flames rising off its top, big white eyes, a wide red mouth
  const blob: P = [[0, 0], [0.7, 0.01], [0.9, 0.06], [0.99, 0.2], [1, 0.42], [0.96, 0.66], [0.84, 0.85], [0.6, 0.96], [0.3, 1], [0, 1]];
  const top = h * 0.72, hw = w * 0.42, { part, front } = body(blob, hw, top / 2, d * 0.45, 0);
  parts.push(part);
  const flame: P = [[0, 0], [0.9, 0.05], [1, 0.25], [0.8, 0.55], [0.45, 0.82], [0.15, 0.96], [0, 1]];
  // across the top: outer ones low and leaning out (a turn about z tips a flame's top towards −x), the middle three tall
  const flames: [number, number, number, number][] = [[-0.9, 0.55, 0.16, 0.75], [-0.45, 0.86, 0.15, 0.2], [0, 0.95, 0.16, 0], [0.45, 0.86, 0.15, -0.25], [0.9, 0.55, 0.16, -0.75]];
  for (const [fx, fy, r, lean] of flames) {
    const len = (h - top) * (fy > 0.9 ? 1.35 : fy > 0.8 ? 1.2 : 0.85), x = fx * hw * 0.85, y = top * (0.75 + fy * 0.22);
    parts.push({ kind: 'lathe', c: [x - Math.sin(lean) * len * 0.5, y + Math.cos(lean) * len * 0.5, 0], s: [w * r * 0.5, len, d * 0.18], tone: 1, sq: 2, soft: true, profile: smooth(flame), rot: [0, 0, lean] });
  }
  const ey = top * 0.66, ex = hw * 0.34, er = Math.min(w, h) * 0.085;
  for (const sx of [-1, 1]) parts.push(...eye(sx * ex, ey, front(ex, ey), er * 0.42, er));
  const my = top * 0.38;
  parts.push(ball([0, my, front(0, my) - 0.008], [hw * 0.55, top * 0.09, 0.02], '#d3201c'));
  return parts;
}
