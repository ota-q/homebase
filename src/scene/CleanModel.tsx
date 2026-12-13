import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { signedArea, type Floorplan, type Pt } from '../lib/floorplan';

const WALL = 0.1; // drawn wall thickness, m (outside the measured surface, so rooms keep their true size)

type Wall = { key: string; size: [number, number, number]; position: [number, number, number]; rotationY: number };
type Edge = { a: Pt; b: Pt; top: number };

/** One wall box per edge of a loop, on the side away from the room, as tall as that wall. */
function wallBoxes(loop: Pt[], heights: number[], floorY: number, key: string, skip: (e: Edge) => boolean): Wall[] {
  const ccw = signedArea(loop) > 0;
  const n = loop.length;
  // at a convex corner the wall runs on past the corner to close it; at an inside corner it stops
  const convex = loop.map((b, i) => {
    const a = loop[(i - 1 + n) % n], c = loop[(i + 1) % n];
    const cross = (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]);
    return ccw ? cross > 0 : cross < 0;
  });
  const out: Wall[] = [];
  loop.forEach((a, i) => {
    const b = loop[(i + 1) % n], h = heights[i] ?? 0, dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz);
    if (h < 0.05 || len < 1e-6 || skip({ a, b, top: floorY + h })) return;
    const ux = dx / len, uz = dz / len;
    // outward = right of the direction for a counter-clockwise loop
    const ox = ccw ? uz : -uz, oz = ccw ? -ux : ux;
    const startExt = convex[i] ? WALL : 0, endExt = convex[(i + 1) % n] ? WALL : 0;
    const mid = (len + endExt - startExt) / 2;
    out.push({
      key: `${key}-${i}`,
      size: [len + startExt + endExt, h, WALL],
      position: [a[0] + ux * mid + (ox * WALL) / 2, floorY + h / 2, a[1] + uz * mid + (oz * WALL) / 2],
      rotationY: Math.atan2(-dz, dx),
    });
  });
  return out;
}

/** Is this upper-floor wall already there, as the top of a taller wall from the floor below? */
function coveredBy(lower: Edge[]) {
  return (e: Edge) => {
    const ux = e.b[0] - e.a[0], uz = e.b[1] - e.a[1], L = Math.hypot(ux, uz);
    return lower.some((w) => {
      if (w.top < e.top - 0.15) return false;
      const vx = w.b[0] - w.a[0], vz = w.b[1] - w.a[1], V = Math.hypot(vx, vz);
      if (Math.abs(ux * vz - uz * vx) / (L * V) > 0.05) return false;
      return [e.a, e.b].every((p) => {
        const t = ((p[0] - w.a[0]) * vx + (p[1] - w.a[1]) * vz) / V;
        const d = Math.abs((p[0] - w.a[0]) * vz - (p[1] - w.a[1]) * vx) / V;
        return d < 0.12 && t > -0.12 && t < V + 0.12;
      });
    });
  };
}

function floorShape(outline: Pt[], holes: Pt[][], thickness = 0) {
  // the shape lies in x/y; it's turned flat below, which maps shape (x, y) to world (x, −y) and
  // extrudes upward (+z → +y), so a slab is drawn from its underside
  const shape = new THREE.Shape(outline.map(([x, z]) => new THREE.Vector2(x, -z)));
  shape.holes = holes.map((h) => new THREE.Path(h.map(([x, z]) => new THREE.Vector2(x, -z))));
  return thickness ? new THREE.ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: false }) : new THREE.ShapeGeometry(shape);
}

const SLAB = 0.2; // drawn thickness of an upper floor, m

/** The clean model: floors and plain walls built from the floor plan, every level. Furniture goes in later. */
export function CleanModel({ plan, faded = false }: { plan: Floorplan; faded?: boolean }) {
  const parts = useMemo(() => {
    const below: Edge[] = [];
    return plan.levels.map((lvl, li) => {
      const skip = coveredBy([...below]);
      const rooms = lvl.rooms.map((r, ri) => {
        const loops = [r.outline, ...r.holes], hs = [r.heights, ...r.holeHeights];
        return {
          floor: floorShape(r.outline, r.holes, li > 0 ? SLAB : 0),
          walls: loops.flatMap((loop, k) => wallBoxes(loop, hs[k], lvl.y, `${li}-${ri}-${k}`, skip)),
        };
      });
      for (const r of lvl.rooms)
        [r.outline, ...r.holes].forEach((loop, k) => {
          const hs = k === 0 ? r.heights : r.holeHeights[k - 1];
          loop.forEach((a, i) => below.push({ a, b: loop[(i + 1) % loop.length], top: lvl.y + (hs[i] ?? 0) }));
        });
      return { y: lvl.y, rooms, slab: li > 0 };
    });
  }, [plan]);
  useEffect(() => () => parts.forEach((l) => l.rooms.forEach((r) => r.floor.dispose())), [parts]);
  return (
    <group>
      {parts.map((lvl, li) =>
        lvl.rooms.map((p, i) => (
          <group key={`${li}-${i}`}>
            <mesh geometry={p.floor} rotation={[-Math.PI / 2, 0, 0]} position={[0, lvl.y + 0.002 - (lvl.slab ? SLAB : 0), 0]} receiveShadow castShadow={lvl.slab}>
              <meshStandardMaterial color="#cbb89d" roughness={0.9} side={THREE.DoubleSide} transparent={faded} opacity={faded ? 0.6 : 1} />
            </mesh>
            {p.walls.map((w) => (
              <mesh key={w.key} position={w.position} rotation={[0, w.rotationY, 0]} castShadow receiveShadow>
                <boxGeometry args={w.size} />
                <meshStandardMaterial color="#f1ede6" roughness={0.95} transparent={faded} opacity={faded ? 0.55 : 1} />
              </mesh>
            ))}
          </group>
        )),
      )}
    </group>
  );
}
