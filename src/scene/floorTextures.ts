import * as THREE from 'three';
import { FLOOR_TYPES, type FloorFinish } from '../lib/floors';

/**
 * Procedural floor textures, drawn on a canvas: planks, tiles, concrete and carpet. Each texture
 * covers `span` metres and repeats; the floor's UVs are in metres, so `repeat = 1 / span`.
 */
const cache = new Map<string, THREE.CanvasTexture>();

function rng(seed: number) {
  return () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
}

function shade(hex: string, f: number) {
  const c = new THREE.Color(hex);
  const hsl = { h: 0, s: 0, l: 0 };
  c.getHSL(hsl);
  c.setHSL(hsl.h, hsl.s, Math.max(0, Math.min(1, hsl.l * f)));
  return `#${c.getHexString()}`;
}

export function floorTexture(f: FloorFinish, angle: number): { map: THREE.CanvasTexture; span: number } {
  const def = FLOOR_TYPES[f.type], size = f.size ?? def.size;
  const span = f.type === 'tile' ? size * Math.max(1, Math.round(2 / size)) : f.type === 'concrete' || f.type === 'carpet' ? 2 : 2.4;
  const key = `${f.type}|${f.color}|${size}|${angle.toFixed(4)}`;
  let map = cache.get(key);
  if (!map) {
    const px = 1024, s = px / span, c = document.createElement('canvas');
    c.width = c.height = px;
    const g = c.getContext('2d')!, r = rng(7 + Math.round(size * 1000));
    g.fillStyle = f.color;
    g.fillRect(0, 0, px, px);
    const speckle = (n: number, lo: number, hi: number, a: number, rad: number) => {
      for (let i = 0; i < n; i++) {
        g.fillStyle = shade(f.color, lo + r() * (hi - lo));
        g.globalAlpha = a;
        g.fillRect(r() * px, r() * px, rad, rad);
      }
      g.globalAlpha = 1;
    };
    if (f.type === 'wood' || f.type === 'vinyl') {
      const w = size * s, rows = Math.round(px / w), plank = (f.type === 'wood' ? 1.2 : 1.2) * s;
      for (let y = 0; y < rows; y++) {
        let x = -r() * plank;
        while (x < px) {
          const len = plank * (0.7 + r() * 0.6);
          g.fillStyle = shade(f.color, 0.86 + r() * 0.28);
          g.fillRect(x, y * w, len, w);
          // grain
          g.globalAlpha = f.type === 'wood' ? 0.18 : 0.08;
          for (let k = 0; k < 7; k++) {
            g.strokeStyle = shade(f.color, 0.7 + r() * 0.2);
            g.lineWidth = 1 + r() * 1.5;
            const gy = y * w + r() * w;
            g.beginPath();
            g.moveTo(x, gy);
            g.bezierCurveTo(x + len / 3, gy + (r() - 0.5) * 6, x + (2 * len) / 3, gy + (r() - 0.5) * 6, x + len, gy + (r() - 0.5) * 4);
            g.stroke();
          }
          g.globalAlpha = 1;
          g.fillStyle = shade(f.color, 0.55);
          g.fillRect(x, y * w, 1.5, w);
          x += len;
        }
        g.fillStyle = shade(f.color, 0.55);
        g.fillRect(0, y * w, px, 1.5);
      }
    } else if (f.type === 'tile') {
      const t = size * s, n = Math.round(px / t);
      for (let i = 0; i < n; i++)
        for (let j = 0; j < n; j++) {
          g.fillStyle = shade(f.color, 0.95 + r() * 0.1);
          g.fillRect(i * t, j * t, t, t);
        }
      g.fillStyle = shade(f.color, f.color < '#777777' ? 1.6 : 0.78);
      for (let i = 0; i <= n; i++) {
        g.fillRect(i * t - 1.5, 0, 3, px);
        g.fillRect(0, i * t - 1.5, px, 3);
      }
    } else if (f.type === 'concrete') {
      speckle(9000, 0.85, 1.12, 0.35, 2);
      speckle(500, 0.7, 0.9, 0.25, 6);
      g.globalAlpha = 0.06;
      for (let k = 0; k < 14; k++) {
        g.fillStyle = shade(f.color, 0.8 + r() * 0.4);
        g.beginPath();
        g.arc(r() * px, r() * px, 60 + r() * 220, 0, Math.PI * 2);
        g.fill();
      }
      g.globalAlpha = 1;
    } else {
      speckle(60000, 0.8, 1.18, 0.5, 2);
    }
    map = new THREE.CanvasTexture(c);
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 8;
    map.repeat.set(1 / span, 1 / span);
    // planks and tile joints run along the plan's walls
    map.rotation = angle;
    cache.set(key, map);
  }
  return { map, span };
}
