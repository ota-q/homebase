import { useEffect, useRef, useState } from 'react';
import type { Scan } from '../db/schema';
import { disposeObject, fitToFloor, parseGlb } from './loadGlb';
import { scanObjects } from './scanSampling';
import * as THREE from 'three';

/**
 * One scan: outer group = saved alignment (x, y, z, yaw)
 *   > inner group = centres the scan with its floor at y = 0
 *     > model = the GLB, with the upright (tilt) fix.
 * The original file is never changed; only the alignment is saved.
 */
export function ScanModel({ scan, data, onError, faded = false, onLoaded }: { scan: Scan; data: ArrayBuffer; onError: (e: unknown) => void; faded?: boolean; onLoaded?: () => void }) {
  const [model, setModel] = useState<THREE.Group>();
  const inner = useRef<THREE.Group>(null);

  useEffect(() => {
    let alive = true, loaded: THREE.Group | undefined;
    parseGlb(data).then(
      (m) => (alive ? setModel((loaded = m)) : disposeObject(m)),
      (e) => alive && onError(e),
    );
    return () => {
      alive = false;
      if (loaded) disposeObject(loaded);
    };
  }, [data, onError]);

  useEffect(() => {
    if (!model || !inner.current) return;
    fitToFloor(model, inner.current, scan.tilt);
    scanObjects.set(scan.id, inner.current);
    onLoaded?.();
    return () => {
      scanObjects.delete(scan.id);
    };
  }, [model, scan.tilt, scan.id]);

  // Faded: see-through, so the clean model shows inside the raw scan.
  useEffect(() => {
    model?.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      const m = o.material as THREE.MeshStandardMaterial;
      m.transparent = faded;
      m.opacity = faded ? 0.35 : 1;
      m.depthWrite = !faded;
      m.needsUpdate = true;
      o.castShadow = !faded;
    });
  }, [model, faded]);

  const { x, y, z, yaw } = scan.align;
  return (
    <group position={[x, y, z]} rotation={[0, yaw, 0]} visible={scan.visible} userData={{ scanId: scan.id }}>
      <group ref={inner}>{model && <primitive object={model} />}</group>
    </group>
  );
}
