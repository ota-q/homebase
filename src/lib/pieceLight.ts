/**
 * Lamps placed as furniture (IKEA's lighting, and the plain floor and table lamps): what kind of light each is, where
 * it hangs, and how it throws its light. A piece's light is on while its `screenOn` is set, like a screen.
 */
export type PieceLight =
  | 'pendant' | 'chandelier' | 'ceiling' | 'track' | 'spots' | 'table' | 'floor' | 'uplight' | 'work' | 'wall' | 'updown'
  | 'spot' | 'strip' | 'bulb' | 'builtin' | 'night' | 'picture' | 'deck' | 'neon' | 'grow';

export const PIECE_LIGHTS: Record<PieceLight, { label: string; hang?: 'ceiling' | 'wall' }> = {
  pendant: { label: 'Pendant: a wide pool of light below, a soft glow round it', hang: 'ceiling' },
  chandelier: { label: 'Chandelier: light all round, more of it downwards', hang: 'ceiling' },
  ceiling: { label: 'Ceiling lamp: a broad wash downwards', hang: 'ceiling' },
  track: { label: 'Ceiling spots: a narrow beam down from each head', hang: 'ceiling' },
  spots: { label: 'Spots on a stand: a narrow beam from each head' },
  table: { label: 'Table lamp: glows through its shade, a pool on the table' },
  floor: { label: 'Floor lamp: glows through its shade, a pool round its foot' },
  uplight: { label: 'Uplighter: a broad beam up onto the ceiling' },
  work: { label: 'Work lamp: a tight beam down on the desk' },
  wall: { label: 'Wall lamp: a glow on the wall, light falling below it', hang: 'wall' },
  updown: { label: 'Up/downlighter: a narrow beam up the wall and one down', hang: 'wall' },
  spot: { label: 'Spotlight: one narrow beam, angled down in front', hang: 'wall' },
  strip: { label: 'Light strip: a wash of light down from under a cabinet or shelf', hang: 'wall' },
  bulb: { label: 'Bare bulb: light all round' },
  builtin: { label: 'Built-in light: a soft glow from its front' },
  night: { label: 'Night light: a faint glow low on the wall', hang: 'wall' },
  picture: { label: 'Picture light: a wide beam down onto the wall below it, over a picture', hang: 'wall' },
  deck: { label: 'Deck light: a soft glow all round, low down' },
  neon: { label: 'Neon sign: a pink glow out from its tubes and onto the wall behind', hang: 'wall' },
  grow: { label: 'Grow light: red and white LEDs along an arch, shining down onto the plants under it' },
};

/** How many spot heads a product says it has ("Ceiling spotlight with 3 spots", "Floor lamp with 2-spot"). */
const headsIn = (type: string) => Number(/(\d+)[\s-]*spots?\b/i.exec(type)?.[1] ?? /\bwith (\d+) lamps\b/i.exec(type)?.[1] ?? 0);

/**
 * What kind of light an IKEA product is, from what it says it is (English, and the few listed in Spanish) and its
 * category: undefined when it gives no light (cords, shades and bases on their own, a duvet called "light warm").
 */
