import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import * as THREE from 'three';
import { Canvas, useThree, type ThreeEvent } from '@react-three/fiber';
import { Html, OrbitControls } from '@react-three/drei';
import { planMask } from '../lib/planMask';
import { addStair, deleteStair, paintWall, gridOrigin, inRoom, levelAt, nearestWall, setRoom, updateItem, updateStair } from '../lib/planEdit';
import { onStair } from '../lib/stairs';
import { STAIR_ENTRIES } from '../lib/furniture';
import type { Stair } from '../lib/openings';
import { labelPoint } from '../lib/planSvg';
import { fmtLen, unitStep } from '../lib/units';
import { PlanGrid } from './PlanGrid';
import { placeFurniture, type Furniture } from '../lib/furniture';
import { placeLamp } from '../lib/lamps';
import { angleFor, moveWithin, placeInRoom, roomAt, snapToGrid, turnOf, wallGap } from '../lib/furnitureMove';
import type { Plan } from '../db/schema';
import { useScans } from '../store/useScans';
import { useView } from '../store/useView';
import { usePlan } from '../store/usePlan';
import { useStitch } from '../store/useStitch';
import { useTool, ACTION_TOOLS } from '../store/useTool';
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

/**
 * Furniture. In View and Furniture, press anywhere on a piece and drag to move it (elsewhere, View still
 * turns the camera). It stays inside its room and snaps to the grid when the grid is on.
 */
