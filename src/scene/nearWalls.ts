import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { create } from 'zustand';
import type { Floorplan } from '../lib/floorplan';
import { houseModel, offWall, wallsFacing, type WallEdge } from '../lib/houseModel';

/** The walls between the camera and the house nearest it (keys of WallEdge), while only those are see-through. */
export const useNearWalls = create<{ keys: string[]; edges: WallEdge[] }>(() => ({ keys: [], edges: [] }));

/** Keeps useNearWalls up to date as the view turns (a few times a second); clears it when switched off. */
export function NearWalls({ plan, on }: { plan: Floorplan; on: boolean }) {
  const camera = useThree((s) => s.camera);
  const edges = useMemo(() => (on ? houseModel(plan).edges : []), [plan, on]);
  useEffect(() => { useNearWalls.setState({ edges, keys: [] }); }, [edges]);
  const n = useRef(0);
  useFrame(() => {
    if (!on || n.current++ % 4) return;
    const keys = wallsFacing(edges, [camera.position.x, camera.position.y, camera.position.z], plan);
    const was = useNearWalls.getState().keys;
    if (keys.length !== was.length || keys.some((k, i) => k !== was[i])) useNearWalls.setState({ keys });
  });
  return null;
}

/** Is a point (x, z), `reach` from it, against one of the near walls (and on that floor, from y0 to y1)? */
export function byNearWall(keys: string[], edges: WallEdge[], at: [number, number], reach: number, y: number): boolean {
  if (!keys.length) return false;
  return edges.some((e) => keys.includes(e.key) && y >= e.y0 - 0.05 && y <= e.y1 + 0.05 && (({ d, along }) => along && d <= reach)(offWall(e, at)));
}