export function ikeaLight(it: { type: string; cats?: string[] }): PieceLight | undefined {
  const t = it.type, inLighting = it.cats?.[0] === 'li001';
  // outside IKEA's lighting department only something that says it lights up counts (not a wall cabinet or a worktop)
  if (!inLighting && !/\blamps?\b|l[aá]mpara|lighting|\blights?\b|spotlight|nightlight|iluminaci|apliqu/i.test(t)) return undefined;
  if (/\bduvet\b|\bcord\b|power supply|downrod|ceiling plug|starter kit|\bhook\b|cover panel|remote|dimmer|\bbase\b|converter|\btoy\b|charger|shade ring|^shade|^lamp shade|^pantalla para l[aá]mpara$/i.test(t)
    && !/pendant lamp shade|pantalla para l[aá]mpara de techo/i.test(t)) return undefined;
  if (/^extension|^intermediate|\blanac\b|chain/i.test(t) && !/decorat/i.test(t)) return undefined;
  if (/mirror|cabinet|cab\b|botiqu[ií]n/i.test(t) && /built-in|integrated|with lighting|w built|con iluminaci/i.test(t)) return 'builtin';
  if (/chandelier|l[aá]mpara ara[ñn]a/i.test(t)) return 'chandelier';
  if (/ceiling fan/i.test(t)) return /light/i.test(t) ? 'ceiling' : undefined;
  if (/pendant|l[aá]mpara de techo|colgante|visilica/i.test(t)) return headsIn(t) > 1 ? 'chandelier' : 'pendant';
  if (/track|spotlight|\bspots?\b|-spot\b/i.test(t)) return /ceiling|track/i.test(t) ? 'track' : /floor/i.test(t) || headsIn(t) > 1 ? 'spots' : 'spot';
  if (/light panel/i.test(t)) return /wall/i.test(t) ? 'wall' : 'ceiling';
  if (/ceiling/i.test(t)) return 'ceiling';
  if (/up\/?down/i.test(t)) return 'updown';
  if (/uplighter/i.test(t)) return 'uplight';
  if (/\bwall\b|sconce|de pared|mural|apliqu/i.test(t)) return 'wall';
  if (/work lamp|desk lamp|clamp|escritorio/i.test(t)) return 'work';
  if (/floor|de pie/i.test(t)) return 'floor';
  if (/decorat|chain/i.test(t)) return 'bulb';
  if (/strip|worktop|wrktp|cntp|countertop|drawer lighting|cabinet lighting|cab\/|iluminaci[oó]n|\blighting\b/i.test(t)) return 'strip';
  if (/\blamp\b|l[aá]mpara|nightlight|night light/i.test(t)) return 'table';
  if (/\bbulb\b/i.test(t)) return 'bulb';
  return inLighting && /\blight\b/i.test(t) ? 'bulb' : undefined;
}

/** A piece's light: its own (an IKEA lamp), or a plain lamp's (a floor lamp when it's tall, else a table lamp). */
export function pieceLight(f: { shape: string; size: [number, number, number]; light?: PieceLight; ikea?: string; name?: string }): PieceLight | undefined {
  if (f.light) return f.light;
  // an IKEA lamp placed before lamps lit up: read its kind from its name ("NYMÅNE wall up/downlighter, white")
  if (f.ikea) return f.shape === 'lamp' ? ikeaLight({ type: f.name ?? '', cats: ['li001'] }) ?? 'table' : undefined;
  if (f.shape === 'lamp' && !f.ikea) return f.size[1] > 1 ? 'floor' : 'table';
  if (f.shape === 'nightlight') return 'night';
  return undefined;
}

/**
 * IKEA's models of lamps fixed to the ceiling (pendants, chandeliers, ceiling lamps and spots, fans) are stored with
 * the plate that goes on the ceiling at the bottom, built upwards from it: drawn as they are, they'd hang upside down.
 * Goes by what the product is, not a kind picked for its light.
 */
export function upsideDown(f: { shape: string; size: [number, number, number]; ikea?: string; name?: string }): boolean {
  const k = f.ikea && f.shape === 'lamp' ? pieceLight({ ...f, light: undefined }) : undefined;
  return !!k && PIECE_LIGHTS[k].hang === 'ceiling';
}

/**
 * How an IKEA lamp's model is turned to stand as it should: 'over' for a ceiling lamp (see upsideDown), 'stood' for
 * a wall lamp stored lying on its back, the side that goes on the wall underneath (`onBack`, read from its model), as
 * long as it was placed upright (its size taller than deep): one placed lying down before stays as it was.
 */
export type Pose = 'over' | 'stood' | undefined;
export function ikeaPose(f: { shape: string; size: [number, number, number]; ikea?: string; name?: string }, onBack: boolean): Pose {
  if (upsideDown(f)) return 'over';
  const k = f.ikea && f.shape === 'lamp' ? pieceLight({ ...f, light: undefined }) : undefined;
  return k === 'wall' && onBack && f.size[1] >= f.size[2] * 0.6 ? 'stood' : undefined;
}

