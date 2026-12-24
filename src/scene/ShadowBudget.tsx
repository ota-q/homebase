import { useFrame, useThree } from '@react-three/fiber';
import { useRef } from 'react';
import * as THREE from 'three';

/**
 * Lights (other than the sun) that cast shadows at once: each one draws the house again, a bulb all round six
 * times, so a few more of them can make every frame several times slower.
 */
export const PIECE_SHADOWS = 2;

/**
 * How many bulbs and how many spotlights cast shadows, of those asking: PIECE_SHADOWS in all, one of them a
 * spotlight when both kinds ask. It depends only on which lamps ask, never on where you're looking, so moving
 * round only swaps which lamps cast them: a change in how many of a kind has every shader built again.
 */
export function shadowSplit(points: number, spots: number): [number, number] {
  const s = Math.min(spots, points ? 1 : PIECE_SHADOWS);
  return [Math.min(points, PIECE_SHADOWS - s), s];
}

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
 * wait (see LIGHTS_SHINING). Of the lamps that ask for shadows (`userData.wantsShadow`: lamps placed as furniture,
 * and lights set to cast them in the Lighting tab) the nearest few cast them (PIECE_SHADOWS, split by kind as
 * shadowSplit says), and always shine. Checked a few times a second.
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
    const wants = (x: { l: THREE.Light }) => !!x.l.userData.wantsShadow;
    const [pq, sq] = shadowSplit(point.filter(wants).length, spot.filter(wants).length);
    for (const [list, max, q] of [[point, LIGHTS_SHINING.point, pq], [spot, LIGHTS_SHINING.spot, sq]] as const) {
      list.sort((a, b) => a.d - b.d);
      // the nearest that ask cast the shadows, and always shine; the nearest of the rest fill up the lights shining
      const shadowed = new Set(list.filter(wants).slice(0, q).map((x) => x.l));
      let room = max - shadowed.size;
      for (const { l } of list) {
        const cast = shadowed.has(l), on = cast || (room > 0 && room-- > 0);
        if (l.visible !== on) l.visible = on;
        if (l.userData.wantsShadow !== undefined && l.castShadow !== cast) l.castShadow = cast;
      }
    }
  });
  return null;
}
