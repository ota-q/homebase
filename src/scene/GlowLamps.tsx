import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import type { CandleStyle, Lamp } from '../db/schema';
import { CANDLE_FLAME, candleStyle } from '../lib/lamps';
import { latheGeometry } from './partGeometry';

const WAX = '#f3ece0', WICK = '#2a2420';

/** A small number from a lamp's id, so each candle flickers and each salt rock is shaped its own way. */
function seedOf(id: string): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  return ((h >>> 0) % 10000) / 10000;
}

/** A candle flame's outline, from its base up: round at the bottom, drawn out to a point (a lathe profile). */
const FLAME: [number, number][] = [[0, 0], [0.55, 0.06], [0.9, 0.2], [1, 0.34], [0.86, 0.52], [0.55, 0.72], [0.22, 0.9], [0, 1]];

/** The wax (and holder) of each style, below its flame, from what it stands on (y 0) up. */
function Body({ style, lit }: { style: CandleStyle; lit: boolean }) {
  const glow = lit ? { emissive: '#ff9a3c', emissiveIntensity: 0.18 } : {};
  if (style === 'tea') {
    return (
      <>
        {/* an aluminium cup with the wax in it */}
        <mesh position={[0, 0.008, 0]} castShadow><cylinderGeometry args={[0.019, 0.019, 0.016, 24, 1, true]} /><meshStandardMaterial color="#c9ccd0" metalness={0.8} roughness={0.35} side={THREE.DoubleSide} /></mesh>
        <mesh position={[0, 0.0005, 0]}><cylinderGeometry args={[0.019, 0.019, 0.001, 24]} /><meshStandardMaterial color="#c9ccd0" metalness={0.8} roughness={0.35} /></mesh>
        <mesh position={[0, 0.007, 0]}><cylinderGeometry args={[0.0182, 0.0182, 0.013, 24]} /><meshStandardMaterial color={WAX} roughness={0.6} {...glow} /></mesh>
      </>
    );
  }
  if (style === 'taper') {
    // a brass holder: a dish, a stem, a cup the taper stands in; the taper narrowing a little to a rounded top
    return (
      <>
        <mesh geometry={latheGeometry([[0, 0], [1, 0], [1, 0.15], [0.3, 0.5], [0.22, 1], [0, 1]], 2, 32)} position={[0, 0.015, 0]} scale={[0.045, 0.03, 0.045]} castShadow>
          <meshStandardMaterial color="#b08a45" metalness={0.85} roughness={0.32} />
        </mesh>
        <mesh position={[0, 0.045, 0]}><cylinderGeometry args={[0.008, 0.012, 0.03, 16]} /><meshStandardMaterial color="#b08a45" metalness={0.85} roughness={0.32} /></mesh>
        <mesh position={[0, 0.066, 0]}><cylinderGeometry args={[0.016, 0.011, 0.016, 20, 1, true]} /><meshStandardMaterial color="#b08a45" metalness={0.85} roughness={0.32} side={THREE.DoubleSide} /></mesh>
        <mesh geometry={latheGeometry([[0, 0], [1, 0], [1, 0.02], [0.86, 0.96], [0.6, 1], [0, 1]], 2, 24)} position={[0, 0.185, 0]} scale={[0.0115, 0.25, 0.0115]} castShadow>
          <meshStandardMaterial color={WAX} roughness={0.55} {...glow} />
        </mesh>
      </>
    );
  }
  // a pillar, its top burnt down into a shallow well round the wick with a soft lip
  return (
    <mesh geometry={latheGeometry([[0, 0], [1, 0], [1, 0.97], [0.98, 1], [0.9, 0.985], [0.5, 0.955], [0, 0.95]], 2, 40)} position={[0, 0.0775, 0]} scale={[0.04, 0.155, 0.04]} castShadow>
      <meshStandardMaterial color={WAX} roughness={0.6} side={THREE.DoubleSide} {...glow} />
    </mesh>
  );
}

/**
 * A candle: a pillar, a taper in a brass holder, or a tea light, its flame flickering and swaying a little and its
 * warm light flickering with it. Put out, the flame and its light are gone and the wick shows dark.
 */
