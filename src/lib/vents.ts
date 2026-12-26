import type { Part } from './furniture';

/** Heating and air-conditioning vents and units, by where they go: on a wall, on the floor (or against a wall), on the ceiling. */
export type WallVent = 'louvre' | 'return' | 'slot' | 'minisplit';
export type FloorVent = 'register' | 'baseboard' | 'radiator';
export type CeilingVent = 'square' | 'round' | 'linear';
export type VentKind = WallVent | FloorVent | CeilingVent;

export const VENTS = {
  vent: { louvre: 'Register', return: 'Return', slot: 'Slot', minisplit: 'Mini-split' } as Record<WallVent, string>,
  floorvent: { register: 'Floor register', baseboard: 'Baseboard', radiator: 'Radiator' } as Record<FloorVent, string>,
  ceilingvent: { square: 'Square', round: 'Round', linear: 'Slot' } as Record<CeilingVent, string>,
};
export const VENT_DEFAULT = { vent: 'louvre', floorvent: 'register', ceilingvent: 'square' } as const;

/** What's seen through a vent: the dark duct behind it. */
const DUCT = '#1c1d1f';
const b = (cx: number, cy: number, cz: number, sx: number, sy: number, sz: number, tone = 1, extra: Partial<Part> = {}): Part => ({ kind: 'box', c: [cx, cy, cz], s: [sx, sy, sz], tone, ...extra });
const dark = (cx: number, cy: number, cz: number, sx: number, sy: number, sz: number): Part => b(cx, cy, cz, sx, sy, sz, 0.2, { color: DUCT });
/** A flat rectangular frame, `f` wide, in the x-y plane round a w × h opening, `t` thick, centred at z. */
const frameXY = (w: number, h: number, f: number, t: number, z: number, y0 = 0, tone = 1.02): Part[] => [
  b(0, y0 + h - f / 2, z, w, f, t, tone), b(0, y0 + f / 2, z, w, f, t, tone),
  b(-w / 2 + f / 2, y0 + h / 2, z, f, h, t, tone), b(w / 2 - f / 2, y0 + h / 2, z, f, h, t, tone),
];
/** The same frame lying flat (in the x-z plane), at height y. */
const frameXZ = (w: number, d: number, f: number, t: number, y: number, tone = 1.02): Part[] => [
  b(0, y, -d / 2 + f / 2, w, t, f, tone), b(0, y, d / 2 - f / 2, w, t, f, tone),
  b(-w / 2 + f / 2, y, 0, f, t, d - 2 * f, tone), b(w / 2 - f / 2, y, 0, f, t, d - 2 * f, tone),
];

