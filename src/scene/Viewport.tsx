import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { planMask } from '../lib/planMask';
import * as THREE from 'three';
import { Canvas, useThree, type ThreeEvent } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { useScans } from '../store/useScans';
import { useView } from '../store/useView';
import { Cutaway } from './Cutaway';
import { Lighting } from './Lighting';
import { SampleRoom } from './SampleRoom';
import { ScanModel } from './ScanModel';
import { CleanModel } from './CleanModel';
import { cameraRef } from './cameraRef';
import { usePlan } from '../store/usePlan';
import { useStitch } from '../store/useStitch';

const TARGET: [number, number, number] = [0, 0.8, 0];

/** Point the camera at everything shown whenever `frameKey` changes. */
function Framer({ frameKey, content }: { frameKey: number; content: React.RefObject<THREE.Group | null> }) {
  const camera = useThree((s) => s.camera);
  const controls = useThree((s) => s.controls) as unknown as { target: THREE.Vector3; update: () => void } | null;
  useEffect(() => {
    if (!frameKey || !content.current || !controls) return;
    const box = new THREE.Box3();
    content.current.updateMatrixWorld(true);
    content.current.traverse((o) => {
      if (o instanceof THREE.Mesh && isShown(o)) {
        o.geometry.computeBoundingBox();
        box.union(o.geometry.boundingBox!.clone().applyMatrix4(o.matrixWorld));
      }
    });
    if (box.isEmpty()) return;
    const c = box.getCenter(new THREE.Vector3()), r = box.getSize(new THREE.Vector3()).length() / 2;
    const dir = camera.position.clone().sub(controls.target).normalize();
    controls.target.set(c.x, Math.min(c.y, 1), c.z);
    camera.position.copy(controls.target).addScaledVector(dir, Math.max(2, r * 2.2));
    controls.update();
  }, [frameKey, camera, controls, content]);
  return null;
}

function ShareCamera() {
  cameraRef.current = useThree((s) => s.camera);
  return null;
}

export function Viewport({ onMessage }: { onMessage: (m: string) => void }) {
  const { scans, data } = useScans();
  const cutaway = useView((s) => s.cutaway);
  const display = useView((s) => s.display);
  const plan = usePlan((s) => s.plan);
  const editing = usePlan((s) => s.editing);
  const trimScans = useView((s) => s.trimScans);
  // trim to the plan once editing is done (not on every drag)
  const [maskPlan, setMaskPlan] = useState(plan);
  useEffect(() => { if (!editing) setMaskPlan(plan); }, [plan, editing]);
  const mask = useMemo(() => (trimScans && maskPlan?.levels.some((l) => l.rooms.length) ? planMask(maskPlan) : undefined), [maskPlan, trimScans]);
  const results = useStitch((s) => s.results);
  const content = useRef<THREE.Group>(null);
  const [frameKey, reframe] = useReducer((x: number) => x + 1, 0);
  // re-frame after stitching and when a plan appears
  const planId = plan?.id;
  useEffect(() => {
    if (results.length || planId) reframe();
  }, [results, planId]);
  const [target] = useState(TARGET);
  const onError = useCallback((e: unknown) => {
    console.error(e);
    onMessage('Could not read a scan. Export it as GLB.');
  }, [onMessage]);

  // A tap (not a drag) on a surface moves the selected lamp there, offset along the surface normal.
  const onClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (e.delta > 6) return;
    const hit = e.intersections.find((h) => h.point.y <= cutaway && isShown(h.object));
    if (!hit?.face) return;
    const { selectedLamp, lamps, updateLamp } = useView.getState();
    const id = lamps.find((l) => l.id === selectedLamp)?.id ?? lamps[0]?.id;
    if (!id) return;
    const n = hit.face.normal.clone().transformDirection(hit.object.matrixWorld);
    if (n.dot(e.ray.direction) > 0) n.negate();
    updateLamp(id, { position: hit.point.clone().addScaledVector(n, 0.2).toArray() as [number, number, number] });
  };

  const shown = scans.filter((s) => data[s.id]);
  const showPlan = !!plan && display !== 'scans';
  const showScans = !showPlan || display === 'both';
  return (
    <Canvas
      shadows="soft"
      dpr={[1, 2]}
      camera={{ position: [4.5, 4, 5], fov: 50, near: 0.05, far: 300 }}
      gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping }}
    >
      <Cutaway height={cutaway} />
      <Lighting target={target} />
      <ShareCamera />
      <Framer frameKey={frameKey} content={content} />
      <group onClick={onClick} ref={content}>
        {showPlan && <CleanModel plan={plan} />}
        {/* scans stay mounted when hidden, so they don't reload when switching views */}
        <group visible={showScans}>
          {shown.length
            ? shown.map((s) => <ScanModel key={s.id} scan={s} data={data[s.id]} onError={onError} faded={showPlan} onLoaded={reframe} mask={mask} />)
            : !showPlan && <SampleRoom />}
        </group>
      </group>
      <OrbitControls makeDefault target={target} />
    </Canvas>
  );
}

/** Visible all the way up (three's raycaster also hits objects inside hidden groups). */
function isShown(o: THREE.Object3D | null): boolean {
  for (; o; o = o.parent) if (!o.visible) return false;
  return true;
}
