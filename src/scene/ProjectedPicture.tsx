import { useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { createPortal, useFrame, useThree } from '@react-three/fiber';
import { projectorBeam, THROW, type Furniture } from '../lib/furniture';
import { useScreen } from './screenMedia';

/** Where the picture lands: its centre, the way it faces (back at the projector), its right and up, and size. */
interface Landing { c: THREE.Vector3; n: THREE.Vector3; right: THREE.Vector3; up: THREE.Vector3; w: number; h: number; from: THREE.Vector3 }

const ray = new THREE.Raycaster();
const UP = new THREE.Vector3(0, 1, 0);

/** The room's own surfaces (walls, floors, ceilings): what a beam can land on; with `furniture`, the pieces too. */
function surfaces(scene: THREE.Object3D, furniture = false) {
  const out: THREE.Object3D[] = [];
  scene.traverse((o) => { if (o.userData.clean || (furniture && o.userData.furnitureId)) out.push(o); });
  return out;
}

/**
 * Where a beam from `from` along `dir` (world) first lands on the room, or with `furniture` on a piece too (past
 * `near`, 15 cm unless given): the point, the surface's
 * normal turned back towards the beam, and how far it went. Undefined when it lands on nothing within 20 m.
 */
export function landOnRoom(scene: THREE.Object3D, from: THREE.Vector3, dir: THREE.Vector3, opts: { furniture?: boolean; near?: number } = {}): { point: THREE.Vector3; n: THREE.Vector3; distance: number } | undefined {
  ray.set(from, dir);
  ray.far = 20;
  const near = opts.near ?? 0.15;
  const hit = ray.intersectObjects(surfaces(scene, opts.furniture), true).find((h) => h.distance > near && h.face && (h.object as THREE.Mesh).isMesh);
  if (!hit) return undefined;
  const n = hit.face!.normal.clone().transformDirection(hit.object.matrixWorld);
  if (n.dot(dir) > 0) n.negate();
  return { point: hit.point, n, distance: hit.distance };
}

/**
 * A projector's picture, thrown along its beam onto the first wall (or ceiling, or floor) in front of it: as wide
 * as the throw allows for that distance, upright, showing what a screen would (a GIF plays), with a faint cone of
 * light from the lens. Mounted inside the piece; the picture itself is drawn in the room, where it lands.
 */
export function ProjectedPicture({ f }: { f: Furniture }) {
  const scene = useThree((t) => t.scene);
  const lens = useRef<THREE.Group>(null);
  const tex = useScreen(f.media, true);
  const [land, setLand] = useState<Landing | null>(null);
  const beam = useMemo(() => projectorBeam(f), [f]);
  const tick = useRef(0);
  const aspect = (() => {
    const img = tex?.image as { width?: number; height?: number; videoWidth?: number } | undefined;
    // a picture keeps its own shape; the plain screen is 16:9
    return f.media && img?.width && img?.height ? img.width / img.height : 16 / 9;
  })();

  // look for the wall now and then (the room or the projector may have moved), not every frame
  useFrame(() => {
    if (!lens.current || tick.current++ % 20) return;
    const m = lens.current.matrixWorld;
    const from = new THREE.Vector3().setFromMatrixPosition(m);
    const dir = new THREE.Vector3(...beam.dir).transformDirection(m);
    const hit = landOnRoom(scene, from, dir);
    if (!hit) { if (land) setLand(null); return; }
    const n = hit.n;
    // upright on a wall; on a ceiling or floor, the top of the picture is the far side
    const upHint = Math.abs(n.y) < 0.9 ? UP : dir.clone().setY(0).normalize();
    const right = upHint.clone().cross(n).normalize(), up = n.clone().cross(right).normalize();
    const w = hit.distance * THROW, h = w / aspect;
    const c = hit.point.clone().addScaledVector(n, 0.004);
    if (land && land.c.distanceTo(c) < 0.002 && Math.abs(land.w - w) < 0.002 && Math.abs(land.h - h) < 0.002) return;
    setLand({ c, n, right, up, w, h, from });
  });

  const view = useMemo(() => {
    if (!land) return null;
    const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(land.right, land.up, land.n));
    // the cone of light: from the lens to the picture's four corners
    const corner = (sx: number, sy: number) => land.c.clone().addScaledVector(land.right, (sx * land.w) / 2).addScaledVector(land.up, (sy * land.h) / 2);
    const k = [corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1)];
    const pos = [land.from, ...k].flatMap((v) => [v.x, v.y, v.z]);
    const cone = new THREE.BufferGeometry();
    cone.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    cone.setIndex([0, 1, 2, 0, 2, 3, 0, 3, 4, 0, 4, 1]);
    return { q, cone };
  }, [land]);

  return (
    <>
      <group ref={lens} position={beam.from} />
      {land && view && createPortal(
        <group>
          <mesh position={land.c} quaternion={view.q} raycast={() => null} renderOrder={2}>
            <planeGeometry args={[land.w, land.h]} />
            <meshBasicMaterial key={tex?.uuid} map={tex} color="#f2efe8" toneMapped={false} polygonOffset polygonOffsetFactor={-2} polygonOffsetUnits={-2} />
          </mesh>
          <mesh geometry={view.cone} raycast={() => null} renderOrder={3}>
            <meshBasicMaterial color="#fff6e0" transparent opacity={0.045} blending={THREE.AdditiveBlending} depthWrite={false} side={THREE.DoubleSide} toneMapped={false} />
          </mesh>
          {/* the picture's light falls back into the room a little */}
          <pointLight position={land.c.clone().addScaledVector(land.n, 0.6)} intensity={0.5} distance={4} decay={2} color="#e8ecff" />
        </group>,
        scene,
      )}
    </>
  );
}
