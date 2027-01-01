import * as THREE from 'three';
import type { WallLook } from '../lib/floorplan';

/** Default colour, size (m) and pattern of each facing. */
export const WALL_LOOKS = {
  concrete: { label: 'Concrete', color: '#a19f9a', size: 1.2, patterns: { smooth: 'Smooth', board: 'Board-formed' } },
  tile: { label: 'Tile', color: '#f1efe9', size: 0.1, patterns: { square: 'Square', subway: 'Rectangle', hex: 'Hexagon', herringbone: 'Herringbone', fish: 'Fish scale' } },
  wallpaper: { label: 'Wallpaper', color: '#ffffff', size: 0.53, patterns: {} as Record<string, string> },
  wood: { label: 'Wood', color: '#b08a62', size: 0.12, patterns: { vertical: 'Vertical', horizontal: 'Horizontal', slats: 'Slats' } },
  shiplap: { label: 'Shiplap', color: '#f1efe8', size: 0.14, patterns: { horizontal: 'Horizontal', vertical: 'Vertical' } },
  plywood: { label: 'Plywood', color: '#c99a5b', size: 0.6, patterns: {} as Record<string, string> },
  stone: { label: 'Stone', color: '#a9a398', size: 0.9, patterns: { random: 'Fieldstone', ashlar: 'Cut blocks' } },
  brick: { label: 'Brick', color: '#9c4f3a', size: 0.215, patterns: { running: 'Running bond', stack: 'Stack bond' } },
  pegboard: { label: 'Pegboard', color: '#c9a77c', size: 0.0254, patterns: {} as Record<string, string> },
  cork: { label: 'Cork', color: '#b8885a', size: 0.4, patterns: {} as Record<string, string> },
} as const;
export type FacedKind = keyof typeof WALL_LOOKS;

export interface WallTex { map: THREE.Texture; roughness: number }

const cache = new Map<string, WallTex>();
/** A short key for a look (pictures are hashed, not spelled out). */
export function lookKey(l: WallLook): string {
  let h = 0;
  const img = l.image ?? '';
  for (let i = 0; i < img.length; i += 97) h = (h * 31 + img.charCodeAt(i)) | 0;
  return [l.kind, l.pattern ?? '', l.size ?? '', l.color ?? '', l.grout ?? '', l.ratio ?? '', l.layout ?? '', img.length, h].join(',');
}

/** Seeded random numbers, so a wall looks the same each time it's drawn. */
function rng(seed: number) {
  return () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
}
/** A colour a little lighter or darker. */
function shade(hex: string, k: number) {
  const c = new THREE.Color(hex);
  return '#' + c.offsetHSL(0, 0, k).getHexString();
}

/**
 * The texture for a wall facing. Walls carry UVs in metres (u along the wall, v up it), so the texture's
 * repeat is one over the size of the canvas's patch in metres.
 */
