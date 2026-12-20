import { useMemo } from 'react';
import * as THREE from 'three';
import { Edges, RoundedBox } from '@react-three/drei';
import { furnitureParts, type Furniture, type Part } from '../lib/furniture';
import { FINISHES } from '../lib/finishes';
import { finishTexture, roomEnv, useArt } from './finishTextures';
import { useScreen } from './screenMedia';
import { useThree } from '@react-three/fiber';

export function tint(color: string, tone: number) {
  const c = new THREE.Color(color);
  if (tone < 1) c.multiplyScalar(tone);
  else c.lerp(new THREE.Color('#ffffff'), Math.min(1, tone - 1));
  return c;
}

/** Which parts take the finish: the hard ones, or all of them when a piece is soft all over (a rug, a pouf). */
export function finishedParts(parts: Part[]): boolean[] {
  const own = (p: Part) => p.pot || p.mirror || p.art || p.dark || p.screen;
  const hard = parts.some((p) => !p.soft && !own(p));
  return parts.map((p) => !own(p) && (hard ? !p.soft : true));
}

/** A flat slab, w × h × depth, with its corners rounded to radius r, centred and facing +z; UVs run 0..1 over its face. */
export function plateGeometry(w: number, h: number, depth: number, r: number) {
  const key = [w, h, depth, r].map((v) => v.toFixed(4)).join('|');
  const hit = plates.get(key);
  if (hit) return hit;
  const rr = Math.max(0, Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4)), x = -w / 2, y = -h / 2, sh = new THREE.Shape();
  sh.moveTo(x + rr, y);
  sh.lineTo(x + w - rr, y); if (rr) sh.quadraticCurveTo(x + w, y, x + w, y + rr);
  sh.lineTo(x + w, y + h - rr); if (rr) sh.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
  sh.lineTo(x + rr, y + h); if (rr) sh.quadraticCurveTo(x, y + h, x, y + h - rr);
  sh.lineTo(x, y + rr); if (rr) sh.quadraticCurveTo(x, y, x + rr, y);
  // a round plate wants a smooth edge: quadratic corners are close enough with enough segments
  const g = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: false, curveSegments: rr > 0.05 ? 24 : 8 });
  g.translate(0, 0, -depth / 2);
  const pos = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < pos.count; i++) uv.setXY(i, (pos.getX(i) + w / 2) / w, (pos.getY(i) + h / 2) / h);
  uv.needsUpdate = true;
  plates.set(key, g);
  return g;
}
const plates = new Map<string, THREE.BufferGeometry>();

