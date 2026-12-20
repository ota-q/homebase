import * as THREE from 'three';
import type { Motif } from '../lib/furniture';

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
