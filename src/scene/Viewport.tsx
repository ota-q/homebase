import { Fragment, useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { LockToggle, NoteToggle, WishToggle } from '../app/LockToggle';
import { useThingNote } from './StickyNotes';
import { VIEW_ONLY } from '../lib/shareHouse';
import { NotesLayer } from './StickyNotes';
import { useNotes } from '../store/useNotes';
import { Tip, TipButton, Tips } from '../app/Tips';
import * as THREE from 'three';
import { Canvas, useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import { Html, OrbitControls, PerformanceMonitor } from '@react-three/drei';
import { planMask } from '../lib/planMask';
import { inZone, setZone, zoneAt } from '../lib/zones';
import { covered } from '../lib/tagCover';
import { landsWhere, onItem, addItem, addStair, deleteItem, deleteStair, edgeLength, findItem, paintWall, setWallLook, gridOrigin, inRoom, itemNear, itemOnRay, levelAt, loopOf, nearestWall, setRoom, updateItem, updateStair } from '../lib/planEdit';
import { DOOR_SWING, ITEM_DEFAULTS, slideOf, type WallItem, type WallItemKind } from '../lib/openings';
import { NumberField } from '../app/NumberField';
import { houseModel, WALL } from '../lib/houseModel';
import { onStair, stepCount } from '../lib/stairs';
import { StairOptions, StairSize } from '../app/StairOptions';
import { toggleDoor, STAIR_ENTRIES } from '../lib/furniture';
import type { Stair } from '../lib/openings';
import { labelPoint } from '../lib/planSvg';
import { arrowStep, fmtLen } from '../lib/units';
import { PlanGrid } from './PlanGrid';
import { canDrapeOn } from '../lib/drape';
import { doorsOf, footprint, laidSize, MOUNTED, placeFurniture, powered, TOP_HUNG, type Front, type Furniture } from '../lib/furniture';
import { PIECE_LIGHTS, pieceLight } from '../lib/pieceLight';
import { HOLD_MS, HOLD_SLOP } from '../lib/furnitureMove';
import { PieceOptions } from '../app/PieceOptions';
import { ceilingFixed, ceilingLift, FIXTURES, lampTurn, placeLamp, slideLamp, turnLamp } from '../lib/lamps';
import { LampControls, LampLift } from '../app/LightingPanel';
import { lampBounds } from './LampFixture';
import { NearWalls, againstWalls, useNearWalls } from './nearWalls';
import { AGAINST, angleFor, moveWithin, placeInRoom, roomAt, snapToGrid, turnOf, wallGap } from '../lib/furnitureMove';
import type { Lamp, Plan } from '../db/schema';
import { useScans } from '../store/useScans';
import { freshLamp, joinLampEdit, useView } from '../store/useView';
import { addAnchor, anchorsOf, moveAnchor } from '../lib/stringLights';
import { usePlan } from '../store/usePlan';
import { useStitch } from '../store/useStitch';
import { useTool, ACTION_TOOLS } from '../store/useTool';
import { armedType } from '../store/useIkea';
import { Cutaway } from './Cutaway';
import { EnvDaylight, Lighting } from './Lighting';
import { FirstDraw, ShaderWarmup } from './FirstDraw';
import { ShadowBudget } from './ShadowBudget';
import { ScanModel } from './ScanModel';
import { CleanModel } from './CleanModel';
import { FurniturePiece } from './FurnitureModel';
import { cameraRef, controlsRef } from './cameraRef';
import { copyOf } from '../lib/clipboard';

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
  controlsRef.current = useThree((s) => s.controls) as unknown as typeof controlsRef.current;
  return null;
}

/**
 * Furniture. In View and Furniture, press and hold a piece (half a second), then drag to move it; a quick drag
 * on it turns the view as anywhere else. It stays inside its room and snaps to the grid when the grid is on.
 */
function FurnitureLayer({ plan }: { plan: Plan }) {
  const { camera, gl, scene } = useThree();
  const controls = useThree((s) => s.controls) as unknown as { enabled: boolean } | null;
  const tool = useTool((s) => s.tool), selected = useTool((s) => s.selected);
  // with see-through walls, what stands against them fades too, so you can see into the room past it
  const walls = useView((s) => s.walls), near = useNearWalls();
  const [draft, setDraft] = useState<{ id: string; at: [number, number]; copy?: Furniture }>();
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
      const hits = ray.intersectObject(scene, true).filter((h) => h.point.y <= cut + 1e-3 && isShown(h.object) && (h.object as THREE.Mesh).isMesh && !(h.object.userData.noHit) && !throughGhost(h.object, live.current.tool));
      if (useTool.getState().armed) return hits[0];
      // a piece pushed into a wall: a press where it pokes through lands on the wall first. Just behind the wall
      // (through its thickness and a little more), the piece is what was meant
      const first = hits[0];
      if (first && !pieceOf(first.object) && first.object.userData.material === 'wall' && picks(live.current.tool)) {
        const piece = hits.find((h) => pieceOf(h.object) && h.distance - first.distance < 0.4);
        if (piece) return inBox(hits.slice(hits.indexOf(piece)));
      }
      return inBox(hits);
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
    /**
     * Waits for a press to be held still for HOLD_MS, then calls `grab` (to drag what was pressed). Moving first, a
     * second finger, or letting go drops it, so a quick drag turns or pans the view as on empty floor, and a quick
     * tap still just picks.
     */
    const holdThen = (ev: PointerEvent, grab: () => void) => {
      const x0 = ev.clientX, y0 = ev.clientY, id = ev.pointerId;
      const stop = () => {
        clearTimeout(timer);
        window.removeEventListener('pointermove', moved);
        window.removeEventListener('pointerup', stop);
        window.removeEventListener('pointercancel', stop);
      };
      const go = () => { stop(); if (pointers === 1) { navigator.vibrate?.(12); grab(); } };
      // judged by when the pointer moved (its event's time), so a busy page that's slow to run the timer can't
      // turn a held press into a view drag, or a flick into a grab
      const moved = (e: PointerEvent) => {
        if (e.pointerId !== id || Math.hypot(e.clientX - x0, e.clientY - y0) <= HOLD_SLOP) return;
        if (e.timeStamp - ev.timeStamp >= HOLD_MS) go();
        else stop();
      };
      const timer = window.setTimeout(go, HOLD_MS);
      window.addEventListener('pointermove', moved);
      window.addEventListener('pointerup', stop);
      window.addEventListener('pointercancel', stop);
    };
    const down = (ev: PointerEvent) => {
      pointers++;
      const { plan, tool, controls } = live.current;
      if (ev.target !== gl.domElement || ev.button !== 0 || pointers > 1) return;
      const first = under(ev);
      if (!first) return panFrom(controls as unknown as Orbit);
      // in the Furniture tab a lamp held a moment drags, like a piece of furniture
      if (tool === 'furniture') {
        const lampId = lampUnder(first.object), t = useTool.getState();
        // a picked string light's anchor drags at once, at its own height
        if (lampId && typeof first.object.userData.anchor === 'number' && !t.lampPlacing) return dragAnchor(plan, lampId, first.object.userData.anchor as number, controls);
        if (lampId && !t.lampPlacing && !t.armed) {
          // a locked light is picked, not moved: a press on it turns the view as anywhere else
          if (useView.getState().lamps.find((l) => l.id === lampId)?.locked) return;
          return holdThen(ev, () => dragLamp(ev, plan, lampId, first.point.y, controls));
        }
      }
      // a door, window or mirror: the picked one drags at once, another once it's held a moment
      if (plan && ITEM_LOOKS.includes(first.object.userData.material) && !useTool.getState().armed && !useTool.getState().lampPlacing) {
        const wl = levelAt(plan, first.point.y - 0.31);
        const pt: [number, number] = [first.point.x, first.point.z], y = first.point.y - (plan.levels[wl]?.y ?? 0);
        // the one already picked, if the press is on it (it may share its place with another), else the nearest
        const picked = useTool.getState().item, mine = picked && picked.level === wl && onItem(plan, wl, picked.id, pt, y) ? findItem(plan, wl, picked.id) : undefined;
        const f = mine ?? itemNear(plan, wl, pt, y);
        if (f && f.item.locked) { useTool.getState().set({ item: { level: wl, id: f.item.id }, wall: undefined }); return; }
        if (f) {
          if (picked?.id === f.item.id) return dragItem(ev, plan, wl, f.room, f.item, controls);
          return holdThen(ev, () => dragItem(ev, plan, wl, f.room, f.item, controls));
        }
      }
      if (!picks(tool) || useTool.getState().armed) return;
      let o: THREE.Object3D | null = first?.object ?? null;
      while (o && !o.userData.furnitureId) o = o.parent;
      const f = (plan.furniture ?? []).find((x) => x.id === o?.userData.furnitureId);
      if (!f) {
        const hitSt = first && !o && isStairPart(first.object) ? stairAt(plan, first.point) : undefined;
        // locked stairs stay put: a tap picks them, a drag turns the view
        if (hitSt && hitSt.st.locked) { useTool.getState().set({ stair: { level: hitSt.level, id: hitSt.st.id }, selected: undefined }); return; }
        if (hitSt) holdThen(ev, () => dragStair(ev, plan, hitSt, controls));
        return;
      }
      // a locked piece stays put: the press turns the view as anywhere else
      if (f.locked) return;
      // a press only grabs the piece once it's held still a moment: a quick drag moves the view instead
      holdThen(ev, () => grabPiece(ev, plan, f, controls));
    };
    /**
     * Drags a door, window or mirror over its wall: along it, and (a window or mirror) up and down it too. The whole
     * drag undoes in one step.
     */
    const dragItem = (ev: PointerEvent, plan: Plan, level: number, room: number, it: WallItem, controls: { enabled: boolean } | null) => {
      const w = wallFrame(plan, level, room, it.loop, it.edge);
      if (!w) return;
      if (controls) controls.enabled = false;
      gl.domElement.style.cursor = 'grabbing';
      useTool.getState().set({ item: { level, id: it.id }, selected: undefined, stair: undefined });
      // the wall's face, as a plane
      const plane = new THREE.Plane().setFromNormalAndCoplanarPoint(new THREE.Vector3(w.o[0], 0, w.o[1]), new THREE.Vector3(w.a[0], 0, w.a[1]));
      const at = (e: PointerEvent): [number, number] | undefined => {
        ray.setFromCamera(toNdc(e), camera);
        if (!ray.ray.intersectPlane(plane, hit)) return undefined;
        return [(hit.x - w.a[0]) * w.u[0] + (hit.z - w.a[1]) * w.u[1], hit.y - w.y];
      };
      const start = at(ev);
      if (!start) return;
      const upDown = it.kind === 'window' || it.kind === 'mirror';
      const r = plan.levels[level].rooms[room], H = (it.loop < 0 ? r.heights[it.edge] : r.holeHeights[it.loop]?.[it.edge]) ?? plan.levels[level].height;
      let moved = false;
      const move = (e: PointerEvent) => {
        const p = at(e), now = usePlan.getState().plan;
        if (!p || !now) return;
        const d = Math.round(Math.max(it.width / 2, Math.min(w.L - it.width / 2, it.d + p[0] - start[0])) * 100) / 100;
        const sill = upDown ? Math.round(Math.max(0, Math.min(H - it.height, it.sill + p[1] - start[1])) * 100) / 100 : it.sill;
        if (!moved && Math.abs(d - it.d) < 0.01 && Math.abs(sill - it.sill) < 0.01) return;
        const next = updateItem(now, level, it.id, { d, ...(upDown ? { sill } : {}), auto: false });
        // it doesn't go where it would overlap a door or another window (it would be put on top of it): it waits at
        // the last free spot, and hops past once the pointer is clear of it
        if (!landsWhere(next, level, it.id, d, upDown ? sill : undefined)) return;
        if (moved) usePlan.getState().amend(next); else usePlan.getState().change(next);
        moved = true;
      };
      const up = () => {
        window.removeEventListener('pointermove', move);
        window.removeEventListener('pointerup', up);
        window.removeEventListener('pointercancel', up);
        setTimeout(() => { if (controls) controls.enabled = true; }, 0);
        gl.domElement.style.cursor = '';
      };
      window.addEventListener('pointermove', move);
      window.addEventListener('pointerup', up);
      window.addEventListener('pointercancel', up);
    };
    const grabPiece = (ev: PointerEvent, plan: Plan, f: Furniture, controls: { enabled: boolean } | null) => {
      if (controls) controls.enabled = false;
      gl.domElement.style.cursor = 'grabbing';
      // Option/Alt held: drag a copy away and leave the piece where it is
      const dup = ev.altKey ? copyOf(plan, f) : undefined;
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
        setDraft({ id: dup?.id ?? f.id, at: last, copy: dup });
      };
      const up = () => {
        window.removeEventListener('pointermove', move);
        window.removeEventListener('pointerup', up);
        window.removeEventListener('pointercancel', up);
        // after the controls have seen this pointer go up
        setTimeout(() => { if (controls) controls.enabled = true; }, 0);
        gl.domElement.style.cursor = '';
        setDraft(undefined);
        if (!last) return;
        const now = usePlan.getState().plan;
        if (now && dup) {
          usePlan.getState().change({ ...now, furniture: [...(now.furniture ?? []), { ...dup, at: last }] });
          useTool.getState().set({ selected: dup.id });
        } else if (now) usePlan.getState().change({ ...now, furniture: (now.furniture ?? []).map((x) => (x.id === f.id ? { ...x, at: last! } : x)) });
      };
      window.addEventListener('pointermove', move);
      window.addEventListener('pointerup', up);
      window.addEventListener('pointercancel', up);
    };
    // a lamp slides at the height it was pressed: across its room, or along the wall it's fixed to
    const dragLamp = (ev: PointerEvent, plan: Plan, id: string, y: number, controls: { enabled: boolean } | null) => {
      const v = useView.getState(), l0 = v.lamps.find((l) => l.id === id);
      if (!l0) return;
      if (controls) controls.enabled = false;
      gl.domElement.style.cursor = 'grabbing';
      v.set({ selectedLamp: id });
      // the whole drag undoes in one step
      v.holdLamps();
      const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -y);
      const at = (e: PointerEvent) => {
        ray.setFromCamera(toNdc(e), camera);
        return ray.ray.intersectPlane(plane, hit) ? ([hit.x, hit.z] as [number, number]) : undefined;
      };
      const start = at(ev) ?? [l0.position[0], l0.position[2]];
      const off = [l0.position[0] - start[0], l0.position[2] - start[1]];
      const move = (e: PointerEvent) => {
        const p = at(e);
        if (!p) return;
        let to: [number, number] = [p[0] + off[0], p[1] + off[1]];
        if (useView.getState().grid) to = snapToGrid(to, plan.angle, 0.1, gridOrigin(plan));
        const s = useView.getState(), cur = s.lamps.find((l) => l.id === id);
        const next = cur && slideLamp(plan, cur, to);
        if (next) s.updateLamp(id, next);
      };
      const up = () => {
        window.removeEventListener('pointermove', move);
        window.removeEventListener('pointerup', up);
        window.removeEventListener('pointercancel', up);
        setTimeout(() => { if (controls) controls.enabled = true; }, 0);
        gl.domElement.style.cursor = '';
        useView.getState().releaseLamps();
      };
      window.addEventListener('pointermove', move);
      window.addEventListener('pointerup', up);
      window.addEventListener('pointercancel', up);
    };
    // a string light's anchor slides level, at the height it's at (set its height in the light's settings)
    const dragAnchor = (plan: Plan, id: string, i: number, controls: { enabled: boolean } | null) => {
      const v = useView.getState(), l0 = v.lamps.find((l) => l.id === id), a0 = l0 && anchorsOf(l0)[i];
      if (!l0 || !a0) return;
      if (controls) controls.enabled = false;
      gl.domElement.style.cursor = 'grabbing';
      v.holdLamps();
      const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -a0[1]);
      const move = (e: PointerEvent) => {
        ray.setFromCamera(toNdc(e), camera);
        if (!ray.ray.intersectPlane(plane, hit)) return;
        let to: [number, number] = [hit.x, hit.z];
        if (useView.getState().grid) to = snapToGrid(to, plan.angle, 0.1, gridOrigin(plan));
        const cur = useView.getState().lamps.find((l) => l.id === id);
        if (cur) useView.getState().updateLamp(id, moveAnchor(cur, i, [to[0], a0[1], to[1]]));
      };
      const up = () => {
        window.removeEventListener('pointermove', move);
        window.removeEventListener('pointerup', up);
        window.removeEventListener('pointercancel', up);
        setTimeout(() => { if (controls) controls.enabled = true; }, 0);
        gl.domElement.style.cursor = '';
        useView.getState().releaseLamps();
      };
      window.addEventListener('pointermove', move);
      window.addEventListener('pointerup', up);
      window.addEventListener('pointercancel', up);
    };
    // stairs drag the same way, on their own floor; the plan only changes when they're let go
    const dragStair = (ev: PointerEvent, plan: Plan, hitSt: { level: number; st: Stair }, controls: { enabled: boolean } | null) => {
      const { level, st } = hitSt;
      if (controls) controls.enabled = false;
      gl.domElement.style.cursor = 'grabbing';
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
        gl.domElement.style.cursor = '';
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
        const lamp = t === 'furniture' && h && lampUnder(h.object) && !useTool.getState().lampPlacing;
        gl.domElement.style.cursor = !h ? 'grab' : lamp || (o && picks(t) && !useTool.getState().armed) ? 'move' : '';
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
      // a locked piece: no moving, turning or deleting it from the keyboard
      if (sel.locked && (e.key === 'Delete' || e.key === 'Backspace' || e.key.startsWith('Arrow') || e.key === 'r' || e.key === 'R')) return;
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
  const [chip, leaving] = useLinger(sel && !draft ? sel : undefined);
  return (
    <group>
      {furniture.map((f) => {
        const shown: Furniture = draft?.id === f.id ? { ...f, at: draft.at } : f;
        return <FurniturePiece key={f.id} f={shown} y={plan.levels[f.level]?.y ?? 0} selected={!!sel && sel.id === f.id} ghost={walls !== 'solid' && againstWalls(near.facing, near.edges, footprint(shown), (plan.levels[f.level]?.y ?? 0) + (shown.lift ?? 0) + 0.05, AGAINST)} />;
      })}
      {draft?.copy && <FurniturePiece key={draft.copy.id} f={{ ...draft.copy, at: draft.at }} y={plan.levels[draft.copy.level]?.y ?? 0} selected />}
      {chip && <PieceChip plan={plan} f={chip} leaving={leaving} />}
    </group>
  );
}

