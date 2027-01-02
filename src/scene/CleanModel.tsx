import { useEffect, useMemo, useRef } from 'react';
import { useGhost } from './ghost';
import { WishMark, WISH_OPACITY, WISH_TINT } from './WishMark';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { MirrorGlass } from './MirrorGlass';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Floorplan, Pt, WallLook } from '../lib/floorplan';
import { lookKey, wallTexture } from './wallTextures';
import { FLOOR_TYPES } from '../lib/floors';
import { floorTexture } from './floorTextures';
import { finishTexture, roomEnv } from './finishTextures';
import { useThree } from '@react-three/fiber';
import { useView } from '../store/useView';
import { houseModel, SLAB, type Material, type Surface } from '../lib/houseModel';

const LOOK: Record<Material, THREE.MeshStandardMaterialParameters> = {
  wall: { color: '#e9e9ea', roughness: 0.95 },
  trim: { color: '#f4f4f2', roughness: 0.55 },
  frame: { color: '#d6d8dc', roughness: 0.6 },
  glass: { color: '#cfd8e0', roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.25, depthWrite: false },
  // frosted: milky and soft, you see shapes through it but not detail
  frosted: { color: '#eef2f4', roughness: 0.9, metalness: 0, transparent: true, opacity: 0.62, depthWrite: false },
  door: { color: '#b9b3aa', roughness: 0.7 },
  doorWood: { color: '#9b7653', roughness: 0.6 },
  doorMetal: { color: '#8a8f96', roughness: 0.32, metalness: 0.75 },
  mirror: { color: '#f2f4f7', roughness: 0.03, metalness: 1 },
  rail: { color: '#2c2f34', roughness: 0.4, metalness: 0.6 },
  // door handles: brushed metal (steel unless painted another finish), and a keyhole's dark slot
  hardware: { color: '#c4c6c9', roughness: 0.28, metalness: 0.9 },
  keyhole: { color: '#0d0d0e', roughness: 0.6 },
  stair: { color: '#a58c6f', roughness: 0.8 },
  stairConcrete: { color: '#9c9c98', roughness: 0.95 },
  stairWhite: { color: '#efefed', roughness: 0.7 },
  stairBlack: { color: '#26282c', roughness: 0.5, metalness: 0.4 },
};
/** Depth of a floor's finish layer, m (half an inch): only this much of a floor takes its wood, tile or carpet. */
const INLAY = 0.0127;
const SURFACE: Record<Surface['kind'], string> = { floor: '#bfae96', slab: '#bfae96', deck: '#8d7f70', ceiling: '#f3f3f4', zone: '#bfae96' };

/** A box with its edges rounded off by `r`; indexed like the boxes it's merged with. */
function roundedPart(s: [number, number, number], r: number) {
  const g = new RoundedBoxGeometry(s[0], s[1], s[2], 2, Math.max(0.001, Math.min(r, Math.min(...s) / 2 - 1e-3)));
  return g.index ? g : mergeVertices(g);
}

/** A cylinder filling a box of size `s`, its axis along the box's x or z (door handles). */
function roundPart(axis: 'x' | 'z', s: [number, number, number]) {
  const g = new THREE.CylinderGeometry(0.5, 0.5, 1, 20);
  if (axis === 'x') g.rotateZ(Math.PI / 2); else g.rotateX(Math.PI / 2);
  g.scale(...s);
  return g;
}

/** A prism `h` high over a footprint (x/z), centred on its height, its edges rounded off by `r` if given (inside
 * the footprint and height: the same size either way); indexed like the boxes it's merged with. */
function prismPart(poly: Pt[], h: number, r = 0) {
  const ccw = poly.reduce((a, p, i) => { const q = poly[(i + 1) % poly.length]; return a + p[0] * -q[1] - q[0] * -p[1]; }, 0) > 0;
  const pts = (ccw ? poly : [...poly].reverse()).map(([x, z]) => new THREE.Vector2(x, -z));
  const b = Math.max(0, Math.min(r, h / 2 - 1e-3));
  const g = new THREE.ExtrudeGeometry(new THREE.Shape(pts), b > 0
    ? { depth: h - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: 3, curveSegments: 1 }
    : { depth: h, bevelEnabled: false });
  g.rotateX(-Math.PI / 2);
  g.translate(0, b > 0 ? -(h - 2 * b) / 2 : -h / 2, 0);
  g.setIndex([...Array(g.attributes.position.count).keys()]);
  return g;
}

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
/**
 * `seeThrough`: every main wall, or only those listed in `near` (the side of the house nearest the camera): their
 * walls are kept apart so each can fade on its own.
 */
