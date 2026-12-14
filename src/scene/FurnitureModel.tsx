import { useMemo } from 'react';
import * as THREE from 'three';
import { furnitureParts, type Furniture } from '../lib/furniture';

function tint(color: string, tone: number) {
  const c = new THREE.Color(color);
  if (tone < 1) c.multiplyScalar(tone);
  else c.lerp(new THREE.Color('#ffffff'), Math.min(1, tone - 1));
  return c;
}

/** One piece of furniture on its floor. */
export function FurniturePiece({ f, y, selected }: { f: Furniture; y: number; selected?: boolean }) {
  const parts = useMemo(() => furnitureParts(f), [f]);
  return (
    <group position={[f.at[0], y + (f.lift ?? 0), f.at[1]]} rotation={[0, f.angle, 0]} userData={{ furnitureId: f.id }}>
      {parts.map((p, i) => (
        <mesh key={i} position={p.c} rotation={[p.rx ?? 0, 0, 0]} scale={p.kind === 'ball' ? p.s : [1, 1, 1]} castShadow receiveShadow>
          {p.kind === 'box' ? <boxGeometry args={p.s} /> : p.kind === 'cyl' ? <cylinderGeometry args={[p.s[0], p.s[0] * 0.8, p.s[1], 20]} /> : <sphereGeometry args={[1, 20, 14]} />}
          <meshStandardMaterial
            color={tint(f.color, p.tone)}
            roughness={0.85}
            emissive={selected ? '#ffffff' : '#000000'}
            emissiveIntensity={selected ? 0.22 : 0}
          />
        </mesh>
      ))}
    </group>
  );
}
