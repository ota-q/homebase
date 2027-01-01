import { AGAINST, outlineWallGap } from '../lib/furnitureMove';
import { levelAt } from '../lib/planEdit';
import type { Floorplan } from '../lib/floorplan';
import { useMemo, useRef } from 'react';
import { Edges } from '@react-three/drei';
import * as THREE from 'three';
import type { Lamp } from '../db/schema';
import { kelvinToRGB } from '../lib/kelvin';
import { CANDLE_FLAME, candleStyle, DOME_SIZE, LUNA_SIZE, puckFacing, UPDOWN_SIZE, trackHeads, TRACK_DROP, type PuckFacing } from '../lib/lamps';
import { LunaLamp } from './LunaLamp';
import { latheGeometry } from './partGeometry';
import { GHOST_OPACITY, useGhost } from './ghost';
import { WishMark, WISH_OPACITY, WISH_TINT } from './WishMark';
import { SunsetLamp, sunsetTexture, ThrownGlow } from './SunsetLamp';
import { CandleLamp, SaltLamp, DomeLight } from './GlowLamps';
import { GalaxyLamp } from './GalaxyLamp';
import { GlassTableLamp, SiliconeBlob, UpDownWallLight } from './MoreLamps';
import { StringLights } from './StringLights';
import { FloodLight, StakeLight } from './AimedLamps';
import { anchorsOf, stringBulbs } from '../lib/stringLights';

export const lampColor = (l: Lamp) => (l.color ? new THREE.Color(l.color) : new THREE.Color().setRGB(...kelvinToRGB(l.kelvin), THREE.SRGBColorSpace));

const SHADE = '#efe9df', METAL = '#2b2d31';

/** Ribs of a paper lantern's wire spiral, top to bottom. */
const RIBS = 16;
let lantern: THREE.BufferGeometry | null = null, paper: THREE.Texture | null = null;
/** A globe lantern open at top and bottom, its paper pulled in slightly at each rib. */
function lanternGeometry() {
  if (lantern) return lantern;
  const prof: [number, number][] = [];
  for (let k = 0; k <= 96; k++) {
    const t = 0.07 + (0.86 * k) / 96, phi = t * Math.PI;
    prof.push([Math.sin(phi) * (1 - 0.035 * Math.abs(Math.sin(RIBS * Math.PI * t))), (1 - Math.cos(phi)) / 2]);
  }
  lantern = latheGeometry(prof, 2, 40);
  return lantern;
}
/** Rice paper: soft fibres, a darker line along each rib (the wire behind it), and a few vertical panel seams. */
function paperTexture() {
  if (paper) return paper;
  const W = 256, H = 512, cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const g = cv.getContext('2d')!;
  g.fillStyle = '#f7f3ea'; g.fillRect(0, 0, W, H);
  // fibres: short faint strokes every which way
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let k = 0; k < 900; k++) {
    const x = rnd() * W, y = rnd() * H, a = rnd() * Math.PI, l = 4 + rnd() * 14;
    g.strokeStyle = `rgba(${rnd() < 0.5 ? '120,105,80' : '255,255,255'},${0.05 + rnd() * 0.08})`;
    g.lineWidth = 0.6 + rnd();
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
  }
  // the ribs (the profile runs 0.07..0.93 of the globe; the texture runs along the profile)
  for (let k = 1; k < RIBS; k++) {
    const t = k / RIBS;
    if (t < 0.07 || t > 0.93) continue;
    const y = ((t - 0.07) / 0.86) * H;
    g.fillStyle = 'rgba(90,80,64,0.32)'; g.fillRect(0, y - 1.5, W, 3);
    g.fillStyle = 'rgba(90,80,64,0.1)'; g.fillRect(0, y - 4, W, 8);
  }
  // panel seams, where sheets overlap: a slightly darker double line
  for (let k = 0; k < 4; k++) {
    const x = (k / 4) * W + 3;
    g.fillStyle = 'rgba(110,95,70,0.14)'; g.fillRect(x, 0, 6, H);
    g.fillStyle = 'rgba(110,95,70,0.22)'; g.fillRect(x + 5, 0, 1.2, H);
  }
  paper = new THREE.CanvasTexture(cv);
  paper.colorSpace = THREE.SRGBColorSpace;
  paper.anisotropy = 4;
  return paper;
}

