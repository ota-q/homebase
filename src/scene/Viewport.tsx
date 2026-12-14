import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import * as THREE from 'three';
import { Canvas, useThree, type ThreeEvent } from '@react-three/fiber';
import { Html, OrbitControls } from '@react-three/drei';
import { planMask } from '../lib/planMask';
import { inRoom, levelAt, setRoom } from '../lib/planEdit';
import { labelPoint } from '../lib/planSvg';
import { placeFurniture, type Furniture } from '../lib/furniture';
import type { Plan } from '../db/schema';
import { useScans } from '../store/useScans';
import { useView } from '../store/useView';
import { usePlan } from '../store/usePlan';
import { useStitch } from '../store/useStitch';
import { useTool, ACTION_TOOLS } from '../store/useTool';
import { useLabel } from '../store/useLabel';
import { usePresets } from '../store/usePresets';
import { Cutaway } from './Cutaway';
import { Lighting } from './Lighting';
import { SampleRoom } from './SampleRoom';
import { ScanModel } from './ScanModel';
import { CleanModel } from './CleanModel';
import { FurniturePiece } from './FurnitureModel';
import { cameraRef } from './cameraRef';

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
    controls.target.set(c.x, Math.min(c.y, box.min.y + 1), c.z);
    // fit the narrower of the two view angles, so it fits a phone held upright too
    const cam = camera as THREE.PerspectiveCamera, v = ((cam.fov ?? 50) * Math.PI) / 360, h = Math.atan(Math.tan(v) * (cam.aspect ?? 1));
    camera.position.copy(controls.target).addScaledVector(dir, Math.max(2, r * 2.2, (r * 0.9) / Math.sin(Math.min(v, h))));
    controls.update();
  }, [frameKey, camera, controls, content]);
  return null;
}

function ShareCamera() {
  cameraRef.current = useThree((s) => s.camera);
  return null;
}

/** Furniture, draggable across its floor with the Furniture tool. */
function FurnitureLayer({ plan }: { plan: Plan }) {
  const { camera, gl } = useThree();
  const tool = useTool((s) => s.tool), selected = useTool((s) => s.selected);
  const [draft, setDraft] = useState<{ id: string; at: [number, number] }>();
  const furniture = plan.furniture ?? [];

  const onPointerDown = (e: ThreeEvent<PointerEvent>) => {
    if (tool !== 'furniture' || e.button > 0) return;
    let o: THREE.Object3D | null = e.object;
    while (o && !o.userData.furnitureId) o = o.parent;
    const f = furniture.find((x) => x.id === o?.userData.furnitureId);
    if (!f) return;
    e.stopPropagation();
    useTool.getState().set({ selected: f.id, armed: undefined });
    const y = plan.levels[f.level]?.y ?? 0;
    const floor = new THREE.Plane(new THREE.Vector3(0, 1, 0), -y), ray = new THREE.Raycaster(), hit = new THREE.Vector3();
    const at = (ev: PointerEvent) => {
      const r = gl.domElement.getBoundingClientRect();
      ray.setFromCamera(new THREE.Vector2(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1), camera);
      return ray.ray.intersectPlane(floor, hit) ? ([hit.x, hit.z] as [number, number]) : undefined;
    };
    const start = at(e.nativeEvent);
    if (!start) return;
    const off = [f.at[0] - start[0], f.at[1] - start[1]];
    let last: [number, number] | undefined;
    const move = (ev: PointerEvent) => {
      const p = at(ev);
      if (!p) return;
      last = [Math.round((p[0] + off[0]) * 100) / 100, Math.round((p[1] + off[1]) * 100) / 100];
      setDraft({ id: f.id, at: last });
    };
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      setDraft(undefined);
      if (!last) return;
      const cur = usePlan.getState().plan;
      if (cur) usePlan.getState().change({ ...cur, furniture: (cur.furniture ?? []).map((x) => (x.id === f.id ? { ...x, at: last! } : x)) });
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  };

  return (
    <group onPointerDown={onPointerDown}>
      {furniture.map((f) => {
        const shown: Furniture = draft?.id === f.id ? { ...f, at: draft.at } : f;
        return <FurniturePiece key={f.id} f={shown} y={plan.levels[f.level]?.y ?? 0} selected={tool === 'furniture' && selected === f.id} />;
      })}
    </group>
  );
}

/** Room names (and "Balcony") floating just above each floor. */
function RoomNames({ plan, cutaway }: { plan: Plan }  & { cutaway: number }) {
  const names = useMemo(
    () =>
      plan.levels.flatMap((l, li) =>
        l.rooms
          .filter((r) => r.name || r.kind === 'balcony')
          .map((r, ri) => ({ key: `${li}-${ri}`, text: r.name || 'Balcony', at: labelPoint(r.outline, r.holes), y: l.y + 0.05 })),
      ),
    [plan],
  );
  return (
    <>
      {names.filter((n) => n.y < cutaway).map((n) => (
        <Html key={n.key} position={[n.at[0], n.y, n.at[1]]} center zIndexRange={[5, 0]} className="roomname">
          {n.text}
        </Html>
      ))}
    </>
  );
}

