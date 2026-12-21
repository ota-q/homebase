import * as THREE from 'three';
import type { Motif, Weave } from '../lib/furniture';

/** How much fabric one copy of each pattern covers, m (textile parts carry UVs in metres). */
const UNIT: Record<Motif, number> = { plain: 1, stripes: 0.12, check: 0.1, dots: 0.08, grid: 0.1, waves: 0.12, floral: 0.18 };
const cache = new Map<string, THREE.Texture>();

/** A repeating pattern for a textile, in its colour with marks in `ink`. A faint weave runs under every one. */
export function motifTexture(motif: Motif, color: string, ink: string): THREE.Texture {
  const key = [motif, color, ink].join('|'), hit = cache.get(key);
  if (hit) return hit;
  const P = 256, cv = document.createElement('canvas');
  cv.width = cv.height = P;
  const g = cv.getContext('2d')!;
  g.fillStyle = color; g.fillRect(0, 0, P, P);
  // the weave
  g.globalAlpha = 0.06;
  for (let k = 0; k < P; k += 3) { g.fillStyle = k % 6 ? '#000' : '#fff'; g.fillRect(0, k, P, 1); g.fillRect(k, 0, 1, P); }
  g.globalAlpha = 1;
  g.fillStyle = ink; g.strokeStyle = ink;
  switch (motif) {
    case 'stripes':
      for (let k = 0; k < 2; k++) g.fillRect(k * 128 + 20, 0, 44, P);
      break;
    case 'check':
      g.globalAlpha = 0.45;
      g.fillRect(0, 0, 128, P); g.fillRect(0, 0, P, 128);
      g.globalAlpha = 1;
      break;
    case 'dots':
      for (const [x, y] of [[64, 64], [192, 192]]) { g.beginPath(); g.arc(x, y, 18, 0, Math.PI * 2); g.fill(); }
      break;
    case 'grid':
      g.lineWidth = 6;
      for (const k of [0, 128, P]) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k, P); g.stroke(); g.beginPath(); g.moveTo(0, k); g.lineTo(P, k); g.stroke(); }
      break;
    case 'waves':
      g.lineWidth = 10;
      for (const y0 of [64, 192]) {
        g.beginPath();
        for (let x = 0; x <= P; x += 4) g.lineTo(x, y0 + Math.sin((x / P) * Math.PI * 4) * 22);
        g.stroke();
      }
      break;
    case 'floral': {
      const flower = (x: number, y: number, r: number) => {
        for (let k = 0; k < 5; k++) {
          const a = (k * 2 * Math.PI) / 5;
          g.beginPath(); g.ellipse(x + Math.cos(a) * r, y + Math.sin(a) * r, r * 0.75, r * 0.45, a, 0, Math.PI * 2); g.fill();
        }
        g.save(); g.fillStyle = color; g.beginPath(); g.arc(x, y, r * 0.35, 0, Math.PI * 2); g.fill(); g.restore();
      };
      for (const [x, y, r] of [[60, 70, 26], [190, 180, 30], [200, 50, 16], [70, 200, 14]] as const) {
        for (const dx of [-P, 0, P]) for (const dy of [-P, 0, P]) flower(x + dx, y + dy, r);
      }
      // little leaves
      g.globalAlpha = 0.6;
      for (const [x, y, a] of [[120, 120, 0.6], [30, 140, -0.8], [140, 20, 2.2], [240, 110, 1.2]] as const) { g.beginPath(); g.ellipse(x, y, 14, 5, a, 0, Math.PI * 2); g.fill(); }
      g.globalAlpha = 1;
      break;
    }
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  tex.repeat.set(1 / UNIT[motif], 1 / UNIT[motif]);
  cache.set(key, tex);
  return tex;
}

/** What a cloth surface is like, for its fine detail: woven upholstery, a garment, or a terry towel; or a chosen weave. */
export type Cloth = 'weave' | 'garment' | 'towel' | 'canvas' | 'corduroy' | 'knit' | 'organza' | 'minky';

