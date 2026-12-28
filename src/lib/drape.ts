import type { Part } from './furniture';

/** How a throw blanket lies on the piece it's put on. */
export type ThrowStyle = 'back' | 'arm' | 'seat' | 'corner';
export const THROW_STYLES: Record<ThrowStyle, string> = { back: 'Over the back', arm: 'Over an arm', seat: 'Folded on the seat', corner: 'Tossed in a corner' };
/** Seats, named as such: a throw's card offers its sofa ways of lying (over the back or an arm). */
export const SEATS = ['sofa', 'sectional', 'armchair', 'bench', 'chair', 'framebench'];
/** Never under a throw: floor coverings, other throws, and what hangs on a wall. */
const NOT_UNDER = ['rug', 'throw', 'wallshelf', 'wallcab', 'mirror', 'picture', 'walltv', 'wallrail', 'breaker', 'sign', 'sticker', 'outlet', 'switch', 'nightlight', 'speaker', 'hvac', 'surround', 'guitarwall', 'tpholder', 'ledsign', 'vent', 'board', 'door', 'window'];

/** Whether a throw can go on a piece: anything standing that's big enough to lie on (a 3D model included), whatever it's called. */
export const canDrapeOn = (p: { shape: string; size: [number, number, number] }) =>
  !NOT_UNDER.includes(p.shape) && p.size[1] >= 0.05 && Math.min(p.size[0], p.size[2]) >= 0.2;

/** A solid the cloth can't pass through: an axis-aligned box in the piece's frame. */
export interface Box {
  min: [number, number, number];
  max: [number, number, number];
  /** A column of a model's shape: what's on it near its top is pushed up onto it, not off a side into the next. */
  col?: boolean;
}

/**
 * A 3D model's shape as solids a cloth can settle on: its footprint cut into a grid, each cell a column up to the
 * highest point of the model over it, cells side by side at much the same height joined. `tris` is the model's
 * triangles (nine numbers each) in the piece's frame, `dims` the piece's size.
 */
/** A model's top surface: the height at the centre of each cell of a grid over its footprint. */
export interface HeightField { w: number; d: number; cells: number; top: Float32Array }

/** The surface's height at a point, smooth between the cells' centres (undefined off the footprint). */
export function fieldAt(f: HeightField, x: number, z: number): number | undefined {
  if (Math.abs(x) > f.w / 2 || Math.abs(z) > f.d / 2) return undefined;
  const n = f.cells, u = Math.min(n - 1, Math.max(0, (x + f.w / 2) / (f.w / n) - 0.5)), v = Math.min(n - 1, Math.max(0, (z + f.d / 2) / (f.d / n) - 0.5));
  const i = Math.min(n - 2, Math.floor(u)), j = Math.min(n - 2, Math.floor(v)), a = u - i, b = v - j, t = f.top;
  return (t[j * n + i] * (1 - a) + t[j * n + i + 1] * a) * (1 - b) + (t[(j + 1) * n + i] * (1 - a) + t[(j + 1) * n + i + 1] * a) * b;
}