/** A model's point (in its own frame, floor y = 0) where it's drawn in a piece of this size, turned to its pose. */
export function posed(p: [number, number, number], model: [number, number, number], size: [number, number, number], pose: Pose): [number, number, number] {
  const [W, H, D] = size, [mw, mh, md] = model.map((v) => Math.max(1e-3, v));
  if (pose === 'over') return [(p[0] * W) / mw, H - (p[1] * H) / mh, (-p[2] * D) / md];
  // stood up: what was up comes forward (its back, at the bottom, against the wall), what was at the front goes down
  if (pose === 'stood') return [(p[0] * W) / mw, H / 2 - (p[2] * H) / md, (p[1] * D) / mh - D / 2];
  return [(p[0] * W) / mw, (p[1] * H) / mh, (p[2] * D) / md];
}

/** How many lights a lamp has: a spot fitting's spots, a chandelier's lamps (from its name), else one. */
export function lampHeads(kind: PieceLight, f: { name?: string; size: [number, number, number] }): number {
  if (kind === 'spots' || kind === 'track') return spotHeads(f);
  return kind === 'chandelier' ? headsIn(f.name ?? '') || 1 : 1;
}

/** How many heads a spot fitting has: from its name, else one for every 30 cm of it (one to five). */
export function spotHeads(f: { name?: string; size: [number, number, number] }): number {
  const n = headsIn(f.name ?? '');
  return n > 0 ? Math.min(8, n) : Math.max(1, Math.min(5, Math.round(f.size[0] / 0.3)));
}

/** One source of a piece's light, in the piece's own frame (front +z, floor y = 0). */
/** The pink of a neon sign's light. */
export const NEON = '#ff3fb4';
/** Red and white grow LEDs together: a soft pinkish white. */
export const GROW = '#ffc6dc';

export interface Emitter {
  at: [number, number, number];
  /** A spotlight's direction (unit); undefined for light all round. */
  dir?: [number, number, number];
  /** A spotlight's half-angle, radians. */
  angle?: number;
  /** Its share of the lamp's brightness. */
  share: number;
  /** A chandelier with two or three lamps: which lamp it's in (unset: the whole fitting's). */
  head?: number;
  /** Its colour, when it isn't warm white (a neon sign's). */
  color?: string;
}

const DOWN: [number, number, number] = [0, -1, 0], UP: [number, number, number] = [0, 1, 0];