/**
 * How each weave looks: the detail drawn for it, how many copies of it to a metre, how deep its bump, how rough
 * (corduroy's pile and organza's silk catch the light), and how much light gets through (organza is sheer).
 */
/** `sheen`: a soft pile that catches the light at its edges (velvet, minky), not a shine. */
export const WEAVE_LOOK: Record<Weave, { cloth: Cloth; per: number; bump: number; roughness: number; opacity: number; sheen?: boolean }> = {
  cotton: { cloth: 'weave', per: 30, bump: 0.5, roughness: 0.95, opacity: 1 },
  canvas: { cloth: 'canvas', per: 12, bump: 1.4, roughness: 0.97, opacity: 1 },
  corduroy: { cloth: 'corduroy', per: 16, bump: 3, roughness: 0.78, opacity: 1 },
  knit: { cloth: 'knit', per: 9, bump: 3.5, roughness: 0.96, opacity: 1 },
  organza: { cloth: 'organza', per: 40, bump: 0.3, roughness: 0.35, opacity: 0.42 },
  minky: { cloth: 'minky', per: 7, bump: 1.6, roughness: 1, opacity: 1, sheen: true },
};

const clothCache = new Map<string, { map: THREE.Texture; bump: THREE.Texture }>();
let seed = 11;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

