/**
 * Lamps placed as furniture (IKEA's lighting, and the plain floor and table lamps): what kind of light each is, where
 * it hangs, and how it throws its light. A piece's light is on while its `screenOn` is set, like a screen.
 */
export type PieceLight =
  | 'pendant' | 'chandelier' | 'ceiling' | 'track' | 'spots' | 'table' | 'floor' | 'uplight' | 'work' | 'wall' | 'updown'
  | 'spot' | 'strip' | 'bulb' | 'builtin';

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
  return undefined;
}

/** How many heads a spot fitting has: from its name, else one for every 30 cm of it (one to five). */
export function spotHeads(f: { name?: string; size: [number, number, number] }): number {
  const n = headsIn(f.name ?? '');
  return n > 0 ? Math.min(8, n) : Math.max(1, Math.min(5, Math.round(f.size[0] / 0.3)));
}

/** One source of a piece's light, in the piece's own frame (front +z, floor y = 0). */
export interface Emitter {
  at: [number, number, number];
  /** A spotlight's direction (unit); undefined for light all round. */
  dir?: [number, number, number];
  /** A spotlight's half-angle, radians. */
  angle?: number;
  /** Its share of the lamp's brightness. */
  share: number;
}

const DOWN: [number, number, number] = [0, -1, 0], UP: [number, number, number] = [0, 1, 0];

/** Where a light of this kind sits in a piece of this size, and which way it throws its light. */
export function lightRig(kind: PieceLight, size: [number, number, number], heads = 1): Emitter[] {
  const [w, h, d] = size;
  switch (kind) {
    // just under the shade, at the bottom of the fitting (a pendant's model runs up its cord)
    case 'pendant': { const y = Math.min(0.12, h * 0.3); return [{ at: [0, y, 0], dir: DOWN, angle: 0.95, share: 0.9 }, { at: [0, y + 0.04, 0], share: 0.35 }]; }
    case 'chandelier': return [{ at: [0, h * 0.4, 0], share: 1 }, { at: [0, h * 0.3, 0], dir: DOWN, angle: 1.1, share: 0.5 }];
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
  if (kind === 'strip' || kind === 'builtin' || !rig.length || !s.a.length) return rig;
  const [w, h, d] = size, [y0, y1] = band(kind, h), cs = Math.max(0.03, Math.max(w, d) / 8);
  const n = s.a.length, many = rig.length > 1 && (kind === 'track' || kind === 'spots');
  const target = (): [number, number, number] | undefined => {
    // add up the surface in each column of the model (within the band), and find the fullest
    const cells = new Map<string, number>();
    let best = '', most = 0;
    for (let i = 0; i < n; i++) {
      const x = s.c[i * 3], y = s.c[i * 3 + 1], z = s.c[i * 3 + 2];
      if (y < y0 || y > y1) continue;
      const k = `${Math.floor(x / cs)},${Math.floor(z / cs)}`, v = (cells.get(k) ?? 0) + s.a[i];
      cells.set(k, v);
      if (v > most) { most = v; best = k; }
    }
    if (!best) return undefined;
    // the middle of the surface in that column and the ones round it
    const [bx, bz] = best.split(',').map(Number);
    let A = 0, X = 0, Y = 0, Z = 0;
    for (let i = 0; i < n; i++) {
      const x = s.c[i * 3], y = s.c[i * 3 + 1], z = s.c[i * 3 + 2];
      if (y < y0 || y > y1 || Math.abs(Math.floor(x / cs) - bx) > 1 || Math.abs(Math.floor(z / cs) - bz) > 1) continue;
      A += s.a[i]; X += x * s.a[i]; Y += y * s.a[i]; Z += z * s.a[i];
    }
    return A > 0 ? [X / A, Y / A, Z / A] : undefined;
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
  // one fitting: its lights move together, keeping how they sit to each other
  const t = target();
  if (!t) return rig;
  const m = rig.reduce((p, e) => [p[0] + e.at[0] / rig.length, p[1] + e.at[1] / rig.length, p[2] + e.at[2] / rig.length], [0, 0, 0]);
  return rig.map((e) => ({ ...e, at: [t[0] + e.at[0] - m[0], t[1] + e.at[1] - m[1], t[2] + e.at[2] - m[2]] as [number, number, number] }));
}
