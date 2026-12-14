import type { Pt } from './floorplan';

/**
 * Furniture: simple, recognisable pieces placed on a floor level. Sizes are metres:
 * width (along the piece's front), height, depth.
 */
export type Shape = 'sofa' | 'sectional' | 'armchair' | 'bed' | 'table' | 'chair' | 'stool' | 'bench' | 'desk' | 'cabinet' | 'shelf' | 'rug' | 'plant' | 'lamp' | 'box' | 'tv' | 'counter';

/** What each shape is, for people and for reading a product page. */
export const SHAPES: Record<Shape, string> = {
  sofa: 'Sofa, loveseat or daybed', sectional: 'L-shaped sectional sofa (chaise on the right)', armchair: 'Armchair or accent chair',
  bed: 'Bed or bed frame', table: 'Dining, coffee, side or console table', chair: 'Dining or desk chair', stool: 'Stool or ottoman',
  bench: 'Bench', desk: 'Desk', cabinet: 'Wardrobe, dresser, sideboard, nightstand or other closed storage', shelf: 'Bookcase or open shelving',
  rug: 'Rug', plant: 'Plant or planter', lamp: 'Floor or table lamp', box: 'Anything else (a plain box)', tv: 'TV stand or media unit', counter: 'Kitchen counter or island',
};

export interface Furniture {
  id: string;
  name: string;
  shape: Shape;
  level: number;
  /** Centre on the floor, world x/z. */
  at: Pt;
  /** Facing, radians around the vertical (0 = front faces +z). */
  angle: number;
  size: [number, number, number];
  color: string;
  url?: string;
}

/** A catalogue entry: what a new piece starts as. Built in, or saved by the user. */
export interface FurnitureType {
  id: string;
  name: string;
  shape: Shape;
  size: [number, number, number];
  color: string;
  builtIn?: boolean;
  /** Where it came from (a product page), and its picture. */
  url?: string;
  image?: string;
}

export const CATALOG: FurnitureType[] = [
  { id: 'sofa3', name: '3-seat sofa', shape: 'sofa', size: [2.1, 0.85, 0.92], color: '#7d8590' },
  { id: 'sofa2', name: '2-seat sofa', shape: 'sofa', size: [1.6, 0.85, 0.9], color: '#7d8590' },
  { id: 'armchair', name: 'Armchair', shape: 'armchair', size: [0.85, 0.85, 0.85], color: '#8f8a82' },
  { id: 'bedq', name: 'Queen bed', shape: 'bed', size: [1.6, 0.55, 2.1], color: '#d9d6cf' },
  { id: 'bedd', name: 'Double bed', shape: 'bed', size: [1.4, 0.55, 2.0], color: '#d9d6cf' },
  { id: 'beds', name: 'Single bed', shape: 'bed', size: [0.95, 0.5, 2.0], color: '#d9d6cf' },
  { id: 'dining', name: 'Dining table', shape: 'table', size: [1.8, 0.75, 0.9], color: '#9b7b5c' },
  { id: 'coffee', name: 'Coffee table', shape: 'table', size: [1.1, 0.42, 0.6], color: '#9b7b5c' },
  { id: 'chair', name: 'Chair', shape: 'chair', size: [0.45, 0.85, 0.5], color: '#5b5f66' },
  { id: 'desk', name: 'Desk', shape: 'desk', size: [1.4, 0.75, 0.7], color: '#b9a58a' },
  { id: 'wardrobe', name: 'Wardrobe', shape: 'cabinet', size: [1.2, 2.1, 0.6], color: '#cfcac1' },
  { id: 'dresser', name: 'Dresser', shape: 'cabinet', size: [1.2, 0.8, 0.5], color: '#cfcac1' },
  { id: 'shelf', name: 'Bookshelf', shape: 'shelf', size: [0.9, 1.9, 0.32], color: '#a8916f' },
  { id: 'tv', name: 'TV unit', shape: 'tv', size: [1.8, 0.5, 0.42], color: '#3c3f45' },
  { id: 'counter', name: 'Kitchen counter', shape: 'counter', size: [2.4, 0.9, 0.62], color: '#e4e1da' },
  { id: 'island', name: 'Kitchen island', shape: 'counter', size: [1.8, 0.92, 0.9], color: '#e4e1da' },
  { id: 'rug', name: 'Rug', shape: 'rug', size: [2.4, 0.01, 1.7], color: '#b8ab96' },
  { id: 'plant', name: 'Plant', shape: 'plant', size: [0.5, 1.2, 0.5], color: '#56724f' },
  { id: 'box', name: 'Box', shape: 'box', size: [0.6, 0.6, 0.6], color: '#a0a4ab' },
].map((t) => ({ ...t, shape: t.shape as Shape, size: t.size as [number, number, number], builtIn: true }));

