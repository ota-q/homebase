import { useEffect, useState } from 'react';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { FINISHES } from '../lib/finishes';
import { fabricColor, furnitureParts, type FurnitureType } from '../lib/furniture';
import { finishTexture, roomEnv } from './finishTextures';
import { finishedParts, tint } from './FurnitureModel';
import { blobGeometry } from './batchParts';
import { drawLeds, LED_COLS, LED_ROWS, ledColumns } from './ledSign';
import { samplePixels } from './pixelFrame';
import { wallTexture } from './wallTextures';
import type { WallLook } from '../lib/floorplan';

/** A board's face in its material, the texture laid on at the face's real size (`s`, m). */
function surfaceMaterial(look: WallLook, s: [number, number, number]): THREE.MeshStandardMaterial {
  const base = wallTexture(look), map = base.map.clone();
  map.repeat.set(s[0] * base.map.repeat.x, s[1] * base.map.repeat.y);
  map.needsUpdate = true;
  return new THREE.MeshStandardMaterial({ map, roughness: base.roughness });
}
import { latheGeometry, outlineGeometry, plateGeometry, torusGeometry } from './partGeometry';

/**
 * Small pictures of catalogue pieces, drawn from the same parts as the 3D view, one at a time off
 * screen with a single renderer, and kept for the session.
 */
const SIZE = 192;
const cache = new Map<string, string>();
const waiting = new Map<string, { type: FurnitureType; done: Set<(url: string) => void> }>();
let renderer: THREE.WebGLRenderer | null = null, busy = false;

const keyOf = (t: FurnitureType) => JSON.stringify([t.surface?.kind, t.books, t.shape, t.size, t.color, t.finish, t.top?.color, t.top?.finish, t.variant, t.seats, t.pot, t.frame, t.art?.length, t.faucet, t.handle, t.hang, t.fabrics ? JSON.stringify(t.fabrics).length : 0, t.fabrics?.duvet?.color, t.fabrics?.pillows?.color, t.fabrics?.cushion?.color]);

function draw(type: FurnitureType): string {
  if (!renderer) {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    renderer.setPixelRatio(1);
    renderer.setSize(SIZE, SIZE);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
  }
  const scene = new THREE.Scene(), made: { dispose(): void }[] = [];
  scene.add(new THREE.HemisphereLight('#ffffff', '#8a8378', 1.6));
  const sun = new THREE.DirectionalLight('#ffffff', 2.2);
  sun.position.set(2, 4, 3);
  scene.add(sun);
  const parts = furnitureParts(type), takes = finishedParts(parts);
  const look = type.finish ? FINISHES[type.finish] : undefined, map = type.finish ? finishTexture(type.finish) : null;
  const env = parts.some((p) => p.mirror || p.dark || p.screen || p.metal) ? roomEnv(renderer) : null;
  const group = new THREE.Group();
  parts.forEach((p, i) => {
    const ownTop = !!p.worktop && !!type.top, topFin = type.top?.finish;
    const fin = ownTop ? (topFin ? FINISHES[topFin] : undefined) : look && takes[i] ? look : undefined, fmap = ownTop ? (topFin ? finishTexture(topFin) : null) : map;
    const color = p.fabric ? tint(fabricColor(type, p.fabric), p.tone) : p.pot && type.pot ? tint(type.pot, p.tone) : p.color ? tint(p.color, p.tone) : fin ? tint(fin.kind === 'glass' || fin.kind === 'metal' ? fin.base : '#ffffff', Math.max(0.75, p.tone)) : tint(ownTop ? type.top!.color ?? type.color : type.color, p.tone);
    const glass = fin?.kind === 'glass';
    const side = p.kind === 'lathe' ? THREE.DoubleSide : THREE.FrontSide;
    const mat = p.metal ? new THREE.MeshStandardMaterial({ color: '#d4d8dd', metalness: 1, roughness: 0.18, envMap: env, side })
      : p.mirror ? new THREE.MeshStandardMaterial({ color: '#f4f6f8', metalness: 1, roughness: 0.04, envMap: env })
      : p.screen && type.shape === 'ledsign' ? new THREE.MeshBasicMaterial({ map: ledPicture() })
      : p.screen && type.shape === 'pixelframe' ? new THREE.MeshBasicMaterial({ map: samplePixels() })
      : p.surface && type.surface ? surfaceMaterial(type.surface, p.s)
      : p.dark || p.screen ? new THREE.MeshStandardMaterial({ color: '#1b1d21', roughness: 0.12, metalness: 0.2, envMap: env, envMapIntensity: 0.6, side })
        : p.art ? new THREE.MeshStandardMaterial({ color: '#d9cdb8', roughness: 0.8 })
        : p.lit ? new THREE.MeshStandardMaterial({ color: p.lit, emissive: p.lit, emissiveIntensity: 1.2 })
        : p.glass ? new THREE.MeshStandardMaterial({ color: p.glass === 'frosted' ? '#eef2f4' : '#bcd3dd', roughness: 0.3, transparent: true, opacity: p.glass === 'frosted' ? 0.7 : 0.35, depthWrite: false })
          : new THREE.MeshStandardMaterial({
            side, color, map: fin && fmap ? fmap : null, roughness: glass ? 0.05 : fin?.kind === 'metal' ? 0.3 : fin ? 0.55 : 0.85,
            metalness: fin?.kind === 'metal' ? 0.85 : 0, transparent: glass, opacity: glass ? 0.32 : 1,
          });
    made.push(mat);
    let geo: THREE.BufferGeometry;
    if (p.blob) {
      // a soft shape: placed in the piece already, coloured point by point
      const g = blobGeometry(p.blob, new THREE.Color(color as THREE.ColorRepresentation));
      g.setAttribute('color', g.getAttribute('blobColor'));
      made.push(g);
      const soft = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 });
      made.push(soft);
      group.add(new THREE.Mesh(g, soft));
      return;
    }
    if (p.kind === 'plate') geo = p.outline ? outlineGeometry(p.outline, p.s[2], p.holes) : plateGeometry(p.s[0], p.s[1], p.s[2], p.corner ?? 0, p.hole, p.holeAt);
    else if (p.kind === 'lathe') geo = latheGeometry(p.profile ?? [[1, 0], [1, 1]], p.sq);
    else if (p.kind === 'torus') geo = torusGeometry(p.s[0], p.s[1], p.s[2]);
    else {
      geo = p.kind === 'box'
        ? p.round ? new RoundedBoxGeometry(p.s[0], p.s[1], p.s[2], 3, Math.max(0.001, Math.min(p.round, Math.min(...p.s) / 2 - 1e-3))) : new THREE.BoxGeometry(...p.s)
        : p.kind === 'cyl' ? new THREE.CylinderGeometry(p.s[0], p.s[0] * 0.8, p.s[1], 20) : new THREE.SphereGeometry(1, 16, 12);
      made.push(geo);
    }
    const m = new THREE.Mesh(geo, mat);
    m.position.set(...p.c);
    const r = p.rot ?? [p.rx ?? 0, 0, 0];
    m.rotation.set(r[0], r[1], r[2]);
    if (p.kind === 'ball' || p.kind === 'lathe') m.scale.set(...p.s);
    group.add(m);
  });
  scene.add(group);
  // a three-quarter view of its front, filling the picture
  const box = new THREE.Box3().setFromObject(group), c = box.getCenter(new THREE.Vector3()), sz = box.getSize(new THREE.Vector3());
  const flat = sz.y < 0.05; // a rug: look down on it more
  const cam = new THREE.PerspectiveCamera(28, 1, 0.01, 100);
  // a ceiling vent faces down: look up at it
  const dir = new THREE.Vector3(0.75, type.shape === 'ceilingvent' ? -1.3 : flat ? 1.4 : 0.55, 1.15).normalize();
  const r = Math.max(0.05, sz.length() / 2);
  cam.position.copy(c).addScaledVector(dir, r / Math.sin((14 * Math.PI) / 180) * 1.02);
  cam.lookAt(c);
  renderer.setClearColor(0x000000, 0);
  renderer.render(scene, cam);
  const url = renderer.domElement.toDataURL('image/png');
  made.forEach((x) => x.dispose());
  return url;
}

