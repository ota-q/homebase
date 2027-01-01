import { useFrame } from '@react-three/fiber';
import { useRef, type RefObject } from 'react';
import * as THREE from 'three';

/** How much of a piece shows when it's against a see-through wall. */
export const GHOST_OPACITY = 0.25;

type Solid = { transparent: boolean; opacity: number; depthWrite: boolean; color?: number; emissive?: number; vertexColors?: boolean; tint?: string };
type Tintable = THREE.Material & { color?: THREE.Color; emissive?: THREE.Color };

/**
 * Fade everything under `root` to a ghost (or bring it back). Each material keeps what it was in its
 * userData, so it can be put back exactly; a mirror's live reflection is hidden while ghosted. With `tint`, every
 * surface is turned that colour too, glowing a little so it reads in any light (a wishlist piece's yellow).
 */
export function applyGhost(root: THREE.Object3D, on: boolean, opacity = GHOST_OPACITY, tint?: string) {
  const glow = tint ? new THREE.Color(tint).multiplyScalar(0.5) : undefined;
  const visit = (o: THREE.Object3D) => {
    // the wishlist's sparkles and tag stay as they are
    if (o.userData.noGhost) return;
    o.children.forEach(visit);
    if ((o as THREE.Sprite).isSprite) return; // mist puffs fade themselves
    if ((o as { isReflector?: boolean }).isReflector) {
      if (on && o.visible) { o.visible = false; o.userData.ghostHidden = true; }
      else if (!on && o.userData.ghostHidden) { o.visible = true; delete o.userData.ghostHidden; }
      return;
    }
    const m = (o as THREE.Mesh).material;
    if (!m) return;
    for (const mat of Array.isArray(m) ? m : [m] as Tintable[]) {
      const u = mat.userData as { solid?: Solid }, tm = mat as Tintable;
      // a tint taken off (or changed) first puts the colours back
      if (u.solid && u.solid.tint !== (on ? tint : undefined) && u.solid.tint) {
        if (u.solid.color !== undefined) tm.color?.setHex(u.solid.color);
        if (u.solid.emissive !== undefined) tm.emissive?.setHex(u.solid.emissive);
        if (u.solid.vertexColors) { mat.vertexColors = true; mat.needsUpdate = true; }
        u.solid.tint = undefined;
      }
      if (on) {
        if (!u.solid) u.solid = { transparent: mat.transparent, opacity: mat.opacity, depthWrite: mat.depthWrite };
        const want = u.solid.opacity * opacity;
        if (mat.opacity !== want || !mat.transparent || mat.depthWrite) {
          mat.transparent = true; mat.opacity = want; mat.depthWrite = false; mat.needsUpdate = true;
        }
        if (tint) {
          if (u.solid.tint !== tint) {
            u.solid.color = tm.color?.getHex(); u.solid.emissive = tm.emissive?.getHex(); u.solid.vertexColors = mat.vertexColors;
            u.solid.tint = tint;
            // merged parts carry their own colours per vertex, which would shade the tint back to theirs
            if (mat.vertexColors) { mat.vertexColors = false; mat.needsUpdate = true; }
          }
          // kept on each pass: a piece's own highlight resets its glow after the tint went on
          if (tm.color && tm.color.getHexString() !== tint.slice(1)) tm.color.set(tint);
          if (tm.emissive && !tm.emissive.equals(glow!)) tm.emissive.copy(glow!);
        }
      } else if (u.solid) {
        if (u.solid.tint) {
          if (u.solid.color !== undefined) tm.color?.setHex(u.solid.color);
          if (u.solid.emissive !== undefined) tm.emissive?.setHex(u.solid.emissive);
          if (u.solid.vertexColors) mat.vertexColors = true;
        }
        mat.transparent = u.solid.transparent; mat.opacity = u.solid.opacity; mat.depthWrite = u.solid.depthWrite;
        delete u.solid; mat.needsUpdate = true;
      }
    }
  };
  visit(root);
}

/**
 * Keeps a group ghosted while `on` (and solid again after). Parts that load later (a pillow's mesh, a picture)
 * are caught on the next pass, a few times a second.
 */
export function useGhost(ref: RefObject<THREE.Object3D | null>, on: boolean, opacity = GHOST_OPACITY, tint?: string) {
  const n = useRef(0), was = useRef(false), had = useRef(opacity), hue = useRef(tint);
  useFrame(() => {
    const g = ref.current;
    if (!g || (!on && !was.current)) return;
    if (on !== was.current || had.current !== opacity || hue.current !== tint || n.current++ % 15 === 0) applyGhost(g, on, opacity, tint);
    was.current = on; had.current = opacity; hue.current = tint;
  });
}
