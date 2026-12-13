import { useCallback, useState } from 'react';
import * as THREE from 'three';
import { Canvas, type ThreeEvent } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { useScans } from '../store/useScans';
import { useView } from '../store/useView';
import { Cutaway } from './Cutaway';
import { Lighting } from './Lighting';
import { SampleRoom } from './SampleRoom';
import { ScanModel } from './ScanModel';

const TARGET: [number, number, number] = [0, 0.8, 0];

export function Viewport({ onMessage }: { onMessage: (m: string) => void }) {
  const { scans, data } = useScans();
  const cutaway = useView((s) => s.cutaway);
  const [target] = useState(TARGET);
  const onError = useCallback((e: unknown) => {
    console.error(e);
    onMessage('Could not read a scan. Export it as GLB.');
  }, [onMessage]);

  // A tap (not a drag) on a surface moves the selected lamp there, offset along the surface normal.
  const onClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (e.delta > 6) return;
    const hit = e.intersections.find((h) => h.point.y <= cutaway && h.object.visible);
    if (!hit?.face) return;
    const { selectedLamp, lamps, updateLamp } = useView.getState();
    const id = lamps.find((l) => l.id === selectedLamp)?.id ?? lamps[0]?.id;
    if (!id) return;
    const n = hit.face.normal.clone().transformDirection(hit.object.matrixWorld);
    if (n.dot(e.ray.direction) > 0) n.negate();
    updateLamp(id, { position: hit.point.clone().addScaledVector(n, 0.2).toArray() as [number, number, number] });
  };

  const shown = scans.filter((s) => data[s.id]);
  return (
    <Canvas
      shadows="soft"
      dpr={[1, 2]}
      camera={{ position: [4.5, 4, 5], fov: 50, near: 0.05, far: 300 }}
      gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping }}
    >
      <Cutaway height={cutaway} />
      <Lighting target={target} />
      <group onClick={onClick}>
        {shown.length ? shown.map((s) => <ScanModel key={s.id} scan={s} data={data[s.id]} onError={onError} />) : <SampleRoom />}
      </group>
      <OrbitControls makeDefault target={target} />
    </Canvas>
  );
}
