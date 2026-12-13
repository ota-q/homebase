import { useEffect, useRef, useState } from 'react';
import type { Scan } from '../db/schema';
import { disposeObject, fitToFloor, fullGeometry, parseGlb } from './loadGlb';
import { scanObjects } from './scanSampling';
import * as THREE from 'three';
import type { PlanMask } from '../lib/planMask';


/** Show only the triangles inside the plan (shares the vertex data; only the index is new). */
function trim(root: THREE.Object3D, mask: PlanMask | undefined) {
  root.updateMatrixWorld(true);
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const full = fullGeometry(o);
    const old = o.geometry as THREE.BufferGeometry;
    if (!mask) {
      if (old !== full) { o.geometry = full; old.disposeBoundsTree?.(); old.dispose(); delete o.userData.full; }
      return;
    }
    const pos = full.attributes.position, idx = full.index, n = idx ? idx.count : pos.count;
    const keep: number[] = [];
    for (let t = 0; t + 2 < n; t += 3) {
      const i0 = idx ? idx.getX(t) : t, i1 = idx ? idx.getX(t + 1) : t + 1, i2 = idx ? idx.getX(t + 2) : t + 2;
      a.fromBufferAttribute(pos, i0).applyMatrix4(o.matrixWorld);
      b.fromBufferAttribute(pos, i1).applyMatrix4(o.matrixWorld);
      c.fromBufferAttribute(pos, i2).applyMatrix4(o.matrixWorld);
      if (mask.inside((a.x + b.x + c.x) / 3, (a.y + b.y + c.y) / 3, (a.z + b.z + c.z) / 3)) keep.push(i0, i1, i2);
    }
    if (keep.length === n) {
      if (old !== full) { o.geometry = full; old.disposeBoundsTree?.(); old.dispose(); delete o.userData.full; }
      return;
    }
    const g = new THREE.BufferGeometry();
    for (const [k, v] of Object.entries(full.attributes)) g.setAttribute(k, v);
    g.setIndex(pos.count > 65535 ? new THREE.Uint32BufferAttribute(keep, 1) : new THREE.Uint16BufferAttribute(keep, 1));
    g.computeBoundsTree?.();
    o.userData.full = full;
    o.geometry = g;
    if (old !== full) { old.disposeBoundsTree?.(); old.dispose(); }
  });
}

/**
 * One scan: outer group = saved alignment (x, y, z, yaw)
 *   > inner group = centres the scan with its floor at y = 0
 *     > model = the GLB, with the upright (tilt) fix.
 * The original file is never changed; only the alignment is saved.
 */
export function ScanModel({ scan, data, onError, faded = false, onLoaded, mask }: { scan: Scan; data: ArrayBuffer; onError: (e: unknown) => void; faded?: boolean; onLoaded?: () => void; mask?: PlanMask }) {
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

  // Hide what lies outside the plan; wait for nudges to settle before redoing it.
  const { x, y, z, yaw } = scan.align;
  useEffect(() => {
    if (!model || !inner.current) return;
    const root = inner.current;
    const t = setTimeout(() => trim(root, mask), mask ? 250 : 0);
    return () => clearTimeout(t);
  }, [model, mask, x, y, z, yaw, scan.tilt]);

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

  return (
    <group position={[x, y, z]} rotation={[0, yaw, 0]} visible={scan.visible} userData={{ scanId: scan.id }}>
      <group ref={inner}>{model && <primitive object={model} />}</group>
    </group>
  );
}
