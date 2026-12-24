import { useFrame, useThree } from '@react-three/fiber';
import { useRef } from 'react';
import * as THREE from 'three';

/**
 * Lights (other than the sun) that cast shadows at once: each one draws the house again, a bulb all round six
 * times, so a few more of them can make every frame several times slower.
 */
export const PIECE_SHADOWS = 2;

/**
 * Lights that shine at once, of each kind (bulbs, spots). Every surface works out every light in the house for every
 * pixel, and its shader (built on the graphics card, slowly) is built for that number of lights: all of them built
 * again whenever the number changes. So only this many of the lights nearest what you're looking at shine, and
 * always this many once a house has more: moving round swaps which, never how many. Lamps further off still show
 * lit, they just don't light the room round them.
 */
export const LIGHTS_SHINING = { point: 10, spot: 6 };

/**
 * Keeps the house quick with many lamps: the lights nearest the view (where the camera is looking) shine, the rest
 * wait (see LIGHTS_SHINING); of those shining, lamps that ask for shadows (`userData.wantsShadow`: lamps placed as
 * furniture, and lights set to cast them in the Lighting tab) get them, the nearest few (PIECE_SHADOWS). Checked a
 * few times a second.
 */
export function ShadowBudget() {
  const scene = useThree((s) => s.scene), camera = useThree((s) => s.camera), controls = useThree((s) => s.controls) as { target?: THREE.Vector3 } | null;
  const n = useRef(0), seen = useRef(new WeakSet<THREE.Light>());
  const at = new THREE.Vector3();
  useFrame(() => {
    // a few times a second; and at once when a light has just come (a lamp added or loaded), before it's drawn,
    // so the number shining never changes for a frame (each change has every shader built again)
    const lights: THREE.Light[] = [];
    let fresh = false;
    scene.traverse((o) => {
      const l = o as THREE.Light;
      if (!l.isLight || !((l as THREE.PointLight).isPointLight || (l as THREE.SpotLight).isSpotLight)) return;
      lights.push(l);
      if (!seen.current.has(l)) { seen.current.add(l); fresh = true; }
    });
    if (n.current++ % 20 && !fresh) return;
    const look = controls?.target ?? camera.position;
    const point: { l: THREE.Light; d: number }[] = [], spot: { l: THREE.Light; d: number }[] = [];
    // nearer and brighter first
    for (const l of lights) ((l as THREE.PointLight).isPointLight ? point : spot).push({ l, d: l.getWorldPosition(at).distanceToSquared(look) / (l.intensity + 0.2) });
    const want: { l: THREE.Light; d: number }[] = [];
    for (const [list, max] of [[point, LIGHTS_SHINING.point], [spot, LIGHTS_SHINING.spot]] as const) {
      list.sort((a, b) => a.d - b.d);
      list.forEach((x, i) => {
        const on = i < max;
        if (x.l.visible !== on) x.l.visible = on;
        if (x.l.userData.wantsShadow === undefined) return;
        if (on && x.l.userData.wantsShadow) want.push(x);
        else if (x.l.castShadow) x.l.castShadow = false;
      });
    }
    want.sort((a, b) => a.d - b.d);
    want.forEach(({ l }, i) => { const on = i < PIECE_SHADOWS; if (l.castShadow !== on) l.castShadow = on; });
  });
  return null;
}
