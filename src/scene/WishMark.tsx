import { useFrame } from '@react-three/fiber';
import { useMemo, useRef, useState, type RefObject } from 'react';
import { MeshSurfaceSampler } from 'three/examples/jsm/math/MeshSurfaceSampler.js';
import * as THREE from 'three';

/** How much of a wishlist piece shows: enough to judge it in the room, faint enough to read as not bought yet. */
export const WISH_OPACITY = 0.5;
/** The yellow a wishlist piece is tinted. */
export const WISH_TINT = '#ffd23f';
const GOLD = '#ffd45e';
const noHit = () => null;

let sparkleTex: THREE.Texture | null = null;
/** A four-pointed twinkle, white at its heart. */
function sparkle(): THREE.Texture {
  if (sparkleTex) return sparkleTex;
  const S = 64, cv = document.createElement('canvas');
  cv.width = cv.height = S;
  const g = cv.getContext('2d')!;
  const glow = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  glow.addColorStop(0, 'rgba(255,255,255,1)'); glow.addColorStop(0.18, 'rgba(255,236,170,0.85)'); glow.addColorStop(0.5, 'rgba(255,210,90,0.15)'); glow.addColorStop(1, 'rgba(255,210,90,0)');
  g.fillStyle = glow; g.fillRect(0, 0, S, S);
  // its four points: thin spindles, widest at the middle
  g.fillStyle = 'rgba(255,248,220,0.95)';
  const c = S / 2, L = S * 0.46, w = 3.2;
  g.beginPath();
  g.moveTo(c, c - L); g.quadraticCurveTo(c + w, c, c, c + L); g.quadraticCurveTo(c - w, c, c, c - L);
  g.moveTo(c - L, c); g.quadraticCurveTo(c, c + w, c + L, c); g.quadraticCurveTo(c, c - w, c - L, c);
  g.fill();
  sparkleTex = new THREE.CanvasTexture(cv);
  sparkleTex.colorSpace = THREE.SRGBColorSpace;
  return sparkleTex;
}

let starGeo: THREE.BufferGeometry | null = null;
/** A puffy five-pointed star: extruded with a deep round bevel, like a stuffed one. */
function star(): THREE.BufferGeometry {
  if (starGeo) return starGeo;
  const sh = new THREE.Shape(), R = 0.034, r = 0.016;
  for (let i = 0; i < 10; i++) {
    const a = Math.PI / 2 + (i * Math.PI) / 5, k = i % 2 ? r : R;
    if (i === 0) sh.moveTo(Math.cos(a) * k, Math.sin(a) * k); else sh.lineTo(Math.cos(a) * k, Math.sin(a) * k);
  }
  sh.closePath();
  starGeo = new THREE.ExtrudeGeometry(sh, { depth: 0.006, bevelEnabled: true, bevelThickness: 0.011, bevelSize: 0.008, bevelSegments: 8, curveSegments: 4 });
  starGeo.center();
  starGeo.computeVertexNormals();
  return starGeo;
}

type Spark = { at: [number, number, number]; phase: number; size: number };