/** Parts of a vent, front +z, its back on the wall (z = -d/2), bottom y = 0; a ceiling vent's face is its bottom. */
export function ventParts(shape: 'vent' | 'floorvent' | 'ceilingvent', kind: VentKind | undefined, w: number, h: number, d: number): Part[] {
  const k = kind ?? VENT_DEFAULT[shape];
  switch (k) {
    case 'louvre': {
      // a supply register: a frame round rows of blades tipped down, with upright blades set back behind them
      const f = Math.min(0.02, h * 0.15), iw = w - 2 * f, ih = h - 2 * f, parts = [...frameXY(w, h, f, d, 0), dark(0, h / 2, -d / 2 + 0.002, iw, ih, 0.004)];
      const nv = Math.max(3, Math.round(iw / 0.03));
      for (let i = 0; i < nv; i++) parts.push(b(-iw / 2 + (iw * (i + 0.5)) / nv, h / 2, -d * 0.15, 0.002, ih, d * 0.4, 0.85));
      const n = Math.max(3, Math.round(ih / 0.016));
      for (let i = 0; i < n; i++) parts.push(b(0, f + (ih * (i + 0.5)) / n, d * 0.2, iw, 0.0025, Math.min(0.016, (ih / n) * 1.2), 1.03, { rot: [0.55, 0, 0] }));
      return parts;
    }
    case 'return': {
      // a return grille: a frame round a fine square lattice, the dark duct behind
      const f = Math.min(0.025, w * 0.08), iw = w - 2 * f, ih = h - 2 * f, step = 0.016, parts = [...frameXY(w, h, f, d, 0), dark(0, h / 2, -d / 2 + 0.002, iw, ih, 0.004)];
      for (let x = -iw / 2 + step; x < iw / 2 - step / 2; x += step) parts.push(b(x, h / 2, d * 0.15, 0.002, ih, d * 0.5, 1));
      for (let y = f + step; y < h - f - step / 2; y += step) parts.push(b(0, y, d * 0.15, iw, 0.002, d * 0.5, 1.02));
      return parts;
    }
    case 'slot': {
      // a linear slot vent: a long narrow frame with two dark slots, an aiming blade in each
      const f = Math.min(0.015, h * 0.2), ih = h - 2 * f, iw = w - 2 * f, parts = [...frameXY(w, h, f, d, 0)];
      const sh = (ih - 0.008) / 2;
      for (const sy of [-1, 1]) {
        const y = h / 2 + sy * (sh / 2 + 0.004);
        parts.push(dark(0, y, -d / 2 + 0.002, iw, sh, 0.004), b(0, y, -d * 0.05, iw, sh * 0.35, 0.002, 0.6, { rot: [sy * 0.5, 0, 0] }));
      }
      parts.push(b(0, h / 2, 0, iw, 0.008, d, 1.02));
      return parts;
    }
    case 'minisplit': {
      // a ductless wall AC: a rounded white body, a smooth front panel, an intake grille on top, and along the bottom
      // the outlet with its swinging flap; a small display on the front
      const parts: Part[] = [
        b(0, h * 0.55, -d * 0.05, w, h * 0.9, d * 0.9, 1, { round: Math.min(0.04, h * 0.15) }),
        b(0, h * 0.6, d * 0.42, w - 0.02, h * 0.66, 0.01, 1.04, { round: 0.004 }),
        dark(0, h * 0.14, d * 0.25, w - 0.08, h * 0.12, d * 0.4),
        b(0, h * 0.1, d * 0.42, w - 0.09, 0.006, h * 0.2, 1.02, { rot: [-0.9, 0, 0] }),
        b(w * 0.32, h * 0.3, d * 0.45, 0.05, 0.012, 0.003, 0.4, { color: '#8fd3ff' }),
      ];
      for (let x = -w / 2 + 0.06; x <= w / 2 - 0.06; x += 0.025) parts.push(b(x, h, -d * 0.05, 0.004, 0.004, d * 0.6, 0.85));
      return parts;
    }
    case 'register': {
      // a floor register: a flat flange round rows of fins (running its length), the duct dark below; a damper lever
      const f = Math.min(0.018, d * 0.2), iw = w - 2 * f, id = d - 2 * f, parts = [...frameXZ(w, d, f, h * 0.5, h * 0.75), dark(0, 0.002, 0, iw, 0.004, id)];
      const n = Math.max(3, Math.round(id / 0.01));
      for (let i = 0; i < n; i++) parts.push(b(0, h * 0.6, -id / 2 + (id * (i + 0.5)) / n, iw, h * 0.6, 0.0025, 1.02, { rot: [0.5, 0, 0] }));
      parts.push(b(iw * 0.42, h, 0, 0.012, 0.004, 0.02, 0.7));
      return parts;
    }
    case 'baseboard': {
      // a baseboard heater: a long low cover against the wall, a sloped top with the warm-air slot along it, end caps
      const cap = 0.025, parts: Part[] = [
        b(0, h * 0.45, 0, w - 2 * cap, h * 0.9, d * 0.95, 1, { round: 0.003 }),
        dark(0, h * 0.94, d * 0.05, w - 2 * cap - 0.02, 0.006, d * 0.55),
        b(-w / 2 + cap / 2, h / 2, 0, cap, h, d, 0.94, { round: 0.004 }), b(w / 2 - cap / 2, h / 2, 0, cap, h, d, 0.94, { round: 0.004 }),
        b(0, h * 0.12, d * 0.47, w - 2 * cap, 0.006, 0.004, 0.85),
      ];
      for (let x = -w / 2 + cap + 0.02; x < w / 2 - cap - 0.01; x += 0.02) parts.push(b(x, h * 0.95, d * 0.05, 0.003, 0.008, d * 0.5, 1.02));
      return parts;
    }
    case 'radiator': {
      // a column radiator: a row of rounded upright sections, each wider at its top and bottom where it joins the next,
      // on two feet; a valve at one end
      const foot = Math.min(0.1, h * 0.15), H = h - foot, n = Math.max(3, Math.round(w / 0.05)), pitch = w / n, parts: Part[] = [];
      for (let i = 0; i < n; i++) {
        const x = -w / 2 + pitch * (i + 0.5);
        parts.push(b(x, foot + H / 2, 0, pitch * 0.66, H - 0.02, d * 0.72, 1, { round: Math.min(0.012, pitch * 0.3) }));
        for (const y of [foot + 0.03, h - 0.03]) parts.push(b(x, y, 0, pitch * 0.96, 0.06, d * 0.8, 1.02, { round: 0.012 }));
      }
      for (const sx of [-1, 1]) parts.push(b(sx * (w / 2 - pitch), foot / 2, 0, 0.03, foot, d * 0.8, 0.95));
      parts.push({ kind: 'cyl', c: [-w / 2 - 0.02, foot + 0.04, 0], s: [0.012, 0.05, 0.012], tone: 1, rx: Math.PI / 2, metal: true });
      parts.push({ kind: 'cyl', c: [-w / 2 - 0.02, foot + 0.08, 0], s: [0.018, 0.035, 0.018], tone: 1, color: '#f2f1ed' });
      return parts;
    }
    case 'square': {
      // a square four-way ceiling diffuser: a flange flush with the ceiling, then smaller squares stepping down to the
      // middle, a dark gap round each where the air comes out
      const steps = 4, parts: Part[] = [];
      for (let i = 0; i < steps; i++) {
        const s = 1 - i * (0.75 / steps), t = 0.006, y = h - t / 2 - (i * (h - t)) / steps;
        parts.push(b(0, y, 0, w * s, t, d * s, 1.02 - i * 0.01));
        if (i < steps - 1) { const sn = 1 - (i + 1) * (0.75 / steps) + 0.04; parts.push(dark(0, y - t, 0, w * sn, t, d * sn)); }
      }
      return parts;
    }
    case 'round': {
      // the round one: stepped rings of a cone, a dark gap round each, a disc in the middle
      const steps = 4, R = w / 2, parts: Part[] = [];
      for (let i = 0; i < steps; i++) {
        const s = 1 - i * (0.72 / steps), t = 0.006, y = h - t / 2 - (i * (h - t)) / steps;
        parts.push({ kind: 'cyl', c: [0, y, 0], s: [R * s, t, R * s], tone: 1.02 - i * 0.01 });
        if (i < steps - 1) { const sn = 1 - (i + 1) * (0.72 / steps) + 0.05; parts.push({ kind: 'cyl', c: [0, y - t, 0], s: [R * sn, t, R * sn], tone: 0.2, color: DUCT }); }
      }
      return parts;
    }
    case 'linear': {
      // a linear ceiling slot: a flange flush with the ceiling round two dark slots, a blade in each
      const f = Math.min(0.015, d * 0.15), id = d - 2 * f, iw = w - 2 * f, t = Math.min(h, 0.01), parts = [...frameXZ(w, d, f, t, h - t / 2)];
      const sd = (id - 0.008) / 2;
      for (const sz of [-1, 1]) {
        const z = sz * (sd / 2 + 0.004);
        // the duct seen up through the slot, and the blade in it, both set back into the ceiling
        parts.push(dark(0, h - 0.001, z, iw, 0.002, sd), b(0, h - t * 0.4, z, iw, t * 0.5, 0.002, 0.6));
      }
      parts.push(b(0, h - t / 2, 0, iw, t, 0.008, 1.02));
      return parts;
    }
  }
}
