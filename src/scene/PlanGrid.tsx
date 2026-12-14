import { useMemo } from 'react';
import * as THREE from 'three';
import { rot, type Floorplan } from '../lib/floorplan';
import { gridOrigin } from '../lib/planEdit';

/**
 * The baseline grid: 0.5 m squares, darker every metre, laid on the floor you're looking at and
 * turned to the plan's main walls, so it lines up with the rooms.
 */
export function PlanGrid({ plan, cutaway }: { plan: Floorplan; cutaway: number }) {
  // the highest floor that's still in view under the cutaway
  const level = plan.levels.reduce((best, l, i) => (l.y < cutaway - 0.8 ? i : best), 0);
  const y = plan.levels[level]?.y ?? 0;
  const geo = useMemo(() => {
    const pts = plan.levels.flatMap((l) => l.rooms.flatMap((r) => r.outline)).map(([x, z]) => rot(x, z, -plan.angle));
    if (!pts.length) return undefined;
    // starts at the plan's corner, so the walls sit on grid lines
    const pad = 1.5, step = 0.5, [ox, oz] = gridOrigin(plan);
    const x0 = ox - Math.ceil(pad / step) * step, x1 = ox + Math.ceil((Math.max(...pts.map((p) => p[0])) - ox + pad) / step) * step;
    const z0 = oz - Math.ceil(pad / step) * step, z1 = oz + Math.ceil((Math.max(...pts.map((p) => p[1])) - oz + pad) / step) * step;
    const minor: number[] = [], major: number[] = [];
    const push = (arr: number[], a: [number, number], b: [number, number]) => {
      const [ax, az] = rot(a[0], a[1], plan.angle), [bx, bz] = rot(b[0], b[1], plan.angle);
      arr.push(ax, 0, az, bx, 0, bz);
    };
    for (let k = 0, x = x0; x <= x1 + 1e-6; k++, x = x0 + k * step) push(Math.round((x - ox) / step) % 2 === 0 ? major : minor, [x, z0], [x, z1]);
    for (let k = 0, z = z0; z <= z1 + 1e-6; k++, z = z0 + k * step) push(Math.round((z - oz) / step) % 2 === 0 ? major : minor, [x0, z], [x1, z]);
    const g = (a: number[]) => new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(a, 3));
    return { minor: g(minor), major: g(major) };
  }, [plan]);
  if (!geo) return null;
  return (
    <group position={[0, y + 0.006, 0]} renderOrder={2}>
      <lineSegments geometry={geo.minor} raycast={() => null}>
        <lineBasicMaterial color="#7f8894" transparent opacity={0.28} depthWrite={false} />
      </lineSegments>
      <lineSegments geometry={geo.major} raycast={() => null}>
        <lineBasicMaterial color="#9aa4b2" transparent opacity={0.55} depthWrite={false} />
      </lineSegments>
    </group>
  );
}
