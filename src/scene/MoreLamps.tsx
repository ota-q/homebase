import { useMemo } from 'react';
import * as THREE from 'three';
import type { Lamp } from '../db/schema';
import { BLOB_LIGHT, MUSHROOM_LIGHT, UPDOWN_SIZE } from '../lib/lamps';
import { finishTexture } from './finishTextures';
import { latheGeometry } from './partGeometry';

/** A spotlight from `at` along `dir` (in its parent's frame), its target kept with it. */
function Beam({ at, dir, l, c, angle, scale, shadow }: { at: THREE.Vector3Tuple; dir: THREE.Vector3Tuple; l: Lamp; c: THREE.Color; angle: number; scale: number; shadow: boolean }) {
  const target = useMemo(() => new THREE.Object3D(), []);
  target.position.set(at[0] + dir[0], at[1] + dir[1], at[2] + dir[2]);
  return (
    <>
      <primitive object={target} />
      <spotLight position={at} target={target} intensity={l.intensity * scale} color={c} angle={angle} penumbra={0.7} decay={2} distance={0} castShadow={false} userData={{ wantsShadow: shadow }} shadow-bias={-0.002} shadow-normalBias={0.03} />
    </>
  );
}

/**
 * A glass table lamp: a round milky-glass base and a tapered opal shade over it, open at the top, the bulb inside
 * the shade lighting the glass all over (the shade brightest).
 */
export function GlassTableLamp({ l, color }: { l: Lamp; color: THREE.Color }) {
  const on = !l.off, below = -MUSHROOM_LIGHT;
  // the shade's wall, bottom to top (radius and height as shares of its widest and its height): a rolled lower
  // edge round the base's neck, straight sides narrowing upwards to the open top
  const shade = useMemo(() => latheGeometry([[0.53, 0], [0.94, 0.022], [1, 0.079], [0.77, 0.983], [0.74, 1]], 2, 48), []);
  const glass = (glow: number) => <meshStandardMaterial color="#f7f1e6" roughness={0.35} emissive={on ? color : '#000000'} emissiveIntensity={on ? glow : 0} side={THREE.DoubleSide} transparent opacity={0.96} />;
  return (
    <group position={l.position} rotation={[0, l.yaw ?? 0, 0]}>
      {/* the base: a glass cylinder, slightly rounded at the foot */}
      <mesh position={[0, below + 0.05, 0]} castShadow><cylinderGeometry args={[0.052, 0.054, 0.1, 40]} />{glass(0.45)}</mesh>
      <mesh position={[0, below + 0.002, 0]}><cylinderGeometry args={[0.05, 0.05, 0.004, 40]} /><meshStandardMaterial color="#d8d2c6" roughness={0.6} /></mesh>
      <mesh geometry={shade} position={[0, below + 0.095 + 0.089, 0]} scale={[0.104, 0.178, 0.104]} castShadow={!on}>{glass(0.95)}</mesh>
      {on && <pointLight position={[0, 0, 0]} intensity={l.intensity} color={color} decay={2} castShadow={false} userData={{ wantsShadow: l.castShadow }} shadow-bias={-0.003} shadow-normalBias={0.03} />}
    </group>
  );
}

/**
 * An up & down wall light: a wooden block flat on the wall, a frosted slot on its top and its bottom, washing the
 * wall above and below it with two wide beams (100°).
 */
