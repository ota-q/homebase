import { useFrame } from '@react-three/fiber';
import { useRef, type RefObject } from 'react';
import * as THREE from 'three';

/** How much of a piece shows when it's against a see-through wall. */
export const GHOST_OPACITY = 0.25;

type Solid = { transparent: boolean; opacity: number; depthWrite: boolean };

/**
 * Fade everything under `root` to a ghost (or bring it back). Each material keeps what it was in its
 * userData, so it can be put back exactly; a mirror's live reflection is hidden while ghosted.
 */
export function applyGhost(root: THREE.Object3D, on: boolean, opacity = GHOST_OPACITY) {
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
    for (const mat of Array.isArray(m) ? m : [m]) {
      const u = mat.userData as { solid?: Solid };
      if (on) {
        if (!u.solid) u.solid = { transparent: mat.transparent, opacity: mat.opacity, depthWrite: mat.depthWrite };
        const want = u.solid.opacity * opacity;
        if (mat.opacity !== want || !mat.transparent || mat.depthWrite) {
          mat.transparent = true; mat.opacity = want; mat.depthWrite = false; mat.needsUpdate = true;
        }
      } else if (u.solid) {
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
export function useGhost(ref: RefObject<THREE.Object3D | null>, on: boolean, opacity = GHOST_OPACITY) {
  const n = useRef(0), was = useRef(false), had = useRef(opacity);
  useFrame(() => {
    const g = ref.current;
    if (!g || (!on && !was.current)) return;
    if (on !== was.current || had.current !== opacity || n.current++ % 15 === 0) applyGhost(g, on, opacity);
    was.current = on; had.current = opacity;
  });
}