function pump() {
  if (busy) return;
  const next = waiting.entries().next();
  if (next.done) return;
  busy = true;
  requestAnimationFrame(() => {
    const [key, job] = next.value;
    waiting.delete(key);
    let url = '';
    try { url = draw(job.type); } catch { url = ''; }
    cache.set(key, url);
    job.done.forEach((f) => f(url));
    busy = false;
    pump();
  });
}

/** A picture of a catalogue piece (a data URL), or undefined while it's being drawn. */
export function useThumbnail(type: FurnitureType | undefined): string | undefined {
  const key = type ? keyOf(type) : '';
  const [url, setUrl] = useState(() => cache.get(key));
  useEffect(() => {
    if (!type) return;
    if (cache.has(key)) { setUrl(cache.get(key)); return; }
    const job = waiting.get(key) ?? { type, done: new Set<(u: string) => void>() };
    job.done.add(setUrl);
    waiting.set(key, job);
    pump();
    return () => { job.done.delete(setUrl); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return type ? url ?? cache.get(key) : undefined;
}

/** A picture of an uploaded model for the catalogue, in the same three-quarter view as the others. */
export function modelThumbnail(model: THREE.Object3D): string {
  if (!renderer) draw({ id: '', name: '', shape: 'box', size: [0.1, 0.1, 0.1], color: '#888888' } as FurnitureType);
  const r3 = renderer!;
  const scene = new THREE.Scene();
  // a soft room round it to reflect: metal with nothing to reflect is drawn black
  scene.environment = roomEnv(r3);
  scene.add(new THREE.HemisphereLight('#ffffff', '#8a8378', 1.6));
  const sun = new THREE.DirectionalLight('#ffffff', 2.2);
  sun.position.set(2, 4, 3);
  scene.add(sun);
  const copy = cloneSkinned(model);
  scene.add(copy);
  const box = new THREE.Box3().setFromObject(copy), c = box.getCenter(new THREE.Vector3()), sz = box.getSize(new THREE.Vector3());
  const cam = new THREE.PerspectiveCamera(28, 1, Math.max(1e-3, sz.length() / 1000), sz.length() * 20 + 1);
  const dir = new THREE.Vector3(0.75, 0.55, 1.15).normalize();
  cam.position.copy(c).addScaledVector(dir, (Math.max(1e-3, sz.length() / 2) / Math.sin((14 * Math.PI) / 180)) * 1.02);
  cam.lookAt(c);
  r3.setClearColor(0x000000, 0);
  r3.render(scene, cam);
  return r3.domElement.toDataURL('image/png');
}

/** The LED sign's picture in the catalogue: lit, saying HELLO in rainbow letters. */
function ledPicture(): THREE.Texture {
  const cv = document.createElement('canvas');
  cv.width = LED_COLS * 8; cv.height = LED_ROWS * 8;
  const { on, letter } = ledColumns('HELLO');
  drawLeds(cv, on, letter, undefined, -Math.floor((LED_COLS - on.length) / 2));
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