function FurnitureLayer({ plan }: { plan: Plan }) {
  const { camera, gl, scene } = useThree();
  const controls = useThree((s) => s.controls) as unknown as { enabled: boolean } | null;
  const tool = useTool((s) => s.tool), selected = useTool((s) => s.selected);
  const [draft, setDraft] = useState<{ id: string; at: [number, number] }>();
  const furniture = plan.furniture ?? [];
  const live = useRef({ plan, tool, controls });
  live.current = { plan, tool, controls };

  // Listen before the camera controls do (capture, on the canvas's parent): a press on a piece is a drag,
  // and the controls never see it, so the view doesn't turn under it.
  useEffect(() => {
    const host = gl.domElement.parentElement ?? gl.domElement;
    const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), hit = new THREE.Vector3();
    const toNdc = (ev: PointerEvent) => {
      const r = gl.domElement.getBoundingClientRect();
      return ndc.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
    };
    let pointers = 0;
    /** what's under the pointer: the first visible thing below the cutaway */
    const under = (ev: PointerEvent) => {
      ray.setFromCamera(toNdc(ev), camera);
      const cut = useView.getState().cutaway;
      return ray.intersectObject(scene, true).find((h) => h.point.y <= cut + 1e-3 && isShown(h.object) && (h.object as THREE.Mesh).isMesh && !(h.object.userData.noHit));
    };
    type Orbit = { enabled: boolean; mouseButtons: { LEFT: THREE.MOUSE | -1 }; touches: { ONE: THREE.TOUCH | -1 } } | null;
    let panning = false;
    // a press on empty space (off the house) moves the view across, whatever the tab, with a hand cursor
    const panFrom = (controls: Orbit) => {
      if (!controls) return;
      const was = { left: controls.mouseButtons.LEFT, one: controls.touches.ONE };
      controls.mouseButtons.LEFT = THREE.MOUSE.PAN;
      controls.touches.ONE = THREE.TOUCH.PAN;
      panning = true;
      gl.domElement.style.cursor = 'grabbing';
      const up = () => {
        window.removeEventListener('pointerup', up);
        window.removeEventListener('pointercancel', up);
        // after the controls have seen this pointer go up
        setTimeout(() => {
          controls.mouseButtons.LEFT = was.left;
          controls.touches.ONE = was.one;
          panning = false;
          gl.domElement.style.cursor = 'grab';
        }, 0);
      };
      window.addEventListener('pointerup', up);
      window.addEventListener('pointercancel', up);
    };
    const down = (ev: PointerEvent) => {
      pointers++;
      const { plan, tool, controls } = live.current;
      if (ev.target !== gl.domElement || ev.button !== 0 || pointers > 1) return;
      const first = under(ev);
      if (!first) return panFrom(controls as unknown as Orbit);
      if (!picks(tool) || useTool.getState().armed) return;
      let o: THREE.Object3D | null = first?.object ?? null;
      while (o && !o.userData.furnitureId) o = o.parent;
      const f = (plan.furniture ?? []).find((x) => x.id === o?.userData.furnitureId);
      if (!f) {
        const hitSt = first && !o && isStairPart(first.object) ? stairAt(plan, first.point) : undefined;
        if (hitSt) dragStair(ev, plan, hitSt, controls);
        return;
      }
      ev.stopPropagation();
      if (controls) controls.enabled = false;
      useTool.getState().set({ selected: f.id, stair: undefined });
      const y = (plan.levels[f.level]?.y ?? 0);
      const floor = new THREE.Plane(new THREE.Vector3(0, 1, 0), -y);
      const at = (e: PointerEvent) => {
        ray.setFromCamera(toNdc(e), camera);
        return ray.ray.intersectPlane(floor, hit) ? ([hit.x, hit.z] as [number, number]) : undefined;
      };
      const start = at(ev) ?? f.at;
      const off = [f.at[0] - start[0], f.at[1] - start[1]];
      let last: [number, number] | undefined, cur: Furniture = f;
      const move = (e: PointerEvent) => {
        const p = at(e);
        if (!p) return;
        let to: [number, number] = [p[0] + off[0], p[1] + off[1]];
        if (Math.hypot(to[0] - f.at[0], to[1] - f.at[1]) < 0.01 && !last) return;
        if (useView.getState().grid) to = snapToGrid(to, plan.angle, 0.1, gridOrigin(plan));
        // kept in the room it's in (a piece outside every room can be brought into one)
        const q = moveWithin(plan, cur, to, roomAt(plan, f.level, cur.at));
        last = [Math.round(q[0] * 1000) / 1000, Math.round(q[1] * 1000) / 1000];
        cur = { ...cur, at: last };
        setDraft({ id: f.id, at: last });
      };
      const up = () => {
        window.removeEventListener('pointermove', move);
        window.removeEventListener('pointerup', up);
        window.removeEventListener('pointercancel', up);
        // after the controls have seen this pointer go up
        setTimeout(() => { if (controls) controls.enabled = true; }, 0);
        setDraft(undefined);
        if (!last) return;
        const now = usePlan.getState().plan;
        if (now) usePlan.getState().change({ ...now, furniture: (now.furniture ?? []).map((x) => (x.id === f.id ? { ...x, at: last! } : x)) });
      };
      window.addEventListener('pointermove', move);
      window.addEventListener('pointerup', up);
      window.addEventListener('pointercancel', up);
    };
    // stairs drag the same way, on their own floor; the plan only changes when they're let go
    const dragStair = (ev: PointerEvent, plan: Plan, hitSt: { level: number; st: Stair }, controls: { enabled: boolean } | null) => {
      const { level, st } = hitSt;
      ev.stopPropagation();
      if (controls) controls.enabled = false;
      useTool.getState().set({ stair: { level, id: st.id }, selected: undefined });
      const floor = new THREE.Plane(new THREE.Vector3(0, 1, 0), -(plan.levels[level]?.y ?? 0));
      const at = (e: PointerEvent) => {
        ray.setFromCamera(toNdc(e), camera);
        return ray.ray.intersectPlane(floor, hit) ? ([hit.x, hit.z] as [number, number]) : undefined;
      };
      const start = at(ev) ?? st.at;
      let last: [number, number] | undefined;
      const move = (e: PointerEvent) => {
        const p = at(e);
        if (!p) return;
        let to: [number, number] = [st.at[0] + p[0] - start[0], st.at[1] + p[1] - start[1]];
        if (Math.hypot(to[0] - st.at[0], to[1] - st.at[1]) < 0.01 && !last) return;
        if (useView.getState().grid) to = snapToGrid(to, plan.angle, 0.1, gridOrigin(plan));
        last = [Math.round(to[0] * 1000) / 1000, Math.round(to[1] * 1000) / 1000];
        useTool.getState().set({ stairDraft: { level, id: st.id, at: last } });
      };
      const up = () => {
        window.removeEventListener('pointermove', move);
        window.removeEventListener('pointerup', up);
        window.removeEventListener('pointercancel', up);
        setTimeout(() => { if (controls) controls.enabled = true; }, 0);
        useTool.getState().set({ stairDraft: undefined });
        const now = usePlan.getState().plan;
        if (last && now) usePlan.getState().change(updateStair(now, level, st.id, { at: last }));
      };
      window.addEventListener('pointermove', move);
      window.addEventListener('pointerup', up);
      window.addEventListener('pointercancel', up);
    };
    const gone = () => { pointers = Math.max(0, pointers - 1); };
    // the cursor says what a press will do: a hand off the house (move the view), move over furniture
    let queued = false;
    const hover = (ev: PointerEvent) => {
      if (queued || panning || ev.buttons) return;
      queued = true;
      requestAnimationFrame(() => {
        queued = false;
        if (ev.target !== gl.domElement) return;
        const h = under(ev);
        let o: THREE.Object3D | null = h?.object ?? null;
        while (o && !o.userData.furnitureId) o = o.parent;
        const t = live.current.tool;
        gl.domElement.style.cursor = !h ? 'grab' : o && picks(t) && !useTool.getState().armed ? 'move' : '';
      });
    };
    host.addEventListener('pointermove', hover);
    host.addEventListener('pointerdown', down, { capture: true });
    window.addEventListener('pointerup', gone);
    window.addEventListener('pointercancel', gone);
    return () => {
      host.removeEventListener('pointerdown', down, { capture: true });
      host.removeEventListener('pointermove', hover);
      window.removeEventListener('pointerup', gone);
      window.removeEventListener('pointercancel', gone);
    };
  }, [gl, camera, scene]);

  const sel = picks(tool) ? furniture.find((f) => f.id === selected) : undefined;
  // Delete / Backspace removes the selected piece; R turns it (Shift+R the other way)
  useEffect(() => {
    if (!sel) return;
    const k = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (el.closest('input, textarea, select, [contenteditable]')) return;
      const p = usePlan.getState().plan;
      if (!p) return;
      if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        usePlan.getState().change({ ...p, furniture: (p.furniture ?? []).filter((x) => x.id !== sel.id) });
        useTool.getState().set({ selected: undefined });
      } else if (e.key.startsWith('Arrow')) {
        e.preventDefault();
        const to = nudge(e, sel.at, p);
        const q = moveWithin(p, sel, to, roomAt(p, sel.level, sel.at));
        usePlan.getState().change({ ...p, furniture: (p.furniture ?? []).map((x) => (x.id === sel.id ? { ...x, at: [Math.round(q[0] * 1000) / 1000, Math.round(q[1] * 1000) / 1000] as [number, number] } : x)) });
      } else if (e.key === 'r' || e.key === 'R') {
        const snap = useView.getState().snap || 15;
        usePlan.getState().change({ ...p, furniture: (p.furniture ?? []).map((x) => (x.id === sel.id ? { ...x, angle: angleFor(turnOf(x, p.angle) + (e.shiftKey ? snap : -snap), p.angle, snap) } : x)) });
      }
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [sel]);
  return (
    <group>
      {furniture.map((f) => {
        const shown: Furniture = draft?.id === f.id ? { ...f, at: draft.at } : f;
        return <FurniturePiece key={f.id} f={shown} y={plan.levels[f.level]?.y ?? 0} selected={!!sel && sel.id === f.id} />;
      })}
      {sel && !draft && <PieceChip plan={plan} f={sel} />}
    </group>
  );
}

