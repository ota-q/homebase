import type { Part } from './furniture';

/** How a throw blanket lies on the piece it's put on. */
export type ThrowStyle = 'back' | 'arm' | 'seat' | 'corner';
export const THROW_STYLES: Record<ThrowStyle, string> = { back: 'Over the back', arm: 'Over an arm', seat: 'Folded on the seat', corner: 'Tossed in a corner' };
/** Pieces a throw can be put on. */
export const DRAPES_ON = ['sofa', 'sectional', 'armchair', 'bed', 'bench', 'chair', 'framebench'];

/** A solid the cloth can't pass through: an axis-aligned box in the piece's frame. */
interface Box { min: [number, number, number]; max: [number, number, number] }

/** A cloth settled over a piece: a grid of points (`nx` across its width, `nz` along its length), in the piece's frame. */
export interface Drape {
  nx: number;
  nz: number;
  /** x, y, z of each point, row by row (rows run along the width) */
  pos: Float32Array;
  /** how many layers it lies in (a folded blanket shows thicker) */
  layers: number;
  /** its size as it lies flat (after folding), m: across, along */
  w: number;
  l: number;
}

const rot = (v: [number, number, number], r: [number, number, number]): [number, number, number] => {
  // three's default Euler order, XYZ: v' = Rx · Ry · Rz · v
  let [x, y, z] = v;
  const [a, b, c] = r;
  [x, y] = [x * Math.cos(c) - y * Math.sin(c), x * Math.sin(c) + y * Math.cos(c)];
  [x, z] = [x * Math.cos(b) + z * Math.sin(b), -x * Math.sin(b) + z * Math.cos(b)];
  [y, z] = [y * Math.cos(a) - z * Math.sin(a), y * Math.sin(a) + z * Math.cos(a)];
  return [x, y, z];
};

/** The boxes round a piece's parts (small bits, a leg's foot or a button, left out). */
export function partBoxes(parts: Part[]): Box[] {
  const out: Box[] = [];
  for (const p of parts) {
    const h: [number, number, number] = p.kind === 'box' || p.kind === 'plate' ? [p.s[0] / 2, p.s[1] / 2, p.s[2] / 2]
      : p.kind === 'cyl' ? [p.s[0], p.s[1] / 2, p.s[0]] : p.kind === 'ball' ? [p.s[0], p.s[1], p.s[2]]
      : p.kind === 'lathe' ? [p.s[0], p.s[1] / 2, p.s[2]] : [p.s[0] + p.s[1], p.s[0] + p.s[1], p.s[1]];
    if (Math.max(...h) < 0.02) continue;
    const r = p.rot ?? [p.rx ?? 0, 0, 0];
    const min: [number, number, number] = [Infinity, Infinity, Infinity], max: [number, number, number] = [-Infinity, -Infinity, -Infinity];
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) {
      const q = rot([sx * h[0], sy * h[1], sz * h[2]], r);
      for (let k = 0; k < 3; k++) { min[k] = Math.min(min[k], p.c[k] + q[k]); max[k] = Math.max(max[k], p.c[k] + q[k]); }
    }
    out.push({ min, max });
  }
  return out;
}