/** Draws a cloth's detail in greys (white is the plain colour; darker marks shade it), for a map and a bump map. */
function drawCloth(kind: Cloth): HTMLCanvasElement {
  seed = { weave: 11, garment: 23, towel: 37, canvas: 41, corduroy: 53, knit: 67, organza: 79, minky: 97 }[kind];
  const P = kind === 'garment' || kind === 'towel' ? 512 : 128, cv = document.createElement('canvas');
  cv.width = cv.height = P;
  const g = cv.getContext('2d')!;
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, P, P);
  const grey = (v: number, a = 1) => `rgba(${v},${v},${v},${a})`;
  if (kind === 'canvas') {
    // a heavy plain weave: thick threads over and under in pairs, uneven, with the odd thicker slub
    for (let y = 0; y < P; y += 8) for (let x = 0; x < P; x += 8) {
      const over = ((x + y) >> 3) % 2 === 0, v = 200 + Math.round(rnd() * 40);
      g.fillStyle = grey(v);
      if (over) { g.fillRect(x, y + 1, 8, 3); g.fillRect(x, y + 4, 8, 3); } else { g.fillRect(x + 1, y, 3, 8); g.fillRect(x + 4, y, 3, 8); }
      g.fillStyle = grey(0, 0.18);
      if (over) { g.fillRect(x, y + 7, 8, 1); g.fillRect(x, y + 3.5, 8, 0.6); } else { g.fillRect(x + 7, y, 1, 8); g.fillRect(x + 3.5, y, 0.6, 8); }
    }
    for (let k = 0; k < 18; k++) { g.fillStyle = grey(0, 0.05 + rnd() * 0.07); g.fillRect(rnd() * P, rnd() * P, 10 + rnd() * 24, 2.5); }
    return cv;
  }
  if (kind === 'corduroy') {
    // ribs (wales) of cut pile running along the cloth, round on top and dark in the channel between them
    const n = 8, w = P / n;
    for (let x = 0; x < P; x++) {
      const t = (x % w) / w, v = Math.round(110 + 145 * Math.pow(Math.sin(Math.PI * t), 0.6));
      g.fillStyle = grey(v); g.fillRect(x, 0, 1, P);
    }
    // the pile: fine flecks along each rib
    for (let k = 0; k < 2600; k++) { const v = Math.round(rnd() * 255); g.fillStyle = grey(v, 0.07); g.fillRect(rnd() * P, rnd() * P, 1, 2 + rnd() * 3); }
    return cv;
  }
  if (kind === 'knit') {
    // columns of V stitches: two slanted loops each, with the dark gaps between them
    g.fillStyle = grey(165); g.fillRect(0, 0, P, P);
    const cols = 4, rows = 6, cw = P / cols, rh = P / rows;
    for (let r = -1; r <= rows; r++) for (let c = 0; c < cols; c++) for (const side of [-1, 1]) {
      const cx = c * cw + cw / 2 + side * cw * 0.22, cy = r * rh + rh / 2;
      const grd = g.createRadialGradient(cx, cy - rh * 0.15, 1, cx, cy, cw * 0.32);
      grd.addColorStop(0, grey(255)); grd.addColorStop(0.7, grey(238)); grd.addColorStop(1, grey(190));
      g.fillStyle = grd;
      g.beginPath(); g.ellipse(cx, cy, cw * 0.2, rh * 0.62, side * -0.5, 0, Math.PI * 2); g.fill();
    }
    for (let k = 0; k < 400; k++) { g.fillStyle = grey(0, 0.05); g.fillRect(rnd() * P, rnd() * P, 1, 1); }
    return cv;
  }
  if (kind === 'minky') {
    // a short, dense pile: soft mottling where the fibres lie a little differently, and fine flecks of fibre tips
    g.fillStyle = grey(236); g.fillRect(0, 0, P, P);
    for (let k = 0; k < 60; k++) {
      const x = rnd() * P, y = rnd() * P, r = 6 + rnd() * 18, v = rnd() < 0.5 ? 255 : 214;
      const grd = g.createRadialGradient(x, y, 0, x, y, r);
      grd.addColorStop(0, grey(v, 0.35)); grd.addColorStop(1, grey(v, 0));
      g.fillStyle = grd;
      for (const [dx, dy] of [[0, 0], [P, 0], [-P, 0], [0, P], [0, -P]]) { g.beginPath(); g.arc(x + dx, y + dy, r, 0, Math.PI * 2); g.fill(); }
    }
    for (let k = 0; k < 5000; k++) {
      const v = rnd() < 0.5 ? 255 : 150 + Math.round(rnd() * 50), a = rnd() * Math.PI * 2, L = 1 + rnd() * 2.2, x = rnd() * P, y = rnd() * P;
      g.strokeStyle = grey(v, 0.3); g.lineWidth = 0.8; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * L, y + Math.sin(a) * L); g.stroke();
    }
    return cv;
  }
  if (kind === 'organza') {
    // a fine, open mesh of fine threads: lighter threads both ways, the gaps a little darker
    g.fillStyle = grey(215); g.fillRect(0, 0, P, P);
    g.fillStyle = grey(255);
    for (let k = 0; k < P; k += 4) { g.fillRect(0, k, P, 1.4); g.fillRect(k, 0, 1.4, P); }
    for (let k = 0; k < 10; k++) { g.fillStyle = grey(255, 0.4); g.fillRect(0, rnd() * P, P, 1); }
    return cv;
  }
  if (kind === 'weave') {
    // over-and-under threads, each a little uneven, with the odd slub
    for (let y = 0; y < P; y += 4) for (let x = 0; x < P; x += 4) {
      const over = ((x + y) >> 2) % 2 === 0, v = 225 + Math.round(rnd() * 22);
      g.fillStyle = `rgb(${v},${v},${v})`;
      if (over) g.fillRect(x, y + 1, 4, 2); else g.fillRect(x + 1, y, 2, 4);
      g.fillStyle = 'rgba(0,0,0,0.10)';
      if (over) g.fillRect(x, y + 3, 4, 1); else g.fillRect(x + 3, y, 1, 4);
    }
    for (let k = 0; k < 30; k++) { g.fillStyle = `rgba(0,0,0,${0.04 + rnd() * 0.05})`; g.fillRect(rnd() * P, rnd() * P, 6 + rnd() * 16, 1.5); }
    return cv;
  }
  // soft folds running down the cloth: overlapping waves of light and shade across it
  const waves = Array.from({ length: 5 }, () => ({ f: 1 + Math.floor(rnd() * 5), p: rnd() * Math.PI * 2, a: 0.03 + rnd() * 0.05 }));
  for (let x = 0; x < P; x++) {
    let s = 0;
    for (const w of waves) s += w.a * Math.sin((x / P) * Math.PI * 2 * w.f + w.p);
    const v = Math.round(255 * Math.max(0.7, Math.min(1, 0.93 + s)));
    g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x, 0, 1, P);
  }
  if (kind === 'garment') {
    // creases: a few short diagonal wrinkles, darker in the fold and catching light beside it
    for (let k = 0; k < 14; k++) {
      const x = rnd() * P, y = P * (0.15 + rnd() * 0.75), L = 30 + rnd() * 70, a = (rnd() - 0.5) * 1.2 + Math.PI / 2;
      g.lineCap = 'round';
      g.strokeStyle = 'rgba(0,0,0,0.12)'; g.lineWidth = 3; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * L * 0.5 + 8, y + Math.sin(a) * L * 0.5, x + Math.cos(a) * L, y + Math.sin(a) * L); g.stroke();
      g.strokeStyle = 'rgba(255,255,255,0.5)'; g.lineWidth = 2; g.beginPath(); g.moveTo(x + 3, y); g.quadraticCurveTo(x + Math.cos(a) * L * 0.5 + 11, y + Math.sin(a) * L * 0.5, x + 3 + Math.cos(a) * L, y + Math.sin(a) * L); g.stroke();
    }
    // seams: down both sides and across the shoulders, stitched; a hem near the bottom
    g.setLineDash([5, 4]);
    g.strokeStyle = 'rgba(0,0,0,0.28)'; g.lineWidth = 1.5;
    for (const x of [14, P - 14]) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, P); g.stroke(); }
    g.beginPath(); g.moveTo(0, 46); g.lineTo(P, 40); g.stroke();
    g.beginPath(); g.moveTo(0, P - 26); g.lineTo(P, P - 26); g.stroke();
    g.setLineDash([]);
    g.fillStyle = 'rgba(0,0,0,0.12)'; g.fillRect(0, P - 20, P, 2);
    g.fillStyle = 'rgba(0,0,0,0.18)'; for (const x of [12, P - 16]) g.fillRect(x, 0, 2, P);
  } else {
    // terry loops all over, and a woven band across near each end
    for (let k = 0; k < 9000; k++) { const v = Math.round(rnd() * 60); g.fillStyle = `rgba(${v},${v},${v},0.10)`; g.fillRect(rnd() * P, rnd() * P, 2, 2); }
    for (const y of [P * 0.86, P * 0.12]) {
      g.fillStyle = 'rgba(0,0,0,0.10)'; g.fillRect(0, y, P, 22);
      g.fillStyle = 'rgba(255,255,255,0.35)';
      for (let x = 0; x < P; x += 4) g.fillRect(x, y + 2, 2, 18);
    }
    g.fillStyle = 'rgba(0,0,0,0.2)'; g.fillRect(0, P - 6, P, 3); g.fillRect(0, 3, P, 3);
  }
  return cv;
}

/** A cloth's detail (multiplies its colour) and matching bump, `repeat` times across each way. */
export function clothMaps(kind: Cloth, repeat: [number, number]): { map: THREE.Texture; bump: THREE.Texture } {
  const r: [number, number] = [Math.max(1, Math.round(repeat[0] * 2) / 2), Math.max(1, Math.round(repeat[1] * 2) / 2)];
  const key = kind + '|' + r.join(','), hit = clothCache.get(key);
  if (hit) return hit;
  const base = clothCache.get(kind) ?? (() => {
    const cv = drawCloth(kind), map = new THREE.CanvasTexture(cv), bump = new THREE.CanvasTexture(cv);
    map.colorSpace = THREE.SRGBColorSpace;
    for (const t of [map, bump]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; }
    const v = { map, bump };
    clothCache.set(kind, v);
    return v;
  })();
  const out = { map: base.map.clone(), bump: base.bump.clone() };
  for (const t of [out.map, out.bump]) { t.repeat.set(r[0], r[1]); t.needsUpdate = true; }
  clothCache.set(key, out);
  return out;
}