/** The stairs at a point in the scene: on its footprint, between the floor it starts on and a little above its top. */
export function stairAt(plan: Plan, p: THREE.Vector3): { level: number; st: Stair } | undefined {
  for (let li = plan.levels.length - 1; li >= 0; li--) {
    const l = plan.levels[li];
    for (const st of l.stairs ?? []) {
      if (p.y >= l.y - 0.05 && p.y <= l.y + st.rise + 1.2 && onStair(st, [p.x, p.z], 0.12)) return { level: li, st };
    }
  }
  return undefined;
}

/** The selected stairs: Delete / Backspace removes them, R turns them 90°. */
function StairLayer({ plan }: { plan: Plan }) {
  const tool = useTool((s) => s.tool), sel = useTool((s) => s.stair), draft = useTool((s) => s.stairDraft);
  const st = picks(tool) && sel ? plan.levels[sel.level]?.stairs?.find((x) => x.id === sel.id) : undefined;
  useEffect(() => {
    if (!st || !sel) return;
    const k = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (el.closest('input, textarea, select, [contenteditable]')) return;
      const p = usePlan.getState().plan;
      if (!p) return;
      if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        usePlan.getState().change(deleteStair(p, sel.level, st.id));
        useTool.getState().set({ stair: undefined });
      } else if (e.key.startsWith('Arrow')) {
        e.preventDefault();
        const to = nudge(e, st.at, p);
        usePlan.getState().change(updateStair(p, sel.level, st.id, { at: [Math.round(to[0] * 1000) / 1000, Math.round(to[1] * 1000) / 1000] }));
      } else if (e.key === 'r' || e.key === 'R') {
        usePlan.getState().change(updateStair(p, sel.level, st.id, { angle: st.angle + (e.shiftKey ? 1 : -1) * Math.PI / 2 }));
      }
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [st, sel]);
  if (!st || !sel || draft) return null;
  return <StairChip plan={plan} level={sel.level} st={st} />;
}

