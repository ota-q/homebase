import { useMemo } from 'react';
import * as THREE from 'three';
import type { Lamp } from '../db/schema';
import { kelvinToRGB } from '../lib/kelvin';

export const lampColor = (l: Lamp) => (l.color ? new THREE.Color(l.color) : new THREE.Color().setRGB(...kelvinToRGB(l.kelvin), THREE.SRGBColorSpace));

const SHADE = '#efe9df', METAL = '#2b2d31';

/** A spotlight pointing straight down from where it is. */
function Down({ l, c, angle, sel }: { l: Lamp; c: THREE.Color; angle: number; sel: boolean }) {
  const target = useMemo(() => new THREE.Object3D(), []);
  target.position.set(0, -2, 0);
  return (
    <>
      <primitive object={target} />
      <spotLight target={target} intensity={l.intensity * 2.2} color={c} angle={angle} penumbra={0.6} decay={2} distance={0} castShadow={l.castShadow} shadow-bias={-0.002} shadow-normalBias={0.03} />
      {sel && <Halo />}
    </>
  );
}

const Halo = () => (
  <mesh>
    <ringGeometry args={[0.1, 0.12, 24]} />
    <meshBasicMaterial color="#ffffff" side={THREE.DoubleSide} transparent opacity={0.7} />
  </mesh>
);

const point = (l: Lamp, c: THREE.Color, scale = 1) => (
  <pointLight intensity={l.intensity * scale} color={c} decay={2} castShadow={l.castShadow} shadow-bias={-0.003} shadow-normalBias={0.03} />
);

/** One lamp: its fixture and its light. The group sits at the light's position. */
export function LampFixture({ l, selected }: { l: Lamp; selected: boolean }) {
  const c = lampColor(l), glow = <meshBasicMaterial color={c} toneMapped={false} />;
  const f = l.fixture ?? 'bulb', [, y] = l.position, mount = l.mount ?? y;
  const key = l.id + (l.castShadow ? 's' : '') + f;
  switch (f) {
    case 'table': {
      const h = y - mount; // base to light
      return (
        <group key={key} position={l.position}>
          {point(l, c)}
          <mesh position={[0, -h + 0.015, 0]} castShadow><cylinderGeometry args={[0.08, 0.09, 0.03, 20]} /><meshStandardMaterial color={METAL} roughness={0.4} metalness={0.5} /></mesh>
          <mesh position={[0, -h / 2, 0]}><cylinderGeometry args={[0.012, 0.012, h, 8]} /><meshStandardMaterial color={METAL} /></mesh>
          <mesh position={[0, 0.04, 0]}><cylinderGeometry args={[0.1, 0.16, 0.2, 24, 1, true]} /><meshStandardMaterial color={SHADE} side={THREE.DoubleSide} emissive={c} emissiveIntensity={0.35} transparent opacity={0.92} /></mesh>
          {selected && <Halo />}
        </group>
      );
    }
    case 'floor': {
      const h = y - mount;
      return (
        <group key={key} position={l.position}>
          {point(l, c)}
          <mesh position={[0, -h + 0.015, 0]} castShadow><cylinderGeometry args={[0.14, 0.15, 0.03, 24]} /><meshStandardMaterial color={METAL} roughness={0.4} metalness={0.5} /></mesh>
          <mesh position={[0, -h / 2, 0]} castShadow><cylinderGeometry args={[0.014, 0.014, h, 8]} /><meshStandardMaterial color={METAL} /></mesh>
          <mesh position={[0, 0.05, 0]}><cylinderGeometry args={[0.16, 0.22, 0.3, 24, 1, true]} /><meshStandardMaterial color={SHADE} side={THREE.DoubleSide} emissive={c} emissiveIntensity={0.35} transparent opacity={0.92} /></mesh>
          {selected && <Halo />}
        </group>
      );
    }
    case 'pendant':
    case 'paper': {
      const cord = Math.max(0.05, mount - y);
      return (
        <group key={key} position={l.position}>
          {point(l, c)}
          <mesh position={[0, cord / 2, 0]}><cylinderGeometry args={[0.005, 0.005, cord, 6]} /><meshStandardMaterial color="#1c1c1e" /></mesh>
          {f === 'paper' ? (
            <mesh><sphereGeometry args={[0.22, 28, 20]} /><meshStandardMaterial color="#fbf8f2" emissive={c} emissiveIntensity={0.9} roughness={1} transparent opacity={0.96} /></mesh>
          ) : (
            <mesh position={[0, 0.06, 0]} castShadow><cylinderGeometry args={[0.05, 0.2, 0.18, 28, 1, true]} /><meshStandardMaterial color={METAL} side={THREE.DoubleSide} roughness={0.45} metalness={0.4} /></mesh>
          )}
          {f === 'pendant' && <mesh position={[0, -0.01, 0]}><sphereGeometry args={[0.04, 12, 10]} />{glow}</mesh>}
          {selected && <Halo />}
        </group>
      );
    }
    case 'pot':
      return (
        <group key={key} position={l.position}>
          <Down l={l} c={c} angle={0.62} sel={selected} />
          <mesh position={[0, 0.02, 0]} rotation={[Math.PI / 2, 0, 0]}><circleGeometry args={[0.055, 24]} />{glow}</mesh>
          <mesh position={[0, 0.022, 0]} rotation={[Math.PI / 2, 0, 0]}><ringGeometry args={[0.055, 0.075, 24]} /><meshStandardMaterial color="#f4f4f2" side={THREE.DoubleSide} /></mesh>
        </group>
      );
    case 'puck':
      return (
        <group key={key} position={l.position}>
          {(l.mount ?? y) > y ? <Down l={{ ...l, intensity: l.intensity * 0.6 }} c={c} angle={0.95} sel={selected} /> : point(l, c, 0.5)}
          <mesh><cylinderGeometry args={[0.035, 0.035, 0.012, 20]} /><meshStandardMaterial color="#d8d8d8" emissive={c} emissiveIntensity={1.2} /></mesh>
        </group>
      );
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
      const L = l.length ?? 1.5, n = Math.max(2, Math.round(L / 0.5));
      return (
        <group key={key} position={l.position} rotation={[0, l.yaw ?? 0, 0]}>
          <mesh><boxGeometry args={[L, 0.012, 0.012]} />{glow}</mesh>
          {/* a few soft lights along it (no shadows: they'd cost too much) */}
          {Array.from({ length: n }, (_, k) => (
            <pointLight key={k} position={[-L / 2 + (L * (k + 0.5)) / n, 0, 0]} intensity={(l.intensity * 0.9) / n} color={c} decay={2} />
          ))}
          {selected && <Halo />}
        </group>
      );
    }
    default:
      return (
        <group key={key} position={l.position}>
          {point(l, c)}
          <mesh><sphereGeometry args={[selected ? 0.09 : 0.07, 16, 12]} />{glow}</mesh>
        </group>
      );
  }
}
