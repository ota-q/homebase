import { isOwn } from '../lib/ownModels';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { useEffect, useMemo } from 'react';
import { useThree } from '@react-three/fiber';
import * as THREE from 'three';
import type { Furniture } from '../lib/furniture';
import { useIkeaModel } from './ikeaModel';
import { ikeaPose } from '../lib/pieceLight';
import { onBack } from './PieceLightRig';
import { finishTexture, roomEnv } from './finishTextures';
import { clothMaps, motifTexture, WEAVE_LOOK } from './fabricTextures';
import { modelParts, partOf } from '../lib/modelParts';
import { useDaylight } from './Lighting';

const shares = new WeakMap<object, number>();
/**
 * How metallic a material is overall, 0..1. IKEA's models leave the metal factor at 1 and say where it's metal in
 * a texture (blue = metal), so that's averaged, from a small copy of it.
 */
function metalShare(m: THREE.MeshStandardMaterial): number {
  const img = m.metalnessMap?.image as CanvasImageSource | undefined;
  if (!img) return m.metalness;
  const hit = shares.get(img as object);
  if (hit !== undefined) return hit * m.metalness;
  let v = 1;
  try {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 16;
    const g = cv.getContext('2d', { willReadFrequently: true })!;
    g.drawImage(img, 0, 0, 16, 16);
    const px = g.getImageData(0, 0, 16, 16).data;
    let sum = 0;
    for (let i = 0; i < px.length; i += 4) sum += px[i + 2];
    v = sum / (255 * 256);
  } catch { /* can't read it: treat it as metal, as before */ }
  shares.set(img as object, v);
  return v * m.metalness;
}

/**
 * An IKEA product, drawn with IKEA's own model stretched to the piece's size (its own size to start). Until the
 * model has loaded (or if it can't be), a plain box of that size stands in.
 */
/** `glow`: it's a lamp, and on: its own materials glow a little, as a lit lamp does. */
export function IkeaPiece({ f, glow = false }: { f: Furniture; glow?: boolean }) {
  const m = useIkeaModel(f.ikea);
  const gl = useThree((t) => t.gl);
  const day = useDaylight();
  // each piece has its own copy of the materials, so one can fade against a see-through wall without the rest
  const root = useMemo(() => {
    if (!m) return null;
    // a rigged model's copy gets its own skeleton (a plain copy stays bound to the original's bones, and is drawn where they are)
    const c = cloneSkinned(m.root);
    // IKEA's materials are metal/roughness PBR: without a room to reflect, anything metallic renders black. But the
    // made-up studio room also lights everything else evenly from every side, day or night, so it looks flat and
    // glows white in the dark: those (most of each piece) get only a faint reflection, and the room's own light.
    const env = roomEnv(gl);
    const own = (x: THREE.Material) => {
      const y = x.clone() as THREE.MeshStandardMaterial;
      if (y.isMeshStandardMaterial) {
        y.envMap = env;
        y.userData.metal = metalShare(y);
        // a model that glows by itself (its diffuser, its lens) keeps that glow for when it's switched on
        if (y.emissive.getHex() !== 0) y.userData.glow = { color: y.emissive.clone(), map: y.emissiveMap, intensity: y.emissiveIntensity };
        // a see-through sheet that's only glow (a neon sign's light thrown on the wall behind it): shown only while lit
        if (y.transparent && y.emissiveMap && y.map && /spill|glow|halo/i.test(y.name)) y.userData.spill = true;
        // how it came, for a part given its own look to go back to
        y.userData.orig = { color: y.color.clone(), map: y.map, roughness: y.roughness, transparent: y.transparent, opacity: y.opacity };
        // its own ambient occlusion (from the model), at full strength
        if (y.aoMap) y.aoMapIntensity = 1;
      }
      return y;
    };
    const mine = isOwn(f.ikea);
    c.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (mesh.isMesh) mesh.material = Array.isArray(mesh.material) ? mesh.material.map(own) : own(mesh.material);
      // an uploaded model can be anything inside (rigged, inside out, lines and points, half a million triangles):
      // taps go to the box round it instead, so it always picks
      if (mine) o.raycast = () => {};
    });
    return c;
  }, [m, gl, f.ikea]);
  useEffect(() => {
    // parts picked to glow (its bulb, its LEDs): those glow, in the light's colour, and nothing else
    const picked = f.glowParts?.length ? new Set(f.glowParts) : undefined, lit = new THREE.Color(f.lightColor ?? '#ffe9c8');
    let selfLit = !!picked;
    root?.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (mesh.isMesh) for (const x of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) if (x.userData.glow) selfLit = true;
    });
    root?.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      for (const x of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
        const y = x as THREE.MeshStandardMaterial;
        if (!y.isMeshStandardMaterial) continue;
        // a plain-coloured model takes the piece's colour
        if (f.tinted && !y.map) y.color.set(f.color);
        const own = picked
          ? (picked.has(y.name) ? { color: lit, map: (y.userData.glow as { map?: THREE.Texture | null } | undefined)?.map ?? null, intensity: 1.6 } : undefined)
          : y.userData.glow as { color: THREE.Color; map: THREE.Texture | null; intensity: number } | undefined;
        // its own glowing parts light up while it's on; a model with none (IKEA's) glows a little all over instead
        const map = glow ? (selfLit ? own?.map ?? null : y.map) : null;
        if (y.emissiveMap !== map) { y.emissiveMap = map; y.needsUpdate = true; }
        if (y.userData.spill) y.visible = glow;
        if (glow && selfLit) { y.emissive.copy(own ? own.color : new THREE.Color(0)); y.emissiveIntensity = own ? own.intensity : 1; }
        else { y.emissive.set(glow ? '#ffe2b8' : '#000000'); y.emissiveIntensity = glow ? 0.35 : 1; }
        // metal reflects the room (dimmer at night); wood, cloth and plastic only a little, so lamps and the sun shape them
        const metal = (y.userData.metal as number | undefined) ?? 1;
        y.envMapIntensity = (0.12 + 0.6 * day) * (0.15 + 0.85 * metal);
        y.userData.ownEnv = true;
      }
    });
  }, [root, glow, day, f.tinted, f.color, f.glowParts, f.lightColor]);
  // a model's own parts given their own wood or cloth (a bed's frame, headboard, sheet, pillows and duvet)
  useEffect(() => { if (root) dressParts(root, f); }, [root, f.ikea, f.woods, f.fabrics]);
  useEffect(() => () => root?.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (mesh.isMesh) (Array.isArray(mesh.material) ? mesh.material : [mesh.material]).forEach((x) => x.dispose());
  }), [root]);
  if (!m || !root) {
    const [w, h, d] = f.size;
    return (
      <mesh position={[0, h / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[w, h, d]} />
        <meshStandardMaterial color={m === null ? '#b9b4ac' : '#d9d4cc'} roughness={0.8} transparent opacity={m === null ? 1 : 0.35} />
      </mesh>
    );
  }
  const s = f.size.map((v, k) => v / Math.max(1e-3, m.size[k])) as [number, number, number];
  if (isOwn(f.ikea)) return <><primitive object={root} scale={s} /><HitBox size={f.size} /></>;
  const [W, H, D] = f.size, [mw, mh, md] = m.size.map((v) => Math.max(1e-3, v)), pose = ikeaPose(f, onBack(m));
  // a lamp fixed to the ceiling is turned over (about its width, so it stays square to the room), its plate at the top
  if (pose === 'over') return <group position={[0, H, 0]} rotation={[Math.PI, 0, 0]}><primitive object={root} scale={s} /></group>;
  // a wall lamp stored lying on its back is stood up, its back to the wall
  if (pose === 'stood') return <group position={[0, H / 2, -D / 2]} rotation={[Math.PI / 2, 0, 0]}><primitive object={root} scale={[W / mw, D / mh, H / md]} /></group>;
  return <primitive object={root} scale={s} />;
}

