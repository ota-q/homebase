import * as THREE from 'three';
import { useEffect, useState } from 'react';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { FINISHES, type Finish } from '../lib/finishes';

const cache = new Map<Finish, THREE.Texture | null>();

/**
 * A small repeating picture of a finish: wood grain, marble veins, or brushed steel's fine streaks (glass and
 * polished metal have none).
 */
export function finishTexture(f: Finish): THREE.Texture | null {
  if (cache.has(f)) return cache.get(f)!;
  const look = FINISHES[f];
  if (look.kind === 'metal' && look.grain && typeof document !== 'undefined') return brushed(f);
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
  } else if (look.fleck) {
    // granite, quartz, concrete: thousands of small flecks, some lighter, some darker than the stone
    const n = f === 'concrete' ? 1800 : 5200;
    for (let k = 0; k < n; k++) {
      const r = (f === 'granite' ? 0.6 + rnd() * 1.6 : 0.4 + rnd() * 0.9);
      g.globalAlpha = (f === 'concrete' ? 0.12 : 0.25) + rnd() * 0.45;
      g.fillStyle = rnd() < 0.55 ? look.grain! : f === 'granite' ? '#1b1a19' : '#ffffff';
      g.beginPath();
      g.arc(rnd() * S, rnd() * S, r, 0, Math.PI * 2);
      g.fill();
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

/**
 * Brushed metal: hundreds of hair-fine streaks all running one way, a little lighter or darker than the metal, so
 * reflections smear along them the way they do on a stainless fridge door.
 */
function brushed(f: Finish): THREE.Texture {
  const look = FINISHES[f], S = 512, cv = document.createElement('canvas');
  cv.width = cv.height = S;
  const g = cv.getContext('2d')!;
  g.fillStyle = look.base;
  g.fillRect(0, 0, S, S);
  let seed = 7919;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let k = 0; k < 1400; k++) {
    const y = rnd() * S, x = rnd() * S, len = S * (0.2 + rnd() * 0.8), light = rnd() > 0.5;
    g.globalAlpha = 0.05 + rnd() * 0.12;
    g.strokeStyle = light ? '#e8ebee' : look.grain!;
    g.lineWidth = 0.5 + rnd() * 0.9;
    g.beginPath();
    g.moveTo(x - len / 2, y);
    g.lineTo(x + len / 2, y + (rnd() - 0.5) * 0.6);
    g.stroke();
    // streaks run off one side and on at the other, so the picture repeats without a seam
    if (x - len / 2 < 0 || x + len / 2 > S) {
      const shift = x - len / 2 < 0 ? S : -S;
      g.beginPath(); g.moveTo(x - len / 2 + shift, y); g.lineTo(x + len / 2 + shift, y); g.stroke();
    }
  }
  g.globalAlpha = 1;
  const tex = new THREE.CanvasTexture(cv);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  cache.set(f, tex);
  return tex;
}

const envs = new WeakMap<THREE.WebGLRenderer, THREE.Texture>();
/** A soft, generic room for mirrors, metal and dark glass to reflect (made once per renderer, no download).
 *  One per renderer: a texture made in the thumbnail renderer's GL context is empty in the main view's,
 *  which rendered steel black whenever a thumbnail had made it first. */
export function roomEnv(gl: THREE.WebGLRenderer): THREE.Texture {
  const hit = envs.get(gl);
  if (hit) return hit;
  const pm = new THREE.PMREMGenerator(gl);
  const env = pm.fromScene(new RoomEnvironment(), 0.04).texture;
  pm.dispose();
  envs.set(gl, env);
  return env;
}

const arts = new Map<string, THREE.Texture>();
/** The made-up painting a picture shows until one is uploaded. */
function sampleArt(): THREE.Texture {
  const hit = arts.get('');
  if (hit) return hit;
  const cv = document.createElement('canvas');
  cv.width = 256; cv.height = 320;
  const g = cv.getContext('2d')!;
  g.fillStyle = '#e9e1d3'; g.fillRect(0, 0, 256, 320);
  const blobs: [string, number, number, number][] = [['#c96f4a', 90, 120, 70], ['#2f5d73', 170, 200, 80], ['#e0b34f', 150, 90, 40], ['#6f8a6a', 70, 240, 55]];
  for (const [c, x, y, r] of blobs) { g.fillStyle = c; g.globalAlpha = 0.85; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); }
  g.globalAlpha = 1; g.strokeStyle = '#1f2226'; g.lineWidth = 4;
  g.beginPath(); g.moveTo(30, 280); g.bezierCurveTo(90, 160, 160, 300, 230, 60); g.stroke();
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  arts.set('', tex);
  return tex;
}

/**
 * The picture in a frame, as a texture: the uploaded image once it has loaded (the sample painting
 * until then, or if it can't be read), so the material is always made with a picture in it.
 */
export function useArt(url: string | undefined): THREE.Texture | null {
  const [, loaded] = useState(0);
  useEffect(() => {
    if (!url || arts.has(url)) return;
    let live = true;
    const img = new Image();
    img.onload = () => {
      const tex = new THREE.Texture(img);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.needsUpdate = true;
      arts.set(url, tex);
      if (live) loaded((n) => n + 1);
    };
    img.src = url;
    return () => { live = false; };
  }, [url]);
  if (url === undefined) return null;
  return (url && arts.get(url)) || sampleArt();
}
