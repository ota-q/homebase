import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { createPortal, useFrame, useThree } from '@react-three/fiber';
import type { Lamp } from '../db/schema';
import { GALAXY_SPREAD, GALAXY_STAND, GALAXY_TILT, galaxyColors } from '../lib/lamps';
import { landOnRoom } from './ProjectedPicture';
import { usePlan } from '../store/usePlan';
import { beamRays, drapeGeometry, type Hit } from './drape';

import { torusGeometry } from './partGeometry';

const BODY = '#2e3239';
/** Where the body turns on its stand, below the light, m. */
const PIVOT = -0.035;
const noHit = () => null;

/** The nebula: clouds folded over themselves drifting slowly, bright ridges with rainbow edges, stars twinkling. */
const vertex = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_vertex>
varying vec2 vUv;
void main() {
  vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  #include <logdepthbuf_vertex>
}
`;
const fragment = /* glsl */ `
uniform float uTime, uStars, uBright, uAspect;
uniform vec3 uA, uB, uC;
varying vec2 vUv;
// the view draws with a logarithmic depth buffer: so must this, or it's hidden behind (or shows through) walls
#include <logdepthbuf_pars_fragment>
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
  #include <logdepthbuf_fragment>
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
  float edge = pow(smoothstep(1.0, 0.55, d), 1.3);
  gl_FragColor = vec4((col * lum + vec3(star) * 1.4) * edge * uBright, 1.0);
  #include <colorspace_fragment>
}
`;

/** Rays across the beam each way: the nebula is laid over whatever they land on. */
const GRID = 28;

/**
 * The nebula a galaxy projector throws: its whole beam laid over whatever it lands on, the ceiling and the walls
 * round it alike, so tipped towards a corner it runs on over all of them, wide, drifting and twinkling, adding its
 * light to what's there. Its colours light the room faintly, shifting as the clouds drift. Drawn in the room.
 */
function Nebula({ lens, l }: { lens: React.RefObject<THREE.Object3D | null>; l: Lamp }) {
  const scene = useThree((t) => t.scene);
  const plan = usePlan((s) => s.plan);
  const colors = galaxyColors(l);
  const [land, setLand] = useState<{ geo: THREE.BufferGeometry; c: THREE.Vector3 } | null>(null);
  const tick = useRef(0), light = useRef<THREE.PointLight>(null), seen = useRef<{ m: THREE.Matrix4; plan: unknown } | null>(null);
  const mat = useMemo(() => new THREE.ShaderMaterial({
    vertexShader: vertex, fragmentShader: fragment, transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    uniforms: { uTime: { value: Math.random() * 100 }, uStars: { value: 1 }, uBright: { value: 1 }, uAspect: { value: 1 }, uA: { value: new THREE.Color() }, uB: { value: new THREE.Color() }, uC: { value: new THREE.Color() } },
  }), []);
  const cols = useMemo(() => colors.map((c) => new THREE.Color(c)), [colors.join()]);
  mat.uniforms.uA.value.copy(cols[0]); mat.uniforms.uB.value.copy(cols[1]); mat.uniforms.uC.value.copy(cols[2]);
  mat.uniforms.uStars.value = l.stars === false ? 0 : 1;
  mat.uniforms.uBright.value = Math.min(1.2, 0.2 + l.intensity * 0.09);
  const shade = useMemo(() => new THREE.Color(), []);
  useEffect(() => () => land?.geo.dispose(), [land]);

  useFrame((_, dt) => {
    const flow = l.flow ?? 0.5;
    mat.uniforms.uTime.value += Math.min(dt, 0.1) * (0.08 + flow * 0.9);
    // the room's light drifts between the nebula's colours
    if (light.current) {
      const k = 0.5 + 0.5 * Math.sin(mat.uniforms.uTime.value * 0.7);
      light.current.color.copy(shade.copy(cols[1]).lerp(cols[2], k * 0.6).lerp(cols[0], 0.15));
    }
    if (!lens.current || tick.current++ % 20) return;
    // cast the beam again only when the projector (or the room) has moved
    const m = lens.current.matrixWorld;
    if (seen.current && seen.current.plan === plan && seen.current.m.equals(m)) return;
    seen.current = { m: m.clone(), plan };
    const from = new THREE.Vector3().setFromMatrixPosition(m), d = new THREE.Vector3(0, 1, 0).transformDirection(m).normalize();
    const hits: (Hit | undefined)[] = beamRays(d, GALAXY_SPREAD / 2, GRID).map((r) => landOnRoom(scene, from, r, { near: 0.05 }));
    // nothing there yet (the room is still being built): look again next time
    if (!hits.some(Boolean)) { seen.current = null; setLand(null); return; }
    const g = drapeGeometry(hits, GRID), geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(g.position, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(g.uv, 2));
    geo.setIndex(g.index);
    geo.computeBoundingSphere(); geo.computeBoundingBox();
    const mid = hits[(GRID / 2) * (GRID + 1) + GRID / 2] ?? hits.find(Boolean)!;
    setLand({ geo, c: mid.point.clone().addScaledVector(mid.n, 0.6) });
  });

  if (!land) return null;
  return createPortal(
    <group>
      <mesh geometry={land.geo} material={mat} raycast={noHit} renderOrder={2} frustumCulled={false} />
      <pointLight ref={light} position={land.c} intensity={l.intensity * 0.3} distance={4.5} decay={2} />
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