/** Where a light of this kind sits in a piece of this size, and which way it throws its light. */
export function lightRig(kind: PieceLight, size: [number, number, number], heads = 1): Emitter[] {
  const [w, h, d] = size;
  switch (kind) {
    // just under the shade, at the bottom of the fitting (a pendant's model runs up its cord)
    case 'pendant': { const y = Math.min(0.12, h * 0.3); return [{ at: [0, y, 0], dir: DOWN, angle: 0.95, share: 0.9 }, { at: [0, y + 0.04, 0], share: 0.35 }]; }
    case 'chandelier': {
      // with two or three lamps, a light in each; with more (or arms), one in the middle
      const all: Emitter = { at: [0, h * 0.3, 0], dir: DOWN, angle: 1.1, share: 0.5 };
      if (heads < 2 || heads > 3) return [{ at: [0, h * 0.4, 0], share: 1 }, all];
      return [...Array.from({ length: heads }, (_, k): Emitter => ({ at: [0, h * 0.4, 0], share: 1 / Math.sqrt(heads), head: k })), all];
    }
    case 'ceiling': return [{ at: [0, 0.02, 0], dir: DOWN, angle: 1.2, share: 1 }, { at: [0, 0.05, 0], share: 0.25 }];
    case 'track': case 'spots': {
      // heads along its length (at the bottom of a ceiling fitting, the top of a floor lamp), each throwing a narrow beam down
      const n = Math.max(1, heads), y = kind === 'track' ? Math.min(0.06, h * 0.3) : h * 0.9;
      return Array.from({ length: n }, (_, k) => ({ at: [n === 1 ? 0 : -w * 0.4 + (w * 0.8 * k) / (n - 1), y, 0] as [number, number, number], dir: DOWN, angle: 0.42, share: 1.3 / Math.sqrt(n) }));
    }
    case 'table': return [{ at: [0, h * 0.75, 0], share: 0.8 }, { at: [0, h * 0.7, 0], dir: DOWN, angle: 1.0, share: 0.6 }];
    case 'floor': return [{ at: [0, h * 0.88, 0], share: 1 }, { at: [0, h * 0.85, 0], dir: DOWN, angle: 1.0, share: 0.4 }];
    case 'uplight': return [{ at: [0, h * 0.97, 0], dir: UP, angle: 1.1, share: 1.5 }, { at: [0, h * 0.9, 0], share: 0.2 }];
    case 'work': return [{ at: [0, h * 0.85, 0], dir: DOWN, angle: 0.55, share: 1.2 }];
    case 'wall': return [{ at: [0, h * 0.5, d * 0.2], share: 0.6 }, { at: [0, h * 0.4, d * 0.2], dir: DOWN, angle: 0.9, share: 0.5 }];
    case 'updown': return [{ at: [0, h * 0.95, d * 0.2], dir: UP, angle: 0.3, share: 0.8 }, { at: [0, h * 0.05, d * 0.2], dir: DOWN, angle: 0.3, share: 0.8 }];
    case 'spot': return [{ at: [0, h * 0.6, d * 0.3], dir: [0, -0.6, 0.8], angle: 0.4, share: 1.3 }];
    case 'strip': {
      // down from its underside; a long strip gets a light every 60 cm or so
      const n = Math.max(1, Math.min(4, Math.round(w / 0.6)));
      return Array.from({ length: n }, (_, k) => ({ at: [n === 1 ? 0 : -w / 2 + (w * (k + 0.5)) / n, 0, 0] as [number, number, number], dir: DOWN, angle: 1.3, share: 0.8 / Math.sqrt(n) }));
    }
    case 'bulb': return [{ at: [0, h * 0.6, 0], share: 0.8 }];
    case 'builtin': return [{ at: [0, h * 0.6, d / 2 + 0.12], share: 0.45 }];
    // a night light: a little light just in front of its lens, enough to find your way by
    case 'night': return [{ at: [0, h * 0.54, d / 2 + 0.03], share: 0.035 }];
    // from the bar out at its front, down and back onto the wall (and the picture on it)
    case 'picture': return [{ at: [0, h * 0.2, d * 0.42], dir: [0, -1, -0.5], angle: 0.75, share: 0.7 }];
    // a little light round a marker on the deck or path
    case 'deck': return [{ at: [0, h + 0.03, 0], share: 0.04 }];
    // pink neon: a glow out in front of its tubes, and a little onto the wall it's on
    // a grow light: two beams down from the LED strip under its arch, over the plants, a little pink
    case 'grow': return [-1, 1].map((s) => ({ at: [s * w * 0.18, h * 0.92, 0] as [number, number, number], dir: [0, -1, 0] as [number, number, number], angle: 0.95, share: 0.03, color: GROW }));
    case 'neon': return [{ at: [0, h * 0.4, d + 0.15], share: 0.09, color: NEON }, { at: [0, h * 0.4, -d / 2 + 0.03], share: 0.02, color: NEON }];
  }
}

/** A model's surface as triangles: each one's centre (x, y, z in the piece's frame, floor y = 0) and its area. */
export interface Surface { c: Float32Array; a: Float32Array }

/** Where in its height a lamp of this kind has its light: a hanging fitting low down (its model runs up the cord), a standing lamp up top. */
function band(kind: PieceLight, h: number): [number, number] {
  switch (kind) {
    case 'pendant': case 'ceiling': case 'track': return [0, h * 0.6];
    case 'chandelier': return [0, h * 0.75];
    case 'table': case 'floor': case 'uplight': case 'spots': return [h * 0.4, h];
    case 'work': return [h * 0.3, h];
    default: return [0, h];
  }
}

/**
 * Moves a lamp's lights into its model: each goes to the middle of where the model has most surface (its shade, its
 * head, its bowl) in the part of it where a lamp of its kind gives its light, near where the light was guessed to be.
 * A bounding box can't say where an arc lamp's shade hangs or which way a work lamp's head reaches, but the model can.
 * Strips and built-in lights stay where they are (under or in front of the piece).
 */