export function heightBoxes(tris: Float32Array, dims: [number, number, number], cells = 24): Box[] & { field?: HeightField } {
  const [w, , d] = dims, cw = w / cells, cd = d / cells, top = new Float32Array(cells * cells);
  const cell = (v: number, size: number) => Math.min(cells - 1, Math.max(0, Math.floor((v + size / 2) / (size / cells))));
  for (let t = 0; t < tris.length; t += 9) {
    const x0 = Math.min(tris[t], tris[t + 3], tris[t + 6]), x1 = Math.max(tris[t], tris[t + 3], tris[t + 6]);
    const z0 = Math.min(tris[t + 2], tris[t + 5], tris[t + 8]), z1 = Math.max(tris[t + 2], tris[t + 5], tris[t + 8]);
    const y = Math.max(tris[t + 1], tris[t + 4], tris[t + 7]);
    // a big sloping triangle counts at its height only near its highest corner: split long ones by their extent
    const big = (x1 - x0) > cw * 2 || (z1 - z0) > cd * 2;
    for (let i = cell(x0, w); i <= cell(x1, w); i++) for (let j = cell(z0, d); j <= cell(z1, d); j++) {
      let h = y;
      if (big) {
        // the plane's height at the cell's centre, from the triangle's corners (nearest-corner blend)
        const cx = -w / 2 + (i + 0.5) * cw, cz = -d / 2 + (j + 0.5) * cd;
        let ws = 0, hs = 0;
        for (let k = 0; k < 9; k += 3) { const q = 1 / (1e-4 + Math.hypot(tris[t + k] - cx, tris[t + k + 2] - cz)); ws += q; hs += q * tris[t + k + 1]; }
        h = hs / ws;
      }
      if (h > top[j * cells + i]) top[j * cells + i] = h;
    }
  }
  const out: Box[] = [];
  for (let j = 0; j < cells; j++) {
    let i = 0;
    while (i < cells) {
      const h = top[j * cells + i];
      if (h < 0.02) { i++; continue; }
      let e = i + 1, hi = h;
      while (e < cells && top[j * cells + e] >= 0.02 && Math.abs(top[j * cells + e] - h) < 0.025) hi = Math.max(hi, top[j * cells + e++]);
      out.push({ min: [-w / 2 + i * cw, 0, -d / 2 + j * cd], max: [-w / 2 + e * cw, hi, -d / 2 + (j + 1) * cd], col: true });
      i = e;
    }
  }
  // a run the same as the one in the row before it, end to end and at much the same height: one block, not strips
  // (a cloth slips between thin strips, pushed out sideways from one into the next)
  const merged: Box[] = [];
  for (const b of out) {
    const above = merged.find((m) => Math.abs(m.max[2] - b.min[2]) < 1e-6 && Math.abs(m.min[0] - b.min[0]) < 1e-6 && Math.abs(m.max[0] - b.max[0]) < 1e-6 && Math.abs(m.max[1] - b.max[1]) < 0.025);
    if (above) { above.max[2] = b.max[2]; above.max[1] = Math.max(above.max[1], b.max[1]); } else merged.push(b);
  }
  // the surface the cloth rests on: each cell as high as the highest next to it, so a rounded cushion's crown between
  // two cells' centres stays under the cloth rather than poking through it
  const up = new Float32Array(top.length);
  for (let j = 0; j < cells; j++) for (let i = 0; i < cells; i++) {
    let h = top[j * cells + i];
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const a = i + di, c = j + dj;
      if (a >= 0 && a < cells && c >= 0 && c < cells && top[c * cells + a] > 0.02) h = Math.max(h, Math.min(top[c * cells + a], h + 0.04));
    }
    up[j * cells + i] = h;
  }
  return Object.assign(merged, { field: { w, d, cells, top: up } });
}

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
export function drape(parts: Part[] | Box[], dims: [number, number, number], size: [number, number, number], style: ThrowStyle, left = false, bed = false): Drape {
  const boxes = parts.length && 'min' in parts[0] ? (parts as Box[]) : partBoxes(parts as Part[]), side = left ? -1 : 1;
  const field = (parts as { field?: HeightField }).field;
  const key = JSON.stringify([dims, size, style, left, bed, boxes.map((b) => [...b.min, ...b.max].map((v) => Math.round(v * 1000)))]);
  const hit = cache.get(key);
  if (hit) return hit;
  const [W0, T, L0] = size, [dw, , dd] = dims;
  // the highest point of the piece along a line, and where the seat is (the lower, front half)
  const topAt = (x: number, z: number) => boxes.reduce((y, b) => (x >= b.min[0] && x <= b.max[0] && z >= b.min[2] && z <= b.max[2] ? Math.max(y, b.max[1]) : y), 0);
  // across the middle half of its width, not only at the centre: a two-seat sofa's back cushions part there
  const across = (z: number) => Math.max(topAt(-dw / 4, z), topAt(-dw / 8, z), topAt(0, z), topAt(dw / 8, z), topAt(dw / 4, z));
  let backZ = -dd / 2, backTop = 0;
  for (let z = -dd / 2; z <= 0; z += 0.02) { const y = across(z); if (y > backTop + 0.005) { backTop = y; backZ = z; } }
  const seatTop = across(dd * 0.15), hasBack = backTop > seatTop + 0.12;
  let armX = side * dw / 2, armTop = 0;
  for (let x = side * dw / 2; Math.abs(x) >= dw / 4; x -= side * 0.02) { const y = topAt(x, 0); if (y > armTop + 0.005) { armTop = y; armX = x; } }
  const hasArm = armTop > seatTop + 0.02;
  // the sheet: folded to size for its style, laid out above the piece, turned and placed
  let W = W0, L = L0, layers = 1, cx = 0, cz = 0, ang = 0, y0 = Math.max(backTop, armTop, seatTop) + 0.03, crumple = 0;
  // on a bed, the blanket runs across the foot of it, folded in half, hanging down both sides
  if (style === 'back' && bed) { W = W0 / 2; layers = 2; ang = Math.PI / 2; cz = dd / 2 - Math.min(0.35, dd * 0.2); y0 = topAt(0, cz) + 0.03; }
  // on a table, chest or anything else with no back: spread over the top, folded in half, hanging down front and back
  else if (style === 'back' && !hasBack) {
    // folded down until it hangs a hand's width or so over each edge, not in heaps on the floor round a small table
    while (L > dd + 0.6 && layers < 8) { L /= 2; layers *= 2; }
    while (W > dw + 0.6 && layers < 8) { W /= 2; layers *= 2; }
    y0 = boxes.reduce((y, b) => Math.max(y, b.max[1]), 0) + 0.03; }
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
      // on a model: resting on its surface, smooth from point to point (not stepped like the columns under it)
      const fy = field ? fieldAt(field, pos[k], pos[k + 2]) : undefined;
      if (fy !== undefined && fy > 0.02 && pos[k + 1] < fy + pad + 0.02 && pos[k + 1] > fy - 0.1) { pos[k + 1] = fy + pad + 0.02; touched = true; }
      for (const b of boxes) {
        const x = pos[k], y = pos[k + 1], z = pos[k + 2];
        if (x <= b.min[0] - pad || x >= b.max[0] + pad || y <= b.min[1] - pad || y >= b.max[1] + pad || z <= b.min[2] - pad || z >= b.max[2] + pad) continue;
        // out by the shortest way
        const opts: [number, number][] = [[0, b.min[0] - pad - x], [0, b.max[0] + pad - x], [1, b.min[1] - pad - y], [1, b.max[1] + pad - y], [2, b.min[2] - pad - z], [2, b.max[2] + pad - z]];
        let best = opts[0];
        for (const o of opts) if (Math.abs(o[1]) < Math.abs(best[1])) best = o;
        // a column of a model, near its top: the smooth surface above deals with it, not the column's square edges
        if (b.col && field && x >= b.min[0] && x <= b.max[0] && z >= b.min[2] && z <= b.max[2] && y > b.max[1] - 0.1) continue;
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
