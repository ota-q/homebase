import { useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { createPortal, useFrame, useThree } from '@react-three/fiber';
import type { Lamp } from '../db/schema';
import { SUNSET_SPREAD, sunsetColors, sunsetDir } from '../lib/lamps';
import { landOnRoom } from './ProjectedPicture';

const METAL = '#1f2023';
const UP = new THREE.Vector3(0, 1, 0);

const glows = new Map<string, THREE.Texture>();
/**
 * The circle a sunset lamp throws: its three colours shading from the centre out, a bright rim, and a soft
 * falloff past the edge (one texture per gradient).
 */
export function sunsetTexture(colors: [string, string, string]): THREE.Texture {
  const key = colors.join();
  const hit = glows.get(key);
  if (hit) return hit;
  const cv = document.createElement('canvas');
  cv.width = cv.height = 256;
  const g = cv.getContext('2d')!, r = 128;
  const [a, b, c] = colors, rim = new THREE.Color(c).lerp(new THREE.Color('#ffd7b0'), 0.55).getStyle();
  const grad = g.createRadialGradient(r, r, 0, r, r, r);
  grad.addColorStop(0, a);
  grad.addColorStop(0.16, a);
  grad.addColorStop(0.5, b);
  grad.addColorStop(0.78, c);
  grad.addColorStop(0.86, rim);
  grad.addColorStop(0.89, rim.replace('rgb(', 'rgba(').replace(')', ',0.55)'));
  grad.addColorStop(1, rim.replace('rgb(', 'rgba(').replace(')', ',0)'));
  g.fillStyle = grad;
  g.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  glows.set(key, tex);
  return tex;
}

interface Landing { c: THREE.Vector3; q: THREE.Quaternion; w: number; h: number; n: THREE.Vector3 }

/**
 * A glowing circle of a three-colour gradient, thrown along `lens`'s +y onto the first surface it meets, wider
 * the further it's thrown (`spread` per metre), stretched where it lands at a slant, with its middle colour cast
 * back into the room. Drawn in the room, where it lands. `furniture`: it can land on pieces too, not only on
 * walls, floors and ceilings.
 */
export function ThrownGlow({ lens, colors, intensity, spread = SUNSET_SPREAD, furniture = false, near }: { lens: React.RefObject<THREE.Object3D | null>; colors: [string, string, string]; intensity: number; spread?: number; furniture?: boolean; near?: number }) {
  const scene = useThree((t) => t.scene);
  const tex = sunsetTexture(colors);
  const [land, setLand] = useState<Landing | null>(null);
  const tick = useRef(0);
  const mid = useMemo(() => new THREE.Color(colors[1]), [colors[1]]);

  useFrame(() => {
    if (!lens.current || tick.current++ % 20) return;
    const m = lens.current.matrixWorld, from = new THREE.Vector3().setFromMatrixPosition(m);
    const d = new THREE.Vector3(0, 1, 0).transformDirection(m);
    const hit = landOnRoom(scene, from, d, { furniture, near });
    if (!hit) { if (land) setLand(null); return; }
    // a slanted beam draws the circle out along the surface, the way it's heading
    const slant = Math.max(0.4, Math.abs(hit.n.dot(d))), along = d.clone().addScaledVector(hit.n, -hit.n.dot(d));
    const u = along.lengthSq() > 1e-6 ? along.normalize() : (Math.abs(hit.n.y) < 0.9 ? UP.clone() : new THREE.Vector3(1, 0, 0)).cross(hit.n).normalize();
    const v = hit.n.clone().cross(u).normalize();
    const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(u, v, hit.n));
    const size = Math.max(0.25, hit.distance * spread);
    const c = hit.point.clone().addScaledVector(hit.n, 0.005);
    if (land && land.c.distanceTo(c) < 0.002 && Math.abs(land.h - size) < 0.002 && land.q.angleTo(q) < 0.002) return;
    setLand({ c, q, w: size / slant, h: size, n: hit.n.clone() });
  });

  const bright = Math.min(1, 0.45 + intensity * 0.1);
  if (!land) return null;
  return createPortal(
    <group>
      <mesh position={land.c} quaternion={land.q} raycast={() => null} renderOrder={2}>
        <planeGeometry args={[land.w, land.h]} />
        <meshBasicMaterial map={tex} transparent opacity={bright} depthWrite={false} toneMapped={false} polygonOffset polygonOffsetFactor={-2} polygonOffsetUnits={-2} />
      </mesh>
      {/* its colour falls back into the room */}
      <pointLight position={land.c.clone().addScaledVector(land.n, 0.5)} color={mid} intensity={intensity * 0.35} distance={3.5} decay={2} />
    </group>,
    scene,
  );
}