export function CleanModel({ plan, faded = false, seeThrough = false, near }: { plan: Floorplan; faded?: boolean; seeThrough?: boolean; near?: string[] }) {
  // Nearest: which walls fade changes as the view turns, so walls are merged afresh into two lots (faded and not)
  // each time the near side changes, rather than kept as a mesh per wall (dozens more meshes, each drawn again
  // into every light's shadows)
  const nearKey = near ? near.join(',') : undefined;
  // metal (door frames, rails, stair steel) needs a room to reflect, or it renders near-black
  const gl = useThree((t) => t.gl), env = useMemo(() => roomEnv(gl), [gl]);
  const { parts, surfaces, mirrors, wished } = useMemo(() => {
    const { solids, surfaces } = houseModel(plan);
    // one mesh per look: material and paint
    const byMat = new Map<string, THREE.BufferGeometry[]>(), looks = new Map<string, WallLook>();
    const wishes = new Map<string, Map<string, THREE.BufferGeometry[]>>();
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
    for (const s of solids) {
      const g = s.poly ? prismPart(s.poly, s.s[1], s.round) : s.cyl ? roundPart(s.cyl, s.s) : s.round ? roundedPart(s.s, s.round) : new THREE.BoxGeometry(...s.s);
      g.applyMatrix4(m.compose(new THREE.Vector3(...s.c), q.setFromEuler(e.set(0, s.ry, s.rz ?? 0, 'YZX')), new THREE.Vector3(1, 1, 1)));
      let key = s.m + '|' + (s.color ?? '');
      if (s.look) {
        // a faced wall: UVs in metres, u along each face (left to right as you look at it), v up it
        key += '|' + lookKey(s.look);
        looks.set(key, s.look);
        const pos = g.attributes.position, nor = g.attributes.normal, uv = g.attributes.uv;
        for (let k = 0; k < pos.count; k++) {
          const nx = nor.getX(k), ny = nor.getY(k), nz = nor.getZ(k), x = pos.getX(k), y = pos.getY(k), z = pos.getZ(k);
          if (Math.abs(ny) > 0.5) uv.setXY(k, x, z);
          else { const L = Math.hypot(nx, nz) || 1; uv.setXY(k, (x * nz - z * nx) / L, y); }
        }
      }
      g.userData.edge = s.edge;
      // a wishlist door's leaf is drawn apart, see-through and sparkling
      if (s.wish) { const w = wishes.get(s.wish) ?? new Map<string, THREE.BufferGeometry[]>(); w.set(key, [...(w.get(key) ?? []), g]); wishes.set(s.wish, w); continue; }
      byMat.set(key, [...(byMat.get(key) ?? []), g]);
    }
    const parts = [...byMat].map(([mat, gs]) => {
      const [m0, color] = mat.split('|') as [Material, string];
      return { mat, m: m0, color, gs, look: looks.get(mat) };
    });
    const surf = surfaces.map((s) => {
      const shape = shapeOf(s.outline, s.holes);
      // an upper floor is a slab, its top (INLAY) left for the finish; anything else is a sheet
      const geometry = s.kind === 'slab' ? new THREE.ExtrudeGeometry(shape, { depth: SLAB - INLAY, bevelEnabled: false }) : new THREE.ShapeGeometry(shape);
      const top = s.kind === 'ceiling' ? geometry : s.kind === 'slab' ? new THREE.ExtrudeGeometry(shape, { depth: INLAY, bevelEnabled: false }) : new THREE.ShapeGeometry(shape);
      return { ...s, geometry, top };
    });
    // mirrors hung on walls: real reflecting glass on the face toward the room
    const mirrors = solids.filter((x) => x.m === 'mirror' && x.face && !x.rz);
    const wished = [...wishes].map(([id, w]) => ({ id, parts: [...w].map(([mat, gs]) => ({ mat, m: mat.split('|')[0] as Material, color: mat.split('|')[1] || undefined, geometry: mergeGeometries(gs, false) })) }));
    return { parts, surfaces: surf, mirrors, wished };
  }, [plan]);
  useEffect(() => () => {
    parts.forEach((x) => x.gs.forEach((g) => g.dispose()));
    surfaces.forEach((x) => { x.geometry.dispose(); x.top.dispose(); });
    wished.forEach((w) => w.parts.forEach((x) => x.geometry.dispose()));
  }, [parts, surfaces, wished]);
  // one mesh per look, and per faded or not: see-through fades every wall, Nearest only those on the near side
  const meshes = useMemo(() => {
    const fades = new Set(nearKey ? nearKey.split(',') : []);
    return parts.flatMap(({ mat, m, color, gs, look }) => {
      const wally = m === 'wall' || m === 'trim';
      const lots = [false, true].map((ghost) => gs.filter((g) => (nearKey !== undefined && wally ? !!g.userData.edge && fades.has(g.userData.edge as string) : wally && seeThrough) === ghost));
      return lots.flatMap((gs2, k) => (gs2.length ? [{ mat, m, color, look, ghost: k === 1, geometry: mergeGeometries(gs2, false) }] : []));
    });
  }, [parts, nearKey, seeThrough]);
  useEffect(() => () => meshes.forEach((x) => x.geometry.dispose()), [meshes]);

  const angle = plan.angle ?? 0;
  // the ceilings: painted, or in a material of their own; translucent when asked, so the rooms show through from above
  const ceilSee = useView((s) => s.ceilings === 'see'), ceilOp = useView((s) => s.ceilingOpacity);
  const ceilLook = plan.style?.ceilingLook, ceilTex = ceilLook && ceilLook.kind !== 'paint' ? wallTexture(ceilLook) : null;
  const ceilingMat = (color: string) => ({
    ...(ceilTex ? { color: '#ffffff', map: ceilTex.map, roughness: ceilTex.roughness } : { color, map: null, roughness: 0.9 }),
    ...(ceilSee ? { transparent: true, opacity: Math.max(0.1, Math.min(0.9, ceilOp)), depthWrite: false } : {}),
  });
  const ceilKey = `${ceilTex?.map.uuid ?? 'paint'}|${ceilSee}`;
  const fade = (p: THREE.MeshStandardMaterialParameters) => (faded ? { ...p, transparent: true, opacity: Math.min(p.opacity ?? 1, 0.55), depthWrite: false } : p);
  return (
    <group userData={{ clean: true }}>
      {surfaces.map((s, i) => {
        const ceilingColor = plan.style?.ceiling || SURFACE.ceiling;
        if (s.kind === 'ceiling') {
          return (
            <mesh
              key={i} geometry={s.geometry} rotation={[Math.PI / 2, 0, 0]} scale={[1, -1, 1]} position={[0, s.y - 0.002, 0]}
              receiveShadow castShadow visible={!seeThrough} userData={{ surface: 'ceiling' }}
            >
              <meshStandardMaterial key={ceilKey} dispose={null} {...fade(ceilingMat(ceilingColor))} side={THREE.DoubleSide} />
            </mesh>
          );
        }
        // a floor zone: just its finish, lying on the room's floor
        if (s.kind === 'zone') {
          return (
            <mesh key={i} geometry={s.top} rotation={[-Math.PI / 2, 0, 0]} position={[0, s.y + 0.002, 0]} receiveShadow userData={{ surface: 'zone' }}>
              <meshStandardMaterial key="tex" dispose={null} {...fade({ color: '#ffffff', map: floorTexture(s.finish!, angle).map, roughness: FLOOR_TYPES[s.finish!.type].roughness, polygonOffset: true, polygonOffsetFactor: -2 })} side={THREE.FrontSide} />
            </mesh>
          );
        }
        // the floor's finish is only its top layer (about 13 mm, half an inch); what's under it is plain:
        // an upper floor's slab shows the ceiling paint from below, a ground floor or deck its own colour
        return (
          <group key={i}>
            <mesh geometry={s.top} rotation={[-Math.PI / 2, 0, 0]} position={[0, s.y + 0.002 - (s.kind === 'slab' ? INLAY : 0), 0]} receiveShadow userData={{ surface: s.kind }}>
              {s.finish ? (
                // the texture is shared and cached: keep it when this material goes
                <meshStandardMaterial key="tex" dispose={null} {...fade({ color: '#ffffff', map: floorTexture(s.finish, angle).map, roughness: FLOOR_TYPES[s.finish.type].roughness })} side={THREE.FrontSide} />
              ) : (
                <meshStandardMaterial key="plain" {...fade({ color: SURFACE[s.kind], roughness: 0.9 })} side={THREE.FrontSide} />
              )}
            </mesh>
            <mesh
              geometry={s.geometry} rotation={[-Math.PI / 2, 0, 0]}
              position={[0, s.kind === 'slab' ? s.y + 0.002 - SLAB : s.y - INLAY, 0]}
              receiveShadow castShadow={s.kind === 'slab'} userData={{ surface: s.kind === 'slab' ? 'ceiling' : s.kind }}
            >
              {s.kind === 'slab'
                ? <meshStandardMaterial key={ceilKey} dispose={null} {...fade(ceilingMat(ceilingColor))} side={THREE.DoubleSide} />
                : <meshStandardMaterial key="under" {...fade({ color: SURFACE[s.kind], roughness: 0.9 })} side={THREE.BackSide} />}
            </mesh>
          </group>
        );
      })}
      {meshes.map(({ mat, m, color, ghost, geometry, look: faced }) => {
        // a wooden door shows grain; its paint (if any) tints it; a faced wall shows its concrete, tile, paper or wood
        const wt = faced ? wallTexture(faced) : null;
        const grain = m === 'doorWood' ? finishTexture('oak') : wt?.map ?? null;
        const look = wt ? { ...LOOK[m], map: wt.map, color: '#ffffff', roughness: wt.roughness } : { ...LOOK[m], ...(grain ? { map: grain, color: color || '#ffffff' } : color ? { color } : {}) };
        // see-through walls: still there for the light, but you can look through them
        const shine = (LOOK[m].metalness ?? 0) >= 0.4 ? { envMap: env } : {};
        return (
          <mesh key={mat + (ghost ? '~' : '')} geometry={geometry} castShadow={m !== 'glass' && m !== 'frosted'} receiveShadow={!ghost} userData={{ material: m, ghost }}>
            <meshStandardMaterial dispose={grain ? null : undefined} {...fade(ghost ? { ...look, ...shine, transparent: true, opacity: 0.16, depthWrite: false } : { ...look, ...shine })} />
          </mesh>
        );
      })}
      {wished.map((w) => <WishDoor key={w.id} parts={w.parts} env={env} />)}
      {!faded && mirrors.map((x, i) => {
        // just in front of the glass, on the room's side; turned round when the room is on its back
        const o = (x.s[2] / 2 + 0.0015) * x.face!, sin = Math.sin(x.ry), cos = Math.cos(x.ry);
        return <MirrorGlass key={'mg' + i} w={x.s[0]} h={x.s[1]} position={[x.c[0] + sin * o, x.c[1], x.c[2] + cos * o]} rotation={[0, x.ry + (x.face! < 0 ? Math.PI : 0), 0]} />;
      })}
    </group>
  );
}

