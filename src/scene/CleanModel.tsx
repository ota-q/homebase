import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Floorplan, Pt } from '../lib/floorplan';
import { FLOOR_TYPES } from '../lib/floors';
import { floorTexture } from './floorTextures';
import { houseModel, SLAB, type Material, type Surface } from '../lib/houseModel';

const LOOK: Record<Material, THREE.MeshStandardMaterialParameters> = {
  wall: { color: '#e9e9ea', roughness: 0.95 },
  trim: { color: '#f4f4f2', roughness: 0.55 },
  frame: { color: '#d6d8dc', roughness: 0.6 },
  glass: { color: '#cfd8e0', roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.25, depthWrite: false },
  door: { color: '#b9b3aa', roughness: 0.7 },
  mirror: { color: '#f2f4f7', roughness: 0.03, metalness: 1 },
  rail: { color: '#2c2f34', roughness: 0.4, metalness: 0.6 },
  stair: { color: '#a58c6f', roughness: 0.8 },
  stairConcrete: { color: '#9c9c98', roughness: 0.95 },
  stairWhite: { color: '#efefed', roughness: 0.7 },
  stairBlack: { color: '#26282c', roughness: 0.5, metalness: 0.4 },
};
const SURFACE: Record<Surface['kind'], string> = { floor: '#bfae96', slab: '#bfae96', deck: '#8d7f70', ceiling: '#f3f3f4' };

function shapeOf(outline: Pt[], holes: Pt[][]) {
  // the shape lies in x/y; it's turned flat below, which maps shape (x, y) to world (x, −y)
  const shape = new THREE.Shape(outline.map(([x, z]) => new THREE.Vector2(x, -z)));
  shape.holes = holes.map((h) => new THREE.Path(h.map(([x, z]) => new THREE.Vector2(x, -z))));
  return shape;
}

/**
 * The clean house, built from the plan alone: floors, ceilings, walls with their doors, windows,
 * mirrors and railings, stairs and balconies. Solids that share a look are merged into one mesh.
 */
export function CleanModel({ plan, faded = false, seeThrough = false }: { plan: Floorplan; faded?: boolean; seeThrough?: boolean }) {
  const { meshes, surfaces } = useMemo(() => {
    const { solids, surfaces } = houseModel(plan);
    // one mesh per look: material and paint
    const byMat = new Map<string, THREE.BufferGeometry[]>();
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
    for (const s of solids) {
      const g = new THREE.BoxGeometry(...s.s);
      g.applyMatrix4(m.compose(new THREE.Vector3(...s.c), q.setFromEuler(e.set(0, s.ry, s.rz ?? 0, 'YZX')), new THREE.Vector3(1, 1, 1)));
      const key = s.m + '|' + (s.color ?? '');
      byMat.set(key, [...(byMat.get(key) ?? []), g]);
    }
    const meshes = [...byMat].map(([mat, gs]) => {
      const merged = mergeGeometries(gs, false);
      gs.forEach((g) => g.dispose());
      const [m0, color] = mat.split('|') as [Material, string];
      return { mat, m: m0, color, geometry: merged };
    });
    const surf = surfaces.map((s) => {
      const shape = shapeOf(s.outline, s.holes);
      const geometry = s.kind === 'slab' ? new THREE.ExtrudeGeometry(shape, { depth: SLAB, bevelEnabled: false }) : new THREE.ShapeGeometry(shape);
      return { ...s, geometry };
    });
    return { meshes, surfaces: surf };
  }, [plan]);
  useEffect(() => () => {
    meshes.forEach((x) => x.geometry.dispose());
    surfaces.forEach((x) => x.geometry.dispose());
  }, [meshes, surfaces]);

  const angle = plan.angle ?? 0;
  const fade = (p: THREE.MeshStandardMaterialParameters) => (faded ? { ...p, transparent: true, opacity: Math.min(p.opacity ?? 1, 0.55), depthWrite: false } : p);
  return (
    <group userData={{ clean: true }}>
      {surfaces.map((s, i) => (
        <mesh
          key={i}
          geometry={s.geometry}
          // floors face up; ceilings are seen from below
          rotation={[s.kind === 'ceiling' ? Math.PI / 2 : -Math.PI / 2, 0, 0]}
          scale={s.kind === 'ceiling' ? [1, -1, 1] : [1, 1, 1]}
          position={[0, s.kind === 'slab' ? s.y - SLAB - 0.003 : s.y + (s.kind === 'ceiling' ? -0.002 : 0.002), 0]}
          receiveShadow
          castShadow={s.kind === 'slab' || s.kind === 'ceiling'}
          visible={!(seeThrough && s.kind === 'ceiling')}
          userData={{ surface: s.kind }}
        >
          {s.finish && s.kind !== 'ceiling' ? (
            // the texture is shared and cached: keep it when this material goes
            <meshStandardMaterial key="tex" dispose={null} {...fade({ color: '#ffffff', map: floorTexture(s.finish, angle).map, roughness: FLOOR_TYPES[s.finish.type].roughness })} side={THREE.DoubleSide} />
          ) : (
            <meshStandardMaterial key="plain" {...fade({ color: (s.kind === 'ceiling' && plan.style?.ceiling) || SURFACE[s.kind], roughness: 0.9 })} side={THREE.DoubleSide} />
          )}
        </mesh>
      ))}
      {meshes.map(({ mat, m, color, geometry }) => {
        const look = { ...LOOK[m], ...(color ? { color } : {}) };
        // see-through walls: still there for the light, but you can look through them
        const ghost = seeThrough && (m === 'wall' || m === 'trim');
        return (
          <mesh key={mat + (ghost ? '~' : '')} geometry={geometry} castShadow={m !== 'glass'} receiveShadow={!ghost} userData={{ material: m }}>
            <meshStandardMaterial {...fade(ghost ? { ...look, transparent: true, opacity: 0.16, depthWrite: false } : look)} />
          </mesh>
        );
      })}
    </group>
  );
}
