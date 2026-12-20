import { useEffect, useMemo } from 'react';
import { useThree } from '@react-three/fiber';
import * as THREE from 'three';
import type { Furniture } from '../lib/furniture';
import { useIkeaModel } from './ikeaModel';
import { roomEnv } from './finishTextures';

/**
 * An IKEA product, drawn with IKEA's own model stretched to the piece's size (its own size to start). Until the
 * model has loaded (or if it can't be), a plain box of that size stands in.
 */
/** `glow`: it's a lamp, and on: its own materials glow a little, as a lit lamp does. */
export function IkeaPiece({ f, glow = false }: { f: Furniture; glow?: boolean }) {
  const m = useIkeaModel(f.ikea);
  const gl = useThree((t) => t.gl);
  // each piece has its own copy of the materials, so one can fade against a see-through wall without the rest
  const root = useMemo(() => {
    if (!m) return null;
    const c = m.root.clone(true);
    // IKEA's materials are metal/roughness PBR: without a room to reflect, anything metallic renders black
    const env = roomEnv(gl);
    const own = (x: THREE.Material) => {
      const y = x.clone() as THREE.MeshStandardMaterial;
      if (y.isMeshStandardMaterial) { y.envMap = env; y.envMapIntensity = 0.8; }
      return y;
    };
    c.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (mesh.isMesh) mesh.material = Array.isArray(mesh.material) ? mesh.material.map(own) : own(mesh.material);
    });
    return c;
  }, [m, gl]);
  useEffect(() => {
    root?.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      for (const x of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
        const y = x as THREE.MeshStandardMaterial;
        if (!y.isMeshStandardMaterial) continue;
        const map = glow ? y.map : null;
        if (y.emissiveMap !== map) { y.emissiveMap = map; y.needsUpdate = true; }
        y.emissive.set(glow ? '#ffe2b8' : '#000000');
        y.emissiveIntensity = glow ? 0.35 : 1;
      }
    });
  }, [root, glow]);
  useEffect(() => () => root?.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (mesh.isMesh) (Array.isArray(mesh.material) ? mesh.material : [mesh.material]).forEach((x) => x.dispose());
  }), [root]);
  if (!m || !root) {
    const [w, h, d] = f.size;
    return (
      <mesh position={[0, h / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[w, h, d]} />
        <meshStandardMaterial color={m === null ? '#b9b4ac' : '#d9d4cc'} roughness={0.8} transparent opacity={m === null ? 1 : 0.35} />
      </mesh>
    );
  }
  const s = f.size.map((v, k) => v / Math.max(1e-3, m.size[k])) as [number, number, number];
  return <primitive object={root} scale={s} />;
}