export function UpDownWallLight({ l, color }: { l: Lamp; color: THREE.Color }) {
  const [W, H, D] = UPDOWN_SIZE, on = !l.off;
  const wood = finishTexture('oak');
  const slot = <meshBasicMaterial color={on ? color : '#d9d4c8'} toneMapped={!on} />;
  // the beams start at the slots, tipped a little off the wall so the light reaches out over it as well as along it
  return (
    <group position={l.position} rotation={[0, l.yaw ?? 0, 0]}>
      <mesh castShadow receiveShadow><boxGeometry args={[W, H, D]} /><meshStandardMaterial color="#c79f74" map={wood} roughness={0.7} /></mesh>
      <mesh position={[0, H / 2 + 0.0005, 0.002]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[W - 0.04, D * 0.4]} />{slot}</mesh>
      <mesh position={[0, -H / 2 - 0.0005, 0.002]} rotation={[Math.PI / 2, 0, 0]}><planeGeometry args={[W - 0.04, D * 0.4]} />{slot}</mesh>
      {on && (
        <>
          <Beam at={[0, H / 2 + 0.005, 0]} dir={[0, 1, 0.12]} l={l} c={color} angle={0.87} scale={1.6} shadow={false} />
          <Beam at={[0, -H / 2 - 0.005, 0]} dir={[0, -1, 0.12]} l={l} c={color} angle={0.87} scale={1.6} shadow={l.castShadow} />
        </>
      )}
    </group>
  );
}

/** A silicone night light's body, a lathe profile from the bottom middle up: a flat-ish foot, round sides, a domed top. */
const BLOB: [number, number][] = Array.from({ length: 25 }, (_, k) => {
  const t = k / 24, a = -Math.PI / 2 + t * Math.PI;
  // a sphere squashed a touch and flattened underneath, so it sits
  return [Math.max(0, Math.cos(a)) * (t < 0.12 ? 0.85 + t : 1), (Math.sin(a) + 1) / 2] as [number, number];
});

/**
 * A soft silicone night light: a round glowing blob with two little pointed ears, its eyes and nose cut out (they
 * show as deeper spots), a cord out the back. The silicone takes the light's colour.
 */
export function SiliconeBlob({ l, color }: { l: Lamp; color: THREE.Color }) {
  const on = !l.off, R = 0.075, Hh = 0.13, below = -BLOB_LIGHT;
  const body = useMemo(() => latheGeometry(BLOB, 2, 40), []);
  const deep = useMemo(() => color.clone().multiplyScalar(0.45), [color]);
  const skin = (glow: number, c: THREE.Color) => <meshStandardMaterial color={c} roughness={0.55} emissive={on ? c : '#000000'} emissiveIntensity={on ? glow : 0} transparent opacity={0.97} />;
  // the face is on its front (+z), a little above the middle, set just into the surface
  const face = (x: number, y: number, sx: number, sy: number) => (
    <mesh position={[x, below + y, R * 0.95 * Math.sqrt(Math.max(0, 1 - (x / R) ** 2 - ((y - Hh / 2) / (Hh / 2)) ** 2)) - 0.002]} scale={[sx, sy, 0.004]}><sphereGeometry args={[1, 16, 12]} />{skin(0.5, deep)}</mesh>
  );
  return (
    <group position={l.position} rotation={[0, l.yaw ?? 0, 0]}>
      <mesh geometry={body} position={[0, below + Hh / 2, 0]} scale={[R, Hh, R * 0.95]} castShadow={!on}>{skin(0.85, color)}</mesh>
      {/* the ears: short rounded cones on the shoulders, tipped outwards */}
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * 0.06, below + 0.104, -0.004]} rotation={[0, 0, -s * 1.05]} scale={[1, 1, 0.5]}>
          <coneGeometry args={[0.02, 0.03, 20]} />{skin(0.6, deep)}
        </mesh>
      ))}
      {face(-0.026, 0.085, 0.011, 0.006)}
      {face(0.026, 0.085, 0.011, 0.006)}
      {face(0, 0.07, 0.004, 0.004)}
      {/* the cord, out of the back low down */}
      <mesh position={[0, below + 0.012, -R - 0.05]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.0025, 0.0025, 0.1, 6]} /><meshStandardMaterial color="#5a2a22" roughness={0.6} /></mesh>
      {on && <pointLight position={[0, 0, 0]} intensity={l.intensity} color={color} decay={2} castShadow={false} userData={{ wantsShadow: l.castShadow }} shadow-bias={-0.003} shadow-normalBias={0.03} />}
    </group>
  );
}