export function wallTexture(l: WallLook): WallTex {
  const key = lookKey(l), hit = cache.get(key);
  if (hit) return hit;
  const kind = l.kind as FacedKind, def = WALL_LOOKS[kind] ?? WALL_LOOKS.concrete;
  const color = l.color ?? def.color, size = Math.max(0.01, l.size ?? def.size);
  const cv = document.createElement('canvas'), g = cv.getContext('2d')!;
  const rnd = rng(1234);
  let unit: [number, number] = [size, size], roughness = 0.9;
  let tex: THREE.Texture;
  if (kind === 'wallpaper') {
    const img = new Image();
    tex = new THREE.Texture(img);
    img.onload = () => { tex.needsUpdate = true; };
    if (l.image) img.src = l.image;
    unit = [size, size * (l.aspect ?? 1)];
    roughness = 0.85;
  } else {
    const P = 512;
    cv.width = cv.height = P;
    if (kind === 'concrete') {
      // mottled grey, fine pores, and for board-formed concrete the grain of the planks it was poured against
      unit = [size, size];
      g.fillStyle = color; g.fillRect(0, 0, P, P);
      for (let k = 0; k < 260; k++) {
        const x = rnd() * P, y = rnd() * P, r = 20 + rnd() * 90;
        const gr = g.createRadialGradient(x, y, 0, x, y, r);
        const a = 0.04 + rnd() * 0.06, dark = rnd() < 0.5;
        gr.addColorStop(0, dark ? `rgba(40,40,40,${a})` : `rgba(255,255,255,${a})`); gr.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r);
      }
      for (let k = 0; k < 1400; k++) {
        g.fillStyle = `rgba(30,30,30,${0.15 + rnd() * 0.3})`;
        g.beginPath(); g.arc(rnd() * P, rnd() * P, 0.4 + rnd() * 1.4, 0, Math.PI * 2); g.fill();
      }
      if (l.pattern === 'board') {
        const n = 8;
        for (let k = 0; k < n; k++) {
          const y = (k * P) / n;
          g.fillStyle = 'rgba(0,0,0,0.18)'; g.fillRect(0, y, P, 2);
          for (let j = 0; j < 30; j++) {
            const yy = y + rnd() * (P / n);
            g.strokeStyle = `rgba(${rnd() < 0.5 ? '0,0,0' : '255,255,255'},${0.04 + rnd() * 0.05})`; g.lineWidth = 1 + rnd() * 2;
            g.beginPath(); g.moveTo(0, yy); g.bezierCurveTo(P / 3, yy + rnd() * 6 - 3, (2 * P) / 3, yy + rnd() * 6 - 3, P, yy); g.stroke();
          }
        }
      } else {
        // the tie holes of the formwork
        for (const [x, y] of [[0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]]) {
          g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.arc(x * P, y * P, 6, 0, Math.PI * 2); g.fill();
        }
      }
      roughness = 0.95;
    } else if (kind === 'brick') {
      // bricks (about 3 times as long as high) in mortar: each row half a brick over (running bond) or lined up (stack)
      const mortar = l.grout ?? '#bfbab0', cols = 4, rows = 12, bw = P / cols, bh = P / rows, gap = 5;
      unit = [size * cols, size * 0.33 * rows];
      g.fillStyle = mortar; g.fillRect(0, 0, P, P);
      for (let k = 0; k < 2500; k++) { g.fillStyle = `rgba(0,0,0,${rnd() * 0.08})`; g.fillRect(rnd() * P, rnd() * P, 1.5, 1.5); }
      for (let r = 0; r < rows; r++) for (let c = -1; c < cols; c++) {
        const x = c * bw + (l.pattern !== 'stack' && r % 2 ? bw / 2 : 0), y = r * bh;
        const base = shade(color, (rnd() - 0.5) * 0.12);
        g.fillStyle = base; g.fillRect(x + gap / 2, y + gap / 2, bw - gap, bh - gap);
        // a fired brick's mottling, darker ends and pits
        for (let j = 0; j < 40; j++) {
          g.fillStyle = `rgba(${rnd() < 0.5 ? '40,15,5' : '255,230,200'},${0.05 + rnd() * 0.08})`;
          g.fillRect(x + gap / 2 + rnd() * (bw - gap - 4), y + gap / 2 + rnd() * (bh - gap - 3), 2 + rnd() * 6, 1 + rnd() * 3);
        }
        const gr = g.createLinearGradient(x, 0, x + bw, 0);
        gr.addColorStop(0, 'rgba(30,10,0,0.18)'); gr.addColorStop(0.2, 'rgba(0,0,0,0)'); gr.addColorStop(0.8, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(30,10,0,0.14)');
        g.fillStyle = gr; g.fillRect(x + gap / 2, y + gap / 2, bw - gap, bh - gap);
        g.fillStyle = 'rgba(0,0,0,0.22)'; g.fillRect(x + gap / 2, y + bh - gap / 2 - 1.5, bw - gap, 1.5);
      }
      roughness = 0.95;
    } else if (kind === 'pegboard') {
      // hardboard (or painted) with round holes on a square grid, `size` apart
      const n = 16, step = P / n;
      unit = [size * n, size * n];
      g.fillStyle = color; g.fillRect(0, 0, P, P);
      for (let k = 0; k < 1800; k++) { g.fillStyle = `rgba(${rnd() < 0.5 ? '60,40,20' : '255,250,240'},${rnd() * 0.06})`; g.fillRect(rnd() * P, rnd() * P, 1 + rnd() * 3, 1); }
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
        const x = (i + 0.5) * step, y = (j + 0.5) * step, r = step * 0.17;
        g.fillStyle = 'rgba(255,255,255,0.18)'; g.beginPath(); g.arc(x + 0.6, y + 0.8, r + 1, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#17120d'; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
      }
      roughness = 0.8;
    } else if (kind === 'shiplap') {
      // painted boards, each with a dark shadow line at its lap, the paint a touch uneven; vertical turns them upright
      unit = [size * 4, size * 4];
      const n = 4, bw = P / n, gap = l.grout ?? shade(color, -0.45);
      g.fillStyle = color; g.fillRect(0, 0, P, P);
      for (let k = 0; k < n; k++) {
        const y = k * bw, gr = g.createLinearGradient(0, y, 0, y + bw);
        gr.addColorStop(0, 'rgba(0,0,0,0.10)'); gr.addColorStop(0.12, 'rgba(0,0,0,0)'); gr.addColorStop(0.9, 'rgba(255,255,255,0.05)'); gr.addColorStop(1, 'rgba(0,0,0,0.06)');
        g.fillStyle = gr; g.fillRect(0, y, P, bw);
        for (let j = 0; j < 30; j++) { g.fillStyle = `rgba(${rnd() < 0.5 ? '0,0,0' : '255,255,255'},${0.015 + rnd() * 0.03})`; g.fillRect(rnd() * P, y + rnd() * bw, 30 + rnd() * 160, 1 + rnd() * 2); }
        g.fillStyle = gap; g.fillRect(0, y, P, Math.max(3, bw * 0.045));
      }
      if (l.pattern === 'vertical') {
        // the same boards stood upright: draw them turned a quarter
        const c2 = document.createElement('canvas'); c2.width = c2.height = P;
        const g2 = c2.getContext('2d')!; g2.translate(P, 0); g2.rotate(Math.PI / 2); g2.drawImage(cv, 0, 0);
        g.clearRect(0, 0, P, P); g.drawImage(c2, 0, 0);
      }
      roughness = 0.75;
    } else if (kind === 'plywood') {
      // oriented strand board: a mat of flat wood strands, pale and dark, lying every which way
      unit = [size, size];
      g.fillStyle = color; g.fillRect(0, 0, P, P);
      const base = new THREE.Color(color);
      for (let k = 0; k < 2600; k++) {
        const x = rnd() * P, y = rnd() * P, len = 14 + rnd() * 60, wd = 3 + rnd() * 11, a = (rnd() - 0.5) * 1.3 + (rnd() < 0.5 ? 0 : Math.PI / 2) * 0.25;
        const c = base.clone().offsetHSL((rnd() - 0.5) * 0.03, (rnd() - 0.5) * 0.15, (rnd() - 0.55) * 0.22);
        g.save(); g.translate(x, y); g.rotate(a);
        g.fillStyle = '#' + c.getHexString(); g.globalAlpha = 0.75 + rnd() * 0.25;
        g.fillRect(-len / 2, -wd / 2, len, wd);
        // the strand's own grain and its shadowed edge
        g.globalAlpha = 0.25; g.fillStyle = 'rgba(60,35,10,1)'; g.fillRect(-len / 2, wd / 2 - 1, len, 1);
        for (let j = 0; j < 2; j++) { g.globalAlpha = 0.18; g.fillRect(-len / 2, -wd / 2 + rnd() * wd, len * (0.4 + rnd() * 0.6), 0.6); }
        g.restore();
      }
      g.globalAlpha = 1;
      // a few dark gaps between strands, and the odd pale chip
      for (let k = 0; k < 500; k++) { g.fillStyle = `rgba(40,22,6,${0.25 + rnd() * 0.4})`; g.fillRect(rnd() * P, rnd() * P, 1 + rnd() * 5, 1 + rnd() * 2); }
      for (let k = 0; k < 60; k++) { g.fillStyle = `rgba(255,245,225,${0.3 + rnd() * 0.3})`; g.save(); g.translate(rnd() * P, rnd() * P); g.rotate(rnd() * 3); g.fillRect(0, 0, 8 + rnd() * 20, 4 + rnd() * 8); g.restore(); }
      roughness = 0.95;
    } else if (kind === 'stone') {
      // stone masonry: stones of a few shades set in mortar, rough-cut fieldstone or squared blocks in courses
      unit = [size, size];
      const mortar = l.grout ?? '#8f8a80', base = new THREE.Color(color);
      g.fillStyle = mortar; g.fillRect(0, 0, P, P);
      const stone = (pts: [number, number][]) => {
        const c = base.clone().offsetHSL((rnd() - 0.5) * 0.04, (rnd() - 0.5) * 0.1, (rnd() - 0.5) * 0.18);
        // drawn three times over, offset by the tile's width and height, so stones at the edges carry round
        for (const ox of [-P, 0, P]) for (const oy of [-P, 0, P]) {
          g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x + ox, y + oy) : g.moveTo(x + ox, y + oy))); g.closePath();
          g.fillStyle = '#' + c.getHexString(); g.fill();
          g.save(); g.clip();
          const cx = pts.reduce((t, p) => t + p[0], 0) / pts.length + ox, cy = pts.reduce((t, p) => t + p[1], 0) / pts.length + oy;
          const gr = g.createRadialGradient(cx - 10, cy - 10, 2, cx, cy, 70);
          gr.addColorStop(0, 'rgba(255,255,255,0.14)'); gr.addColorStop(1, 'rgba(0,0,0,0.22)');
          g.fillStyle = gr; g.fillRect(cx - 90, cy - 90, 180, 180);
          for (let k = 0; k < 40; k++) { g.fillStyle = `rgba(${rnd() < 0.5 ? '0,0,0' : '255,255,255'},${0.05 + rnd() * 0.1})`; g.fillRect(cx - 60 + rnd() * 120, cy - 60 + rnd() * 120, 1 + rnd() * 3, 1 + rnd() * 3); }
          g.restore();
        }
      };
      const gap = 6;
      if (l.pattern === 'ashlar') {
        // squared blocks in courses of two heights
        let y = 0;
        while (y < P - 4) {
          const ch = y + 110 > P ? P - y : (rnd() < 0.5 ? 64 : 96);
          let x = -rnd() * 80;
          while (x < P) {
            const w = 90 + rnd() * 110, j = () => (rnd() - 0.5) * 3;
            stone([[x + gap / 2 + j(), y + gap / 2 + j()], [x + w - gap / 2 + j(), y + gap / 2 + j()], [x + w - gap / 2 + j(), y + ch - gap / 2 + j()], [x + gap / 2 + j(), y + ch - gap / 2 + j()]]);
            x += w;
          }
          y += ch;
        }
      } else {
        // fieldstone: irregular stones fitted together, each the region nearest its own seed (wrapping round the
        // tile's edges so it repeats), with a mortar joint where two regions meet, and shaded darker at its rim
        const n = 6, seeds: [number, number, THREE.Color][] = [];
        for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
          seeds.push([((i + 0.2 + rnd() * 0.6) * P) / n, ((j + 0.2 + rnd() * 0.6) * P) / n, base.clone().offsetHSL((rnd() - 0.5) * 0.05, (rnd() - 0.5) * 0.12, (rnd() - 0.5) * 0.2)]);
        }
        const mc = new THREE.Color(mortar), img = g.createImageData(P, P), px = img.data, joint = 5;
        for (let y = 0; y < P; y++) for (let x = 0; x < P; x++) {
          let d1 = 1e9, d2 = 1e9, k1 = 0;
          for (let k = 0; k < seeds.length; k++) {
            let dx = Math.abs(x - seeds[k][0]), dy = Math.abs(y - seeds[k][1]);
            if (dx > P / 2) dx = P - dx;
            if (dy > P / 2) dy = P - dy;
            const d = Math.sqrt(dx * dx + dy * dy);
            if (d < d1) { d2 = d1; d1 = d; k1 = k; } else if (d < d2) d2 = d;
          }
          const edge = (d2 - d1) / 2, o = (y * P + x) * 4;
          // a little grit everywhere
          const grit = (Math.sin(x * 12.9898 + y * 78.233) * 43758.5453) % 1 * 0.06;
          if (edge < joint) {
            px[o] = (mc.r + grit) * 255; px[o + 1] = (mc.g + grit) * 255; px[o + 2] = (mc.b + grit) * 255;
          } else {
            const c = seeds[k1][2], rim = Math.min(1, (edge - joint) / 14), k = 0.72 + 0.28 * rim + grit;
            px[o] = Math.min(255, c.r * k * 255); px[o + 1] = Math.min(255, c.g * k * 255); px[o + 2] = Math.min(255, c.b * k * 255);
          }
          px[o + 3] = 255;
        }
        g.putImageData(img, 0, 0);
      }
      roughness = 0.96;
    } else if (kind === 'cork') {
      // pressed cork: a speckle of granules, light and dark, and a few bigger flecks
      unit = [size, size];
      g.fillStyle = color; g.fillRect(0, 0, P, P);
      for (let k = 0; k < 9000; k++) {
        const r = 0.6 + rnd() * 2.2, t = rnd();
        g.fillStyle = t < 0.45 ? `rgba(70,40,15,${0.15 + rnd() * 0.3})` : t < 0.85 ? `rgba(255,225,180,${0.1 + rnd() * 0.25})` : `rgba(35,20,8,${0.3 + rnd() * 0.3})`;
        g.beginPath(); g.ellipse(rnd() * P, rnd() * P, r, r * (0.5 + rnd() * 0.6), rnd() * Math.PI, 0, Math.PI * 2); g.fill();
      }
      roughness = 0.97;
    } else if (kind === 'wood') {
      const pattern = l.pattern ?? 'vertical', n = 4;
      unit = [size * n, size * n];
      const B = P / n;
      g.fillStyle = shade(color, -0.25); g.fillRect(0, 0, P, P);
      const gap = pattern === 'slats' ? B * 0.28 : 2;
      for (let k = 0; k < n; k++) {
        const base = shade(color, (rnd() - 0.5) * 0.08);
        // boards drawn running up (vertical); turned below for horizontal
        const x0 = k * B + gap / 2, bw = B - gap;
        g.fillStyle = base; g.fillRect(x0, 0, bw, P);
        for (let j = 0; j < 40; j++) {
          const x = x0 + rnd() * bw;
          g.strokeStyle = `rgba(60,35,15,${0.05 + rnd() * 0.1})`; g.lineWidth = 0.6 + rnd() * 1.5;
          g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + rnd() * 8 - 4, P / 3, x + rnd() * 8 - 4, (2 * P) / 3, x, P); g.stroke();
        }
        if (pattern === 'slats') { g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(x0 + bw - 2, 0, 2, P); }
      }
      if (pattern === 'horizontal') {
        const c2 = document.createElement('canvas'); c2.width = c2.height = P;
        const g2 = c2.getContext('2d')!;
        g2.translate(P, 0); g2.rotate(Math.PI / 2); g2.drawImage(cv, 0, 0);
        g.clearRect(0, 0, P, P); g.drawImage(c2, 0, 0);
      }
      roughness = 0.7;
    } else {
      // tile: a patch of whole tiles that repeats, grout between them, each tile a touch different
      const pattern = l.pattern ?? 'square', grout = l.grout ?? '#bfbab0';
      g.fillStyle = grout; g.fillRect(0, 0, P, P);
      const tile = (path: () => void) => {
        g.fillStyle = shade(color, (rnd() - 0.5) * 0.05); path(); g.fill();
        g.strokeStyle = 'rgba(255,255,255,0.25)'; g.lineWidth = 1.5; g.stroke();
      };
      const gw = 3;
      if (pattern === 'square' || pattern === 'subway') {
        // rectangles: `ratio` wide over high, rows offset by half a tile (brick) or lined up (grid)
        const rect = pattern === 'subway', ratio = rect ? Math.min(10, Math.max(0.1, l.ratio ?? 2)) : 1, brick = rect && l.layout !== 'grid';
        const cols = 4, rows = rect ? (ratio >= 1.5 ? 8 : 4) : 4, tw = P / cols, th = P / rows;
        unit = [size * cols, (size / ratio) * rows];
        for (let r = 0; r < rows; r++) for (let c = -1; c < cols; c++) {
          const x = c * tw + (brick && r % 2 ? tw / 2 : 0), y = r * th;
          tile(() => { g.beginPath(); g.rect(x + gw / 2, y + gw / 2, tw - gw, th - gw); });
        }
      } else if (pattern === 'hex') {
        // pointy-side-up hexagons, `size` across the flats
        const cols = 4, w = P / cols, R = w / Math.sqrt(3), rows = 4, h = (P / rows);
        // keep the patch square in metres: rows of hexagons are 1.5 R apart, so the canvas is stretched to fit
        unit = [size * cols, (size / Math.sqrt(3)) * 1.5 * rows];
        const sy = h / (1.5 * R);
        for (let r = -1; r <= rows; r++) for (let c = -1; c <= cols; c++) {
          const cx = c * w + (r % 2 ? w / 2 : 0), cy = r * h;
          tile(() => {
            g.beginPath();
            for (let k = 0; k < 6; k++) {
              const a = Math.PI / 6 + (k * Math.PI) / 3, rr = R - gw / 1.5;
              g.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * sy);
            }
            g.closePath();
          });
        }
      } else if (pattern === 'herringbone') {
        // planks 3:1 at right angles in a zigzag; the patch repeats every 4 planks' width
        const n = 4, b = P / n / 1, Lp = b * 3;
        unit = [size * n, size * n];
        for (let i = -6; i < 10; i++) for (let j = -2; j < 8; j++) {
          const ox = i * b + j * b, oy = -i * b + j * b * 2;
          tile(() => { g.beginPath(); g.rect(ox + gw / 2, oy + gw / 2, Lp - gw, b - gw); });
          tile(() => { g.beginPath(); g.rect(ox + gw / 2, oy + b + gw / 2, b - gw, Lp - gw); });
        }
      } else {
        // fish scale: rows of arches, each row half a scale over
        const cols = 4, w = P / cols, rows = 8, h = P / rows;
        unit = [size * cols, (size / 2) * rows];
        // the lower rows first: each scale's round foot lies over the row under it
        for (let r = rows + 1; r >= -1; r--) for (let c = -1; c <= cols; c++) {
          const cx = c * w + (Math.abs(r) % 2 ? w / 2 : 0) + w / 2, cy = r * h;
          tile(() => {
            g.beginPath();
            g.moveTo(cx - w / 2 + gw / 2, cy);
            g.arc(cx, cy, w / 2 - gw / 2, Math.PI, 0, true);
            g.lineTo(cx + w / 2 - gw / 2, cy - h * 1.2);
            g.lineTo(cx - w / 2 + gw / 2, cy - h * 1.2);
            g.closePath();
          });
        }
      }
      roughness = 0.3;
    }
    tex = new THREE.CanvasTexture(cv);
  }
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  tex.repeat.set(1 / unit[0], 1 / unit[1]);
  const out = { map: tex, roughness };
  cache.set(key, out);
  return out;
}