/** The stairs at a point in the scene: on its footprint, between the floor it starts on and a little above its top. */

/** A pendant, chandelier or ceiling lamp: it hangs from the ceiling. */
const hangsFromCeiling = (f: Furniture) => { if (f.shape === 'ceilingvent') return true; const k = pieceLight(f); return !!k && PIECE_LIGHTS[k].hang === 'ceiling'; };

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
      // locked: no moving, turning or deleting from the keys
      if (st.locked && (e.key === 'Delete' || e.key === 'Backspace' || e.key.startsWith('Arrow') || ((e.key === 'r' || e.key === 'R') && !e.metaKey && !e.ctrlKey))) return;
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
  const [chip, leaving] = useLinger(st && sel && !draft ? { st, level: sel.level } : undefined);
  if (!chip) return null;
  return <StairChip plan={plan} level={chip.level} st={chip.st} leaving={leaving} />;
}

function StairChip({ plan, level, st, leaving }: { plan: Plan; level: number; st: Stair; leaving?: boolean }) {
  const change = usePlan((s) => s.change), units = useView((s) => s.units);
  const set = (patch: Partial<Stair>) => change(updateStair(plan, level, st.id, patch));
  const [more, setMore] = useState(false);
  const n = stepCount(st.rise), L = (m: number) => fmtLen(m, units);
  const note = useThingNote('stair', st.id, [st.at[0], (plan.levels[level]?.y ?? 0) + st.rise * 0.6, st.at[1]], level);
  const y = (plan.levels[level]?.y ?? 0) + st.rise * 0.75;
  if (VIEW_ONLY) return <ViewCard at={[st.at[0], y, st.at[1]]} gap={Math.max(28, Math.hypot(st.width, st.length) * 20)} leaving={leaving} title="Stairs" sub={`${n} steps`}
    facts={[['Size', `${L(st.width)} × ${L(st.length)} · climbs ${L(st.rise)}`], ['Each step', `${L(st.rise / n)} up`]]} />;
  return (
    <Html position={[st.at[0], y, st.at[1]]} zIndexRange={[20, 0]}>
      <Card3D leaving={leaving} gap={Math.max(28, Math.hypot(st.width, st.length) * 20)}><Tips>
        <div className="row"><LockToggle locked={!!st.locked} name="the stairs" onToggle={() => set({ locked: st.locked ? undefined : true })} /><NoteToggle on={note.has} name="the stairs" onToggle={note.toggle} /><b>Stairs</b><TipButton /><span className="mute">{n} steps</span></div>
        <dl>
          <dt>Size</dt><dd>{L(st.width)} × {L(st.length)} · climbs {L(st.rise)}</dd>
          <dt>Each step</dt><dd>{L(st.rise / n)} up</dd>
        </dl>
        <div className="row">
          <button aria-label="Turn stairs left 90°" disabled={!!st.locked} onClick={() => set({ angle: st.angle - Math.PI / 2 })}>⟲</button>
          <button aria-label="Turn stairs right 90°" disabled={!!st.locked} onClick={() => set({ angle: st.angle + Math.PI / 2 })}>⟳</button>
          <button aria-label="Flip stairs" disabled={!!st.locked} onClick={() => set(st.turn ? { turn: st.turn === 'left' ? 'right' : 'left' } : { angle: st.angle + Math.PI })}>Flip</button>
          <button aria-expanded={more} onClick={() => setMore(!more)}>{more ? 'Less' : 'Edit'}</button>
          <button aria-label="Delete stairs" onClick={() => { change(deleteStair(plan, level, st.id)); useTool.getState().set({ stair: undefined }); }}>Delete</button>
        </div>
        {more && (
          <div className="cardopts">
            <StairSize plan={plan} level={level} stair={st} onChange={(p) => change(p as Plan)} />
            <StairOptions plan={plan} level={level} stair={st} onChange={(p) => change(p as Plan)} />
          </div>
        )}
        <Tip>{st.locked ? 'Locked: it stays where it is. Unlock it (the padlock) to move it.' : 'Hold it a moment, then drag to move it, or use the arrow keys. R turns it.'}</Tip>
      </Tips></Card3D>
    </Html>
  );
}