function StairChip({ plan, level, st }: { plan: Plan; level: number; st: Stair }) {
  const change = usePlan((s) => s.change);
  const set = (patch: Partial<Stair>) => change(updateStair(plan, level, st.id, patch));
  const y = (plan.levels[level]?.y ?? 0) + st.rise + 0.35;
  return (
    <Html position={[st.at[0], y, st.at[1]]} center zIndexRange={[20, 0]}>
      <div className="chip3d" onPointerDown={(e) => e.stopPropagation()}>
        <span>Stairs</span>
        <button aria-label="Turn stairs left 90°" onClick={() => set({ angle: st.angle - Math.PI / 2 })}>⟲</button>
        <button aria-label="Turn stairs right 90°" onClick={() => set({ angle: st.angle + Math.PI / 2 })}>⟳</button>
        <button aria-label="Flip stairs" onClick={() => set(st.turn ? { turn: st.turn === 'left' ? 'right' : 'left' } : { angle: st.angle + Math.PI })}>Flip</button>
        <button aria-label="Delete stairs" onClick={() => { change(deleteStair(plan, level, st.id)); useTool.getState().set({ stair: undefined }); }}>Delete</button>
      </div>
    </Html>
  );
}

/** By the selected piece: what it is, its size, how high it hangs, how far it is from the nearest wall; turn or delete it. */
function PieceChip({ plan, f }: { plan: Plan; f: Furniture }) {
  const snap = useView((s) => s.snap) || 15, units = useView((s) => s.units);
  const change = usePlan((s) => s.change);
  const set = (patch: Partial<Furniture>) => change({ ...plan, furniture: (plan.furniture ?? []).map((x) => (x.id === f.id ? { ...x, ...patch } : x)) });
  const turn = (by: number) => set({ angle: angleFor(turnOf(f, plan.angle) + by, plan.angle, snap) });
  const gap = wallGap(plan, f), L = (m: number) => fmtLen(m, units);
  // beside the piece, a little above its middle, so the card doesn't hide it
  const r = Math.hypot(f.size[0], f.size[2]) / 2;
  const y = (plan.levels[f.level]?.y ?? 0) + (f.lift ?? 0) + f.size[1] * 0.75;
  return (
    <Html position={[f.at[0], y, f.at[1]]} zIndexRange={[20, 0]}>
      <div className="card3d" style={{ transform: `translate(${Math.max(28, r * 40)}px, -50%)` }} onPointerDown={(e) => e.stopPropagation()}>
        <div className="row"><b>{f.name}</b><span className="mute">{turnOf(f, plan.angle)}°</span></div>
        <dl>
          <dt>Size</dt><dd>{L(f.size[0])} × {L(f.size[2])} · {L(f.size[1])} high</dd>
          <dt>Off the floor</dt><dd>{L(f.lift ?? 0)}</dd>
          <dt>Nearest wall</dt><dd>{gap === undefined ? 'not in a room' : gap < 0.005 ? 'against it' : L(gap)}</dd>
        </dl>
        <div className="row">
          <button aria-label={`Turn left ${snap}°`} onClick={() => turn(snap)}>⟲</button>
          <button aria-label={`Turn right ${snap}°`} onClick={() => turn(-snap)}>⟳</button>
          <button aria-label={`Delete ${f.name}`} onClick={() => { change({ ...plan, furniture: (plan.furniture ?? []).filter((x) => x.id !== f.id) }); useTool.getState().set({ selected: undefined }); }}>Delete</button>
        </div>
        <small className="mute">Drag or use the arrow keys to move it</small>
      </div>
    </Html>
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
  const cutaway = useView((s) => s.cutaway), walls = useView((s) => s.walls), grid = useView((s) => s.grid);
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
    if (picks(tool) && tool !== 'furniture') {
      // tapping a piece picks it (to turn or delete it); tapping anything else lets it go
      let o: THREE.Object3D | null = hit?.object ?? null;
      while (o && !o.userData.furnitureId) o = o.parent;
      const st = !o && hit && plan && isStairPart(hit.object) ? stairAt(plan, hit.point) : undefined;
      useTool.getState().set({ selected: o?.userData.furnitureId, stair: st && { level: st.level, id: st.st.id } });
      return;
    }
    if (tool === 'furniture') {
      const t = useTool.getState();
      if (!hit || !plan) return t.set({ selected: undefined, stair: undefined });
      let o: THREE.Object3D | null = hit.object;
      while (o && !o.userData.furnitureId) o = o.parent;
      if (o) return t.set({ selected: o.userData.furnitureId, stair: undefined });
      const stairs = STAIR_ENTRIES.find((x) => x.id === t.armed);
      if (stairs) {
        const level = levelAt(plan, hit.point.y);
        const r = addStair(plan, level, [Math.round(hit.point.x * 100) / 100, Math.round(hit.point.z * 100) / 100], stairs.turn);
        usePlan.getState().change(r.plan);
        t.set({ stair: { level, id: r.id }, selected: undefined, armed: undefined });
        return onMessage('Stairs placed. Drag them to move them; turn them on the chip or in the Furniture panel.');
      }
      if (!t.armed && isStairPart(hit.object)) {
        const st = stairAt(plan, hit.point);
        if (st) return t.set({ stair: { level: st.level, id: st.st.id }, selected: undefined });
      }
      const type = usePresets.getState().catalog.find((c) => c.id === t.armed);
      if (!type) return t.set({ selected: undefined, stair: undefined });
      // tapped a wall rather than a floor: back the piece onto it, facing the room you're looking from
      const at = hit.point.clone();
      let facing: number | undefined;
      if (hit.face) {
        const n = hit.face.normal.clone().transformDirection(hit.object.matrixWorld);
        if (n.dot(e.ray.direction) > 0) n.negate();
        if (Math.abs(n.y) < 0.7) {
          n.setY(0).normalize();
          at.addScaledVector(n, type.size[2] / 2 + 0.02);
          facing = Math.atan2(n.x, n.z); // the piece's front (+z) along n
        }
      }
      const level = levelAt(plan, facing !== undefined ? at.y - 0.31 : at.y);
      // square to the main walls (three turns the other way to the plan)
      let f = placeFurniture(type, level, [Math.round(at.x * 100) / 100, Math.round(at.z * 100) / 100], facing ?? -plan.angle);
      // a wall-mounted piece hangs where the wall was tapped
      if (f.lift !== undefined && facing !== undefined) f = { ...f, lift: Math.max(0, Math.round((at.y - (plan.levels[level]?.y ?? 0) - f.size[1] / 2) * 100) / 100) };
      // pieces only go in rooms, clear of the walls
      const inside = placeInRoom(plan, f);
      if (!inside) return onMessage('Place it inside a room.');
      f = { ...f, at: inside };
      usePlan.getState().change({ ...plan, furniture: [...(plan.furniture ?? []), f] });
      t.set({ selected: f.id, armed: undefined });
      onMessage(`${type.name} placed. Drag it to move it; turn it in the Furniture panel.`);
      return;
    }
    if (tool === 'floors') {
      // a tap on a floor lays the chosen floor; on a wall, ceiling, trim, door, frame or stairs, it paints
      if (!hit || !plan) return;
      const surf0 = hit.object.userData.surface as string | undefined;
      if (surf0 && surf0 !== 'ceiling') {
        const level = levelAt(plan, hit.point.y), p: [number, number] = [hit.point.x, hit.point.z];
        const room = plan.levels[level]?.rooms.findIndex((r) => inRoom(r, p)) ?? -1;
        if (room < 0) return onMessage('Tap inside a room on the plan.');
        const r = plan.levels[level].rooms[room];
        usePlan.getState().change(setRoom(plan, level, room, { floor: useTool.getState().floor }));
        return onMessage(`${r.name ?? (r.kind === 'balcony' ? 'Balcony' : `Room ${room + 1}`)}: floor laid.`);
      }
      const paint = useTool.getState().paint, change = usePlan.getState().change;
      let o: THREE.Object3D | null = hit.object;
      while (o && !o.userData.furnitureId) o = o.parent;
      if (o) {
        const id = o.userData.furnitureId as string, f = (plan.furniture ?? []).find((x) => x.id === id);
        change({ ...plan, furniture: (plan.furniture ?? []).map((x) => (x.id === id ? { ...x, color: paint } : x)) });
        return onMessage(`${f?.name ?? 'Piece'} painted.`);
      }
      const m = hit.object.userData.material as string | undefined, surf = hit.object.userData.surface as string | undefined;
      const p: [number, number] = [hit.point.x, hit.point.z];
      if (surf === 'ceiling') { change({ ...plan, style: { ...plan.style, ceiling: paint } }); return onMessage('Ceilings painted.'); }
      if (m?.startsWith('stair')) {
        const st = stairAt(plan, hit.point);
        if (st) {
          change(updateStair(plan, st.level, st.st.id, { color: paint }));
          return onMessage('Stairs painted.');
        }
      }
      if (m === 'rail') { change({ ...plan, style: { ...plan.style, rail: paint } }); return onMessage('Railings painted.'); }
      if (m === 'trim') { change({ ...plan, style: { ...plan.style, trim: paint } }); return onMessage('Trim and skirting painted.'); }
      // walls belong to the floor below the tap (levelAt leans up, for taps on floors)
      const wl = levelAt(plan, hit.point.y - 0.31);
      const w = nearestWall(plan, wl, p, 0.4);
      if (!w) return;
      if (m === 'door' || m === 'frame' || m === 'glass' || m === 'mirror') {
        const it = (plan.levels[wl].rooms[w.ref.room].items ?? []).find((x) => x.loop === w.ref.loop && x.edge === w.edge && Math.abs(x.d - w.d) <= x.width / 2 + 0.25);
        if (it) { change(updateItem(plan, wl, it.id, { color: paint })); return onMessage('Painted.'); }
      }
      // a wall: paint the side you're looking from (that room's own wall there), or all that room's walls
      const near = hit.point.clone().addScaledVector(e.ray.direction, -0.2);
      let room = plan.levels[wl].rooms.findIndex((r) => inRoom(r, [near.x, near.z]));
      if (room < 0) room = w.ref.room;
      const r = plan.levels[wl].rooms[room];
      if (useTool.getState().paintScope === 'room') {
        change(setRoom(plan, wl, room, { paint, wallPaint: undefined }));
        return onMessage(`${r.name ?? 'Room'}: walls painted.`);
      }
      const e2 = nearestEdge(r, p);
      if (!e2) return;
      change(paintWall(plan, wl, room, e2.loop, e2.edge, paint));
      return onMessage(`${r.name ?? 'Room'}: one wall painted.`);
    }
    if (tool === 'lighting') {
      if (!hit?.face) return;
      const { selectedLamp, lamps, updateLamp } = useView.getState();
      const id = lamps.find((l) => l.id === selectedLamp)?.id ?? lamps[0]?.id;
      if (!id) return;
      const n = hit.face.normal.clone().transformDirection(hit.object.matrixWorld);
      if (n.dot(e.ray.direction) > 0) n.negate();
      const lamp = lamps.find((l) => l.id === id)!;
      updateLamp(id, placeLamp(lamp.fixture ?? 'bulb', plan, hit.point.toArray() as [number, number, number], n.toArray() as [number, number, number]));
    }
  };

  const stairDraft = useTool((s) => s.stairDraft);
  const shownPlan = useMemo(() => (plan && stairDraft ? updateStair(plan, stairDraft.level, stairDraft.id, { at: stairDraft.at }) as Plan : plan), [plan, stairDraft]);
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
      style={{ cursor: action ? (tool === 'furniture' && useTool.getState().armed ? 'copy' : 'crosshair') : 'default' }}
    >
      <Cutaway height={cutaway} />
      <Lighting target={target} />
      <ShareCamera />
      <Framer frameKey={frameKey} content={content} />
      <group onClick={onClick} ref={content}>
        {showPlan && <CleanModel plan={shownPlan!} seeThrough={walls === 'see'} />}
        {plan && <FurnitureLayer plan={plan} />}
        {plan && <StairLayer plan={plan} />}
        {plan && <RoomNames plan={plan} cutaway={cutaway} />}
        {plan && grid && <PlanGrid plan={plan} cutaway={cutaway} />}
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

/**
 * Where an arrow key moves something: away from you, towards you, left or right as the 3D view faces,
 * along the nearer of the plan's two wall directions. One step is 1 cm (or an inch); Shift is ten.
 */
function nudge(e: KeyboardEvent, at: [number, number], plan: Plan): [number, number] {
  const u = useView.getState().units, step = unitStep(u) * (e.shiftKey ? 10 : 1);
  const cam = cameraRef.current, fwd = new THREE.Vector3(0, 0, -1);
  if (cam) cam.getWorldDirection(fwd);
  // the plan's axes, and which one is nearest the view's forward
  const c = Math.cos(plan.angle), s = Math.sin(plan.angle), ax: [number, number] = [c, s], az: [number, number] = [-s, c];
  const fx = fwd.x, fz = fwd.z, dx = fx * ax[0] + fz * ax[1], dz = fx * az[0] + fz * az[1];
  const ahead: [number, number] = Math.abs(dx) > Math.abs(dz) ? [ax[0] * Math.sign(dx), ax[1] * Math.sign(dx)] : [az[0] * Math.sign(dz), az[1] * Math.sign(dz)];
  const right: [number, number] = [-ahead[1], ahead[0]];
  const d: [number, number] = e.key === 'ArrowUp' ? ahead : e.key === 'ArrowDown' ? [-ahead[0], -ahead[1]] : e.key === 'ArrowRight' ? right : [-right[0], -right[1]];
  return [at[0] + d[0] * step, at[1] + d[1] * step];
}

/** The wall of a room nearest a point: which loop (-1 the outline) and which edge. */
function nearestEdge(r: { outline: [number, number][]; holes: [number, number][][] }, p: [number, number]): { loop: number; edge: number } | undefined {
  let best: { loop: number; edge: number; d: number } | undefined;
  [r.outline, ...r.holes].forEach((pts, k) => pts.forEach((a, i) => {
    const b = pts[(i + 1) % pts.length], dx = b[0] - a[0], dz = b[1] - a[1], L2 = dx * dx + dz * dz || 1;
    const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / L2));
    const d = Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dz);
    if (!best || d < best.d) best = { loop: k - 1, edge: i, d };
  }));
  return best && best.d < 0.5 ? best : undefined;
}

/** Part of a stair: treads, stringers, landings and railings (railings may also be a balcony's: stairAt decides). */
function isStairPart(o: THREE.Object3D): boolean {
  const m = o.userData.material as string | undefined;
  return !!m && (m.startsWith('stair') || m === 'rail' || m === 'glass');
}

/** Tabs where a tap or drag in 3D picks and moves things (the others' taps lay floors, paint or light). */
const picks = (t: string) => !ACTION_TOOLS.includes(t as never) || t === 'furniture';

/** Visible all the way up (three's raycaster also hits objects inside hidden groups). */
function isShown(o: THREE.Object3D | null): boolean {
  for (; o; o = o.parent) if (!o.visible) return false;
  return true;
}
