import { useMemo } from 'react';
import * as THREE from 'three';
import { Outlines, RoundedBox } from '@react-three/drei';
import { furnitureParts, type Furniture, type Part } from '../lib/furniture';
import { FINISHES } from '../lib/finishes';
import { finishTexture } from './finishTextures';

export function tint(color: string, tone: number) {
  const c = new THREE.Color(color);
  if (tone < 1) c.multiplyScalar(tone);
  else c.lerp(new THREE.Color('#ffffff'), Math.min(1, tone - 1));
  return c;
}

/** Which parts take the finish: the hard ones, or all of them when a piece is soft all over (a rug, a pouf). */
export function finishedParts(parts: Part[]): boolean[] {
  const hard = parts.some((p) => !p.soft && !p.pot);
  return parts.map((p) => !p.pot && (hard ? !p.soft : true));
}

/** One piece of furniture on its floor. */
export function FurniturePiece({ f, y, selected }: { f: Furniture; y: number; selected?: boolean }) {
  const parts = useMemo(() => furnitureParts(f), [f]);
  const takes = useMemo(() => finishedParts(parts), [parts]);
  const look = f.finish ? FINISHES[f.finish] : undefined;
  const map = f.finish ? finishTexture(f.finish) : null;
  return (
    <group position={[f.at[0], y + (f.lift ?? 0), f.at[1]]} rotation={[0, f.angle, 0]} userData={{ furnitureId: f.id }}>
      {parts.map((p, i) => {
        const fin = look && takes[i] ? look : undefined;
        const color = p.pot && f.pot ? tint(f.pot, p.tone) : fin ? tint(fin.kind === 'glass' || fin.kind === 'metal' ? fin.base : '#ffffff', Math.max(0.75, p.tone)) : tint(f.color, p.tone);
        const glass = fin?.kind === 'glass';
        const material = (
          <meshStandardMaterial
            color={color}
            map={fin && map ? map : null}
            roughness={glass ? 0.05 : fin?.kind === 'metal' ? 0.3 : fin?.kind === 'stone' ? 0.25 : fin ? 0.55 : 0.85}
            metalness={fin?.kind === 'metal' ? 0.85 : 0}
            transparent={glass}
            opacity={glass ? 0.32 : 1}
            depthWrite={!glass}
            emissive={selected ? '#ffb45c' : '#000000'}
            emissiveIntensity={selected ? 0.35 : 0}
          />
        );
        // a selected piece glows warm, with a bright edge, so it's plain which one the card is about
        const glow = selected ? <Outlines screenspace thickness={3} color="#ffc27a" /> : null;
        const rotation: [number, number, number] = p.rot ?? [p.rx ?? 0, 0, 0];
        if (p.kind === 'box' && p.round) {
          const r = Math.min(p.round, Math.min(...p.s) / 2 - 1e-3);
          return (
            <RoundedBox key={i} args={p.s} radius={Math.max(0.001, r)} smoothness={4} position={p.c} rotation={rotation} castShadow={!glass} receiveShadow>
              {material}
              {glow}
            </RoundedBox>
          );
        }
        return (
          <mesh key={i} position={p.c} rotation={rotation} scale={p.kind === 'ball' ? p.s : [1, 1, 1]} castShadow={!glass} receiveShadow>
            {p.kind === 'box' ? <boxGeometry args={p.s} /> : p.kind === 'cyl' ? <cylinderGeometry args={[p.s[0], p.s[0] * 0.8, p.s[1], 20]} /> : <sphereGeometry args={[1, 20, 14]} />}
            {material}
            {glow}
          </mesh>
        );
      })}
    </group>
  );
}