export function snapRig(kind: PieceLight, rig: Emitter[], size: [number, number, number], s: Surface): Emitter[] {
  if (kind === 'strip' || kind === 'builtin' || kind === 'picture' || kind === 'deck' || kind === 'neon' || kind === 'grow' || !rig.length || !s.a.length) return rig;
  const [w, h, d] = size, [y0, y1] = band(kind, h), cs = Math.max(0.03, Math.max(w, d) / 8);
  const n = s.a.length, many = rig.length > 1 && (kind === 'track' || kind === 'spots');
  const inBand = (i: number) => s.c[i * 3 + 1] >= y0 && s.c[i * 3 + 1] <= y1;
  const col = (i: number) => `${Math.floor(s.c[i * 3] / cs)},${Math.floor(s.c[i * 3 + 2] / cs)}`;
  // how much of the model there is in each column of it, within the band
  const cells = new Map<string, number>();
  for (let i = 0; i < n; i++) if (inBand(i)) cells.set(col(i), (cells.get(col(i)) ?? 0) + s.a[i]);
  /** The middle of some columns: across, the middle of their extent; up, the middle of the surface round the height where most of it is. */
  const middle = (cols: Set<string>): [number, number, number] | undefined => {
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (const k of cols) { const [x, z] = k.split(',').map(Number); x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
    const rows = new Map<number, number>();
    let by = 0, top = 0;
    for (let i = 0; i < n; i++) {
      if (!inBand(i) || !cols.has(col(i))) continue;
      const k = Math.floor(s.c[i * 3 + 1] / cs), v = (rows.get(k) ?? 0) + s.a[i];
      rows.set(k, v);
      if (v > top) { top = v; by = k; }
    }
    if (!top) return undefined;
    const reach = Math.max(0.08, cs * 2), cy = (by + 0.5) * cs;
    let A = 0, Y = 0;
    for (let i = 0; i < n; i++) if (inBand(i) && cols.has(col(i)) && Math.abs(s.c[i * 3 + 1] - cy) <= reach) { A += s.a[i]; Y += s.c[i * 3 + 1] * s.a[i]; }
    return [((x0 + x1 + 1) / 2) * cs, Y / A, ((z0 + z1 + 1) / 2) * cs];
  };
  /**
   * The lamp's heads (its shades, globes or bowls), fullest first: each the fullest column left and the columns joined
   * to it that are at least a quarter as full, so a shade is found whole, not one side of it, and not the pole or arc
   * it hangs from. A head less than a third as full as the first is taken to be part of the stand.
   */
  /**
   * A chandelier's two or three lamps, which can hang close together at different heights: the fullest small block of
   * the model, the middle of what's round it, then the next fullest well away from it.
   */
  const lamps = (count: number): [number, number, number][] => {
    const c3 = Math.max(0.04, Math.min(w, d) / 8), out: [number, number, number][] = [];
    const away = (i: number) => out.every((t) => Math.hypot(s.c[i * 3] - t[0], s.c[i * 3 + 1] - t[1], s.c[i * 3 + 2] - t[2]) > c3 * 3);
    while (out.length < count) {
      const blocks = new Map<string, number>();
      let best = '', most = 0;
      for (let i = 0; i < n; i++) {
        if (!inBand(i) || !away(i)) continue;
        const k = `${Math.floor(s.c[i * 3] / c3)},${Math.floor(s.c[i * 3 + 1] / c3)},${Math.floor(s.c[i * 3 + 2] / c3)}`, v = (blocks.get(k) ?? 0) + s.a[i];
        blocks.set(k, v);
        if (v > most) { most = v; best = k; }
      }
      if (!best) break;
      const b = best.split(',').map((v) => (+v + 0.5) * c3);
      let A = 0, X = 0, Y = 0, Z = 0;
      for (let i = 0; i < n; i++) {
        if (!inBand(i) || !away(i) || Math.max(Math.abs(s.c[i * 3] - b[0]), Math.abs(s.c[i * 3 + 1] - b[1]), Math.abs(s.c[i * 3 + 2] - b[2])) > c3 * 1.5) continue;
        A += s.a[i]; X += s.c[i * 3] * s.a[i]; Y += s.c[i * 3 + 1] * s.a[i]; Z += s.c[i * 3 + 2] * s.a[i];
      }
      out.push([X / A, Y / A, Z / A]);
    }
    return out;
  };
  const heads = (max: number): [number, number, number][] => {
    const taken = new Set<string>(), out: [number, number, number][] = [];
    let first = 0;
    while (out.length < max) {
      let best = '', most = 0;
      for (const [k, v] of cells) if (!taken.has(k) && v > most) { most = v; best = k; }
      if (!best || most < first / 3) break;
      first ||= most;
      const patch = new Set([best]), todo = [best];
      while (todo.length) {
        const [x, z] = todo.pop()!.split(',').map(Number);
        for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
          const k = `${x + dx},${z + dz}`;
          if (!patch.has(k) && !taken.has(k) && (cells.get(k) ?? 0) >= most / 4) { patch.add(k); todo.push(k); }
        }
      }
      // the patch and a column round it are this head's
      for (const k of patch) { taken.add(k); const [x, z] = k.split(',').map(Number); for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) taken.add(`${x + dx},${z + dz}`); }
      const m = middle(patch);
      if (m) out.push(m);
    }
    return out;
  };
  if (many) {
    // each head finds its own, near where it was put: the fullest small block of the model there (a head, not the
    // rail or the pole it hangs from, whose middle could be in the air between them)
    const R = w / (2 * rig.length) + 0.04, c3 = 0.04;
    return rig.map((e) => {
      const cells = new Map<string, number>();
      let best = '', most = 0;
      for (let i = 0; i < n; i++) {
        const x = s.c[i * 3], y = s.c[i * 3 + 1], z = s.c[i * 3 + 2];
        if (y < y0 || y > y1 || Math.hypot(x - e.at[0], z - e.at[2]) > R) continue;
        const k = `${Math.floor(x / c3)},${Math.floor(y / c3)},${Math.floor(z / c3)}`, v = (cells.get(k) ?? 0) + s.a[i];
        cells.set(k, v);
        if (v > most) { most = v; best = k; }
      }
      if (!best) return e;
      const [bx, by, bz] = best.split(',').map(Number);
      let A = 0, X = 0, Y = 0, Z = 0;
      for (let i = 0; i < n; i++) {
        const x = s.c[i * 3], y = s.c[i * 3 + 1], z = s.c[i * 3 + 2];
        if (y < y0 || y > y1 || Math.abs(Math.floor(x / c3) - bx) > 1 || Math.abs(Math.floor(y / c3) - by) > 1 || Math.abs(Math.floor(z / c3) - bz) > 1) continue;
        A += s.a[i]; X += x * s.a[i]; Y += y * s.a[i]; Z += z * s.a[i];
      }
      return A > 0 ? { ...e, at: [X / A, Y / A, Z / A] as [number, number, number] } : e;
    });
  }
  // a chandelier with many arms lights from its middle (all of it, in the band); with two or three lamps, from each
  const arms = kind === 'chandelier' ? Math.max(...rig.map((e) => (e.head ?? 0) + 1)) : 1;
  const found = kind !== 'chandelier' ? heads(1) : arms === 1 ? [middle(new Set(cells.keys()))].filter((x) => !!x) as [number, number, number][] : lamps(arms);
  if (!found.length) return rig;
  // each head's lights move together, keeping how they sit to each other; a light of the whole lamp goes to the middle of its heads
  const mid = found.reduce((p, t) => [p[0] + t[0] / found.length, p[1] + t[1] / found.length, p[2] + t[2] / found.length], [0, 0, 0]);
  const of = (e: Emitter) => (e.head === undefined ? -1 : e.head);
  return rig.map((e) => {
    const k = of(e), t = k < 0 ? mid : found[k] ?? mid, mine = rig.filter((x) => of(x) === k);
    const m = mine.reduce((p, x) => [p[0] + x.at[0] / mine.length, p[1] + x.at[1] / mine.length, p[2] + x.at[2] / mine.length], [0, 0, 0]);
    return { ...e, at: [t[0] + e.at[0] - m[0], t[1] + e.at[1] - m[1], t[2] + e.at[2] - m[2]] as [number, number, number] };
  });
}
