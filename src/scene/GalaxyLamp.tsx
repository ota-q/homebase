import { useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { createPortal, useFrame, useThree } from '@react-three/fiber';
import type { Lamp } from '../db/schema';
import { GALAXY_SPREAD, GALAXY_STAND, GALAXY_TILT, galaxyColors } from '../lib/lamps';
import { landOnRoom } from './ProjectedPicture';
import { usePlan } from '../store/usePlan';
import { inRoom, levelAt } from '../lib/planEdit';

/** The room over a point on a ceiling: how far it reaches each way along u and along v (unit, horizontal) from it. */
function roomSpan(at: THREE.Vector3, u: THREE.Vector3, v: THREE.Vector3): { u: [number, number]; v: [number, number] } | undefined {
  const plan = usePlan.getState().plan;
  if (!plan) return undefined;
  const room = plan.levels[levelAt(plan, at.y - 0.3)]?.rooms.find((r) => inRoom(r, [at.x, at.z]));
  if (!room) return undefined;
  const us = room.outline.map(([x, z]) => (x - at.x) * u.x + (z - at.z) * u.z), vs = room.outline.map(([x, z]) => (x - at.x) * v.x + (z - at.z) * v.z);
  return { u: [Math.min(...us), Math.max(...us)], v: [Math.min(...vs), Math.max(...vs)] };
}
import { torusGeometry } from './partGeometry';

const BODY = '#2e3239';
const UP = new THREE.Vector3(0, 1, 0);
/** Where the body turns on its stand, below the light, m. */
const PIVOT = -0.035;
const noHit = () => null;

/** The nebula: clouds folded over themselves drifting slowly, bright ridges with rainbow edges, stars twinkling. */
const vertex = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`;
const fragment = /* glsl */ `
uniform float uTime, uStars, uBright, uAspect;
uniform vec3 uA, uB, uC;
varying vec2 vUv;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}
float fbm(vec2 p) {
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 5; i++) { v += a * noise(p); p = p * 2.03 + vec2(1.7, 9.2); a *= 0.5; }
  return v;
}
void main() {
  vec2 p = (vUv - 0.5) * vec2(uAspect, 1.0) * 3.2;
  float t = uTime;
  // the clouds, folded over themselves twice so they swirl as they drift
  vec2 q = vec2(fbm(p + vec2(0.0, t * 0.15)), fbm(p + vec2(5.2, 1.3) - t * 0.12));
  vec2 r = vec2(fbm(p + 3.0 * q + vec2(1.7, 9.2) + t * 0.1), fbm(p + 3.0 * q + vec2(8.3, 2.8) - t * 0.08));
  float n = fbm(p + 3.5 * r);
  // bright wavy ridges, like light through rippling water
  float ridge = pow(1.0 - abs(2.0 * fbm(p * 1.7 + 2.0 * r - t * 0.05) - 1.0), 7.0);
  vec3 col = mix(uC, uB, smoothstep(0.3, 0.65, n));
  col = mix(col, uA, smoothstep(0.58, 0.9, n + ridge * 0.35));
  vec3 rainbow = 0.5 + 0.5 * cos(6.2831 * (n * 2.0 + vec3(0.0, 0.33, 0.67)));
  col += rainbow * ridge * 0.3;
  float lum = smoothstep(0.25, 0.8, n) * 0.7 + ridge * 0.6 + 0.06;
  // stars: one in some of the cells of a fine grid, each twinkling in its own time
  vec2 g = p * 10.0, id = floor(g), f = fract(g) - 0.5;
  float h = hash(id);
  vec2 off = vec2(hash(id + 3.1), hash(id + 7.7)) - 0.5;
  float star = step(0.84, h) * smoothstep(0.08, 0.0, length(f - off * 0.6)) * (0.5 + 0.5 * sin(t * 2.5 + h * 40.0)) * uStars;
  // a soft round edge, fading out
  float d = length((vUv - 0.5) * 2.0);
  float edge = pow(smoothstep(1.0, 0.25, d), 1.5);
  gl_FragColor = vec4((col * lum + vec3(star) * 1.4) * edge * uBright, 1.0);
  #include <colorspace_fragment>
}
`;

interface Landing { c: THREE.Vector3; q: THREE.Quaternion; w: number; h: number; n: THREE.Vector3 }

/**
 * The nebula a galaxy projector throws: along `lens`'s +y onto the first surface it meets (the ceiling, mostly),
 * wide, drifting and twinkling, adding its light to what's there. Its colours light the room faintly, shifting as
 * the clouds drift. Drawn in the room, where it lands.
 */
function Nebula({ lens, l }: { lens: React.RefObject<THREE.Object3D | null>; l: Lamp }) {
  const scene = useThree((t) => t.scene);
  const colors = galaxyColors(l);
  const [land, setLand] = useState<Landing | null>(null);
  const tick = useRef(0), light = useRef<THREE.PointLight>(null);
  const mat = useMemo(() => new THREE.ShaderMaterial({
    vertexShader: vertex, fragmentShader: fragment, transparent: true, depthWrite: false, toneMapped: false,
    blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    uniforms: { uTime: { value: Math.random() * 100 }, uStars: { value: 1 }, uBright: { value: 1 }, uAspect: { value: 1 }, uA: { value: new THREE.Color() }, uB: { value: new THREE.Color() }, uC: { value: new THREE.Color() } },
  }), []);
  const cols = useMemo(() => colors.map((c) => new THREE.Color(c)), [colors.join()]);
  mat.uniforms.uA.value.copy(cols[0]); mat.uniforms.uB.value.copy(cols[1]); mat.uniforms.uC.value.copy(cols[2]);
  mat.uniforms.uStars.value = l.stars === false ? 0 : 1;
  mat.uniforms.uBright.value = Math.min(1.2, 0.2 + l.intensity * 0.09);
  const shade = useMemo(() => new THREE.Color(), []);

  useFrame((_, dt) => {
    const flow = l.flow ?? 0.5;
    mat.uniforms.uTime.value += Math.min(dt, 0.1) * (0.08 + flow * 0.9);
    // the room's light drifts between the nebula's colours
    if (light.current) {
      const k = 0.5 + 0.5 * Math.sin(mat.uniforms.uTime.value * 0.7);
      light.current.color.copy(shade.copy(cols[1]).lerp(cols[2], k * 0.6).lerp(cols[0], 0.15));
    }
    if (!lens.current || tick.current++ % 20) return;
    const m = lens.current.matrixWorld, from = new THREE.Vector3().setFromMatrixPosition(m);
    const d = new THREE.Vector3(0, 1, 0).transformDirection(m);
    const hit = landOnRoom(scene, from, d, { near: 0.05 });
    if (!hit) { if (land) setLand(null); return; }
    const slant = Math.max(0.45, Math.abs(hit.n.dot(d))), along = d.clone().addScaledVector(hit.n, -hit.n.dot(d));
    const u = along.lengthSq() > 1e-6 ? along.normalize() : (Math.abs(hit.n.y) < 0.9 ? UP.clone() : new THREE.Vector3(1, 0, 0)).cross(hit.n).normalize();
    const v = hit.n.clone().cross(u).normalize();
    const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(u, v, hit.n));
    // as wide as the throw makes it; on a ceiling, no wider than the room it lands in and slid back inside it, so
    // it doesn't run on through the walls
    let size = Math.max(0.8, hit.distance * GALAXY_SPREAD), w = size / slant;
    const c = hit.point.clone().addScaledVector(hit.n, 0.006);
    const box = Math.abs(hit.n.y) > 0.9 ? roomSpan(hit.point, u, v) : undefined;
    if (box) {
      w = Math.min(w, box.u[1] - box.u[0] + 0.1); size = Math.min(size, box.v[1] - box.v[0] + 0.1);
      const inside = (half: number, [lo, hi]: [number, number]) => Math.min(Math.max(0, lo + half - 0.05), Math.max(lo + half - 0.05, hi - half + 0.05));
      c.addScaledVector(u, inside(w / 2, box.u)).addScaledVector(v, inside(size / 2, box.v));
    }
    if (land && land.c.distanceTo(c) < 0.002 && Math.abs(land.h - size) < 0.002 && Math.abs(land.w - w) < 0.002 && land.q.angleTo(q) < 0.002) return;
    setLand({ c, q, w, h: size, n: hit.n.clone() });
  });

  if (!land) return null;
  mat.uniforms.uAspect.value = land.w / land.h;
  return createPortal(
    <group>
      <mesh position={land.c} quaternion={land.q} material={mat} raycast={noHit} renderOrder={2}>
        <planeGeometry args={[land.w, land.h]} />
      </mesh>
      <pointLight ref={light} position={land.c.clone().addScaledVector(land.n, 0.6)} intensity={l.intensity * 0.3} distance={4.5} decay={2} />
    </group>,
    scene,
  );
}

/**
 * A galaxy projector: a dark capsule turning in a U-shaped stand on a round base, tipped up, a glowing lens in its
 * top beside a speaker grille, throwing a drifting nebula and stars onto the ceiling over it.
 */
export function GalaxyLamp({ l, selected }: { l: Lamp; selected: boolean }) {
  const lens = useRef<THREE.Group>(null);
  const h = l.position[1] - (l.mount ?? l.position[1] - GALAXY_STAND);
  const tilt = ((l.tilt ?? GALAXY_TILT) * Math.PI) / 180;
  const colors = galaxyColors(l);
  // the stand's U: half a ring round the body, open at the top
  const yoke = useMemo(() => torusGeometry(0.071, 0.0065, Math.PI), []);
  const body = <meshStandardMaterial color={BODY} roughness={0.5} metalness={0} />;
  return (
    <group position={l.position} rotation={[0, l.yaw ?? 0, 0]}>
      {/* a round weighted base, a short neck, and the U the body turns in */}
      <mesh position={[0, -h + 0.006, 0]} castShadow><cylinderGeometry args={[0.07, 0.074, 0.012, 32]} />{body}</mesh>
      <mesh position={[0, (-h + 0.012 + PIVOT - 0.071) / 2, 0]}><cylinderGeometry args={[0.008, 0.01, Math.max(0.002, PIVOT - 0.071 + h - 0.012), 10]} />{body}</mesh>
      <mesh geometry={yoke} position={[0, PIVOT, 0]} rotation={[0, 0, Math.PI]} castShadow dispose={null}>{body}</mesh>
      {[-1, 1].map((s) => <mesh key={s} position={[s * 0.066, PIVOT, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.013, 0.013, 0.008, 18]} />{body}</mesh>)}
      {/* the body, tipped about its pivot towards its front */}
      <group position={[0, PIVOT, 0]} rotation={[tilt, 0, 0]}>
        <mesh castShadow><cylinderGeometry args={[0.06, 0.058, 0.13, 40]} />{body}</mesh>
        <mesh position={[0, 0.065, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.054, 0.006, 10, 40]} />{body}</mesh>
        <mesh position={[0, 0.0655, 0]} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[0.054, 40]} /><meshStandardMaterial color="#25292f" roughness={0.35} metalness={0.2} /></mesh>
        {/* the lens, glowing, and the speaker grille behind it */}
        <mesh position={[0, 0.0665, 0.018]} rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[0.019, 0.025, 32]} /><meshStandardMaterial color="#9aa0a8" roughness={0.3} metalness={0.7} /></mesh>
        <mesh position={[0, 0.067, 0.018]} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[0.019, 32]} /><meshBasicMaterial color={new THREE.Color(colors[0]).lerp(new THREE.Color('#ffffff'), 0.5)} toneMapped={false} /></mesh>
        <mesh position={[0, 0.0665, -0.026]} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[0.014, 28]} /><meshStandardMaterial color="#0d1a2c" roughness={0.8} /></mesh>
        <group ref={lens} position={[0, 0.07, 0.018]} />
      </group>
      {selected && <mesh position={[0, -h + 0.002, 0]} rotation={[-Math.PI / 2, 0, 0]} raycast={noHit}><ringGeometry args={[0.1, 0.12, 32]} /><meshBasicMaterial color="#ffffff" side={THREE.DoubleSide} transparent opacity={0.7} /></mesh>}
      <Nebula lens={lens} l={l} />
    </group>
  );
}