/** The lamp picked in the Lighting tab: arrow keys slide it across the room, Delete takes it out, and a card sits beside it. */
function LampLayer() {
  const lamps = useView((s) => s.lamps), selected = useView((s) => s.selectedLamp);
  const lamp = lamps.find((l) => l.id === selected);
  useEffect(() => {
    if (!lamp) return;
    const k = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (el.closest('input, textarea, select, [contenteditable]')) return;
      const v = useView.getState(), p = usePlan.getState().plan;
      if (lamp.locked && (e.key === 'Delete' || e.key === 'Backspace' || e.key.startsWith('Arrow') || ((e.key === 'r' || e.key === 'R') && !e.metaKey && !e.ctrlKey))) return;
      if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        v.removeLamp(lamp.id);
      } else if (e.key.startsWith('Arrow') && p) {
        e.preventDefault();
        const [x, y, z] = lamp.position, to = nudge(e, [x, z], p), dx = to[0] - x, dz = to[1] - z;
        const r = (n: number) => Math.round(n * 1000) / 1000;
        v.updateLamp(lamp.id, { position: [r(to[0]), y, r(to[1])], ...(lamp.target ? { target: [r(lamp.target[0] + dx), lamp.target[1], r(lamp.target[2] + dz)] as [number, number, number] } : {}) });
      } else if ((e.key === 'r' || e.key === 'R') && !e.metaKey && !e.ctrlKey) {
        // R turns it (Shift+R the other way), like a piece of furniture
        const a = p?.angle ?? 0, snap = v.snap || 15;
        v.updateLamp(lamp.id, turnLamp(lamp, lampTurn(lamp, a) + (e.shiftKey ? snap : -snap), a, snap));
      } else if (e.key === 'Escape') {
        v.set({ selectedLamp: undefined });
      }
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [lamp]);
  const [chip, leaving] = useLinger(lamp);
  if (!chip) return null;
  return <LampCard l={chip} leaving={leaving} />;
}

function LampCard({ l, leaving }: { l: Lamp; leaving?: boolean }) {
  const [more, setMore] = useState(false);
  const placing = useTool((s) => s.lampPlacing);
  const [c, size] = lampBounds(l), k = l.scale ?? 1, base = l.mount ?? l.position[1];
  const planAngle = usePlan((s) => s.plan?.angle ?? 0), snap = useView((s) => s.snap) || 15;
  const turn = (by: number) => useView.getState().updateLamp(l.id, turnLamp(l, lampTurn(l, planAngle) + by, planAngle, snap));
  const plan = usePlan((s) => s.plan);
  const note = useThingNote('lamp', l.id, [l.position[0], l.position[1] + 0.2, l.position[2]], plan ? levelAt(plan, l.position[1]) : 0);
  if (VIEW_ONLY) return <ViewCard at={[l.position[0], base + (l.position[1] + c[1] + size[1] / 2 - base) * k, l.position[2]]} gap={Math.max(28, Math.hypot(size[0], size[2]) * 20)} leaving={leaving}
    title={l.name} sub={(l.group ? `${l.group} · ` : '') + FIXTURES[l.fixture ?? 'bulb'].label} />;
  return (
    <Html position={[l.position[0], base + (l.position[1] + c[1] + size[1] / 2 - base) * k, l.position[2]]} zIndexRange={[20, 0]}>
      <Card3D leaving={leaving} gap={Math.max(28, Math.hypot(size[0], size[2]) * 20)}><Tips>
        <div className="row"><LockToggle locked={!!l.locked} name={l.name} onToggle={() => useView.getState().updateLamp(l.id, { locked: l.locked ? undefined : true })} /><WishToggle on={!!l.wish} name={l.name} onToggle={() => useView.getState().updateLamp(l.id, { wish: l.wish ? undefined : true })} /><NoteToggle on={note.has} name={l.name} onToggle={note.toggle} /><b>{l.name}</b><TipButton /><span className="mute">{l.group ? `${l.group} · ` : ''}{FIXTURES[l.fixture ?? 'bulb'].label}{l.fixture === 'string' ? '' : ` · ${lampTurn(l, planAngle)}°`}</span></div>
        <div className="row" style={{ marginTop: 6 }}>
          {l.fixture === 'string' ? (
            <>
              <button aria-pressed={!!placing} onClick={() => useTool.getState().set({ lampPlacing: !placing })}>{placing ? 'Done' : 'Add anchors'}</button>
              <button aria-pressed={!l.off} onClick={() => useView.getState().updateLamp(l.id, { off: l.off ? undefined : true })}>{l.off ? 'Light on' : 'Light off'}</button>
            </>
          ) : (
            <>
              <button aria-label={`Turn left ${snap}°`} disabled={!!l.locked} onClick={() => turn(snap)}>⟲</button>
              <button aria-label={`Turn right ${snap}°`} disabled={!!l.locked} onClick={() => turn(-snap)}>⟳</button>
              <button aria-pressed={!!placing} disabled={!!l.locked} onClick={() => useTool.getState().set({ lampPlacing: !placing })}>{placing ? 'Tap a spot…' : 'Move'}</button>
            </>
          )}
          <button aria-expanded={more} onClick={() => setMore(!more)}>{more ? 'Less' : 'Edit'}</button>
          <button aria-label={`Delete ${l.name}`} onClick={() => useView.getState().removeLamp(l.id)}>Delete</button>
        </div>
        {!ceilingFixed(l) && !l.locked && <div className="row" style={{ marginTop: 6 }}><LampLift lamp={l} /></div>}
        {more && <div className="cardopts"><LampControls lamp={l} card /></div>}
        <Tip>{l.locked ? 'Locked: it stays where it is. Unlock it (the padlock) to move it.' : l.fixture === 'string' ? (placing ? 'Tap each spot it\'s fixed to, then Done' : 'Drag an orange anchor to move it; hold the string a moment, then drag to move it all') : 'Hold it a moment, then drag to slide it; arrow keys slide it, R turns it; Move puts it on a surface you tap'}</Tip>
      </Tips></Card3D>
    </Html>
  );
}

