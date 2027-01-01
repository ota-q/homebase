import type { Pt } from './floorplan';
import type { Stair } from './openings';

/**
 * A stair is one straight flight, or two flights round a square corner landing. Everything here is
 * world x/z; `across` is to the right looking up the first flight.
 */
export interface Flight {
  /** centre of its footprint */
  at: Pt;
  /** direction of the climb, radians (0 = +x) */
  angle: number;
  length: number;
  width: number;
  /** treads in it, and the height of the floor it starts from (above the level), m */
  steps: number;
  y0: number;
}

export interface StairShape {
  flights: Flight[];
  /** the corner landing: its centre, and the height of its top above the level */
  landing?: { at: Pt; size: number; top: number; angle: number };
  /** Winders: the landing's square cut into three pie-slice steps round its inner corner, each a step up. Their
   * footprints (world x/z, round from the first flight to the second) and the height of each top above the level. */
  winders?: { poly: Pt[]; top: number }[];
  /** rise of each step */
  riser: number;
  /** outline of the whole footprint (counter-clockwise as seen with x right, z up) */
  outline: Pt[];
}

/** Number of steps for a rise (about 18 cm each). */
export const stepCount = (rise: number) => Math.max(2, Math.round(rise / 0.18));

/** Does a corner stair turn on winders? Only with steps enough for three of them and a step in each flight. */
export const hasWinders = (st: Stair) => !!st.turn && !!st.winders && stepCount(st.rise) >= 5;

/** Steps before the landing (or the winders) on a corner stair, kept so each flight has at least one step. */
export function landingSteps(st: Stair): number {
  const n = stepCount(st.rise), turnSteps = hasWinders(st) ? 3 : 1;
  return Math.max(1, Math.min(n - 1 - turnSteps, Math.round(st.landingAfter ?? (n - turnSteps) / 2)));
}

/** The flights (and landing) a stair is made of. */
export function stairShape(st: Stair): StairShape {
  const n = stepCount(st.rise), r = st.rise / n, g = st.length / n, w = st.width;
  const ux = Math.cos(st.angle), uz = Math.sin(st.angle), vx = -uz, vz = ux;
  const P = (u: number, a: number): Pt => [st.at[0] + ux * u + vx * a, st.at[1] + uz * u + vz * a];
  if (!st.turn) {
    const L = st.length / 2;
    return {
      flights: [{ at: st.at, angle: st.angle, length: st.length, width: w, steps: n, y0: 0 }],
      riser: r,
      outline: [P(-L, -w / 2), P(L, -w / 2), P(L, w / 2), P(-L, w / 2)],
    };
  }
  // first flight, then the landing (one step up, a square as wide as the stairs), then the second flight sideways
  // (with winders, that square is three steps instead of one)
  const turnSteps = hasWinders(st) ? 3 : 1;
  const k1 = landingSteps(st), k2 = n - k1 - turnSteps, S = k1 * g + w, u0 = -S / 2, side = st.turn === 'right' ? 1 : -1;
  const uL = u0 + k1 * g + w / 2, L2 = k2 * g;
  const f1: Flight = { at: P(u0 + (k1 * g) / 2, 0), angle: st.angle, length: k1 * g, width: w, steps: k1, y0: 0 };
  const f2: Flight = { at: P(uL, side * (w / 2 + L2 / 2)), angle: st.angle + (side * Math.PI) / 2, length: L2, width: w, steps: k2, y0: (k1 + turnSteps) * r };
  // winders fan out from the square's inner corner, 30° each: p runs on up the first flight, q out to its outer side
  let winders: StairShape['winders'];
  if (turnSteps === 3) {
    const Q = (p: number, q: number) => P(uL - w / 2 + p, side * (w / 2 - q)), t = Math.tan(Math.PI / 6);
    const pivot = Q(0, 0), a = Q(w * t, w), b = Q(w, w * t);
    winders = [
      { poly: [pivot, Q(0, w), a], top: (k1 + 1) * r },
      { poly: [pivot, a, Q(w, w), b], top: (k1 + 2) * r },
      { poly: [pivot, b, Q(w, 0)], top: (k1 + 3) * r },
    ];
  }
  const a = (x: number) => side * x;
  let outline = [P(u0, a(-w / 2)), P(u0 + S, a(-w / 2)), P(u0 + S, a(w / 2 + L2)), P(u0 + S - w, a(w / 2 + L2)), P(u0 + S - w, a(w / 2)), P(u0, a(w / 2))];
  if (side < 0) outline = outline.reverse();
  return { flights: [f1, f2], landing: { at: P(uL, 0), size: w, top: (k1 + turnSteps) * r, angle: st.angle }, winders, riser: r, outline };
}

/** Is a point inside a stair's footprint (grown by `pad`)? */
export function onStair(st: Stair, p: Pt, pad = 0): boolean {
  const { flights, landing } = stairShape(st);
  const inRect = (at: Pt, angle: number, l: number, w: number) => {
    const dx = p[0] - at[0], dz = p[1] - at[1], c = Math.cos(angle), s = Math.sin(angle);
    return Math.abs(dx * c + dz * s) <= l / 2 + pad && Math.abs(-dx * s + dz * c) <= w / 2 + pad;
  };
  return flights.some((f) => inRect(f.at, f.angle, f.length, f.width)) || (!!landing && inRect(landing.at, landing.angle, landing.size, landing.size));
}

/** For drawing a stair from above: lines across at each step, and the walking line up it (bottom to top). */
export function stairLines(st: Stair): { treads: [Pt, Pt][]; path: Pt[] } {
  const { flights, landing, winders } = stairShape(st), treads: [Pt, Pt][] = [];
  // winders: the edge up from the first flight, and the two between them
  if (winders) treads.push([winders[0].poly[0], winders[0].poly[1]], [winders[1].poly[0], winders[1].poly[1]], [winders[2].poly[0], winders[2].poly[1]]);
  const at = (f: Flight, u: number, a: number): Pt => {
    const c = Math.cos(f.angle), s = Math.sin(f.angle);
    return [f.at[0] + c * u - s * a, f.at[1] + s * u + c * a];
  };
  for (const f of flights) {
    for (let k = f === flights[0] ? 1 : 0; k < f.steps; k++) {
      const u = -f.length / 2 + (k * f.length) / Math.max(1, f.steps);
      treads.push([at(f, u, -f.width / 2), at(f, u, f.width / 2)]);
    }
  }
  const f1 = flights[0], f2 = flights[1];
  const path: Pt[] = landing && f2
    ? [at(f1, -f1.length / 2 + 0.1, 0), landing.at, at(f2, f2.length / 2 - 0.05, 0)]
    : [at(f1, -f1.length * 0.4, 0), at(f1, f1.length * 0.4, 0)];
  return { treads, path };
}