let seq = 0;
export const newFurnitureId = () => `f${Date.now().toString(36)}${(seq++).toString(36)}`;

export function placeFurniture(type: FurnitureType, level: number, at: Pt, angle = 0): Furniture {
  return { id: newFurnitureId(), name: type.name, shape: type.shape, level, at, angle, size: [...type.size], color: type.color, ...(type.url ? { url: type.url } : {}) };
}

/** Footprint corners (world x/z), for drawing on the plan and hit testing. */
export function footprint(f: Furniture): Pt[] {
  const c = Math.cos(f.angle), s = Math.sin(f.angle), w = f.size[0] / 2, d = f.size[2] / 2;
  // three's rotation.y: local (x, z) → world (c x + s z, −s x + c z)
  return [[-w, -d], [w, -d], [w, d], [-w, d]].map(([x, z]) => [f.at[0] + c * x + s * z, f.at[1] - s * x + c * z] as Pt);
}

export function hitsFurniture(f: Furniture, p: Pt): boolean {
  const c = Math.cos(f.angle), s = Math.sin(f.angle), dx = p[0] - f.at[0], dz = p[1] - f.at[1];
  const x = c * dx - s * dz, z = s * dx + c * dz;
  return Math.abs(x) <= f.size[0] / 2 && Math.abs(z) <= f.size[2] / 2;
}

/** A part of a piece, in its own frame (front faces +z, floor at y = 0): a box or a cylinder. */
export interface Part { kind: 'box' | 'cyl' | 'ball'; c: [number, number, number]; s: [number, number, number]; tone: number }