/**
 * A card beside something in 3D. It sits to the right of its anchor, `gap` pixels out; when that would put any of it
 * outside the 3D view (zoomed in close, or near an edge) it slides back in, clear of the tool rail and side panel too.
 */
function Card3D({ leaving, gap, children }: { leaving?: boolean; gap: number; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const shift = useRef([0, 0]);
  useEffect(() => {
    let raf = 0;
    const fit = () => {
      raf = requestAnimationFrame(fit);
      const el = ref.current, canvas = document.querySelector('canvas');
      if (!el || !canvas) return;
      const r = el.getBoundingClientRect(), v = canvas.getBoundingClientRect(), m = 10;
      // clear of the tool rail, and of the side panel while it's showing (not tucked away)
      const side = document.getElementById('side'), s = side && side.offsetParent && !side.classList.contains('hidden') ? side.getBoundingClientRect() : undefined;
      const rail = document.querySelector('.rail')?.getBoundingClientRect();
      const left = Math.max(v.left, rail && rail.right < v.left + v.width / 2 ? rail.right : v.left, s && s.right < v.left + v.width / 2 ? s.right : v.left) + m, right = v.right - m, top = v.top + m, bottom = v.bottom - m;
      // where the card would be without the shift
      const x = r.left - shift.current[0], y = r.top - shift.current[1];
      let dx = 0, dy = 0;
      // past the right edge: put it on the anchor's left if it fits there, else slide it in
      if (x + r.width > right) dx = x - 2 * gap - r.width >= left ? -(2 * gap + r.width) : right - (x + r.width);
      if (x + dx < left) dx = left - x;
      if (y + r.height > bottom) dy = bottom - (y + r.height);
      if (y + dy < top) dy = top - y;
      if (Math.abs(dx - shift.current[0]) > 0.5 || Math.abs(dy - shift.current[1]) > 0.5) {
        shift.current = [dx, dy];
        el.style.transform = `translate(${gap + dx}px, calc(-50% + ${dy}px))`;
      }
    };
    raf = requestAnimationFrame(fit);
    return () => cancelAnimationFrame(raf);
  }, [gap]);
  return (
    <div ref={ref} className={'card3d' + (leaving ? ' out' : '')} style={{ transform: `translate(${gap + shift.current[0]}px, calc(-50% + ${shift.current[1]}px))` }} onPointerDown={(e) => e.stopPropagation()} onWheel={(e) => e.stopPropagation()}>
      {children}
    </div>
  );
}

/** The shared house's card: what a thing is and its size, and nothing to change (the house is only to look at). */
function ViewCard({ at, gap, leaving, title, sub, facts = [] }: { at: [number, number, number]; gap: number; leaving?: boolean; title: string; sub?: string; facts?: [string, string][] }) {
  return (
    <Html position={at} zIndexRange={[20, 0]}>
      <Card3D leaving={leaving} gap={gap}>
        <div className="row"><b>{title}</b>{sub && <span className="mute">{sub}</span>}</div>
        {facts.length > 0 && <dl>{facts.map(([k, v]) => <Fragment key={k}><dt>{k}</dt><dd>{v}</dd></Fragment>)}</dl>}
      </Card3D>
    </Html>
  );
}

/** By the selected piece: what it is, its size, how high it hangs, how far it is from the nearest wall; turn or delete it. */
function PieceChip({ plan, f, leaving }: { plan: Plan; f: Furniture; leaving?: boolean }) {
  const snap = useView((s) => s.snap) || 15, units = useView((s) => s.units);
  const change = usePlan((s) => s.change);
  const set = (patch: Partial<Furniture>) => change({ ...plan, furniture: (plan.furniture ?? []).map((x) => (x.id === f.id ? { ...x, ...patch } : x)) });
  const turn = (by: number) => set({ angle: angleFor(turnOf(f, plan.angle) + by, plan.angle, snap) });
  const gap = wallGap(plan, f), L = (m: number) => fmtLen(m, units);
  const [more, setMore] = useState(false);
  const note = useThingNote('piece', f.id, [f.at[0], (plan.levels[f.level]?.y ?? 0) + (f.lift ?? 0) + f.size[1] + 0.08, f.at[1]], f.level);
  // beside the piece, a little above its middle, so the card doesn't hide it
  const r = Math.hypot(f.size[0], f.size[2]) / 2;
  const y = (plan.levels[f.level]?.y ?? 0) + (f.lift ?? 0) + laidSize(f)[1] * 0.75;
  if (VIEW_ONLY) return <ViewCard at={[f.at[0], y, f.at[1]]} gap={Math.max(28, r * 40)} leaving={leaving} title={f.name}
    facts={[['Size', `${L(laidSize(f)[0])} × ${L(laidSize(f)[2])} · ${L(laidSize(f)[1])} high`], ...((f.lift ?? 0) > 0.01 ? [['Off the floor', L(f.lift!)] as [string, string]] : [])]} />;
  return (
    <Html position={[f.at[0], y, f.at[1]]} zIndexRange={[20, 0]}>
      <Card3D leaving={leaving} gap={Math.max(28, r * 40)}><Tips>
        <div className="row"><LockToggle locked={!!f.locked} name={f.name} onToggle={() => set({ locked: f.locked ? undefined : true })} /><WishToggle on={!!f.wish} name={f.name} onToggle={() => set({ wish: f.wish ? undefined : true })} /><NoteToggle on={note.has} name={f.name} onToggle={note.toggle} /><b>{f.name}</b><TipButton /><span className="mute">{turnOf(f, plan.angle)}°</span></div>
        <dl>
          <dt>Size</dt><dd>{L(laidSize(f)[0])} × {L(laidSize(f)[2])} · {L(laidSize(f)[1])} high</dd>
          <dt>Off the floor</dt><dd>{L(f.lift ?? 0)}</dd>
          <dt>Nearest wall</dt><dd>{gap === undefined ? 'not in a room' : gap <= AGAINST ? 'against it' : L(gap)}</dd>
        </dl>
        <div className="row">
          <button aria-label={`Turn left ${snap}°`} disabled={!!f.locked} onClick={() => turn(snap)}>⟲</button>
          <button aria-label={`Turn right ${snap}°`} disabled={!!f.locked} onClick={() => turn(-snap)}>⟳</button>
          {f.shape === 'fridge' && f.variant === 'panel' && (['fridge', 'freezer'] as const).map((d) => {
            const open = (f.opened ?? []).includes(d);
            return <button key={d} aria-pressed={open} onClick={() => set({ opened: toggleDoor(f.opened, d, !open) })}>{(open ? 'Shut ' : 'Open ') + d}</button>;
          })}
          {TOP_HUNG.includes(f.shape) && !f.ikea && (() => {
            // open or shut the doors still on it (doors taken off stay off)
            const n = doorsOf(f), open = !!f.fronts?.slice(0, n).includes('open');
            const next = Array.from({ length: n }, (_, k): Front => (f.fronts?.[k] === 'off' ? 'off' : open ? 'shut' : 'open'));
            return <button aria-pressed={open} onClick={() => set({ fronts: next.some((x) => x !== 'shut') ? next : undefined })}>{open ? 'Shut doors' : 'Open doors'}</button>;
          })()}
          {powered(f) && <button aria-pressed={!!f.screenOn} onClick={() => set({ screenOn: !f.screenOn })}>{(f.shape === 'humidifier' ? 'Mist ' : f.shape === 'cooktop' ? 'Burners ' : f.shape === 'fridge' || f.shape === 'keyboard' || pieceLight(f) ? 'Light ' : 'Screen ') + (f.screenOn ? 'off' : 'on')}</button>}
          <button aria-expanded={more} onClick={() => setMore(!more)}>{more ? 'Less' : 'Edit'}</button>
          <button aria-label={`Delete ${f.name}`} onClick={() => { change({ ...plan, furniture: (plan.furniture ?? []).filter((x) => x.id !== f.id) }); useTool.getState().set({ selected: undefined }); }}>Delete</button>
        </div>
        {more && <div className="cardopts"><PieceOptions piece={f} edit={set} compact /></div>}
        <Tip>{f.locked ? 'Locked: it stays where it is. Unlock it (the padlock) to move it.' : 'Hold it a moment, then drag to move it, or use the arrow keys'}</Tip>
      </Tips></Card3D>
    </Html>
  );
}

/**
 * Keeps showing the last value for a moment after it goes, so a card can fade out rather than vanish.
 * Returns the value to show and whether it's on its way out.
 */
function useLinger<T>(v: T | undefined, ms = 160): [T | undefined, boolean] {
  const last = useRef<T | undefined>(v), [, tick] = useState(0);
  if (v !== undefined) last.current = v;
  const gone = v === undefined;
  useEffect(() => {
    if (!gone) return;
    const t = setTimeout(() => { last.current = undefined; tick((n) => n + 1); }, ms);
    return () => clearTimeout(t);
  }, [gone, ms]);
  return gone ? [last.current, last.current !== undefined] : [v, false];
}

/** Where a wall (or a stretch of it) stands in the scene: its middle, direction and outward side. */
function wallFrame(plan: Plan, level: number, room: number, loop: number, edge: number) {
  const r = plan.levels[level]?.rooms[room], pts = r && (loop < 0 ? r.outline : r.holes[loop]);
  if (!r || !pts || !pts[edge]) return undefined;
  const a = pts[edge], b = pts[(edge + 1) % pts.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  const u: [number, number] = [(b[0] - a[0]) / L, (b[1] - a[1]) / L];
  // the wall is drawn on the side away from the room
  const mid: [number, number] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const sgn = inRoom(r, [mid[0] - u[1] * 0.05, mid[1] + u[0] * 0.05]) ? -1 : 1;
  const o: [number, number] = [-u[1] * sgn, u[0] * sgn];
  const at = (t: number, off = WALL / 2): [number, number] => [a[0] + u[0] * t + o[0] * off, a[1] + u[1] * t + o[1] * off];
  return { a, u, o, L, at, ry: Math.atan2(-u[1], u[0]), y: plan.levels[level].y };
}

const GLOW = { color: '#ffb45c', transparent: true, opacity: 0.22, depthWrite: false } as const;

/**
 * The door, window or wall picked in the scene: it glows, with a card beside it (doors open and shut
 * there). Arrow keys slide a door or window along its wall; Delete takes it out.
 */
function WallPickLayer({ plan }: { plan: Plan }) {
  const tool = useTool((s) => s.tool), item = useTool((s) => s.item), wall = useTool((s) => s.wall);
  const on = tool === 'walls' || picks(tool);
  const found = on && item ? findItem(plan, item.level, item.id) : undefined;
  useEffect(() => {
    if (!found || !item) return;
    const k = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (el.closest('input, textarea, select, [contenteditable]')) return;
      const p = usePlan.getState().plan, f = p && findItem(p, item.level, item.id);
      if (!p || !f) return;
      if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        usePlan.getState().change(deleteItem(p, item.level, item.id));
        useTool.getState().set({ item: undefined });
      } else if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && !f.item.locked) {
        e.preventDefault();
        const w = wallFrame(p, item.level, f.room, f.item.loop, f.item.edge), l = loopOf(p, { level: item.level, room: f.room, loop: f.item.loop });
        if (!w || !l) return;
        // right on screen is along the wall or against it, as the camera looks
        const cam = cameraRef.current, right = new THREE.Vector3(1, 0, 0);
        if (cam) right.applyQuaternion(cam.quaternion);
        const way = Math.sign(right.x * w.u[0] + right.z * w.u[1]) || 1;
        const step = arrowStep(useView.getState().units, e) * way * (e.key === 'ArrowRight' ? 1 : -1);
        const L = edgeLength(l.pts, f.item.edge), half = f.item.kind === 'railing' ? 0 : f.item.width / 2;
        const d = Math.max(half, Math.min(L - half, f.item.d + step));
        usePlan.getState().change(updateItem(p, item.level, item.id, { d: Math.round(d * 1000) / 1000, auto: false }));
      }
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [found, item]);
  const [card, leaving] = useLinger(found && item ? item : undefined);
  const cardAt = card && findItem(plan, card.level, card.id);
  const cardWall = card && cardAt && wallFrame(plan, card.level, cardAt.room, cardAt.item.loop, cardAt.item.edge);
  const cardEl = card && cardAt && cardWall && (() => {
    const it = cardAt.item, hi = it.kind === 'railing' ? it.height : it.sill + it.height, c = cardWall.at(it.d);
    return <ItemCard plan={plan} level={card.level} at={[c[0], cardWall.y + hi * 0.8, c[1]]} id={it.id} leaving={leaving} />;
  })();
  if (found && item) {
    const it = found.item, w = wallFrame(plan, item.level, found.room, it.loop, it.edge);
    if (!w) return null;
    const lo = it.kind === 'railing' ? 0 : it.sill, hi = it.kind === 'railing' ? it.height : it.sill + it.height;
    const c = w.at(it.d);
    return (
      <group>
        <mesh position={[c[0], w.y + (lo + hi) / 2, c[1]]} rotation={[0, w.ry, 0]} raycast={() => null}>
          <boxGeometry args={[it.width + 0.04, hi - lo + 0.04, WALL + 0.08]} />
          <meshBasicMaterial {...GLOW} />
        </mesh>
        {cardEl}
      </group>
    );
  }
  if (cardEl) return cardEl;
  if (tool === 'walls' && wall) {
    const w = wallFrame(plan, wall.level, wall.room, wall.loop, wall.edge), l = loopOf(plan, wall);
    if (!w || !l) return null;
    const H = l.heights[wall.edge] ?? 0, c = w.at(w.L / 2);
    return (
      <mesh position={[c[0], w.y + H / 2, c[1]]} rotation={[0, w.ry, 0]} raycast={() => null}>
        <boxGeometry args={[w.L + 0.02, H + 0.02, WALL + 0.06]} />
        <meshBasicMaterial {...GLOW} opacity={0.14} />
      </mesh>
    );
  }
  return null;
}

function ItemCard({ plan, level, id, at, leaving }: { plan: Plan; level: number; id: string; at: [number, number, number]; leaving?: boolean }) {
  const change = usePlan((s) => s.change), tool = useTool((s) => s.tool);
  const f = findItem(plan, level, id);
  const note = useThingNote('item', id, at, level);
  if (!f) return null;
  const it = f.item, door = it.kind === 'door' || it.kind === 'barn' || it.kind === 'sliding';
  const up = (patch: Parameters<typeof updateItem>[3]) => change(updateItem(plan, level, id, { ...patch, auto: false }));
  const swing = it.swing ?? DOOR_SWING;
  if (VIEW_ONLY) {
    const L = (m: number) => fmtLen(m, useView.getState().units);
    return <ViewCard at={at} gap={Math.max(28, it.width * 30)} leaving={leaving} title={ITEM_DEFAULTS[it.kind].label} sub={plan.levels[level].rooms[f.room]?.name ?? ''}
      facts={[['Size', `${L(it.width)} wide · ${L(it.height)} high`], ...(it.kind !== 'railing' && it.sill > 0.01 ? [[it.kind === 'window' || it.kind === 'mirror' ? 'Sill' : 'From floor', L(it.sill)] as [string, string]] : [])]} />;
  }
  return (
    <Html position={at} zIndexRange={[20, 0]}>
      <Card3D leaving={leaving} gap={Math.max(28, it.width * 30)}><Tips>
        <div className="row"><LockToggle locked={!!it.locked} name={ITEM_DEFAULTS[it.kind].label} onToggle={() => change(updateItem(plan, level, id, { locked: it.locked ? undefined : true }))} />{door && <WishToggle on={!!it.wish} name={ITEM_DEFAULTS[it.kind].label} onToggle={() => change(updateItem(plan, level, id, { wish: it.wish ? undefined : true }))} />}<NoteToggle on={note.has} name={ITEM_DEFAULTS[it.kind].label.toLowerCase()} onToggle={note.toggle} /><b>{ITEM_DEFAULTS[it.kind].label}</b><TipButton /><span className="mute">{plan.levels[level].rooms[f.room]?.name ?? ''}</span></div>
        <div className="row" style={{ flexWrap: 'wrap', alignItems: 'flex-end' }}>
          <NumberField label="Width" value={it.width} min={0.1} onCommit={(v) => up({ width: Math.max(0.1, v) })} />
          <NumberField label="Height" value={it.height} min={0.1} onCommit={(v) => up({ height: Math.max(0.1, v) })} />
          {it.kind !== 'railing' && <NumberField label={it.kind === 'window' || it.kind === 'mirror' ? 'Sill' : 'From floor'} value={it.sill} min={0} onCommit={(v) => up({ sill: Math.max(0, v) })} />}
        </div>
        {it.kind === 'door' && (
          <div className="row">
            <label htmlFor={`cswing-${id}`}>Open</label>
            <input id={`cswing-${id}`} type="range" min={0} max={110} step={1} value={swing} onChange={(e) => up({ swing: +e.target.value })} />
            <span className="mute">{Math.round(swing)}°</span>
          </div>
        )}
        {(it.kind === 'sliding' || it.kind === 'barn') && (
          <div className="row">
            <label htmlFor={`cslide-${id}`}>Open</label>
            <input id={`cslide-${id}`} type="range" min={0} max={100} step={1} value={Math.round(slideOf(it) * 100)} onChange={(e) => up({ slide: +e.target.value / 100 })} />
            <span className="mute">{Math.round(slideOf(it) * 100)}%</span>
            <button onClick={() => up({ slide: slideOf(it) > 0.5 ? 0 : 1 })}>{slideOf(it) > 0.5 ? 'Shut' : 'Open'}</button>
          </div>
        )}
        <div className="row">
          {(it.kind === 'door' || it.kind === 'barn' || it.kind === 'sliding') && <button onClick={() => up({ hingeEnd: !it.hingeEnd })}>Flip</button>}
          {(it.kind === 'door' || it.kind === 'barn') && <button onClick={() => up({ outward: !it.outward })}>Other side</button>}
          {tool !== 'walls' && <button onClick={() => useTool.getState().pick('walls')}>More…</button>}
          <button aria-label={`Delete ${ITEM_DEFAULTS[it.kind].label}`} onClick={() => { change(deleteItem(plan, level, id)); useTool.getState().set({ item: undefined }); }}>Delete</button>
        </div>
        {it.over
          ? <Tip>It's the window over the door, as wide as the door and in line with it. Change its width to move it on its own (say, to the side of the door); drag it up to lift it off.</Tip>
          : it.locked ? <Tip>Locked: it stays where it is on its wall. Tap the padlock to move it again.</Tip>
          : <Tip>Drag it {it.kind === 'window' || it.kind === 'mirror' ? 'over the wall' : 'along the wall'}, or ← → to nudge it. It can't overlap a door or another window.</Tip>}
      </Tips></Card3D>
    </Html>
  );
}

/** Room names (and "Balcony") floating just above each floor, hidden while a floor or ceiling is in the way. */
function RoomNames({ plan, cutaway }: { plan: Plan }  & { cutaway: number }) {
  const names = useMemo(
    () =>
      plan.levels.flatMap((l, li) =>
        l.rooms
          .filter((r) => r.name || r.kind === 'balcony')
          .map((r, ri) => ({ key: `${li}-${ri}`, text: r.name || 'Balcony', at: labelPoint(r.outline, r.holes), y: l.y + 0.05 }))
          // named floor zones too (an open-plan room split into kitchen, living room and so on), each in its middle;
          // a room's own name gives way where it would sit in one of them
          .filter((n) => !(l.zones ?? []).some((z) => z.name && inZone(z, n.at)))
          .concat((l.zones ?? []).filter((z) => z.name).map((z) => ({ key: `${li}-z${z.id}`, text: z.name!, at: labelPoint(z.outline, []), y: l.y + 0.05 }))),
      ),
    [plan],
  );
  // what can hide a tag: the floors of the storeys above it, and solid ceilings (translucent ones show tags through),
  // only where they're drawn (under the cutaway)
  const ceilings = useView((s) => s.ceilings);
  const surfaces = useMemo(() => houseModel(plan).surfaces, [plan]);
  const covers = useMemo(
    () => surfaces.filter((f) => f.y < cutaway && f.kind !== 'zone' && (f.kind !== 'ceiling' || ceilings === 'solid')),
    [surfaces, cutaway, ceilings],
  );
  const shown = names.filter((n) => n.y < cutaway);
  // hidden while something's in the way, looked at each frame as the view moves (straight on the tags' own
  // elements: they're drawn apart from the scene, so a state change here would only show a frame later)
  const camera = useThree((s) => s.camera);
  useFrame(() => {
    const c: [number, number, number] = [camera.position.x, camera.position.y, camera.position.z];
    for (const n of shown) {
      const el = document.querySelector<HTMLElement>(`[data-tag="${n.key}"]`)?.parentElement;
      if (!el) continue;
      const hide = covered(c, [n.at[0], n.y + 0.1, n.at[1]], covers);
      if ((el.style.visibility === 'hidden') !== hide) el.style.visibility = hide ? 'hidden' : '';
    }
  });
  return (
    <>
      {shown.map((n) => (
        <Html key={n.key} position={[n.at[0], n.y, n.at[1]]} center zIndexRange={[5, 0]} className="roomname">
          <span data-tag={n.key}>{n.text}</span>
        </Html>
      ))}
    </>
  );
}

export function Viewport({ onMessage }: { onMessage: (m: string) => void }) {
  const { scans, data } = useScans();
  const cutaway = useView((s) => s.cutaway), walls = useView((s) => s.walls), grid = useView((s) => s.grid), roomTags = useView((s) => s.roomTags);
  const nearKeys = useNearWalls((s) => s.keys);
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

  // Walls tab: the door or window waiting to go in goes in the wall tapped, where it was tapped, and is picked
  const putIn = (p: Plan, level: number, ref: { level: number; room: number; loop: number }, edge: number, d: number, kind: WallItemKind) => {
    const r = addItem(p, ref, edge, d, kind, useView.getState().itemSizes);
    if (!r.id) return;
    usePlan.getState().change(r.plan);
    useTool.getState().set({ item: { level, id: r.id }, wall: undefined, wallKind: undefined });
    onMessage(`${ITEM_DEFAULTS[kind].label} put in. Drag along the wall with ← →, or change it in the Walls panel.`);
  };
  // A tap (not a drag) does the tool's job where it lands.
  const onClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (e.delta > 6) return;
    // a shelf or picture waiting to go up lands on a see-through wall too (other taps go through it)
    const mounting = (tool === 'furniture' && MOUNTED.includes(armedType(useTool.getState().armed)?.shape ?? 'box')) || (tool === 'projects' && useNotes.getState().noting);
    const hits = e.intersections.filter((h) => h.point.y <= cutaway && isShown(h.object) && (!throughGhost(h.object, tool) || (mounting && h.object.userData.material === 'wall')));
    // something on or in a 3D model (pillows on a bed, a blanket on a sofa) is picked through the model's tap box;
    // a piece being placed still lands on what's hit first
    const hit = useTool.getState().armed ? hits[0] : inBox(hits);
    // In the Furniture tab a tap on a lamp picks it. Its own handler can't do this when a see-through wall is in
    // front: the wall is hit first, the tap comes here, and this handler stops it.
    const lampId = tool === 'furniture' && !useTool.getState().lampPlacing && !useTool.getState().armed && hit ? lampUnder(hit.object) : undefined;
    if (lampId) { pickLamp(lampId); return; }
    // the door, window, mirror or railing a tap landed on, if any
    const itemHit = () => {
      if (!hit || !plan || !ITEM_LOOKS.includes(hit.object.userData.material)) return undefined;
      const wl = levelAt(plan, hit.point.y - 0.31);
      const f = itemNear(plan, wl, [hit.point.x, hit.point.z], hit.point.y - (plan.levels[wl]?.y ?? 0));
      return f && { level: wl, id: f.item.id };
    };
    // the paint picked in the Walls tab goes onto what was tapped
    const paintAt = (plan: Plan, hit: THREE.Intersection) => {
        const paint = useTool.getState().paint, change = usePlan.getState().change;
        const facing = useTool.getState().surface, faced = !!facing && facing.kind !== 'paint';
        const m0 = hit.object.userData.material as string | undefined;
        let o: THREE.Object3D | null = hit.object;
        while (o && !o.userData.furnitureId) o = o.parent;
        if (o && faced) return onMessage('Concrete, tile, wallpaper and wood go on walls and ceilings. Pick Paint to paint a piece.');
        if (o) {
          const id = o.userData.furnitureId as string, f = (plan.furniture ?? []).find((x) => x.id === id);
          change({ ...plan, furniture: (plan.furniture ?? []).map((x) => (x.id === id ? { ...x, color: paint } : x)) });
          return onMessage(`${f?.name ?? 'Piece'} painted.`);
        }
        const m = hit.object.userData.material as string | undefined, surf = hit.object.userData.surface as string | undefined;
        const p: [number, number] = [hit.point.x, hit.point.z];
        if (surf === 'ceiling' && faced) { change({ ...plan, style: { ...plan.style, ceilingLook: facing } }); return onMessage('Ceilings done.'); }
        if (surf === 'ceiling') { change({ ...plan, style: { ...plan.style, ceiling: paint, ceilingLook: undefined } }); return onMessage('Ceilings painted.'); }
        if (faced && (m0?.startsWith('stair') || m0 === 'rail' || m0 === 'trim' || m0 === 'door' || m0 === 'frame' || m0 === 'glass' || m0 === 'frosted' || m0 === 'mirror')) return onMessage('Concrete, tile, wallpaper and wood go on walls and ceilings. Pick Paint for this.');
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
        if (m === 'door' || m === 'frame' || m === 'glass' || m === 'frosted' || m === 'mirror') {
          const it = (plan.levels[wl].rooms[w.ref.room].items ?? []).find((x) => x.loop === w.ref.loop && x.edge === w.edge && Math.abs(x.d - w.d) <= x.width / 2 + 0.25);
          if (it) { change(updateItem(plan, wl, it.id, { color: paint })); return onMessage('Painted.'); }
        }
        // a wall: paint the side you're looking from (that room's own wall there), or all that room's walls
        const near = hit.point.clone().addScaledVector(e.ray.direction, -0.2);
        let room = plan.levels[wl].rooms.findIndex((r) => inRoom(r, [near.x, near.z]));
        if (room < 0) room = w.ref.room;
        const r = plan.levels[wl].rooms[room];
        const whole = useTool.getState().paintScope === 'room', e2 = whole ? undefined : nearestEdge(r, p);
        if (!whole && !e2) return;
        if (faced) {
          change(setWallLook(plan, wl, room, e2?.loop ?? -1, e2?.edge, facing));
          return onMessage(`${r.name ?? 'Room'}: ${whole ? 'walls' : 'one wall'} done.`);
        }
        // paint takes off any facing there (tile, wood…), or it wouldn't show
        if (whole) {
          change(setWallLook(setRoom(plan, wl, room, { paint, wallPaint: undefined }), wl, room, -1, undefined, undefined));
          return onMessage(`${r.name ?? 'Room'}: walls painted.`);
        }
        let next = paintWall(plan, wl, room, e2!.loop, e2!.edge, paint);
        if (r.look || r.wallLook?.[`${e2!.loop}:${e2!.edge}`]) next = setWallLook(next, wl, room, e2!.loop, e2!.edge, r.look ? { kind: 'paint' } : undefined);
        change(next);
        return onMessage(`${r.name ?? 'Room'}: one wall painted.`);
    };
    if (tool === 'walls' && useTool.getState().painting) {
      // painting: a tap on a wall, ceiling, trim, door, frame, stairs or piece puts the paint on
      if (!hit || !plan) return;
      return paintAt(plan, hit);
    }
    if (tool === 'walls') {
      // a door, window and so on picks it; a wall picks that wall (the side you're looking from)
      const t = useTool.getState();
      // a tap through an open doorway (onto the floor beyond) still means the doorway
      const through = () => {
        if (!plan) return undefined;
        const o = e.ray.origin, dv = e.ray.direction, f = itemOnRay(plan, [o.x, o.y, o.z], [dv.x, dv.y, dv.z], hit ? hit.distance : Infinity);
        return f && { level: f.level, id: f.item.id };
      };
      const item = itemHit() ?? through();
      if (item && t.wallKind && plan) {
        // a door or window ready to go in, tapped onto one already there: on the same wall (a window over a door)
        const f = findItem(plan, item.level, item.id)!;
        return putIn(plan, item.level, { level: item.level, room: f.room, loop: f.item.loop }, f.item.edge, f.item.d, t.wallKind);
      }
      if (item) return t.set({ item, wall: undefined });
      const m = hit?.object.userData.material as string | undefined;
      if (!hit || !plan || (m !== 'wall' && m !== 'trim')) return t.set({ item: undefined, wall: undefined });
      const wl = levelAt(plan, hit.point.y - 0.31), p: [number, number] = [hit.point.x, hit.point.z];
      const near = hit.point.clone().addScaledVector(e.ray.direction, -0.2);
      let room = plan.levels[wl].rooms.findIndex((r) => inRoom(r, [near.x, near.z]));
      if (room < 0) room = nearestWall(plan, wl, p, 0.4)?.ref.room ?? -1;
      const r = plan.levels[wl]?.rooms[room], e2 = r && nearestEdge(r, p);
      if (!r || !e2) return t.set({ item: undefined, wall: undefined });
      const pts = e2.loop < 0 ? r.outline : r.holes[e2.loop], a = pts[e2.edge], b = pts[(e2.edge + 1) % pts.length];
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const d = Math.max(0, Math.min(L, ((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1])) / L));
      if (t.wallKind) return putIn(plan, wl, { level: wl, room, loop: e2.loop }, e2.edge, Math.round(d * 100) / 100, t.wallKind);
      return t.set({ wall: { level: wl, room, loop: e2.loop, edge: e2.edge, d: Math.round(d * 100) / 100 }, item: undefined, selected: undefined, stair: undefined });
    }
    if (tool === 'projects' && useNotes.getState().noting) {
      // a note goes where the tap lands, a couple of cm off the surface, facing out from it
      if (!hit || !plan) return;
      const n = hit.face ? hit.face.normal.clone().transformDirection(hit.object.matrixWorld) : new THREE.Vector3(0, 1, 0);
      if (n.dot(e.ray.direction) > 0) n.negate();
      const at = hit.point.clone().addScaledVector(n, 0.02), r = (v: number) => Math.round(v * 1000) / 1000;
      // on a wall it belongs to the floor below; on a floor, to that floor
      const level = levelAt(plan, Math.abs(n.y) < 0.7 ? at.y - 0.31 : at.y);
      useNotes.getState().add({ at: [r(at.x), r(at.y), r(at.z)], normal: [r(n.x), r(n.y), r(n.z)], level });
      onMessage('Note stuck on. Write on it; tap anywhere else to put it away.');
      return;
    }
    if (tool === 'projects') useNotes.getState().set({ open: undefined });
    if (picks(tool) && tool !== 'furniture') {
      // tapping a piece picks it (to turn or delete it), and so does tapping a door or window;
      // tapping anything else lets it go
      let o: THREE.Object3D | null = hit?.object ?? null;
      while (o && !o.userData.furnitureId) o = o.parent;
      const st = !o && hit && plan && isStairPart(hit.object) ? stairAt(plan, hit.point) : undefined;
      const item = !o && !st ? itemHit() : undefined;
      if (item) return useTool.getState().set({ item });
      useTool.getState().set({ selected: o?.userData.furnitureId, stair: st && { level: st.level, id: st.st.id }, item: undefined });
      return;
    }
    if (tool === 'furniture' && useTool.getState().lampPlacing) {
      // a light waiting to be put down goes where the tap lands, facing out from the surface
      const { selectedLamp, lamps, updateLamp } = useView.getState();
      if (!hit?.face) return;
      const lamp = lamps.find((l) => l.id === selectedLamp);
      if (!lamp) return useTool.getState().set({ lampPlacing: false });
      const n = hit.face.normal.clone().transformDirection(hit.object.matrixWorld);
      if (n.dot(e.ray.direction) > 0) n.negate();
      if (lamp.fixture === 'string') {
        // string lights take a tap for each anchor, a couple of cm off what's tapped, until Done
        if (freshLamp.id === lamp.id) { joinLampEdit(); freshLamp.id = undefined; }
        const at = hit.point.clone().addScaledVector(n, 0.02);
        updateLamp(lamp.id, addAnchor(lamp, at.toArray() as [number, number, number]));
        return;
      }
      useTool.getState().set({ lampPlacing: false });
      // a light just added goes down in the same undo step; one moved goes down as its own
      if (freshLamp.id === lamp.id) { joinLampEdit(); freshLamp.id = undefined; }
      updateLamp(lamp.id, placeLamp(lamp.fixture ?? 'bulb', plan, hit.point.toArray() as [number, number, number], n.toArray() as [number, number, number]));
      return;
    }
    if (tool === 'furniture') {
      const t = useTool.getState();
      useView.getState().set({ selectedLamp: undefined });
      if (!hit || !plan) return t.set({ selected: undefined, stair: undefined });
      let o: THREE.Object3D | null = hit.object;
      while (o && !o.userData.furnitureId) o = o.parent;
      const ready = armedType(t.armed);
      if (ready?.shape === 'throw') {
        // a throw blanket goes on the sofa, chair or bed tapped, standing where it does, and settles over it
        const host = o ? (plan.furniture ?? []).find((x) => x.id === o!.userData.furnitureId) : undefined;
        if (!host || !canDrapeOn(host)) return onMessage('Tap a sofa, bed, chair, table or other piece to put the blanket on it.');
        const f0 = placeFurniture(ready, host.level, [host.at[0], host.at[1]], host.angle);
        const f = { ...f0, on: host.id, lift: host.lift, ...(host.shape === 'bed' && f0.variant === 'arm' ? { variant: 'back' as const } : {}) };
        usePlan.getState().change({ ...plan, furniture: [...(plan.furniture ?? []), f] });
        t.set({ selected: f.id, armed: undefined });
        return onMessage(`${ready.name} put on the ${host.name.toLowerCase()}. Change how it lies on its card.`);
      }
      if (o && ready && !MOUNTED.includes(ready.shape)) {
        // a piece tapped while another is ready to place: set the new one on top of it (a monitor on a desk)
        const under = (plan.furniture ?? []).find((x) => x.id === o!.userData.furnitureId);
        if (under && under.shape !== 'rug') {
          let f = placeFurniture(ready, under.level, [Math.round(hit.point.x * 100) / 100, Math.round(hit.point.z * 100) / 100], under.angle);
          f = { ...f, lift: Math.round(((under.lift ?? 0) + laidSize(under)[1]) * 1000) / 1000 };
          const inside = placeInRoom(plan, f);
          if (!inside) return onMessage('Place it inside a room.');
          if (hangsFromCeiling(f)) f = { ...f, lift: ceilingLift(plan, f.level, inside, f.size[1]) };
          usePlan.getState().change({ ...plan, furniture: [...(plan.furniture ?? []), { ...f, at: inside }] });
          t.set({ selected: f.id, armed: undefined });
          return onMessage(`${ready.name} placed on the ${under.name.toLowerCase()}.`);
        }
      }
      if (o) return t.set({ selected: o.userData.furnitureId, stair: undefined });
      const stairs = STAIR_ENTRIES.find((x) => x.id === t.armed);
      if (stairs) {
        const level = levelAt(plan, hit.point.y);
        const r = addStair(plan, level, [Math.round(hit.point.x * 100) / 100, Math.round(hit.point.z * 100) / 100], stairs.turn);
        if (!r.id) return onMessage('Place the stairs inside a room, with room for the whole flight.');
        usePlan.getState().change(r.plan);
        t.set({ stair: { level, id: r.id }, selected: undefined, armed: undefined });
        return onMessage('Stairs placed. Hold them a moment, then drag to move them; turn them on the chip or in the Furniture panel.');
      }
      if (!t.armed && isStairPart(hit.object)) {
        const st = stairAt(plan, hit.point);
        if (st) return t.set({ stair: { level: st.level, id: st.st.id }, selected: undefined });
      }
      if (!t.armed) {
        const item = itemHit();
        if (item) return t.set({ item });
      }
      const type = armedType(t.armed);
      if (!type) return t.set({ selected: undefined, stair: undefined, item: undefined });
      // tapped a wall rather than a floor: back the piece onto it, facing the room you're looking from
      const onWall = (h: THREE.Intersection) => {
        if (!h.face) return undefined;
        const n = h.face.normal.clone().transformDirection(h.object.matrixWorld);
        if (n.dot(e.ray.direction) > 0) n.negate();
        if (Math.abs(n.y) >= 0.7) return undefined;
        n.setY(0).normalize();
        return { at: h.point.clone().addScaledVector(n, type.size[2] / 2 + 0.02), facing: Math.atan2(n.x, n.z) }; // the piece's front (+z) along n
      };
      // a piece that hangs on a wall goes on the first wall along the tap that has a room on this side, even one
      // that's see-through (those are skipped for other taps, which go on to the floor behind them)
      let wallSpot: { at: THREE.Vector3; facing: number } | undefined;
      if (MOUNTED.includes(type.shape)) {
        for (const h of e.intersections) {
          if (h.point.y > cutaway || !isShown(h.object) || h.object.userData.material !== 'wall') continue; // see-through ones too
          const w = onWall(h);
          if (!w) continue;
          const lv = levelAt(plan, w.at.y - 0.31);
          if (placeInRoom(plan, placeFurniture(type, lv, [w.at.x, w.at.z], w.facing))) { wallSpot = w; break; }
        }
      }
      const spot = wallSpot ?? onWall(hit);
      const at = spot?.at ?? hit.point.clone();
      const facing: number | undefined = spot?.facing;
      const level = levelAt(plan, facing !== undefined ? at.y - 0.31 : at.y);
      // square to the main walls (three turns the other way to the plan)
      let f = placeFurniture(type, level, [Math.round(at.x * 100) / 100, Math.round(at.z * 100) / 100], facing ?? -plan.angle);
      // a wall-mounted piece hangs where the wall was tapped
      if (f.lift !== undefined && facing !== undefined) f = { ...f, lift: Math.max(0, Math.round((at.y - (plan.levels[level]?.y ?? 0) - f.size[1] / 2) * 100) / 100) };
      // pieces only go in rooms, clear of the walls
      const inside = placeInRoom(plan, f);
      if (!inside) return onMessage('Place it inside a room.');
      f = { ...f, at: inside };
      // a ceiling lamp hangs from the ceiling over where it was tapped
      if (hangsFromCeiling(f)) f = { ...f, lift: ceilingLift(plan, level, inside, f.size[1]) };
      usePlan.getState().change({ ...plan, furniture: [...(plan.furniture ?? []), f] });
      t.set({ selected: f.id, armed: undefined });
      onMessage(`${type.name} placed. Hold it a moment, then drag to move it; turn it in the Furniture panel.`);
      return;
    }
    if (tool === 'floors') {
      // a tap on a floor lays the chosen floor
      if (!hit || !plan) return;
      const surf0 = hit.object.userData.surface as string | undefined;
      if (surf0 && surf0 !== 'ceiling') {
        const level = levelAt(plan, hit.point.y), p: [number, number] = [hit.point.x, hit.point.z];
        // a floor zone tapped takes the floor itself; elsewhere, the whole room does
        const zi = zoneAt(plan, level, p);
        if (zi >= 0) {
          const z = plan.levels[level].zones![zi];
          usePlan.getState().change(setZone(plan, level, z.id, { floor: useTool.getState().floor }));
          return onMessage(`${z.name ?? 'Zone'}: floor laid.`);
        }
        const room = plan.levels[level]?.rooms.findIndex((r) => inRoom(r, p)) ?? -1;
        if (room < 0) return onMessage('Tap inside a room on the plan.');
        const r = plan.levels[level].rooms[room];
        usePlan.getState().change(setRoom(plan, level, room, { floor: useTool.getState().floor }));
        return onMessage(`${r.name ?? (r.kind === 'balcony' ? 'Balcony' : `Room ${room + 1}`)}: floor laid.`);
      }
      return paintAt(plan, hit);
    }
  };

  const stairDraft = useTool((s) => s.stairDraft);
  const shownPlan = useMemo(() => (plan && stairDraft ? updateStair(plan, stairDraft.level, stairDraft.id, { at: stairDraft.at }) as Plan : plan), [plan, stairDraft]);
  const shown = scans.filter((s) => data[s.id]);
  const showPlan = !!plan && display !== 'scans';
  const showScans = !showPlan || display === 'both';
  const action = ACTION_TOOLS.includes(tool);
  // sharp on a high-resolution screen while it keeps up; plain resolution when frames start taking too long
  const sharp = Math.min(2, window.devicePixelRatio || 1);
  const [dpr, setDpr] = useState(sharp);
  return (
    <Canvas
      shadows="soft"
      dpr={dpr}
      camera={{ position: [4.5, 4, 5], fov: 50, near: 0.05, far: 300 }}
      // a logarithmic depth buffer keeps near-together faces apart at any distance (no flicker as the view moves)
      gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping, logarithmicDepthBuffer: true }}
      style={{ cursor: action ? (tool === 'furniture' && useTool.getState().armed ? 'copy' : 'crosshair') : 'default' }}
      // a tap on empty space (not a drag) lets go of whatever was picked
      onPointerMissed={(e) => {
        if (e.type !== 'click') return;
        useTool.getState().set({ selected: undefined, stair: undefined, item: undefined, wall: undefined, lampPlacing: false });
        if (useNotes.getState().open) useNotes.getState().set({ open: undefined });
        if (useTool.getState().tool === 'furniture') useView.getState().set({ selectedLamp: undefined });
      }}
    >
      <Cutaway height={cutaway} />
      <Lighting target={target} />
      <EnvDaylight />
      <ShareCamera />
      <ShadowBudget />
      <FirstDraw />
      <ShaderWarmup />
      <PerformanceMonitor flipflops={3} onDecline={() => setDpr(1)} onIncline={() => setDpr(sharp)} onFallback={() => setDpr(1)} />
      <Framer frameKey={frameKey} content={content} />
      <group onClick={onClick} ref={content}>
        {showPlan && <CleanModel plan={shownPlan!} seeThrough={walls === 'see'} near={walls === 'near' ? nearKeys : undefined} />}
        {showPlan && <NearWalls plan={shownPlan!} walls={walls} />}
        {plan && <FurnitureLayer plan={plan} />}
        {tool === 'furniture' && <LampLayer />}
        {plan && <StairLayer plan={plan} />}
        {plan && <WallPickLayer plan={plan} />}
        <NotesLayer cutaway={cutaway} />
        {plan && roomTags && <RoomNames plan={plan} cutaway={cutaway} />}
        {plan && grid && <PlanGrid plan={plan} cutaway={cutaway} />}
        {/* scans stay mounted when hidden, so they don't reload when switching views */}
        <group visible={showScans}>
          {shown.map((s) => <ScanModel key={s.id} scan={s} data={data[s.id]} onError={onError} faded={showPlan} onLoaded={reframe} mask={mask} />)}
        </group>
      </group>
      <OrbitControls
        makeDefault
        target={target}
        // in every tab: dragging the house turns and tilts the view, dragging off it pans (see panFrom), a tap does the
        // tab's job, and dragging a piece or stairs (where they can be picked) moves them
        mouseButtons={{ LEFT: THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.PAN }}
        touches={{ ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN }}
      />
    </Canvas>
  );
}

