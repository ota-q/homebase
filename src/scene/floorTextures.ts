import * as THREE from 'three';
import { FLOOR_TYPES, PATTERN_SIZES, type FloorFinish, type TilePattern } from '../lib/floors';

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

/**
 * The texture for a finish. `planAngle` is the plan's turn (radians); the finish's own `angle`
 * (degrees) turns planks and joints from the main walls. The floor's UVs are world (x, −z) in metres.
 */
export function floorTexture(f: FloorFinish, planAngle: number): { map: THREE.CanvasTexture } {
  const def = FLOOR_TYPES[f.type], pattern: TilePattern = f.type === 'tile' ? f.pattern ?? 'square' : 'square';
  const size = f.size ?? (f.type === 'tile' ? PATTERN_SIZES[pattern][1] : def.size);
  const ratio = Math.max(1, f.ratio ?? 4), grid = f.layout === 'grid';
  // how much floor one copy of the picture covers, across (sx) and along (sy): whole tiles each way
  const whole = (unit: number, about: number, even = false) => { let k = Math.max(1, Math.round(about / unit)); if (even && k % 2) k++; return unit * k; };
  let sx = 2.4, sy = 2.4;
  if (f.type === 'tile') {
    if (pattern === 'square') sx = sy = whole(size, 2);
    else if (pattern === 'long') { sx = whole(size, 2.4); sy = whole(size / ratio, 2.4, !grid); }
    else if (pattern === 'hex') { sx = whole(size, 1.6); sy = whole(size * Math.sqrt(3), 1.6); }
    else sx = sy = whole(size, 0.8);
  } else if (f.type === 'deck') sx = sy = whole(size, 2.4, true);
  else if (f.type === 'concrete' || f.type === 'carpet') sx = sy = 2;
  const turn = -(planAngle + ((f.angle ?? 0) * Math.PI) / 180);
  const key = `${f.type}|${pattern}|${f.color}|${size}|${pattern === 'long' ? `${ratio}|${grid}` : ''}|${turn.toFixed(4)}`;
  let map = cache.get(key);
  if (!map) {
    const px = 1024, kx = px / sx, ky = px / sy, c = document.createElement('canvas');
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
    const grout = shade(f.color, f.color < '#777777' ? 1.6 : 0.78);
    if (f.type === 'wood' || f.type === 'vinyl') {
      const w = size * ky, rows = Math.round(px / w), plank = 1.2 * kx;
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
    } else if (f.type === 'deck') {
      // dark gaps underneath; each tile (its size as sold) is a mosaic parquet of four squares, two by two, each
      // of four slats with a gap between, running across or along in a checkerboard; a wider joint between tiles
      g.fillStyle = shade(f.color, 0.28);
      g.fillRect(0, 0, px, px);
      const t = size * kx, n = Math.round(px / t), slats = 4, gap = Math.max(1.5, t * 0.016), joint = gap * 1.8;
      const q = (t - joint - gap) / 2;
      for (let j = 0; j < n * 2; j++) for (let i = 0; i < n * 2; i++) {
        const x0 = Math.floor(i / 2) * t + joint / 2 + (i % 2) * (q + gap), y0 = Math.floor(j / 2) * t + joint / 2 + (j % 2) * (q + gap);
        const s = q, across = (i + j) % 2 === 0;
        const sw = (s - gap * (slats - 1)) / slats;
        for (let k = 0; k < slats; k++) {
          const o = k * (sw + gap);
          const [x, y, w, h] = across ? [x0, y0 + o, s, sw] : [x0 + o, y0, sw, s];
          g.fillStyle = shade(f.color, 0.95 + r() * 0.3);
          g.fillRect(x, y, w, h);
          // grain along the slat, and a faint lighter edge
          g.globalAlpha = 0.2;
          for (let q = 0; q < 6; q++) {
            g.strokeStyle = shade(f.color, 0.65 + r() * 0.25);
            g.lineWidth = 0.8 + r() * 1.2;
            g.beginPath();
            if (across) { const gy = y + r() * h; g.moveTo(x, gy); g.bezierCurveTo(x + w / 3, gy + (r() - 0.5) * 3, x + (2 * w) / 3, gy + (r() - 0.5) * 3, x + w, gy); }
            else { const gx = x + r() * w; g.moveTo(gx, y); g.bezierCurveTo(gx + (r() - 0.5) * 3, y + h / 3, gx + (r() - 0.5) * 3, y + (2 * h) / 3, gx, y + h); }
            g.stroke();
          }
          g.globalAlpha = 0.25;
          g.fillStyle = shade(f.color, 1.25);
          if (across) g.fillRect(x, y, w, 1.5); else g.fillRect(x, y, 1.5, h);
          g.globalAlpha = 1;
        }
      }
    } else if (f.type === 'tile' && (pattern === 'square' || pattern === 'long')) {
      // square tiles on a grid; long ones in a running bond (each row shifted half a tile) or a grid too
      const tw = size * kx, th = (pattern === 'long' ? size / ratio : size) * ky, cols = Math.round(px / tw), rows = Math.round(px / th);
      for (let j = 0; j < rows; j++) {
        const shift = pattern === 'long' && !grid && j % 2 ? tw / 2 : 0;
        for (let i = -1; i < cols; i++) {
          g.fillStyle = shade(f.color, 0.95 + r() * 0.1);
          g.fillRect(i * tw + shift, j * th, tw, th);
          g.fillStyle = grout;
          g.fillRect(i * tw + shift - 1.5, j * th, 3, th);
        }
        g.fillStyle = grout;
        g.fillRect(0, j * th - 1.5, px, 3);
      }
      g.fillRect(0, px - 1.5, px, 3);
    } else if (f.type === 'tile' && pattern === 'hex') {
      // flat-to-flat `size` across, pointy ends along the length; rows of hexagons offset by half
      g.fillStyle = grout;
      g.fillRect(0, 0, px, px);
      const R = size / Math.sqrt(3), pitchY = 1.5 * R, cols = Math.round(sx / size), rows = Math.round(sy / pitchY);
      for (let j = -1; j <= rows; j++)
        for (let i = -1; i <= cols; i++) {
          const cx = (i + (j % 2 ? 0.5 : 0)) * size, cy = j * pitchY;
          g.fillStyle = shade(f.color, 0.94 + r() * 0.12);
          g.beginPath();
          for (let k = 0; k < 6; k++) {
            const a = Math.PI / 6 + (k * Math.PI) / 3, rr = R - 0.004;
            const X = (cx + Math.sin(a) * rr) * kx, Y = (cy + Math.cos(a) * rr) * ky;
            if (k) g.lineTo(X, Y); else g.moveTo(X, Y);
          }
          g.closePath();
          g.fill();
        }
    } else if (f.type === 'tile') {
      // penny rounds: little circles on a grid, grout between
      g.fillStyle = grout;
      g.fillRect(0, 0, px, px);
      const n = Math.round(sx / size), t = px / n;
      for (let j = 0; j < n; j++)
        for (let i = 0; i < n; i++) {
          g.fillStyle = shade(f.color, 0.92 + r() * 0.16);
          g.beginPath();
          g.arc((i + 0.5) * t, (j + 0.5) * t, t * 0.43, 0, Math.PI * 2);
          g.fill();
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
    map.repeat.set(1 / sx, 1 / sy);
    // three turns the picture by +rotation in UV space; the floor's UVs are world (x, −z), where the
    // plan's main walls run at −planAngle: so planks lie along the walls, then turn by the finish's angle
    map.rotation = turn;
    cache.set(key, map);
  }
  return { map };
}