/**
 * A sunset lamp: a round head with a coloured lens, on a thin stand with a weighted base (or on a wall plate when
 * fixed sideways), throwing a glowing circle of its three-colour gradient onto the wall, ceiling or floor it faces.
 */
export function SunsetLamp({ l, selected }: { l: Lamp; selected: boolean }) {
  const colors = sunsetColors(l), tex = sunsetTexture(colors);
  const dir = sunsetDir(l), lens = useRef<THREE.Group>(null);
  const y = l.position[1], h = l.sideways ? 0 : y - (l.mount ?? y - 0.32);
  // the head turned so its face looks along the beam
  const head = useMemo(() => new THREE.Quaternion().setFromUnitVectors(UP, new THREE.Vector3(...dir)), [dir[0], dir[1], dir[2]]);

  return (
    <group position={l.position} rotation={[0, l.yaw ?? 0, 0]}>
      {l.sideways ? (
        // a round plate on the wall behind, and a short arm out to the head
        <>
          <mesh position={[0, 0, -0.095]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.05, 0.05, 0.01, 24]} /><meshStandardMaterial color={METAL} roughness={0.4} metalness={0.5} /></mesh>
          <mesh position={[0, 0, -0.065]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.009, 0.009, 0.06, 10]} /><meshStandardMaterial color={METAL} roughness={0.4} metalness={0.5} /></mesh>
        </>
      ) : (
        // a weighted round base, a thin pole, and a fork holding the head on a pivot
        <>
          <mesh position={[0, -h + 0.008, 0]} castShadow><cylinderGeometry args={[0.065, 0.07, 0.016, 28]} /><meshStandardMaterial color={METAL} roughness={0.35} metalness={0.5} /></mesh>
          <mesh position={[0, (-h + 0.016 - 0.05) / 2, 0]} castShadow><cylinderGeometry args={[0.007, 0.007, Math.max(0.01, h - 0.066), 10]} /><meshStandardMaterial color={METAL} roughness={0.35} metalness={0.5} /></mesh>
          <mesh position={[0, -0.045, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.006, 0.006, 0.13, 8]} /><meshStandardMaterial color={METAL} /></mesh>
          {[-1, 1].map((s) => <mesh key={s} position={[s * 0.064, -0.022, 0]}><boxGeometry args={[0.006, 0.05, 0.012]} /><meshStandardMaterial color={METAL} /></mesh>)}
          <mesh position={[0, 0, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.01, 0.01, 0.13, 10]} /><meshStandardMaterial color={METAL} roughness={0.4} metalness={0.5} /></mesh>
        </>
      )}
      {/* the head: a short drum, its lens on the face looking along the beam */}
      <group quaternion={head}>
        <mesh position={[0, -0.012, 0]} castShadow><cylinderGeometry args={[0.058, 0.058, 0.05, 32]} /><meshStandardMaterial color={METAL} roughness={0.35} metalness={0.5} /></mesh>
        <mesh position={[0, 0.0135, 0]} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[0.048, 32]} /><meshBasicMaterial map={tex} toneMapped={false} /></mesh>
        <group ref={lens} position={[0, 0.02, 0]} />
      </group>
      {selected && (
        <mesh><ringGeometry args={[0.1, 0.12, 24]} /><meshBasicMaterial color="#ffffff" side={THREE.DoubleSide} transparent opacity={0.7} /></mesh>
      )}
      <ThrownGlow lens={lens} colors={colors} intensity={l.intensity} />
    </group>
  );
}