/**
 * A spotlight pointing straight down (in its parent's frame) from where it is.
 * three starts a SpotLight one metre up (its default "up"), so it's put back at the origin here.
 */
function Down({ l, c, angle, sel, at = [0, 0, 0] }: { l: Lamp; c: THREE.Color; angle: number; sel: boolean; at?: THREE.Vector3Tuple }) {
  const target = useMemo(() => new THREE.Object3D(), []);
  target.position.set(at[0], at[1] - 2, at[2]);
  return (
    <>
      <primitive object={target} />
      <spotLight position={at} target={target} intensity={l.intensity * 2.2} color={c} angle={angle} penumbra={0.6} decay={2} distance={0} castShadow={false} userData={{ wantsShadow: l.castShadow }} shadow-bias={-0.002} shadow-normalBias={0.03} />
      {sel && <Halo />}
    </>
  );
}

/** A rod from a to b (a desk lamp's arms). */
function Rod({ a, b, r, color }: { a: THREE.Vector3Tuple; b: THREE.Vector3Tuple; r: number; color: string }) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), L = d.length();
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  return <mesh position={A.add(B).multiplyScalar(0.5)} quaternion={q} castShadow><cylinderGeometry args={[r, r, L, 10]} /><meshStandardMaterial color={color} roughness={0.35} metalness={0.5} /></mesh>;
}

const Halo = () => (
  <mesh>
    <ringGeometry args={[0.1, 0.12, 24]} />
    <meshBasicMaterial color="#ffffff" side={THREE.DoubleSide} transparent opacity={0.7} />
  </mesh>
);

const point = (l: Lamp, c: THREE.Color, scale = 1) => (
  <pointLight intensity={l.intensity * scale} color={c} decay={2} castShadow={false} userData={{ wantsShadow: l.castShadow }} shadow-bias={-0.003} shadow-normalBias={0.03} />
);

/** A hanging shade round its light (at the origin): paper lantern, concrete, or metal with its bulb showing. */
function pendantBody(f: 'pendant' | 'concrete' | 'paper', c: THREE.Color, glow: React.ReactNode) {
  return (
    <>
      {f === 'paper' ? (
        <>
          {/* rice paper over a wire spiral: the body bulges a little between ribs, the paper shows its fibres and panel seams */}
          <mesh geometry={lanternGeometry()} scale={[0.22, 0.42, 0.22]}>
            <meshStandardMaterial color="#fbf8f2" map={paperTexture()} emissive={c} emissiveMap={paperTexture()} emissiveIntensity={0.9} roughness={1} transparent opacity={0.97} side={THREE.DoubleSide} />
          </mesh>
          <mesh position={[0, 0.205, 0]}><cylinderGeometry args={[0.035, 0.035, 0.012, 20, 1, true]} /><meshStandardMaterial color="#d8d4cc" side={THREE.DoubleSide} /></mesh>
          <mesh position={[0, -0.205, 0]}><cylinderGeometry args={[0.05, 0.05, 0.01, 20, 1, true]} /><meshStandardMaterial color="#d8d4cc" side={THREE.DoubleSide} /></mesh>
        </>
      ) : f === 'concrete' ? (
        <>
          {/* a cast concrete shade: a narrow neck stepping out to a wider skirt, open below; a black cup where the cord goes in */}
          <mesh geometry={latheGeometry(CONCRETE_SHADE, 2, 40)} position={[0, 0.075, 0]} scale={[0.055, 0.16, 0.055]} castShadow>
            <meshStandardMaterial color="#9c9b97" roughness={1} side={THREE.DoubleSide} />
          </mesh>
          <mesh position={[0, 0.158, 0]}><cylinderGeometry args={[0.009, 0.009, 0.006, 16]} /><meshStandardMaterial color="#1c1c1e" /></mesh>
          <mesh position={[0, 0.02, 0]}><sphereGeometry args={[0.026, 12, 10]} />{glow}</mesh>
        </>
      ) : (
        <mesh position={[0, 0.06, 0]} castShadow><cylinderGeometry args={[0.05, 0.2, 0.18, 28, 1, true]} /><meshStandardMaterial color={METAL} side={THREE.DoubleSide} roughness={0.45} metalness={0.4} /></mesh>
      )}
      {f === 'pendant' && <mesh position={[0, -0.01, 0]}><sphereGeometry args={[0.04, 12, 10]} />{glow}</mesh>}
    </>
  );
}