export function CandleLamp({ l, color }: { l: Lamp; color: THREE.Color }) {
  const style = candleStyle(l), flameY = CANDLE_FLAME[style], lit = !l.off;
  const seed = useMemo(() => seedOf(l.id) * 100, [l.id]);
  const flame = useRef<THREE.Group>(null), light = useRef<THREE.PointLight>(null);
  const shape = useMemo(() => latheGeometry(FLAME, 2, 20), []);
  useFrame(({ clock }) => {
    if (!lit) return;
    const t = clock.elapsedTime + seed;
    // a few sines at odd rates read as a candle's restless flicker, with now and then a deeper dip
    const n = 0.55 * Math.sin(t * 7.3) + 0.3 * Math.sin(t * 13.1 + 1.7) + 0.25 * Math.sin(t * 23.7 + 0.4);
    const dip = Math.max(0, Math.sin(t * 0.9) - 0.82) * 2.5;
    const k = 1 + 0.12 * n - 0.25 * dip;
    if (flame.current) {
      flame.current.scale.set(1 - 0.05 * n, k, 1 - 0.05 * n);
      flame.current.rotation.z = 0.06 * Math.sin(t * 2.1) + 0.03 * Math.sin(t * 5.7);
      flame.current.rotation.x = 0.04 * Math.sin(t * 1.7 + 2);
    }
    if (light.current) light.current.intensity = l.intensity * (0.82 + 0.18 * k);
  });
  const below = -flameY; // what it stands on, from the flame
  const fh = style === 'taper' ? 0.032 : 0.028, fr = style === 'tea' ? 0.0055 : 0.0065;
  return (
    <group position={l.position} rotation={[0, l.yaw ?? 0, 0]}>
      <group position={[0, below, 0]}><Body style={style} lit={lit} /></group>
      {/* the wick, its top glowing while it burns */}
      <mesh position={[0, -0.008, 0]}><cylinderGeometry args={[0.0011, 0.0011, 0.024, 6]} /><meshStandardMaterial color={WICK} emissive={lit ? '#ff5a1a' : '#000000'} emissiveIntensity={lit ? 0.6 : 0} /></mesh>
      {lit && (
        <>
          <pointLight ref={light} position={[0, 0.014, 0]} intensity={l.intensity} color={color} decay={2} castShadow={false} userData={{ wantsShadow: l.castShadow }} shadow-bias={-0.003} />
          <group ref={flame}>
            {/* a bright core inside a warm outer flame, a little blue at its root */}
            <mesh geometry={shape} position={[0, fh / 2 - 0.004, 0]} scale={[fr, fh, fr]}>
              <meshBasicMaterial color="#ffb24a" transparent opacity={0.92} toneMapped={false} depthWrite={false} blending={THREE.AdditiveBlending} />
            </mesh>
            <mesh geometry={shape} position={[0, fh * 0.31 - 0.002, 0]} scale={[fr * 0.55, fh * 0.62, fr * 0.55]}>
              <meshBasicMaterial color="#fff3d0" toneMapped={false} depthWrite={false} />
            </mesh>
            <mesh position={[0, -0.002, 0]} scale={[fr * 0.7, fr * 0.5, fr * 0.7]}>
              <sphereGeometry args={[1, 10, 8]} />
              <meshBasicMaterial color="#6f8cff" transparent opacity={0.35} toneMapped={false} depthWrite={false} blending={THREE.AdditiveBlending} />
            </mesh>
          </group>
        </>
      )}
    </group>
  );
}

/** A lump of rock salt: a ball pushed in and out in broad facets, its own shape for each lamp, wider at the bottom. */
function saltRock(seed: number): THREE.BufferGeometry {
  const g = new THREE.IcosahedronGeometry(1, 3), pos = g.getAttribute('position') as THREE.BufferAttribute;
  // a few random directions, each pushing out or in the points that face it: chunky, crystal-like lumps
  let r = seed * 9973 + 1;
  const rnd = () => ((r = (r * 16807) % 2147483647) / 2147483647);
  const bumps = Array.from({ length: 16 }, () => {
    const v = new THREE.Vector3(rnd() * 2 - 1, rnd() * 2 - 1, rnd() * 2 - 1).normalize();
    return { v, a: (rnd() - 0.45) * 0.55, p: 2 + Math.floor(rnd() * 5) };
  });
  const p = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    p.fromBufferAttribute(pos, i).normalize();
    let k = 1;
    for (const b of bumps) k += b.a * Math.max(0, p.dot(b.v)) ** b.p;
    // never caved in too far
    k = Math.max(0.55, k);
    const y = p.y;
    // flat underneath where it sits on the base, a little narrower towards the top
    p.multiplyScalar(k);
    p.x *= 1 - 0.3 * Math.max(0, y);
    p.z *= 1 - 0.3 * Math.max(0, y);
    p.y = Math.max(p.y, -0.82);
    pos.setXYZ(i, p.x, p.y, p.z);
  }
  const flat = g.toNonIndexed();
  flat.computeVertexNormals();
  g.dispose();
  return flat;
}