/** A small repeatable random number, so the same blanket on the same piece always settles the same way. */
function rng(seed: number) {
  let s = seed % 2147483647 || 1;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

const cache = new Map<string, Drape>();

/**
 * Lets a blanket of `size` (width, thickness, length) fall onto a piece made of `parts` (in its frame: front +z,
 * floor y = 0, `dims` its width, height, depth) in a style, and settle: a sheet of points joined by springs, pulled
 * down, kept out of the piece's solids and the floor, held by friction where it lands. Worked out once per shape.
 */
export function drape(parts: Part[], dims: [number, number, number], size: [number, number, number], style: ThrowStyle, left = false, bed = false): Drape {
  const key = JSON.stringify([parts.length, dims, size, style, left, bed, parts.map((p) => [p.c, p.s, p.rot ?? p.rx ?? 0])]);
  const hit = cache.get(key);
  if (hit) return hit;
  const boxes = partBoxes(parts), side = left ? -1 : 1;
  const [W0, T, L0] = size, [dw, , dd] = dims;
  // the highest point of the piece along a line, and where the seat is (the lower, front half)
  const topAt = (x: number, z: number) => boxes.reduce((y, b) => (x >= b.min[0] && x <= b.max[0] && z >= b.min[2] && z <= b.max[2] ? Math.max(y, b.max[1]) : y), 0);
  let backZ = -dd / 2, backTop = 0;
  for (let z = -dd / 2; z <= 0; z += 0.02) { const y = topAt(0, z); if (y > backTop + 0.005) { backTop = y; backZ = z; } }
  const seatTop = topAt(0, dd * 0.15), hasBack = backTop > seatTop + 0.12;
  let armX = side * dw / 2, armTop = 0;
  for (let x = side * dw / 2; Math.abs(x) >= dw / 4; x -= side * 0.02) { const y = topAt(x, 0); if (y > armTop + 0.005) { armTop = y; armX = x; } }
  const hasArm = armTop > seatTop + 0.02;
  // the sheet: folded to size for its style, laid out above the piece, turned and placed
  let W = W0, L = L0, layers = 1, cx = 0, cz = 0, ang = 0, y0 = Math.max(backTop, armTop, seatTop) + 0.03, crumple = 0;
  // on a bed, the blanket runs across the foot of it, folded in half, hanging down both sides
  if (style === 'back' && bed) { W = W0 / 2; layers = 2; ang = Math.PI / 2; cz = dd / 2 - Math.min(0.35, dd * 0.2); y0 = topAt(0, cz) + 0.03; }
  else if (style === 'back' && hasBack) { cz = backZ + 0.12; W = Math.min(W0, dw * 0.8); cx = side * Math.max(0, (dw - W) / 2 - 0.15); layers = W < W0 - 0.05 ? 2 : 1; }
  else if (style === 'arm' && hasArm) { W = W0 / 2; layers = 2; ang = Math.PI / 2; cx = armX - side * 0.12; cz = 0.02; }
  else if (style === 'corner') { cx = side * dw * 0.22; cz = hasBack ? backZ + dd * 0.3 : 0; ang = side * 0.6; crumple = 0.12; y0 = (hasBack ? backTop : seatTop) + 0.06; }
  else { W = W0 / 3; L = L0 / 4; layers = 6; cx = side * dw * 0.2; cz = dd * 0.1; ang = side * 0.15; y0 = seatTop + 0.03; }
  const h = 0.05, nx = Math.max(4, Math.round(W / h) + 1), nz = Math.max(4, Math.round(L / h) + 1), hx = W / (nx - 1), hz = L / (nz - 1);
  const n = nx * nz, pos = new Float32Array(n * 3), prev = new Float32Array(n * 3), rand = rng(Math.round((W0 * 1000 + L0 * 77 + dw * 13) * 10));
  const ca = Math.cos(ang), sa = Math.sin(ang);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const u = -W / 2 + i * hx, v = -L / 2 + j * hz, k = (j * nx + i) * 3;
    // turned by `ang` about y: across (u) runs along x, along (v) along z
    pos[k] = cx + u * ca + v * sa;
    pos[k + 1] = y0 + (crumple ? crumple * (Math.sin(u * 9 + v * 4) * 0.5 + Math.sin(v * 11 - u * 3) * 0.35 + rand() * 0.3) : 0);
    pos[k + 2] = cz - u * sa + v * ca;
  }
  prev.set(pos);
  // springs: neighbours (stretch), diagonals (shear), and two apart (bending, weaker)
  const links: [number, number, number, number][] = [];
  const link = (a: number, b: number, stiff: number) => { links.push([a, b, 0, stiff]); };
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const a = j * nx + i;
    if (i + 1 < nx) link(a, a + 1, 1);
    if (j + 1 < nz) link(a, a + nx, 1);
    if (i + 1 < nx && j + 1 < nz) { link(a, a + nx + 1, 0.6); link(a + 1, a + nx, 0.6); }
    if (i + 2 < nx) link(a, a + 2, 0.12);
    if (j + 2 < nz) link(a, a + 2 * nx, 0.12);
  }
  // the rest length of each spring is its length laid flat (a crumpled start is pulled back to flat cloth)
  for (const l of links) {
    const [a, b] = l, ia = a % nx, ja = Math.floor(a / nx), ib = b % nx, jb = Math.floor(b / nx);
    l[2] = Math.hypot((ib - ia) * hx, (jb - ja) * hz);
  }
  const pad = (T * layers) / 2 + 0.006, g = -9.8, dt = 1 / 60, steps = 200;
  for (let s = 0; s < steps; s++) {
    for (let k = 0; k < n * 3; k += 3) {
      for (let c = 0; c < 3; c++) {
        const p = pos[k + c], v = (p - prev[k + c]) * 0.985;
        prev[k + c] = p;
        pos[k + c] = p + v + (c === 1 ? g * dt * dt : 0);
      }
    }
    for (let it = 0; it < 4; it++) {
      for (const [a, b, rest, stiff] of links) {
        const ax = a * 3, bx = b * 3, dx = pos[bx] - pos[ax], dy = pos[bx + 1] - pos[ax + 1], dz = pos[bx + 2] - pos[ax + 2];
        const d = Math.hypot(dx, dy, dz) || 1e-9;
        // cloth stretches very little but bunches freely: pull hard when too long, push gently when too short
        const f = ((d - rest) / d) * 0.5 * (d > rest ? stiff : stiff * 0.3);
        pos[ax] += dx * f; pos[ax + 1] += dy * f; pos[ax + 2] += dz * f;
        pos[bx] -= dx * f; pos[bx + 1] -= dy * f; pos[bx + 2] -= dz * f;
      }
    }
    for (let k = 0; k < n * 3; k += 3) {
      let touched = false;
      if (pos[k + 1] < pad) { pos[k + 1] = pad; touched = true; }
      for (const b of boxes) {
        const x = pos[k], y = pos[k + 1], z = pos[k + 2];
        if (x <= b.min[0] - pad || x >= b.max[0] + pad || y <= b.min[1] - pad || y >= b.max[1] + pad || z <= b.min[2] - pad || z >= b.max[2] + pad) continue;
        // out by the shortest way
        const opts: [number, number][] = [[0, b.min[0] - pad - x], [0, b.max[0] + pad - x], [1, b.min[1] - pad - y], [1, b.max[1] + pad - y], [2, b.min[2] - pad - z], [2, b.max[2] + pad - z]];
        let best = opts[0];
        for (const o of opts) if (Math.abs(o[1]) < Math.abs(best[1])) best = o;
        pos[k + best[0]] += best[1];
        touched = true;
      }
      // friction: where it touches, it barely slides
      if (touched) for (let c = 0; c < 3; c++) prev[k + c] = pos[k + c] - (pos[k + c] - prev[k + c]) * 0.15;
    }
  }
  const res: Drape = { nx, nz, pos, layers, w: W, l: L };
  if (cache.size > 40) cache.clear();
  cache.set(key, res);
  return res;
}

/** The box round a settled blanket, in the piece's frame. */
export function drapeBox(d: Drape, t: number): Box {
  const min: [number, number, number] = [Infinity, Infinity, Infinity], max: [number, number, number] = [-Infinity, -Infinity, -Infinity];
  for (let k = 0; k < d.pos.length; k += 3) for (let c = 0; c < 3; c++) { min[c] = Math.min(min[c], d.pos[k + c] - t); max[c] = Math.max(max[c], d.pos[k + c] + t); }
  return { min, max };
}