const noHit = () => null;

/** How a puck (drawn shining down) is tipped about x to shine down, up, or out of a wall (its front, +z). */
const PUCK_TURN: Record<PuckFacing, number> = { down: 0, up: Math.PI, wall: -Math.PI / 2 };

/** Roughly the space a lamp's fixture takes, from its light's position (in its own turned frame): centre and size. */
/** Is a light against a wall (or on one): its own outline within a quarter of an inch of a wall of its room? */
export function lampAgainstWall(plan: Floorplan, l: Lamp): boolean {
  const g = outlineWallGap(plan, levelAt(plan, Math.min(l.position[1], l.mount ?? l.position[1]) + 0.01), [l.position[0], l.position[2]], lampOutline(l));
  return g !== undefined && g <= AGAINST;
}

/** A light's outline on the floor (its box seen from above, turned with it), world x/z. */
export function lampOutline(l: Lamp): [number, number][] {
  const [c, s] = lampBounds(l), yaw = l.yaw ?? 0, cos = Math.cos(yaw), sin = Math.sin(yaw);
  return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, k]) => {
    const x = c[0] + (i * s[0]) / 2, z = c[2] + (k * s[2]) / 2;
    return [l.position[0] + cos * x + sin * z, l.position[2] - sin * x + cos * z] as [number, number];
  });
}