/** A few dozen points scattered over the piece's own surfaces, in `frame`'s space (bigger parts get more). */
function surfacePoints(root: THREE.Object3D, frame: THREE.Object3D, n: number): Spark[] {
  const meshes: { m: THREE.Mesh; w: number }[] = [];
  const box = new THREE.Box3(), size = new THREE.Vector3();
  const visit = (o: THREE.Object3D) => {
    if (o.userData.noGhost || !o.visible) return;
    const m = o as THREE.Mesh;
    if (m.isMesh && !(m as THREE.InstancedMesh).isInstancedMesh && m.geometry?.attributes.position && !(o as THREE.Sprite).isSprite) {
      box.setFromObject(m).getSize(size);
      const w = size.x * size.y + size.y * size.z + size.x * size.z;
      if (w > 0 && m.geometry.attributes.position.count >= 3) meshes.push({ m, w });
    }
    o.children.forEach(visit);
  };
  visit(root);
  if (!meshes.length) return [];
  let seed = 11;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const total = meshes.reduce((t, x) => t + x.w, 0), out: Spark[] = [], p = new THREE.Vector3();
  root.updateWorldMatrix(true, true);
  const into = new THREE.Matrix4().copy(frame.matrixWorld).invert();
  for (const { m, w } of meshes) {
    const k = Math.max(w === Math.max(...meshes.map((x) => x.w)) ? 1 : 0, Math.round((n * w) / total));
    if (!k) continue;
    let sampler: MeshSurfaceSampler;
    try { sampler = new MeshSurfaceSampler(m); (sampler as unknown as { randomFunction: () => number }).randomFunction = rnd; sampler.build(); } catch { continue; }
    for (let i = 0; i < k; i++) {
      sampler.sample(p);
      p.applyMatrix4(m.matrixWorld).applyMatrix4(into);
      out.push({ at: [p.x, p.y, p.z], phase: rnd() * Math.PI * 2, size: 0.6 + rnd() * 0.7 });
    }
  }
  return out;
}

/**
 * Marks a piece on the wishlist (not bought yet): sparkles twinkling on the piece itself, and a small puffy star
 * floating over the middle of it, slowly turning. `min` and `max` are its box, in its own frame; `target` is the
 * piece, whose surfaces the sparkles are scattered over (its parts can load late, so they're looked for again).
 */
export function WishMark({ min, max, target }: { min: number[]; max: number[]; target: RefObject<THREE.Object3D | null> }) {
  const span = Math.max(max[0] - min[0], max[2] - min[2], max[1] - min[1]);
  const [pts, setPts] = useState<Spark[]>([]);
  const frame = useRef<THREE.Group>(null);
  const spark = useMemo(() => new THREE.SpriteMaterial({ map: sparkle(), color: '#fff6dc', transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, toneMapped: false }), []);
  const sprites = useRef<(THREE.Sprite | null)[]>([]);
  const starRef = useRef<THREE.Group>(null);
  const seen = useRef({ meshes: -1, tries: 0 });
  const base = Math.min(0.08, Math.max(0.04, span * 0.06));
  useFrame((st, dt) => {
    const t = st.clock.elapsedTime;
    // (re)scatter the sparkles while the piece's parts are still arriving, then leave them be
    const s0 = seen.current;
    if (target.current && frame.current && s0.tries < 40 && Math.round(t * 60) % 20 === 0) {
      let meshes = 0;
      target.current.traverse((o) => { if ((o as THREE.Mesh).isMesh) meshes++; });
      if (meshes !== s0.meshes) { s0.meshes = meshes; setPts(surfacePoints(target.current, frame.current, Math.round(Math.min(70, Math.max(18, span * 40))))); }
      s0.tries++;
    }
    pts.forEach((p, i) => {
      const s = sprites.current[i];
      if (!s) return;
      // each one flares and fades on its own beat
      const k = Math.max(0, Math.sin(t * 2.2 + p.phase)) ** 4;
      s.scale.setScalar(base * p.size * (0.15 + 1.1 * k));
    });
    if (starRef.current) {
      starRef.current.rotation.y += dt * 0.9;
      starRef.current.position.y = max[1] + 0.09 + Math.sin(t * 1.4) * 0.01; // and bobs a little
    }
  });
  const star3 = Math.min(2, Math.max(1.3, span * 1.5));
  return (
    <group ref={frame} userData={{ noGhost: true }}>
      {pts.map((p, i) => <sprite key={i} ref={(s) => { sprites.current[i] = s; }} position={p.at} material={spark} raycast={noHit} renderOrder={4} />)}
      <group ref={starRef} position={[(min[0] + max[0]) / 2, max[1] + 0.09, (min[2] + max[2]) / 2]} scale={star3}>
        <mesh geometry={star()} raycast={noHit} renderOrder={3}>
          <meshStandardMaterial color={GOLD} emissive="#ffae00" emissiveIntensity={0.55} roughness={0.35} metalness={0.1} />
        </mesh>
      </group>
    </group>
  );
}