/** Simple parts that read as the piece; `tone` darkens (<1) or lightens (>1) its colour. */
export function furnitureParts(f: Pick<Furniture, 'shape' | 'size'>): Part[] {
  const [w, h, d] = f.size, box = (cx: number, cy: number, cz: number, sx: number, sy: number, sz: number, tone = 1): Part => ({ kind: 'box', c: [cx, cy, cz], s: [sx, sy, sz], tone });
  const legs = (top: number, inset = 0.05, t = 0.05, tone = 0.7) =>
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sx, sz]) => box(sx * (w / 2 - inset - t / 2), top / 2, sz * (d / 2 - inset - t / 2), t, top, t, tone));
  switch (f.shape) {
    case 'sofa':
    case 'armchair': {
      const arm = Math.min(0.2, w * 0.15), seat = h * 0.5, back = Math.min(0.25, d * 0.28);
      return [
        box(0, seat / 2, 0, w, seat, d, 0.9),
        box(0, h / 2 + seat / 4, -d / 2 + back / 2, w, h - seat / 2, back),
        box(-w / 2 + arm / 2, (h * 0.7) / 2, 0, arm, h * 0.7, d),
        box(w / 2 - arm / 2, (h * 0.7) / 2, 0, arm, h * 0.7, d),
        box(0, seat + 0.06, back / 2, w - 2 * arm - 0.02, 0.12, d - back - 0.04, 1.1),
      ];
    }
    case 'sectional': {
      // a sofa across the back with a chaise running forward on the right
      const arm = Math.min(0.2, w * 0.08), seat = h * 0.5, back = Math.min(0.25, d * 0.18), mainD = Math.min(1.0, d * 0.6), chaise = Math.min(0.95, w * 0.35);
      const mz = -d / 2 + mainD / 2;
      return [
        box(-chaise / 2, seat / 2, mz, w - chaise, seat, mainD, 0.9),
        box(w / 2 - chaise / 2, seat / 2, 0, chaise, seat, d, 0.9),
        box(0, h / 2 + seat / 4, -d / 2 + back / 2, w, h - seat / 2, back),
        box(-w / 2 + arm / 2, (h * 0.7) / 2, mz, arm, h * 0.7, mainD),
        box(w / 2 - arm / 2, (h * 0.7) / 2, 0, arm, h * 0.7, d),
        box(-chaise / 2, seat + 0.06, mz + back / 2, w - chaise - arm - 0.02, 0.12, mainD - back - 0.04, 1.1),
        box(w / 2 - chaise / 2 - arm / 2, seat + 0.06, back / 2, chaise - arm - 0.02, 0.12, d - back - 0.04, 1.1),
      ];
    }
    case 'stool':
      return [box(0, h - 0.04, 0, w, 0.08, d, 1.05), ...legs(h - 0.08, 0.03, 0.035)];
    case 'bench':
      return [box(0, h - 0.03, 0, w, 0.06, d), ...legs(h - 0.06, 0.06, 0.05)];
    case 'lamp': {
      const shade = Math.min(0.4, h * 0.3), r = Math.max(w, d) / 2;
      return [
        { kind: 'cyl', c: [0, 0.015, 0], s: [r * 0.6, 0.03, r * 0.6], tone: 0.5 },
        { kind: 'cyl', c: [0, (h - shade) / 2, 0], s: [0.012, h - shade, 0.012], tone: 0.5 },
        { kind: 'cyl', c: [0, h - shade / 2, 0], s: [r, shade, r], tone: 1.3 },
      ];
    }
    case 'bed': {
      const base = h * 0.55;
      return [
        box(0, base / 2, 0, w, base, d, 0.8),
        box(0, base + (h - base) / 2, 0.02, w - 0.04, h - base, d - 0.08, 1.15),
        box(0, Math.max(h, 1) / 2 + 0.1, -d / 2 + 0.03, w + 0.04, Math.max(h, 1) + 0.2, 0.06, 0.7),
        box(-w / 4 + 0.02, h + 0.06, -d / 2 + 0.3, w / 2 - 0.12, 0.12, 0.35, 1.25),
        box(w / 4 - 0.02, h + 0.06, -d / 2 + 0.3, w / 2 - 0.12, 0.12, 0.35, 1.25),
      ];
    }
    case 'table':
    case 'desk':
      return [box(0, h - 0.02, 0, w, 0.04, d), ...legs(h - 0.04)];
    case 'chair':
      return [box(0, h * 0.53, 0, w, 0.04, d), ...legs(h * 0.51, 0.02, 0.035), box(0, h * 0.78, -d / 2 + 0.03, w, h * 0.45, 0.04)];
    case 'cabinet':
      return [box(0, 0.04, 0, w - 0.04, 0.08, d - 0.04, 0.6), box(0, h / 2 + 0.04, 0, w, h - 0.08, d), box(0, h / 2 + 0.04, d / 2 + 0.005, 0.01, h - 0.2, 0.01, 0.6)];
    case 'shelf': {
      const n = Math.max(2, Math.round(h / 0.35)), parts = [box(-w / 2 + 0.01, h / 2, 0, 0.02, h, d), box(w / 2 - 0.01, h / 2, 0, 0.02, h, d), box(0, h / 2, -d / 2 + 0.005, w, h, 0.01, 0.85)];
      for (let k = 0; k <= n; k++) parts.push(box(0, Math.min(h - 0.01, (h * k) / n + 0.01), 0, w, 0.02, d));
      return parts;
    }
    case 'tv':
      return [box(0, h / 2, 0, w, h, d), box(0, h + 0.45, -d / 2 + 0.1, Math.min(w * 0.85, 1.45), 0.84, 0.04, 0.15)];
    case 'counter':
      return [box(0, (h - 0.04) / 2, 0, w - 0.04, h - 0.04, d - 0.04, 0.85), box(0, h - 0.02, 0, w, 0.04, d, 1.15)];
    case 'rug':
      return [box(0, Math.max(0.005, h / 2), 0, w, Math.max(0.01, h), d)];
    case 'plant': {
      const pot = Math.min(0.35, h * 0.3);
      return [
        { kind: 'cyl', c: [0, pot / 2, 0], s: [w * 0.35, pot, w * 0.35], tone: 0.55 },
        { kind: 'ball', c: [0, pot + (h - pot) / 2, 0], s: [w / 2, (h - pot) / 2, d / 2], tone: 1 },
      ];
    }
    default:
      return [box(0, h / 2, 0, w, h, d)];
  }
}