export function lampBounds(l: Lamp): [[number, number, number], [number, number, number]] {
  const f = l.fixture ?? 'bulb', y = l.position[1], mount = l.mount ?? y, L = l.length ?? 1.5;
  switch (f) {
    case 'table': { const h = y - mount; return [[0, -h / 2 + 0.07, 0], [0.36, h + 0.2, 0.36]]; }
    case 'desk': { const h = y - mount; return [[0, (0.14 - h) / 2, -0.12], [0.24, h + 0.14, 0.42]]; }
    case 'floor': { const h = y - mount; return [[0, -h / 2 + 0.1, 0], [0.48, h + 0.28, 0.48]]; }
    case 'pendant': case 'paper': case 'concrete': { const cord = Math.max(0.05, mount - y); return [[0, (cord - 0.25) / 2, 0], [0.48, cord + 0.27, 0.48]]; }
    case 'pot': return [[0, 0.01, 0], [0.18, 0.05, 0.18]];
    case 'puck': return l.sideways ? [[0, 0, 0], [0.1, 0.1, 0.03]] : [[0, 0, 0], [0.1, 0.03, 0.1]];
    case 'dome': { const f = puckFacing(l), h = DOME_SIZE.h, w = DOME_SIZE.w; return f === 'wall' ? [[0, 0, h / 2], [w, w, h]] : [[0, f === 'up' ? h / 2 : -h / 2, 0], [w, h, w]]; }
    case 'sconce': return [[0, 0, -0.06], [0.18, 0.22, 0.14]];
    case 'updown': return [[0, 0, 0], UPDOWN_SIZE];
    case 'mushroom': { const h = y - mount; return [[0, 0.275 / 2 - h, 0], [0.21, 0.275, 0.21]]; }
    case 'blob': { const h = y - mount; return [[0, 0.07 - h, -0.01], [0.19, 0.14, 0.17]]; }
    case 'lantern': { const h = y - mount; return [[0, 0.21 - h, 0], [0.45, 0.42, 0.45]]; }
    case 'sunset': { if (l.sideways) return [[0, 0, -0.04], [0.14, 0.14, 0.14]]; const h = y - mount; return [[0, (0.07 - h) / 2, 0], [0.16, h + 0.07, 0.16]]; }
    case 'galaxy': { const h = y - mount; return [[0, (0.06 - h) / 2, 0.01], [0.18, h + 0.08, 0.2]]; }
    // from the ground (not the spike's buried point) to over the tipped head
    case 'stake': { const h = y - mount; return [[0, (0.07 - h) / 2, 0.01], [0.11, h + 0.07, 0.12]]; }
    case 'flood': { if (l.sideways) return [[0, 0, -0.03], [0.27, 0.2, 0.16]]; const h = y - mount; return [[0, (0.1 - h) / 2, 0.01], [0.27, h + 0.1, 0.2]]; }
    // the candle is drawn down from its flame by its style's height (whatever its stored base says), so its box is too
    case 'candle': { const h = CANDLE_FLAME[candleStyle(l)], w = l.candle === 'tea' ? 0.05 : l.candle === 'taper' ? 0.1 : 0.09; return [[0, (0.05 - h) / 2, 0], [w, h + 0.05, w]]; }
    case 'salt': { const h = y - mount; return [[0, 0.14 - h, 0], [0.17, 0.28, 0.17]]; }
    case 'luna': { const [w, h] = l.across ? [LUNA_SIZE[1], LUNA_SIZE[0]] : [LUNA_SIZE[0], LUNA_SIZE[1]]; return [[0, 0, 0], [w + 0.02, h + 0.02, LUNA_SIZE[2] + 0.02]]; }
    case 'strip': return [[0, 0, 0], [L + 0.02, 0.04, 0.04]];
    case 'track': {
      // down to the lowest pendant's shade
      const low = Math.max(0.1, ...trackHeads(l).map((h) => (h.kind === 'spot' ? 0.1 : Math.max(0.05, h.drop ?? TRACK_DROP) + 0.25)));
      return [[0, 0.01 - low / 2, 0], [L + 0.04, low + 0.04, trackHeads(l).some((h) => h.kind !== 'spot') ? 0.48 : 0.12]];
    }
    case 'string': {
      // round the anchors and bulbs, from the first anchor
      const pts = [...anchorsOf(l), ...stringBulbs(l)];
      if (!pts.length) return [[0, 0, 0], [0.1, 0.1, 0.1]];
      const lo = [0, 1, 2].map((k) => Math.min(...pts.map((p) => p[k])) - l.position[k] - 0.04), hi = [0, 1, 2].map((k) => Math.max(...pts.map((p) => p[k])) - l.position[k] + 0.04);
      return [[(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2], [hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]]];
    }
    default: return [[0, 0, 0], [0.2, 0.2, 0.2]];
  }
}

/** A concrete pendant's shade, from its open rim up: a wider skirt, a shoulder, then the narrower neck, closed at the top. */
const CONCRETE_SHADE: [number, number][] = [[0.94, 0], [1, 0.03], [1, 0.46], [0.97, 0.5], [0.72, 0.56], [0.7, 0.6], [0.7, 0.98], [0.66, 1], [0, 1]];

/**
 * One lamp: its fixture and its light, tagged so a tap can pick it. A picked lamp glows inside a bright box,
 * like a picked piece of furniture.
 */