/** A door on the wishlist: its leaf and handle, see-through yellow with sparkles on it and a star over it. */
function WishDoor({ parts, env }: { parts: { mat: string; m: Material; color?: string; geometry: THREE.BufferGeometry }[]; env: THREE.Texture }) {
  const ref = useRef<THREE.Group>(null);
  useGhost(ref, true, WISH_OPACITY, WISH_TINT);
  const box = useMemo(() => {
    const b = new THREE.Box3();
    for (const p of parts) { p.geometry.computeBoundingBox(); b.union(p.geometry.boundingBox!); }
    return b;
  }, [parts]);
  return (
    <group ref={ref}>
      {parts.map((p) => {
        const grain = p.m === 'doorWood' ? finishTexture('oak') : null;
        const look = { ...LOOK[p.m], ...(grain ? { map: grain, color: p.color || '#ffffff' } : p.color ? { color: p.color } : {}) };
        return (
          <mesh key={p.mat} geometry={p.geometry} castShadow userData={{ material: p.m }}>
            <meshStandardMaterial dispose={grain ? null : undefined} {...look} {...((LOOK[p.m].metalness ?? 0) >= 0.4 ? { envMap: env } : {})} />
          </mesh>
        );
      })}
      <WishMark min={box.min.toArray()} max={box.max.toArray()} target={ref} />
    </group>
  );
}
