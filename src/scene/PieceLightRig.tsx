import { useMemo } from 'react';
import * as THREE from 'three';
import { kelvinToRGB } from '../lib/kelvin';
import { lightRig, pieceLight, spotHeads, type Emitter } from '../lib/pieceLight';
import type { Furniture } from '../lib/furniture';

/** Warm white, like a 2700 K bulb. */
const WARM = new THREE.Color().setRGB(...kelvinToRGB(2700), THREE.SRGBColorSpace);
/** How bright a lamp's light is, before each source's share (about a 60 W bulb's worth, like a new lamp in the Lighting tab). */
const POWER = 5;
/** How far a beam is drawn when its lamp is picked, m. */
const BEAM = 1.6;
const noHit = () => null;

/** One beam: a spotlight aimed along `dir`, and (while the lamp is picked) the cone it lights, drawn faintly. */
function Beam({ e, shadow, shown }: { e: Emitter; shadow: boolean; shown: boolean }) {
  const dir = new THREE.Vector3(...e.dir!).normalize();
  const target = useMemo(() => new THREE.Object3D(), []);
  target.position.set(e.at[0] + dir.x * 2, e.at[1] + dir.y * 2, e.at[2] + dir.z * 2);
  const angle = e.angle ?? 0.6;
  const cone = useMemo(() => {
    // apex at the light, opening along −y; turned to `dir` below
    const g = new THREE.ConeGeometry(Math.tan(angle) * BEAM, BEAM, 32, 1, true);
    g.translate(0, -BEAM / 2, 0);
    return g;
  }, [angle]);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir);
  return (
    <>
      <primitive object={target} />
      <spotLight position={e.at} target={target} intensity={POWER * 2.2 * e.share} color={WARM} angle={Math.min(angle, 1.45)} penumbra={0.55} decay={2} distance={0}
        castShadow={shadow} shadow-mapSize={[512, 512]} shadow-bias={-0.002} shadow-normalBias={0.03} />
      {shown && (
        <mesh geometry={cone} position={e.at} quaternion={q} raycast={noHit} renderOrder={2}>
          <meshBasicMaterial color={WARM} transparent opacity={0.07} side={THREE.DoubleSide} depthWrite={false} blending={THREE.AdditiveBlending} />
        </mesh>
      )}
    </>
  );
}

/**
 * The light a lamp placed as furniture gives while it's on: spotlights for its beams (each drawn as a faint cone
 * while the lamp is picked), a point light for light all round, and a small bright bulb at each source.
 */
export function PieceLightRig({ f, selected }: { f: Furniture; selected?: boolean }) {
  const kind = pieceLight(f);
  const rig = useMemo(() => (kind ? lightRig(kind, f.size, kind === 'spots' || kind === 'track' ? spotHeads(f) : 1) : []), [kind, f]);
  if (!kind || !f.screenOn) return null;
  return (
    <group>
      {rig.map((e, i) => (
        <group key={i}>
          {e.dir
            ? <Beam e={e} shadow={i === 0} shown={!!selected} />
            : <pointLight position={e.at} intensity={POWER * e.share} color={WARM} decay={2} castShadow={i === 0} shadow-mapSize={[512, 512]} shadow-bias={-0.003} shadow-normalBias={0.03} />}
          {kind !== 'strip' && kind !== 'builtin' && (
            <mesh position={e.at} raycast={noHit}>
              <sphereGeometry args={[0.018, 12, 8]} />
              <meshBasicMaterial color="#fff3df" toneMapped={false} />
            </mesh>
          )}
        </group>
      ))}
    </group>
  );
}
