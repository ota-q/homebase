import { useFrame, useThree } from '@react-three/fiber';
import { useRef } from 'react';
import * as THREE from 'three';

/** Lamps placed as furniture that cast shadows at once: each one draws the house again (a bulb all round, six times). */
export const PIECE_SHADOWS = 3;

/**
 * Lamps placed as furniture ask for shadows (`userData.wantsShadow`); only the few nearest the view get them, so a
 * house full of lamps stays quick. The rest still light the room, just without shadows. Checked a few times a second.
 */
export function ShadowBudget() {
  const scene = useThree((s) => s.scene), camera = useThree((s) => s.camera);
  const n = useRef(0);
  const at = new THREE.Vector3();
  useFrame(() => {
    if (n.current++ % 20) return;
    const want: { l: THREE.Light; d: number }[] = [];
    scene.traverse((o) => {
      const l = o as THREE.Light;
      if (!l.isLight || l.userData.wantsShadow === undefined) return;
      if (l.userData.wantsShadow && l.visible) want.push({ l, d: l.getWorldPosition(at).distanceToSquared(camera.position) });
      else if (l.castShadow) l.castShadow = false;
    });
    want.sort((a, b) => a.d - b.d);
    want.forEach(({ l }, i) => { const on = i < PIECE_SHADOWS; if (l.castShadow !== on) l.castShadow = on; });
  });
  return null;
}