/**
 * Where an arrow key moves something: away from you, towards you, left or right as the 3D view faces,
 * along the nearer of the plan's two wall directions. One step is 5 mm (¼ in); Shift is ten, Alt the finest (see arrowStep).
 */
function nudge(e: KeyboardEvent, at: [number, number], plan: Plan): [number, number] {
  const step = arrowStep(useView.getState().units, e);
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
  return !!m && (m.startsWith('stair') || m === 'rail' || m === 'glass' || m === 'frosted');
}

/** Tabs where a tap or drag in 3D picks and moves things (the others' taps lay floors, paint or light). */
/** The lamp a mesh belongs to, if any. */
function lampUnder(o: THREE.Object3D | null): string | undefined {
  while (o && !o.userData.lampId) o = o.parent;
  return o?.userData.lampId as string | undefined;
}
/** Pick a light in the scene (and let go of any piece of furniture). */
const pickLamp = (id: string) => { useTool.getState().set({ selected: undefined, stair: undefined, item: undefined }); useView.getState().set({ selectedLamp: id }); };
const picks = (t: string) => t !== 'walls' && (!ACTION_TOOLS.includes(t as never) || t === 'furniture');
/** See-through walls let taps through to what's behind them, except in the tabs that work on walls. */
const throughGhost = (o: THREE.Object3D, tool: string) => !!o.userData.ghost && tool !== 'walls' && tool !== 'floors';
/** Looks that belong to doors, windows, mirrors and railings. */
const ITEM_LOOKS = ['door', 'doorWood', 'doorMetal', 'frame', 'glass', 'frosted', 'mirror', 'rail'];

/** Visible all the way up (three's raycaster also hits objects inside hidden groups). */
/**
 * The hit a tap means: the first, unless that's the invisible tap box round a 3D model and another piece is hit
 * further along inside that box (a pillow on a bed, a blanket on a sofa): then that piece, which would otherwise
 * be out of reach behind the box.
 */
export function inBox(hits: THREE.Intersection[]): THREE.Intersection | undefined {
  const first = hits[0];
  if (!first?.object.userData.hitBox) return first;
  const box = new THREE.Box3().setFromObject(first.object).expandByScalar(0.02), own = pieceOf(first.object);
  return hits.find((h) => h !== first && !h.object.userData.hitBox && box.containsPoint(h.point) && pieceOf(h.object) && pieceOf(h.object) !== own)
    ?? hits.find((h) => h !== first && h.object.userData.hitBox && box.containsPoint(h.point) && pieceOf(h.object) !== own)
    ?? first;
}
function pieceOf(o: THREE.Object3D | null): string | undefined {
  for (; o; o = o.parent) if (o.userData.furnitureId) return o.userData.furnitureId as string;
  return undefined;
}

function isShown(o: THREE.Object3D | null): boolean {
  for (; o; o = o.parent) if (!o.visible) return false;
  return true;
}
