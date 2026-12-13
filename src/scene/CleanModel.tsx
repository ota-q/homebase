import { useMemo } from 'react';
import * as THREE from 'three';
import { signedArea, type Floorplan, type Pt } from '../lib/floorplan';

const WALL = 0.1; // drawn wall thickness, m (outside the measured surface, so rooms keep their true size)

/** One wall box per outline edge, on the side away from the room. */
function wallBoxes(loop: Pt[], height: number, floorY: number) {
  const ccw = signedArea(loop) > 0;
  const n = loop.length;
  // at a convex corner the wall runs on past the corner to close it; at an inside corner it stops
  const convex = loop.map((b, i) => {
    const a = loop[(i - 1 + n) % n], c = loop[(i + 1) % n];
    const cross = (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]);
    return ccw ? cross > 0 : cross < 0;
  });
  return loop.map((a, i) => {
    const b = loop[(i + 1) % n], dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz), ux = dx / len, uz = dz / len;
    // outward = right of the direction for a counter-clockwise loop
    const ox = ccw ? uz : -uz, oz = ccw ? -ux : ux;
    const startExt = convex[i] ? WALL : 0, endExt = convex[(i + 1) % n] ? WALL : 0;
    const mid = (len + endExt - startExt) / 2;
    return {
      key: i,
      size: [len + startExt + endExt, height, WALL] as [number, number, number],
      position: [a[0] + ux * mid + (ox * WALL) / 2, floorY + height / 2, a[1] + uz * mid + (oz * WALL) / 2] as [number, number, number],
      rotationY: Math.atan2(-dz, dx),
    };
  });
}

function floorShape(outline: Pt[], holes: Pt[][]) {
  // ShapeGeometry lies in x/y; it's turned flat below, which maps shape (x, y) to world (x, −y)
  const shape = new THREE.Shape(outline.map(([x, z]) => new THREE.Vector2(x, -z)));
  shape.holes = holes.map((h) => new THREE.Path(h.map(([x, z]) => new THREE.Vector2(x, -z))));
  return new THREE.ShapeGeometry(shape);
}

/** The clean model: floors and plain walls built from the floor plan. Furniture goes in later. */
export function CleanModel({ plan, faded = false }: { plan: Floorplan; faded?: boolean }) {
  const parts = useMemo(
    () =>
      plan.rooms.map((r) => ({
        floor: floorShape(r.outline, r.holes),
        walls: [r.outline, ...r.holes].flatMap((loop, li) => wallBoxes(loop, plan.height, plan.floorY).map((w) => ({ ...w, key: `${li}-${w.key}` }))),
      })),
    [plan],
  );
  return (
    <group>
      {parts.map((p, i) => (
        <group key={i}>
          <mesh geometry={p.floor} rotation={[-Math.PI / 2, 0, 0]} position={[0, plan.floorY + 0.002, 0]} receiveShadow>
            <meshStandardMaterial color="#cbb89d" roughness={0.9} side={THREE.DoubleSide} transparent={faded} opacity={faded ? 0.6 : 1} />
          </mesh>
          {p.walls.map((w) => (
            <mesh key={w.key} position={w.position} rotation={[0, w.rotationY, 0]} castShadow receiveShadow>
              <boxGeometry args={w.size} />
              <meshStandardMaterial color="#f1ede6" roughness={0.95} transparent={faded} opacity={faded ? 0.55 : 1} />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  );
}