export function LampFixture({ l, selected, ghost = false }: { l: Lamp; selected: boolean; ghost?: boolean }) {
  const [c, size] = lampBounds(l);
  // on or against a see-through wall it fades with the wall (unless it's the picked one)
  const root = useRef<THREE.Group>(null);
  useGhost(root, (ghost && !selected) || !!l.wish, ghost && !selected ? GHOST_OPACITY : WISH_OPACITY, l.wish ? WISH_TINT : undefined);
  // a resized lamp grows from where it's fixed (the floor, table, wall or ceiling), not from its bulb
  const k = l.scale ?? 1, A: [number, number, number] = [l.position[0], l.fixture === 'candle' ? l.position[1] - CANDLE_FLAME[candleStyle(l)] : l.mount ?? l.position[1], l.position[2]];
  return (
    <group ref={root} userData={{ lampId: l.id }} position={A} scale={k}>
      <group position={[-A[0], -A[1], -A[2]]}>
        <Fixture l={l} selected={l.fixture === 'string' && selected} />
        {l.wish && (
          <group position={l.position} rotation={[0, l.fixture === 'string' ? 0 : l.yaw ?? 0, 0]}>
            <WishMark min={[c[0] - size[0] / 2, c[1] - size[1] / 2, c[2] - size[2] / 2]} max={[c[0] + size[0] / 2, c[1] + size[1] / 2, c[2] + size[2] / 2]} target={root} />
          </group>
        )}
        {selected && (
          <group position={l.position} rotation={[0, l.fixture === 'string' ? 0 : l.yaw ?? 0, 0]} userData={{ noGhost: true }}>
            <mesh position={c} raycast={noHit}>
              <boxGeometry args={size} />
              <meshBasicMaterial color="#ffb45c" transparent opacity={0.1} depthWrite={false} />
              <Edges color="#ffc27a" raycast={noHit} />
            </mesh>
          </group>
        )}
      </group>
    </group>
  );
}