/**
 * Each part of a model that can be changed (see MODEL_PARTS) in its chosen look: a wood finish or paint; a cloth's
 * colour, weave and pattern (the model's own folds and creases kept). A part left alone keeps the model's own look.
 */
function dressParts(root: THREE.Object3D, f: Furniture) {
  const parts = modelParts(f.ikea);
  if (!parts) return;
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    for (const x of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
      const y = x as THREE.MeshStandardMaterial, orig = y.userData.orig as { color: THREE.Color; map: THREE.Texture | null; roughness: number; transparent: boolean; opacity: number } | undefined;
      const which = orig && partOf(parts, y.name);
      if (!which || !orig) continue;
      let map: THREE.Texture | null = orig.map, bump: THREE.Texture | null = null, bumpScale = 1, roughness = orig.roughness, opacity = orig.opacity, transparent = orig.transparent;
      const color = orig.color.clone();
      if ('wood' in which) {
        const w = f.woods?.[which.wood];
        if (w?.finish) { map = finishTexture(w.finish); color.set('#ffffff'); roughness = 0.55; }
        else if (w?.color) { map = null; color.set(w.color); roughness = 0.5; }
      } else {
        const tx = f.fabrics?.[which.fabric];
        if (tx && (tx.color || tx.weave || (tx.motif && tx.motif !== 'plain'))) {
          const L = WEAVE_LOOK[tx.weave ?? 'cotton'], cloth = clothMaps(L.cloth, [L.per, L.per]);
          const base = tx.color ?? parts.fabric.find((p) => p.part === which.fabric)!.color, motif = tx.motif && tx.motif !== 'plain' ? tx.motif : undefined;
          // the model's UVs run in metres, like a drawn piece's boxes: the weave and pattern come out the same size
          map = motif ? motifTexture(motif, base, tx.ink ?? '#2b2d31') : cloth.map;
          color.set(motif ? '#ffffff' : base);
          bump = cloth.bump; bumpScale = L.bump; roughness = L.roughness;
          transparent = L.opacity < 1; opacity = L.opacity;
        }
      }
      if (y.map !== map || y.bumpMap !== bump || y.transparent !== transparent) y.needsUpdate = true;
      Object.assign(y, { map, bumpMap: bump, bumpScale, roughness, transparent, opacity, depthWrite: !transparent });
      y.color.copy(color);
    }
  });
}

/** The box round a piece, not drawn, for taps and presses to land on. */
function HitBox({ size: [w, h, d] }: { size: [number, number, number] }) {
  return (
    <mesh position={[0, h / 2, 0]} userData={{ hitBox: true }}>
      <boxGeometry args={[w, h, d]} />
      <meshBasicMaterial visible={false} />
    </mesh>
  );
}
