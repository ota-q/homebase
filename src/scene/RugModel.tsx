import { useEffect, useMemo, useState } from 'react';
import * as THREE from 'three';
import { pileOf, type Furniture } from '../lib/furniture';

const images = new Map<string, HTMLImageElement>();

/** An image from a data URL once it has loaded (null until then), kept for reuse. */
function useImage(url: string | undefined): HTMLImageElement | null {
  const [, loaded] = useState(0);
  useEffect(() => {
    if (!url || images.has(url)) return;
    let live = true;
    const img = new Image();
    img.onload = () => { images.set(url, img); if (live) loaded((n) => n + 1); };
    img.src = url;
    return () => { live = false; };
  }, [url]);
  return url ? images.get(url) ?? null : null;
}

let tufts: THREE.Texture | null = null;
/** Tufts of yarn: a soft random height for each, tiled. The pile's layers keep only the tufts that reach them. */
function tuftTexture(): THREE.Texture {
  if (tufts) return tufts;
  const n = 64, cv = document.createElement('canvas');
  cv.width = cv.height = n;
  const g = cv.getContext('2d')!, im = g.createImageData(n, n);
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < n * n; i++) {
    const v = Math.round(255 * Math.pow(rnd(), 0.7));
    im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = v;
    im.data[i * 4 + 3] = 255;
  }
  g.putImageData(im, 0, 0);
  tufts = new THREE.CanvasTexture(cv);
  tufts.wrapS = tufts.wrapT = THREE.RepeatWrapping;
  tufts.magFilter = THREE.LinearFilter;
  return tufts;
}

/** The rug's face: its picture (or colour), cut to its outline (round, or the picture's own shape) in the alpha. */
function faceTexture(f: Furniture, art: HTMLImageElement | null, mask: HTMLImageElement | null): THREE.CanvasTexture {
  const [w, , d] = f.size, W = 1024, H = Math.max(32, Math.min(2048, Math.round((W * d) / Math.max(0.05, w))));
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const g = cv.getContext('2d')!;
  if (art) g.drawImage(art, 0, 0, W, H);
  else { g.fillStyle = f.color; g.fillRect(0, 0, W, H); }
  if (f.variant === 'circle') {
    g.globalCompositeOperation = 'destination-in';
    g.beginPath(); g.ellipse(W / 2, H / 2, W / 2 - 1, H / 2 - 1, 0, 0, Math.PI * 2); g.fill();
  } else if (f.variant === 'custom' && mask) {
    g.globalCompositeOperation = 'destination-in';
    g.drawImage(mask, 0, 0, W, H);
  }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/**
 * A rug: its backing and then its pile, drawn as stacked layers that each keep only the tufts tall enough to reach
 * them, so a deep pile looks shaggy and soft and a flat weave stays flat. Its picture (or colour) runs through the
 * yarn, darker down in the pile; round rugs and rugs cut to a picture's outline lose the rest.
 */
export function RugModel({ f, selected }: { f: Furniture; selected?: boolean }) {
  const art = useImage(f.art), mask = useImage(f.variant === 'custom' ? f.mask : undefined);
  const [w, h, d] = f.size, pile = pileOf(f);
  const face = useMemo(() => faceTexture(f, art, mask), [f.size[0], f.size[2], f.color, f.variant, art, mask]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => face.dispose(), [face]);
  // tufts: about 4 mm across in a low pile, 9 mm in a shag, none in a flat weave
  const layers = pile === 'flat' ? 0 : pile === 'low' ? 5 : 16, cell = pile === 'high' ? 0.009 : 0.004;
  const alpha = useMemo(() => {
    const t = tuftTexture().clone();
    t.repeat.set(w / (64 * cell), d / (64 * cell));
    t.needsUpdate = true;
    return t;
  }, [w, d, cell]);
  useEffect(() => () => alpha.dispose(), [alpha]);
  const base = Math.min(0.004, h * 0.4), glow = selected ? { emissive: '#ffb45c', emissiveIntensity: 0.3 } : {};
  const plane = useMemo(() => new THREE.PlaneGeometry(w, d), [w, d]);
  useEffect(() => () => plane.dispose(), [plane]);
  return (
    <group>
      <mesh geometry={plane} rotation={[-Math.PI / 2, 0, 0]} position={[0, layers ? base : h, 0]} receiveShadow>
        <meshStandardMaterial map={face} color={layers ? '#c4c4c4' : '#ffffff'} alphaTest={0.5} roughness={1} {...glow} />
      </mesh>
      {Array.from({ length: layers }, (_, i) => {
        const k = (i + 1) / layers;
        return (
          <mesh key={i} geometry={plane} rotation={[-Math.PI / 2, 0, 0]} position={[0, base + (h - base) * k, 0]} receiveShadow raycast={i === layers - 1 ? undefined : () => null}>
            <meshStandardMaterial map={face} alphaMap={alpha} alphaTest={0.12 + 0.82 * k} color={new THREE.Color(1, 1, 1).multiplyScalar(0.78 + 0.22 * k)} roughness={1} side={THREE.DoubleSide} {...glow} />
          </mesh>
        );
      })}
    </group>
  );
}
