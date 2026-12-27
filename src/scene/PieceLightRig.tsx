import { useMemo } from 'react';
import * as THREE from 'three';
import { kelvinToRGB } from '../lib/kelvin';
import { ikeaPose, lampHeads, lightRig, pieceLight, posed, snapRig, type Pose, type Emitter, type Surface } from '../lib/pieceLight';
import { useIkeaModel, type IkeaModel } from './ikeaModel';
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
      <spotLight position={e.at} target={target} intensity={POWER * 2.2 * e.share} color={e.color ?? WARM} angle={Math.min(angle, 1.45)} penumbra={0.55} decay={2} distance={0}
        castShadow={false} userData={{ wantsShadow: shadow }} shadow-mapSize={[512, 512]} shadow-bias={-0.002} shadow-normalBias={0.03} />
      {shown && (
        <mesh geometry={cone} position={e.at} quaternion={q} raycast={noHit} renderOrder={2}>
          <meshBasicMaterial color={WARM} transparent opacity={0.07} side={THREE.DoubleSide} depthWrite={false} blending={THREE.AdditiveBlending} />
        </mesh>
      )}
    </>
  );
}

const surfaces = new WeakMap<IkeaModel, Surface>();
/** An IKEA model's surface, as its triangles' centres (in its own frame, floor at y = 0) and areas: worked out once per model. */
export function modelSurface(m: IkeaModel): Surface {
  const hit = surfaces.get(m);
  if (hit) return hit;
  m.root.updateMatrixWorld(true);
  const cs: number[] = [], as: number[] = [];
  const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3();
  m.root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const pos = mesh.geometry.getAttribute('position'), idx = mesh.geometry.getIndex(), mw = mesh.matrixWorld;
    if (!pos) return;
    const tris = idx ? idx.count / 3 : pos.count / 3;
    for (let t = 0; t < tris; t++) {
      const [i, j, k] = idx ? [idx.getX(t * 3), idx.getX(t * 3 + 1), idx.getX(t * 3 + 2)] : [t * 3, t * 3 + 1, t * 3 + 2];
      A.fromBufferAttribute(pos, i).applyMatrix4(mw); B.fromBufferAttribute(pos, j).applyMatrix4(mw); C.fromBufferAttribute(pos, k).applyMatrix4(mw);
      cs.push((A.x + B.x + C.x) / 3, (A.y + B.y + C.y) / 3, (A.z + B.z + C.z) / 3);
      as.push(B.clone().sub(A).cross(C.clone().sub(A)).length() / 2);
    }
  });
  const s = { c: new Float32Array(cs), a: new Float32Array(as) };
  surfaces.set(m, s);
  return s;
}

/** The surface stretched to the piece's size, as the model is drawn, turned to stand as it should. */
function fitted(m: IkeaModel, size: [number, number, number], pose: Pose): Surface {
  const s = modelSurface(m), c = new Float32Array(s.c.length);
  for (let i = 0; i < c.length; i += 3) c.set(posed([s.c[i], s.c[i + 1], s.c[i + 2]], m.size, size, pose), i);
  return { c, a: s.a };
}

/** The middle of a model's parts with these material names, where the piece is drawn (undefined if it has none). */
export function partsCentre(m: IkeaModel, names: string[], size: [number, number, number], pose: Pose): [number, number, number] | undefined {
  m.root.updateMatrixWorld(true);
  const want = new Set(names), box = new THREE.Box3(), part = new THREE.Box3();
  m.root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    if (!mats.some((x) => want.has(x.name))) return;
    mesh.geometry.computeBoundingBox();
    box.union(part.copy(mesh.geometry.boundingBox!).applyMatrix4(mesh.matrixWorld));
  });
  if (box.isEmpty()) return undefined;
  const c = box.getCenter(new THREE.Vector3());
  return posed([c.x, c.y, c.z], m.size, size, pose);
}

