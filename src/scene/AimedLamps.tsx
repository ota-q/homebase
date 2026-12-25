import { useMemo } from 'react';
import * as THREE from 'three';
import type { Lamp } from '../db/schema';
import { aimDir, BEAM } from '../lib/lamps';

const BLACK = '#1d1e21', UP = new THREE.Vector3(0, 1, 0);
const body = <meshStandardMaterial color={BLACK} roughness={0.45} metalness={0.35} />;

/**
 * A light aimed where its head points (tipped `tilt` from straight up towards its front): its spot, and the lens
 * glowing in its colour. The head is drawn in a frame whose +y is the beam.
 */
function Beam({ l, c, at }: { l: Lamp; c: THREE.Color; at: number }) {
  const kind = l.fixture === 'flood' ? 'flood' : 'stake';
  const target = useMemo(() => new THREE.Object3D(), []);
  target.position.set(0, at + 3, 0);
  return (
    <>
      <primitive object={target} />
      <spotLight position={[0, at, 0]} target={target} intensity={l.intensity * (kind === 'stake' ? 4 : 3)} color={c} angle={BEAM[kind]} penumbra={kind === 'stake' ? 0.45 : 0.7} decay={2} distance={0} castShadow={false} userData={{ wantsShadow: l.castShadow }} shadow-bias={-0.002} shadow-normalBias={0.03} />
    </>
  );
}

const Halo = () => (
  <mesh><ringGeometry args={[0.1, 0.12, 24]} /><meshBasicMaterial color="#ffffff" side={THREE.DoubleSide} transparent opacity={0.7} /></mesh>
);

/** A turn that points a head's +y along its beam. */
function useHead(l: Lamp) {
  const d = aimDir(l);
  return useMemo(() => new THREE.Quaternion().setFromUnitVectors(UP, new THREE.Vector3(...d)), [d[0], d[1], d[2]]);
}

/**
 * An outdoor stake spotlight: a black spike pushed into the ground, a short stem up to a U-shaped yoke, and in it a
 * finned cylinder head with a glare cowl round its lens, tipped on the yoke's pivot.
 */
export function StakeLight({ l, c, selected }: { l: Lamp; c: THREE.Color; selected: boolean }) {
  const h = l.position[1] - (l.mount ?? l.position[1] - 0.2), head = useHead(l), R = 0.034, L = 0.095;
  return (
    <group position={l.position} rotation={[0, l.yaw ?? 0, 0]}>
      {/* the spike (its point in the ground), a collar at the ground, the stem */}
      <mesh position={[0, -h - 0.07, 0]} rotation={[Math.PI, 0, 0]}><coneGeometry args={[0.012, 0.14, 4]} />{body}</mesh>
      <mesh position={[0, -h + 0.008, 0]}><cylinderGeometry args={[0.02, 0.024, 0.016, 12]} />{body}</mesh>
      <mesh position={[0, (-h - 0.05) / 2, 0]} castShadow><cylinderGeometry args={[0.008, 0.008, Math.max(0.01, h - 0.05), 8]} />{body}</mesh>
      {/* the yoke: a bar under the head and an arm up each side to the pivot */}
      <mesh position={[0, -0.05, 0]}><boxGeometry args={[0.1, 0.008, 0.016]} />{body}</mesh>
      {[-1, 1].map((s) => <mesh key={s} position={[s * 0.046, -0.024, 0]}><boxGeometry args={[0.006, 0.056, 0.016]} />{body}</mesh>)}
      {[-1, 1].map((s) => <mesh key={s} position={[s * 0.05, 0, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.009, 0.009, 0.006, 12]} />{body}</mesh>)}
      <group quaternion={head}>
        <mesh castShadow><cylinderGeometry args={[R, R * 0.92, L, 24]} />{body}</mesh>
        {/* cooling fins round the back */}
        {[-0.03, -0.018, -0.006].map((y) => <mesh key={y} position={[0, y, 0]}><cylinderGeometry args={[R + 0.004, R + 0.004, 0.003, 24]} />{body}</mesh>)}
        {/* the lens, lit, and the cowl past it */}
        <mesh position={[0, L / 2 + 0.0005, 0]} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[R * 0.82, 24]} /><meshBasicMaterial color={c} toneMapped={false} /></mesh>
        <mesh position={[0, L / 2 + 0.012, 0]}><cylinderGeometry args={[R + 0.002, R + 0.002, 0.024, 24, 1, true]} /><meshStandardMaterial color={BLACK} roughness={0.45} metalness={0.35} side={THREE.DoubleSide} /></mesh>
        <Beam l={l} c={c} at={L / 2 + 0.01} />
      </group>
      {selected && <Halo />}
    </group>
  );
}

/**
 * A flood light: a flat rectangular panel (a glowing lens on its face, fins on its back) held at its ends in a U
 * bracket, which stands on a small foot on the ground or, fixed sideways, runs back to a plate on the wall.
 */
export function FloodLight({ l, c, selected }: { l: Lamp; c: THREE.Color; selected: boolean }) {
  const head = useHead(l), W = 0.2, H = 0.15, D = 0.045, arm = W / 2 + 0.012;
  const h = l.sideways ? 0 : l.position[1] - (l.mount ?? l.position[1] - 0.14);
  return (
    <group position={l.position} rotation={[0, l.yaw ?? 0, 0]}>
      {[-1, 1].map((s) => <mesh key={s} position={[s * arm, 0, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.012, 0.012, 0.008, 14]} />{body}</mesh>)}
      {l.sideways ? (
        // the bracket's arms run back to a bar across, screwed to a plate on the wall
        <>
          {[-1, 1].map((s) => <mesh key={s} position={[s * arm, 0, -0.04]}><boxGeometry args={[0.006, 0.02, 0.08]} />{body}</mesh>)}
          <mesh position={[0, 0, -0.077]}><boxGeometry args={[2 * arm + 0.006, 0.02, 0.006]} />{body}</mesh>
          <mesh position={[0, 0, -0.08]}><boxGeometry args={[0.07, 0.07, 0.004]} />{body}</mesh>
        </>
      ) : (
        // the arms down to a bar across, on a stem and a foot
        <>
          {[-1, 1].map((s) => <mesh key={s} position={[s * arm, -0.05, 0]}><boxGeometry args={[0.006, 0.1, 0.02]} />{body}</mesh>)}
          <mesh position={[0, -0.1, 0]}><boxGeometry args={[2 * arm + 0.006, 0.006, 0.02]} />{body}</mesh>
          <mesh position={[0, (-0.1 - h) / 2, 0]}><cylinderGeometry args={[0.008, 0.008, Math.max(0.005, h - 0.1), 8]} />{body}</mesh>
          <mesh position={[0, -h + 0.004, 0]}><boxGeometry args={[0.09, 0.008, 0.07]} />{body}</mesh>
        </>
      )}
      <group quaternion={head}>
        <mesh castShadow><boxGeometry args={[W, D, H]} />{body}</mesh>
        {Array.from({ length: 7 }, (_, k) => <mesh key={k} position={[-W * 0.36 + (k * W * 0.72) / 6, -D / 2 - 0.006, 0]}><boxGeometry args={[0.003, 0.012, H * 0.86]} />{body}</mesh>)}
        <mesh position={[0, D / 2 + 0.0005, 0]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[W - 0.022, H - 0.022]} /><meshBasicMaterial color={c} toneMapped={false} /></mesh>
        <Beam l={l} c={c} at={D / 2 + 0.01} />
      </group>
      {selected && <Halo />}
    </group>
  );
}