export function Viewport({ onMessage }: { onMessage: (m: string) => void }) {
  const { scans, data } = useScans();
  const cutaway = useView((s) => s.cutaway);
  const display = useView((s) => s.display);
  const plan = usePlan((s) => s.plan);
  const editing = usePlan((s) => s.editing);
  const trimScans = useView((s) => s.trimScans);
  const tool = useTool((s) => s.tool);
  // trim to the plan once editing is done (not on every drag)
  const [maskPlan, setMaskPlan] = useState(plan);
  useEffect(() => { if (!editing) setMaskPlan(plan); }, [plan, editing]);
  const mask = useMemo(() => (trimScans && maskPlan?.levels.some((l) => l.rooms.length) ? planMask(maskPlan) : undefined), [maskPlan, trimScans]);
  const results = useStitch((s) => s.results);
  const content = useRef<THREE.Group>(null);
  const [frameKey, reframe] = useReducer((x: number) => x + 1, 0);
  const planId = plan?.id;
  useEffect(() => {
    if (results.length || planId) reframe();
  }, [results, planId]);
  const [target] = useState(TARGET);
  const onError = useCallback((e: unknown) => {
    console.error(e);
    onMessage('Could not read a scan. Export it as GLB.');
  }, [onMessage]);

  // A tap (not a drag) does the tool's job where it lands.
  const onClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (e.delta > 6) return;
    const hit = e.intersections.find((h) => h.point.y <= cutaway && isShown(h.object));
    if (tool === 'label') {
      if (!hit) return;
      useLabel.getState().open({ x: e.nativeEvent.clientX, y: e.nativeEvent.clientY, point: hit.point.toArray() as [number, number, number] });
      return;
    }
    if (tool === 'furniture') {
      const t = useTool.getState();
      if (!hit || !plan) return t.set({ selected: undefined });
      let o: THREE.Object3D | null = hit.object;
      while (o && !o.userData.furnitureId) o = o.parent;
      if (o) return t.set({ selected: o.userData.furnitureId });
      const type = usePresets.getState().catalog.find((c) => c.id === t.armed);
      if (!type) return t.set({ selected: undefined });
      // tapped a wall rather than a floor: stand the piece just off it, on the side you're looking from
      const at = hit.point.clone();
      if (hit.face) {
        const n = hit.face.normal.clone().transformDirection(hit.object.matrixWorld);
        if (n.dot(e.ray.direction) > 0) n.negate();
        if (Math.abs(n.y) < 0.7) at.addScaledVector(n.setY(0).normalize(), Math.max(type.size[0], type.size[2]) / 2 + 0.05);
      }
      const level = levelAt(plan, at.y);
      const f = placeFurniture(type, level, [Math.round(at.x * 100) / 100, Math.round(at.z * 100) / 100], plan.angle);
      usePlan.getState().change({ ...plan, furniture: [...(plan.furniture ?? []), f] });
      t.set({ selected: f.id, armed: undefined });
      onMessage(`${type.name} placed. Drag it to move it; turn it in the Furniture panel.`);
      return;
    }
    if (tool === 'floors') {
      if (!hit || !plan) return;
      const level = levelAt(plan, hit.point.y), p: [number, number] = [hit.point.x, hit.point.z];
      const room = plan.levels[level]?.rooms.findIndex((r) => inRoom(r, p)) ?? -1;
      if (room < 0) return onMessage('Tap inside a room on the plan.');
      const r = plan.levels[level].rooms[room];
      usePlan.getState().change(setRoom(plan, level, room, { floor: useTool.getState().floor }));
      onMessage(`${r.name ?? (r.kind === 'balcony' ? 'Balcony' : `Room ${room + 1}`)}: floor laid.`);
      return;
    }
    if (tool === 'lighting') {
      if (!hit?.face) return;
      const { selectedLamp, lamps, updateLamp } = useView.getState();
      const id = lamps.find((l) => l.id === selectedLamp)?.id ?? lamps[0]?.id;
      if (!id) return;
      const n = hit.face.normal.clone().transformDirection(hit.object.matrixWorld);
      if (n.dot(e.ray.direction) > 0) n.negate();
      updateLamp(id, { position: hit.point.clone().addScaledVector(n, 0.2).toArray() as [number, number, number] });
    }
  };

  const shown = scans.filter((s) => data[s.id]);
  const showPlan = !!plan && display !== 'scans';
  const showScans = !showPlan || display === 'both';
  const action = ACTION_TOOLS.includes(tool);
  return (
    <Canvas
      shadows="soft"
      dpr={[1, 2]}
      camera={{ position: [4.5, 4, 5], fov: 50, near: 0.05, far: 300 }}
      gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping }}
      style={{ cursor: action ? (tool === 'furniture' && useTool.getState().armed ? 'copy' : 'crosshair') : 'grab' }}
    >
      <Cutaway height={cutaway} />
      <Lighting target={target} />
      <ShareCamera />
      <Framer frameKey={frameKey} content={content} />
      <group onClick={onClick} ref={content}>
        {showPlan && <CleanModel plan={plan} />}
        {plan && <FurnitureLayer plan={plan} />}
        {plan && <RoomNames plan={plan} cutaway={cutaway} />}
        {/* scans stay mounted when hidden, so they don't reload when switching views */}
        <group visible={showScans}>
          {shown.length
            ? shown.map((s) => <ScanModel key={s.id} scan={s} data={data[s.id]} onError={onError} faded={showPlan} onLoaded={reframe} mask={mask} />)
            : !showPlan && <SampleRoom />}
        </group>
      </group>
      <OrbitControls
        makeDefault
        target={target}
        // with an action tool, one finger / the left button is the tool's; two fingers and the right button still move the view
        mouseButtons={{ LEFT: action ? (-1 as THREE.MOUSE) : THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.PAN }}
        touches={{ ONE: action ? (-1 as THREE.TOUCH) : THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN }}
      />
    </Canvas>
  );
}

/** Visible all the way up (three's raycaster also hits objects inside hidden groups). */
function isShown(o: THREE.Object3D | null): boolean {
  for (; o; o = o.parent) if (!o.visible) return false;
  return true;
}