function Fixture({ l, selected }: { l: Lamp; selected: boolean }) {
  const c = lampColor(l), glow = <meshBasicMaterial color={c} toneMapped={false} />;
  const f = l.fixture ?? 'bulb', [, y] = l.position, mount = l.mount ?? y;
  const key = l.id + (l.castShadow ? 's' : '') + f;
  switch (f) {
    case 'table': {
      const h = y - mount; // base to light
      return (
        <group key={key} position={l.position} rotation={[0, l.yaw ?? 0, 0]}>
          {point(l, c)}
          <mesh position={[0, -h + 0.015, 0]} castShadow><cylinderGeometry args={[0.08, 0.09, 0.03, 20]} /><meshStandardMaterial color={METAL} roughness={0.4} metalness={0.5} /></mesh>
          <mesh position={[0, -h / 2, 0]}><cylinderGeometry args={[0.012, 0.012, h, 8]} /><meshStandardMaterial color={METAL} /></mesh>
          <mesh position={[0, 0.04, 0]}><cylinderGeometry args={[0.1, 0.16, 0.2, 24, 1, true]} /><meshStandardMaterial color={SHADE} side={THREE.DoubleSide} emissive={c} emissiveIntensity={0.35} transparent opacity={0.92} /></mesh>
          {selected && <Halo />}
        </group>
      );
    }
    case 'desk': {
      // an angled task lamp: a heavy round base behind, an arm up to an elbow, a forearm down to the head over the desk
      const h = y - mount, base: THREE.Vector3Tuple = [0, -h + 0.035, -0.2], elbow: THREE.Vector3Tuple = [0, 0.12, -0.27], wrist: THREE.Vector3Tuple = [0, 0.05, -0.03];
      return (
        <group key={key} position={l.position} rotation={[0, l.yaw ?? 0, 0]}>
          <mesh position={[0, -h + 0.012, -0.2]} castShadow><cylinderGeometry args={[0.075, 0.08, 0.024, 28]} /><meshStandardMaterial color={METAL} roughness={0.35} metalness={0.5} /></mesh>
          <mesh position={[0, -h + 0.03, -0.2]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.012, 0.012, 0.04, 12]} /><meshStandardMaterial color={METAL} /></mesh>
          <Rod a={base} b={elbow} r={0.008} color={METAL} />
          <mesh position={elbow} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.014, 0.014, 0.03, 12]} /><meshStandardMaterial color={METAL} /></mesh>
          <Rod a={elbow} b={wrist} r={0.007} color={METAL} />
          {/* the head: a cone shade tipped a little forward (its mouth away from the base), the bulb inside it,
              and the light shining out of the mouth, so it tips with the shade */}
          <group rotation={[-0.25, 0, 0]}>
            <Down l={{ ...l, intensity: l.intensity * 0.8 }} c={c} angle={0.7} sel={selected} at={[0, 0.02, 0]} />
            <mesh position={[0, 0.03, 0]} castShadow><cylinderGeometry args={[0.025, 0.065, 0.09, 28, 1, true]} /><meshStandardMaterial color={METAL} side={THREE.DoubleSide} roughness={0.35} metalness={0.45} /></mesh>
            <mesh position={[0, 0.08, 0]}><sphereGeometry args={[0.026, 14, 10]} /><meshStandardMaterial color={METAL} /></mesh>
            <mesh position={[0, 0.0, 0]} rotation={[Math.PI / 2, 0, 0]}><circleGeometry args={[0.055, 24]} />{glow}</mesh>
          </group>
        </group>
      );
    }
    case 'floor': {
      const h = y - mount;
      return (
        <group key={key} position={l.position} rotation={[0, l.yaw ?? 0, 0]}>
          {point(l, c)}
          <mesh position={[0, -h + 0.015, 0]} castShadow><cylinderGeometry args={[0.14, 0.15, 0.03, 24]} /><meshStandardMaterial color={METAL} roughness={0.4} metalness={0.5} /></mesh>
          <mesh position={[0, -h / 2, 0]} castShadow><cylinderGeometry args={[0.014, 0.014, h, 8]} /><meshStandardMaterial color={METAL} /></mesh>
          <mesh position={[0, 0.05, 0]}><cylinderGeometry args={[0.16, 0.22, 0.3, 24, 1, true]} /><meshStandardMaterial color={SHADE} side={THREE.DoubleSide} emissive={c} emissiveIntensity={0.35} transparent opacity={0.92} /></mesh>
          {selected && <Halo />}
        </group>
      );
    }
    case 'pendant':
    case 'concrete':
    case 'paper': {
      const cord = Math.max(0.05, mount - y);
      return (
        <group key={key} position={l.position} rotation={[0, l.yaw ?? 0, 0]}>
          {point(l, c)}
          <mesh position={[0, cord / 2, 0]}><cylinderGeometry args={[0.005, 0.005, cord, 6]} /><meshStandardMaterial color="#1c1c1e" /></mesh>
          {pendantBody(f, c, glow)}
          {selected && <Halo />}
        </group>
      );
    }
    case 'pot':
      return (
        <group key={key} position={l.position} rotation={[0, l.yaw ?? 0, 0]}>
          <Down l={l} c={c} angle={0.62} sel={selected} />
          <mesh position={[0, 0.02, 0]} rotation={[Math.PI / 2, 0, 0]}><circleGeometry args={[0.055, 24]} />{glow}</mesh>
          <mesh position={[0, 0.022, 0]} rotation={[Math.PI / 2, 0, 0]}><ringGeometry args={[0.055, 0.075, 24]} /><meshStandardMaterial color="#f4f4f2" side={THREE.DoubleSide} /></mesh>
        </group>
      );
    case 'puck':
      if (l.gradient) return <GradientPuck key={key} l={l} />;
      // turned so its face (and beam) points down, up, or out of the wall it's fixed to
      return (
        <group key={key} position={l.position} rotation={[0, l.yaw ?? 0, 0]}>
          <group rotation={[PUCK_TURN[puckFacing(l)], 0, 0]}>
            <Down l={{ ...l, intensity: l.intensity * 0.6 }} c={c} angle={0.95} sel={selected} />
            <mesh><cylinderGeometry args={[0.035, 0.035, 0.012, 20]} /><meshStandardMaterial color="#d8d8d8" emissive={c} emissiveIntensity={1.2} /></mesh>
          </group>
        </group>
      );
    case 'sunset':
      return <SunsetLamp key={key} l={l} selected={selected} />;
    case 'stake':
      return <StakeLight key={key} l={l} c={c} selected={selected} />;
    case 'flood':
      return <FloodLight key={key} l={l} c={c} selected={selected} />;
    case 'galaxy':
      return <GalaxyLamp key={key} l={l} selected={selected} />;
    case 'candle':
      return <CandleLamp key={key} l={l} color={c} />;
    case 'salt':
      return <SaltLamp key={key} l={l} color={c} />;
    case 'mushroom':
      return <GlassTableLamp key={key} l={l} color={c} />;
    case 'updown':
      return <UpDownWallLight key={key} l={l} color={c} />;
    case 'dome':
      return <DomeLight key={key} l={l} color={c} facing={puckFacing(l)} />;
    case 'blob':
      return <SiliconeBlob key={key} l={l} color={c} />;
    case 'lantern': {
      // the paper globe with no cord, resting on what it was put on (its bottom ring on it), lit from inside
      const h = y - mount;
      return (
        <group key={key} position={l.position} rotation={[0, l.yaw ?? 0, 0]}>
          {point(l, c)}
          <group position={[0, 0.21 - h, 0]}>
            <mesh geometry={lanternGeometry()} scale={[0.22, 0.42, 0.22]}>
              <meshStandardMaterial color="#fbf8f2" map={paperTexture()} emissive={c} emissiveMap={paperTexture()} emissiveIntensity={0.9} roughness={1} transparent opacity={0.97} side={THREE.DoubleSide} />
            </mesh>
            <mesh position={[0, 0.205, 0]}><cylinderGeometry args={[0.035, 0.035, 0.012, 20, 1, true]} /><meshStandardMaterial color="#d8d4cc" side={THREE.DoubleSide} /></mesh>
            <mesh position={[0, -0.205, 0]}><cylinderGeometry args={[0.05, 0.05, 0.01, 20, 1, true]} /><meshStandardMaterial color="#d8d4cc" side={THREE.DoubleSide} /></mesh>
          </group>
          {selected && <Halo />}
        </group>
      );
    }
    case 'luna':
      return <LunaLamp key={key} l={l} white={lampColor({ ...l, color: undefined }).getStyle()} selected={selected} />;
    case 'sconce':
      return (
        <group key={key} position={l.position} rotation={[0, l.yaw ?? 0, 0]}>
          {point(l, c)}
          <mesh position={[0, 0, -0.1]}><boxGeometry args={[0.1, 0.18, 0.02]} /><meshStandardMaterial color={METAL} /></mesh>
          <mesh position={[0, 0, -0.04]} castShadow><cylinderGeometry args={[0.07, 0.07, 0.16, 20, 1, true, 0, Math.PI]} /><meshStandardMaterial color={SHADE} side={THREE.DoubleSide} emissive={c} emissiveIntensity={0.5} /></mesh>
          {selected && <Halo />}
        </group>
      );
    case 'strip': {
      // one light along it (two on a long one): each light in the house slows every surface down
      const L = l.length ?? 1.5, n = L > 2.4 ? 2 : 1;
      return (
        <group key={key} position={l.position} rotation={[0, l.yaw ?? 0, 0]}>
          <mesh><boxGeometry args={[L, 0.012, 0.012]} />{glow}</mesh>
          {/* soft light from along it (no shadows: they'd cost too much) */}
          {Array.from({ length: n }, (_, k) => (
            <pointLight key={k} position={[-L / 2 + (L * (k + 0.5)) / n, 0, 0]} intensity={(l.intensity * 0.9) / n} color={c} decay={2} />
          ))}
          {selected && <Halo />}
        </group>
      );
    }
    case 'string': return <StringLights key={key} l={l} c={c} selected={selected} />;
    case 'track': {
      // a ceiling rail with what's hung on it: spots tipped to aim, and pendants on their cords, each lit
      const L = l.length ?? 1.5, heads = trackHeads(l), spots = heads.filter((h) => h.kind === 'spot').length;
      return (
        <group key={key} position={l.position} rotation={[0, l.yaw ?? 0, 0]}>
          <mesh castShadow><boxGeometry args={[L, 0.022, 0.034]} /><meshStandardMaterial color={METAL} roughness={0.4} metalness={0.6} /></mesh>
          {heads.map((h, k) => {
            const x = Math.max(-L / 2, Math.min(L / 2, h.at)), share = { ...l, intensity: l.intensity * 0.75, castShadow: l.castShadow && k === 0 };
            if (h.kind === 'spot') return (
              <group key={k} position={[x, -0.03, 0]}>
                <mesh><cylinderGeometry args={[0.006, 0.006, 0.04, 8]} /><meshStandardMaterial color={METAL} /></mesh>
                <group position={[0, -0.05, 0]} rotation={[((h.aim ?? 0) * Math.PI) / 180, 0, 0]}>
                  <mesh castShadow><cylinderGeometry args={[0.032, 0.036, 0.1, 20]} /><meshStandardMaterial color={METAL} roughness={0.35} metalness={0.6} /></mesh>
                  <mesh position={[0, -0.051, 0]} rotation={[Math.PI / 2, 0, 0]}><circleGeometry args={[0.03, 20]} />{glow}</mesh>
                  <Down l={share} c={c} angle={0.42} sel={false} />
                </group>
              </group>
            );
            const drop = Math.max(0.05, h.drop ?? TRACK_DROP);
            return (
              <group key={k} position={[x, -0.011 - drop, 0]}>
                <mesh position={[0, drop / 2, 0]}><cylinderGeometry args={[0.005, 0.005, drop, 6]} /><meshStandardMaterial color="#1c1c1e" /></mesh>
                {pendantBody(h.kind, c, glow)}
                {point(share, c, spots ? 0.8 : 1)}
              </group>
            );
          })}
        </group>
      );
    }
    default:
      return (
        <group key={key} position={l.position} rotation={[0, l.yaw ?? 0, 0]}>
          {point(l, c)}
          <mesh><sphereGeometry args={[selected ? 0.09 : 0.07, 16, 12]} />{glow}</mesh>
        </group>
      );
  }
}

/**
 * An LED puck set to a gradient: its face shows the three colours, and it throws a soft circle of them onto what
 * it shines at (down onto the counter or shelf below, or up from the floor), like a sunset lamp.
 */
function GradientPuck({ l }: { l: Lamp }) {
  const lens = useRef<THREE.Group>(null);
  const colors = l.gradient!, tex = sunsetTexture(colors);
  // drawn shining down, then turned to shine the way it faces
  return (
    <group position={l.position} rotation={[0, l.yaw ?? 0, 0]}>
      <group rotation={[PUCK_TURN[puckFacing(l)], 0, 0]}>
        <mesh><cylinderGeometry args={[0.035, 0.035, 0.012, 20]} /><meshStandardMaterial color="#d8d8d8" /></mesh>
        <mesh position={[0, -0.0065, 0]} rotation={[Math.PI / 2, 0, 0]}><circleGeometry args={[0.03, 24]} /><meshBasicMaterial map={tex} toneMapped={false} /></mesh>
        <group ref={lens} position={[0, -0.01, 0]} rotation={[Math.PI, 0, 0]} />
      </group>
      <ThrownGlow lens={lens} colors={colors} intensity={l.intensity} spread={1.1} furniture near={0.02} />
    </group>
  );
}