/** The names of a model's materials, each once, in the order they're met: its parts, to pick which glow. */
export function modelMaterials(m: IkeaModel): string[] {
  const out: string[] = [];
  m.root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (mesh.isMesh) for (const x of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) if (x.name && !out.includes(x.name)) out.push(x.name);
  });
  return out;
}

/** The parts of a model that look like they give light: glowing ones, or named as a bulb, LED, lamp, light or glow. */
export function lightParts(m: IkeaModel): string[] {
  const out: string[] = [];
  m.root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    for (const x of (Array.isArray(mesh.material) ? mesh.material : [mesh.material]) as THREE.MeshStandardMaterial[]) {
      const lit = (x.emissive && x.emissive.getHex() !== 0) || /\b(bulb|led|leds|lamp|light|glow|neon|filament|diffuser)\b/i.test(x.name.replace(/[_-]/g, ' '));
      if (x.name && lit && !out.includes(x.name)) out.push(x.name);
    }
  });
  return out;
}

const backs = new WeakMap<IkeaModel, boolean>();
/**
 * Whether a model lies on its back: flatter than it is deep, with a good share of it on its underside (the plate that
 * goes on the wall), not a sconce that reaches out from a plate at its back.
 */
export function onBack(m: IkeaModel): boolean {
  let v = backs.get(m);
  if (v === undefined) {
    const s = modelSurface(m);
    let low = 0, all = 0;
    for (let i = 0; i < s.a.length; i++) { all += s.a[i]; if (s.c[i * 3 + 1] < m.size[1] * 0.12) low += s.a[i]; }
    v = m.size[1] < m.size[2] * 0.6 && low > all * 0.05;
    backs.set(m, v);
  }
  return v;
}

/**
 * The light a lamp placed as furniture gives while it's on: spotlights for its beams (each drawn as a faint cone
 * while the lamp is picked), a point light for light all round, and (on the plain lamps) a small bright bulb at each source.
 */
export function PieceLightRig({ f, selected }: { f: Furniture; selected?: boolean }) {
  const kind = pieceLight(f);
  const m = useIkeaModel(f.ikea);
  // an IKEA lamp's lights go where its model has its shade or head, once the model is in
  const rig = useMemo(() => {
    if (!kind || !f.screenOn) return [];
    let r = lightRig(kind, f.size, lampHeads(kind, f));
    const pose = m ? ikeaPose(f, onBack(m)) : undefined;
    // parts picked to glow: the light comes from them (its sources moved together so their middle is theirs)
    const from = m && f.glowParts?.length ? partsCentre(m, f.glowParts, f.size, pose) : undefined;
    if (from && r.length) {
      const c = r.reduce((a, e) => [a[0] + e.at[0] / r.length, a[1] + e.at[1] / r.length, a[2] + e.at[2] / r.length], [0, 0, 0]);
      r = r.map((e) => ({ ...e, at: [e.at[0] + from[0] - c[0], e.at[1] + from[1] - c[1], e.at[2] + from[2] - c[2]] as [number, number, number] }));
    } else if (m) r = snapRig(kind, r, f.size, fitted(m, f.size, pose));
    return f.lightColor ? r.map((e) => ({ ...e, color: f.lightColor })) : r;
  }, [kind, f.size, f.name, f.screenOn, m, f.glowParts, f.lightColor]);
  if (!kind || !f.screenOn) return null;
  return (
    <group>
      {rig.map((e, i) => (
        <group key={i}>
          {e.dir
            ? <Beam e={e} shadow={i === 0} shown={!!selected} />
            : <pointLight position={e.at} intensity={POWER * e.share} color={e.color ?? WARM} decay={2} castShadow={false} userData={{ wantsShadow: i === 0 && kind !== 'night' && kind !== 'deck' && kind !== 'neon' }} shadow-mapSize={[512, 512]} shadow-bias={-0.003} shadow-normalBias={0.03} />}
          {/* a small bright bulb at each source: IKEA's models have their own bulbs and shades, glowing */}
          {kind !== 'strip' && kind !== 'builtin' && kind !== 'night' && !f.ikea && (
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
