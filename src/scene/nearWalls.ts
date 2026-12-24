import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { create } from 'zustand';
import type { Floorplan } from '../lib/floorplan';
import { houseModel, wallsFacing, type WallEdge } from '../lib/houseModel';

type Pt = [number, number];

/**
 * The walls see-through right now (keys of WallEdge): with Walls on Nearest, the ones between the camera and the
 * house nearest it (`keys`, which the walls are drawn by); and of the see-through walls, those facing the camera
 * (`facing`: the camera is on their outer side, so they stand between you and the room). What stands against a
 * facing wall fades with it; what stands against the far side of a room, seen through it, doesn't.
 */
export const useNearWalls = create<{ keys: string[]; facing: string[]; edges: WallEdge[] }>(() => ({ keys: [], facing: [], edges: [] }));

const same = (a: string[], b: string[]) => a.length === b.length && a.every((k, i) => k === b[i]);

/** Keeps useNearWalls up to date as the view turns (a few times a second); clears it with Walls on Solid. */
export function NearWalls({ plan, walls }: { plan: Floorplan; walls: 'solid' | 'see' | 'near' }) {
  const camera = useThree((s) => s.camera);
  const on = walls !== 'solid';
  const edges = useMemo(() => (on ? houseModel(plan).edges : []), [plan, on]);
  useEffect(() => { useNearWalls.setState({ edges, keys: [], facing: [] }); }, [edges, walls]);
  const n = useRef(0);
  useFrame(() => {
    if (!on || n.current++ % 4) return;
    const cam: [number, number, number] = [camera.position.x, camera.position.y, camera.position.z];
    const keys = walls === 'near' ? wallsFacing(edges, cam, plan) : [];
    const facing = walls === 'near' ? keys : facingWalls(edges, cam);
    const was = useNearWalls.getState();
    if (!same(keys, was.keys) || !same(facing, was.facing)) useNearWalls.setState({ keys, facing });
  });
  return null;
}

/** The walls whose outer side the camera is on (keys of WallEdge). */
export function facingWalls(edges: WallEdge[], [x, , z]: [number, number, number]): string[] {
  return edges.filter((e) => (x - e.a[0]) * e.out[0] + (z - e.a[1]) * e.out[1] > 0.02).map((e) => e.key);
}

const segPt = (p: Pt, a: Pt, b: Pt) => {
  const dx = b[0] - a[0], dz = b[1] - a[1], L2 = dx * dx + dz * dz || 1e-12;
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / L2));
  return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dz);
};
const cross = (o: Pt, a: Pt, b: Pt) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
/** The gap between two segments on the floor (0 where they cross). */
export function segGap(a: Pt, b: Pt, c: Pt, d: Pt): number {
  if (cross(a, b, c) * cross(a, b, d) < 0 && cross(c, d, a) * cross(c, d, b) < 0) return 0;
  return Math.min(segPt(a, c, d), segPt(b, c, d), segPt(c, a, b), segPt(d, a, b));
}

/**
 * Does an outline on the floor (a piece's or a light's, world x/z), at height y, stand within `gap` of one of the
 * walls `keys` names (reaching into it counts)? Measured from its own edges, so a piece in a corner goes with the
 * wall it's against and not with the one beside it.
 */
export function againstWalls(keys: string[], edges: WallEdge[], outline: Pt[], y: number, gap: number): boolean {
  if (!keys.length || !outline.length) return false;
  return edges.some((e) => keys.includes(e.key) && y >= e.y0 - 0.05 && y <= e.y1 + 0.05 &&
    outline.some((c, i) => segGap(c, outline[(i + 1) % outline.length], e.a, e.b) <= gap));
}

