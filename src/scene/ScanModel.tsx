import { useEffect, useRef, useState } from 'react';
import type * as THREE from 'three';
import type { Scan } from '../db/schema';
import { disposeObject, fitToFloor, parseGlb } from './loadGlb';

/**
 * One scan: outer group = saved alignment (x, y, z, yaw)
 *   > inner group = centres the scan with its floor at y = 0
 *     > model = the GLB, with the upright (tilt) fix.
 * The original file is never changed; only the alignment is saved.
 */
export function ScanModel({ scan, data, onError }: { scan: Scan; data: ArrayBuffer; onError: (e: unknown) => void }) {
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
    if (model && inner.current) fitToFloor(model, inner.current, scan.tilt);
  }, [model, scan.tilt]);

  const { x, y, z, yaw } = scan.align;
  return (
    <group position={[x, y, z]} rotation={[0, yaw, 0]} visible={scan.visible} userData={{ scanId: scan.id }}>
      <group ref={inner}>{model && <primitive object={model} />}</group>
    </group>
  );
}