/** One piece of furniture on its floor. */
export function FurniturePiece({ f, y, selected }: { f: Furniture; y: number; selected?: boolean }) {
  const parts = useMemo(() => furnitureParts(f), [f]);
  const takes = useMemo(() => finishedParts(parts), [parts]);
  const look = f.finish ? FINISHES[f.finish] : undefined;
  const map = f.finish ? finishTexture(f.finish) : null;
  const gl = useThree((t) => t.gl);
  const art = useArt(parts.some((p) => p.art) ? f.art ?? '' : undefined);
  const env = useMemo(() => (parts.some((p) => p.mirror || p.dark || p.screen) ? roomEnv(gl) : null), [parts, gl]);
  const screens = parts.filter((p) => p.screen), on = !!f.screenOn && screens.length > 0;
  const shown = useScreen(f.media, on);
  return (
    <group position={[f.at[0], y + (f.lift ?? 0), f.at[1]]} rotation={[0, f.angle, 0]} userData={{ furnitureId: f.id }}>
      {/* a selected piece glows warm inside a bright box, so it's plain which one the card is about */}
      {selected && (
        <mesh position={[0, f.size[1] / 2, 0]} raycast={() => null}>
          <boxGeometry args={[f.size[0] + 0.04, f.size[1] + 0.04, f.size[2] + 0.04]} />
          <meshBasicMaterial color="#ffb45c" transparent opacity={0.08} depthWrite={false} />
          <Edges color="#ffc27a" raycast={() => null} />
        </mesh>
      )}
      {on && screens.map((p, i) => {
        // a lit screen throws a soft light on what's in front of it
        const r = p.rot?.[0] ?? 0, area = p.s[0] * p.s[1];
        return <pointLight key={'l' + i} position={[p.c[0], p.c[1] - Math.sin(r) * 0.25, p.c[2] + Math.cos(r) * 0.25]} color="#cfdcff" intensity={Math.min(2.2, 0.6 + area * 2)} distance={Math.max(1.5, Math.sqrt(area) * 4)} decay={2} />;
      })}
      {parts.map((p, i) => {
        const fin = look && takes[i] ? look : undefined;
        const color = p.pot && f.pot ? tint(f.pot, p.tone) : fin ? tint(fin.kind === 'glass' || fin.kind === 'metal' ? fin.base : '#ffffff', Math.max(0.75, p.tone)) : tint(f.color, p.tone);
        const glass = fin?.kind === 'glass';
        const lit = { emissive: selected ? '#ffb45c' : '#000000', emissiveIntensity: selected ? 0.35 : 0 };
        // mirror glass, the picture, and dark glass have looks of their own
        const own = p.screen ? (on && shown
          // lit: the picture glows by itself; off: black glass
          ? <meshStandardMaterial key={shown.uuid} color="#000000" emissive="#ffffff" emissiveMap={shown} emissiveIntensity={1.15} roughness={0.25} toneMapped={false} />
          : <meshStandardMaterial color="#0c0d10" roughness={0.08} metalness={0.3} envMap={env} envMapIntensity={0.5} {...lit} />)
          : p.mirror ? <meshStandardMaterial color="#f4f6f8" metalness={1} roughness={0.04} envMap={env} envMapIntensity={1.1} {...lit} />
          : p.art ? <meshStandardMaterial key={art?.uuid} color="#ffffff" map={art} emissiveMap={art} emissive="#ffffff" emissiveIntensity={0.18} roughness={0.7} />
            : p.dark ? <meshStandardMaterial color="#1b1d21" roughness={0.12} metalness={0.2} envMap={env} envMapIntensity={0.6} {...lit} />
              : null;
        if (p.kind === 'plate') {
          return (
            <mesh key={i} geometry={plateGeometry(p.s[0], p.s[1], p.s[2], p.corner ?? 0)} position={p.c} rotation={p.rot ?? [p.rx ?? 0, 0, 0]} castShadow={!p.screen} receiveShadow dispose={null}>
              {own ?? <meshStandardMaterial color={color} map={fin && map ? map : null} roughness={fin?.kind === 'metal' ? 0.3 : fin ? 0.55 : 0.7} metalness={fin?.kind === 'metal' ? 0.85 : 0} {...lit} />}
            </mesh>
          );
        }
        const material = own ?? (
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
        const rotation: [number, number, number] = p.rot ?? [p.rx ?? 0, 0, 0];
        if (p.kind === 'box' && p.round) {
          const r = Math.min(p.round, Math.min(...p.s) / 2 - 1e-3);
          return (
            <RoundedBox key={i} args={p.s} radius={Math.max(0.001, r)} smoothness={4} position={p.c} rotation={rotation} castShadow={!glass} receiveShadow>
              {material}
            </RoundedBox>
          );
        }
        return (
          <mesh key={i} position={p.c} rotation={rotation} scale={p.kind === 'ball' ? p.s : [1, 1, 1]} castShadow={!glass} receiveShadow>
            {p.kind === 'box' ? <boxGeometry args={p.s} /> : p.kind === 'cyl' ? <cylinderGeometry args={[p.s[0], p.s[0] * 0.8, p.s[1], 20]} /> : <sphereGeometry args={[1, 20, 14]} />}
            {material}
          </mesh>
        );
      })}
    </group>
  );
}