/** A Himalayan salt lamp: a rough pink-orange rock on a round wooden base, glowing warm from inside when it's on. */
export function SaltLamp({ l, color }: { l: Lamp; color: THREE.Color }) {
  const geo = useMemo(() => saltRock(seedOf(l.id)), [l.id]);
  const on = !l.off, below = -0.13;
  return (
    <group position={l.position} rotation={[0, l.yaw ?? 0, 0]}>
      <mesh position={[0, below + 0.014, 0]} castShadow><cylinderGeometry args={[0.068, 0.072, 0.028, 28]} /><meshStandardMaterial color="#6e4b30" roughness={0.7} /></mesh>
      <mesh geometry={geo} position={[0, below + 0.028 + 0.118 * 0.82, 0]} scale={[0.066, 0.118, 0.06]} castShadow={!on}>
        <meshStandardMaterial color="#ef8f63" roughness={0.7} flatShading emissive={on ? '#ff6526' : '#000000'} emissiveIntensity={on ? 1.1 : 0} />
      </mesh>
      {on && <pointLight position={[0, 0.02, 0]} intensity={l.intensity} color={color} decay={2} castShadow={false} userData={{ wantsShadow: l.castShadow }} shadow-bias={-0.003} shadow-normalBias={0.03} />}
    </group>
  );
}

/** How a puck (drawn facing down) is tipped about x to face down, up, or out of a wall (its front, +z). */
const FACE_TURN = { down: 0, up: Math.PI, wall: -Math.PI / 2 } as const;
/** How long a colour puck takes to fade round every colour, s. */
export const FADE_CYCLE = 24;

/**
 * A colour puck light: a dark base ring fixed to what it's on and a frosted dome standing 3.5 cm out from it, lit
 * from inside, glowing in its colour and lighting what's round it. Fading, it drifts slowly round the whole rainbow,
 * each light from its own place in it.
 */
export function DomeLight({ l, color, facing }: { l: Lamp; color: THREE.Color; facing: 'down' | 'up' | 'wall' }) {
  const seed = useMemo(() => seedOf(l.id), [l.id]);
  const light = useRef<THREE.PointLight>(null), glass = useRef<THREE.MeshStandardMaterial>(null), core = useRef<THREE.MeshBasicMaterial>(null);
  const tmp = useMemo(() => new THREE.Color(), []);
  const paint = (c: THREE.Color) => {
    light.current?.color.copy(c);
    if (glass.current) { glass.current.emissive.copy(c); glass.current.color.set('#ffffff').lerp(c, 0.8); }
    core.current?.color.copy(c);
  };
  useFrame(({ clock }) => {
    if (!l.fade) return;
    paint(tmp.setHSL((clock.elapsedTime / FADE_CYCLE + seed) % 1, 1, 0.55, THREE.SRGBColorSpace));
  });
  const base = '#222326', dome = useMemo(() => {
    // the dome's outline, from its rim at the base out to the middle of its face: a short straight side, then a gentle curve
    const pts: [number, number][] = [[1, 0], [1, 0.45]];
    for (let i = 1; i <= 12; i++) { const a = (i / 12) * (Math.PI / 2); pts.push([Math.cos(a) ** 0.7, 0.45 + 0.55 * Math.sin(a)]); }
    return latheGeometry(pts.map(([r, y]) => [r, y]), 2, 40);
  }, []);
  const c0 = l.fade ? tmp.setHSL(seed, 1, 0.55, THREE.SRGBColorSpace).clone() : color;
  return (
    <group position={l.position} rotation={[0, l.yaw ?? 0, 0]}>
      {/* drawn facing down from what it's fixed to (y 0), then turned to face the way it does */}
      <group rotation={[FACE_TURN[facing], 0, 0]}>
        <mesh position={[0, -0.004, 0]} castShadow><cylinderGeometry args={[0.05, 0.05, 0.008, 40]} /><meshStandardMaterial color={base} roughness={0.5} metalness={0.2} /></mesh>
        {/* (a lathe is centred on its middle, so half its height further out) */}
        <mesh geometry={dome} position={[0, -0.008 - 0.0135, 0]} rotation={[Math.PI, 0, 0]} scale={[0.047, 0.027, 0.047]}>
          <meshStandardMaterial ref={glass} color={new THREE.Color('#ffffff').lerp(c0, 0.8)} emissive={c0} emissiveIntensity={0.8} roughness={0.5} side={THREE.DoubleSide} />
        </mesh>
        {/* the LEDs' bright spot through the frosting, in the middle of its face */}
        <mesh position={[0, -0.0352, 0]} rotation={[Math.PI / 2, 0, 0]}><circleGeometry args={[0.012, 24]} /><meshBasicMaterial ref={core} color={c0} toneMapped={false} transparent opacity={0.5} /></mesh>
        <pointLight ref={light} position={[0, -0.06, 0]} intensity={l.intensity} color={c0} decay={2} castShadow={false} userData={{ wantsShadow: l.castShadow }} shadow-bias={-0.003} />
      </group>
    </group>
  );
}
