import * as THREE from 'three';
import { FINISHES, type Finish } from '../lib/finishes';

const cache = new Map<Finish, THREE.Texture | null>();

/** A small repeating picture of a finish: wood grain or marble veins (glass and metal have none). */
export function finishTexture(f: Finish): THREE.Texture | null {
  if (cache.has(f)) return cache.get(f)!;
  const look = FINISHES[f];
  if ((look.kind !== 'wood' && look.kind !== 'stone') || typeof document === 'undefined') {
    cache.set(f, null);
    return null;
  }
  const S = 256, cv = document.createElement('canvas');
  cv.width = cv.height = S;
  const g = cv.getContext('2d')!;
  g.fillStyle = look.base;
  g.fillRect(0, 0, S, S);
  let seed = f.length * 977 + f.charCodeAt(0);
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  g.strokeStyle = look.grain!;
  if (look.kind === 'wood') {
    // long wavy grain lines, some darker, with a knot or two
    for (let k = 0; k < 46; k++) {
      const y0 = rnd() * S, amp = 2 + rnd() * 5, ph = rnd() * 6;
      g.globalAlpha = 0.12 + rnd() * 0.35;
      g.lineWidth = 0.6 + rnd() * 1.8;
      g.beginPath();
      for (let x = 0; x <= S; x += 8) g.lineTo(x, y0 + Math.sin(x / 40 + ph) * amp);
      g.stroke();
    }
    for (let k = 0; k < 2; k++) {
      const x = rnd() * S, y = rnd() * S;
      for (let r = 2; r < 12; r += 2.5) {
        g.globalAlpha = 0.25;
        g.beginPath();
        g.ellipse(x, y, r * 2.2, r * 0.7, 0, 0, Math.PI * 2);
        g.stroke();
      }
    }
  } else {
    // marble: a few soft branching veins
    for (let k = 0; k < 9; k++) {
      let x = rnd() * S, y = rnd() * S;
      g.globalAlpha = 0.15 + rnd() * 0.35;
      g.lineWidth = 0.5 + rnd() * 1.5;
      g.beginPath();
      g.moveTo(x, y);
      for (let s = 0; s < 18; s++) { x += 6 + rnd() * 12; y += (rnd() - 0.45) * 18; g.lineTo(x, y); }
      g.stroke();
    }
  }
  g.globalAlpha = 1;
  const tex = new THREE.CanvasTexture(cv);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  cache.set(f, tex);
  return tex;
}
