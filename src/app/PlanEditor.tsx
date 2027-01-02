import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { LockToggle } from './LockToggle';
import { Tip, TipButton, Tips } from './Tips';
import { rot, type Evidence, type Floorplan, type PlanRoom, type Pt, type WallItem, type WallItemKind } from '../lib/floorplan';
import { ITEM_DEFAULTS, WALL_KINDS } from '../lib/openings';
import {
  addHole, addItem, addLevel, addMezzanine, gridOrigin, makeMezzanine, moveRoom, addRoom, addStair, deleteHole, deleteItem, deleteLevel, deleteRoom, deleteStair, deleteVertex,
  edgeLength, findItem, inRoom, insertVertex, itemCentre, loopOf, moveEdge, moveVertex, nearestWall, setEdgeHeight,
  setEdgeLength, setRoom, cornerLocked, itemLocked, lockWall, roomLocked, wallLocked, snapCorner, stairCorners, updateItem, updateStair, landsWhere, type LoopRef,
} from '../lib/planEdit';
import { labelPoint, levelName } from '../lib/planSvg';
import { stairLines } from '../lib/stairs';
import { usePlan } from '../store/usePlan';
import { useView } from '../store/useView';
import { useTool } from '../store/useTool';
import { usePresets } from '../store/usePresets';
import { useIkea } from '../store/useIkea';
import { STAIR_ENTRIES, type Furniture } from '../lib/furniture';
import { HOLD_MS, snapToGrid } from '../lib/furnitureMove';
import { StairOptions, StairSize } from './StairOptions';
import { inOrder, runBetween, straighten } from '../lib/wallRun';
import { NumberField } from './NumberField';
import { ItemEditor } from './ItemEditor';
import { fmtArea, fmtLen } from '../lib/units';
import { byName } from '../lib/catalogSearch';
import { addZone, deleteZone, moveZone, moveZoneCorner, setZone, zoneArea, zoneAt } from '../lib/zones';
import { FLOOR_TYPES } from '../lib/floors';

type Sel =
  | { kind: 'vertex'; ref: LoopRef; i: number }
  | { kind: 'edge'; ref: LoopRef; i: number }
  | { kind: 'room'; level: number; room: number }
  | { kind: 'item'; id: string }
  | { kind: 'stair'; id: string }
  | { kind: 'zone'; id: string }
  /** several corners and walls of one loop, picked with Shift: the walls between the corners come too */
  | { kind: 'walls'; ref: LoopRef; corners: number[]; edges: number[] };
type Tool = 'select' | 'room' | 'zone' | 'column' | 'stair' | WallItemKind;
type View = { scale: number; ox: number; oy: number };
type Drag =
  | { kind: 'pan'; sx: number; sy: number; view: View; moved: boolean }
  | { kind: 'pinch'; d0: number; mx: number; my: number; view: View }
  | { kind: 'vertex'; ref: LoopRef; i: number; base: Floorplan; moved: boolean; sx: number; sy: number }
  | { kind: 'edge'; ref: LoopRef; i: number; base: Floorplan; start: Pt; moved: boolean; sx: number; sy: number }
  | { kind: 'item'; id: string; base: Floorplan; moved: boolean; sx: number; sy: number }
  | { kind: 'stair'; id: string; base: Floorplan; start: Pt; moved: boolean; sx: number; sy: number; t0?: number }
  | { kind: 'room'; room: number; base: House; start: Pt; moved: boolean; sx: number; sy: number; t0?: number }
  | { kind: 'zone'; id: string; base: House; start: Pt; moved: boolean; sx: number; sy: number; t0?: number }
  | { kind: 'zcorner'; id: string; i: number; base: House; moved: boolean; sx: number; sy: number };

type House = Floorplan & { furniture?: Furniture[] };

const isWallTool = (t: Tool): t is WallItemKind => (WALL_KINDS as string[]).includes(t);

const COLORS: Record<number, [number, number, number, number]> = {
  1: [110, 116, 128, 120], // something (furniture, clutter)
  2: [52, 58, 68, 170], // floor
  3: [176, 184, 198, 210], // wall
};

/** What the scanner saw, as a picture in the plan's turned frame. */
function evidenceImage(e: Evidence): string {
  const c = document.createElement('canvas');
  c.width = e.nx; c.height = e.nz;
  const ctx = c.getContext('2d');
  if (!ctx) return '';
  const img = ctx.createImageData(e.nx, e.nz);
  for (let k = 0; k < e.data.length; k++) {
    const col = COLORS[e.data[k]];
    if (col) img.data.set(col, 4 * k);
  }
  ctx.putImageData(img, 0, 0);
  return c.toDataURL();
}

const refKey = (r: LoopRef) => `${r.room}:${r.loop}`;

/**
 * Shift-click: adds a corner or wall of a loop to what's picked, or takes it off if it's picked already. Something
 * picked in another loop (or not a corner or wall) starts afresh. The walls between picked corners come too.
 */
function addToPick(cur: Sel | null, ref: LoopRef, what: 'corner' | 'wall', i: number, n: number): Sel | null {
  const same = cur && (cur.kind === 'vertex' || cur.kind === 'edge' || cur.kind === 'walls') && refKey(cur.ref) === refKey(ref) ? cur : undefined;
  // the corners picked, and the walls picked on their own (not those between corners)
  let corners: number[] = [], walls: number[] = [];
  if (same?.kind === 'vertex') corners = [same.i];
  else if (same?.kind === 'edge') walls = [same.i];
  else if (same?.kind === 'walls') { corners = [...same.corners]; walls = same.edges.filter((e) => !runBetween(n, same.corners).includes(e)); }
  const flip = (xs: number[]) => (xs.includes(i) ? xs.filter((x) => x !== i) : [...xs, i]);
  if (what === 'corner') corners = flip(corners); else walls = flip(walls);
  const edges = [...new Set([...runBetween(n, corners), ...walls])].sort((a, b) => a - b);
  if (!corners.length && !edges.length) return null;
  if (corners.length === 1 && !edges.length) return { kind: 'vertex', ref, i: corners[0] };
  if (!corners.length && edges.length === 1) return { kind: 'edge', ref, i: edges[0] };
  return { kind: 'walls', ref, corners, edges };
}

export function PlanEditor() {
  useView((s) => s.units); // lengths redraw in new units
  const { plan, level, setLevel, change, undo, redo, past, future, setEditing } = usePlan();
  const itemSizes = useView((v) => v.itemSizes);
  const north = useView((v) => v.site?.north);
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 800, h: 600 });
  const [view, setView] = useState<View | null>(null);
  const [draft, setDraft] = useState<House | null>(null);
  const [sel, setSel] = useState<Sel | null>(null);
  const [tool, setTool] = useState<Tool>('select');
  const [showSeen, setShowSeen] = useState(true);
  const grid = useView((s) => s.grid), setView3 = useView((s) => s.set);
  const drag = useRef<Drag | null>(null);
  const lastTap = useRef({ key: '', t: 0 });
  const removeRef = useRef<() => void>(() => {});
  const pointers = useRef(new Map<number, { x: number; y: number }>());

  const shown = draft ?? plan;
  const angle = shown?.angle ?? 0;
  const lvl = shown?.levels[level];

  // screen ↔ world: the plan is drawn turned so its main walls run straight across the screen
  const toScreen = (p: Pt, v = view!): Pt => {
    const [x, z] = rot(p[0], p[1], -angle);
    return [v.ox + x * v.scale, v.oy + z * v.scale];
  };
  const toWorld = (sx: number, sy: number, v = view!): Pt => rot((sx - v.ox) / v.scale, (sy - v.oy) / v.scale, angle);

  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    setSize({ w: el.clientWidth, h: el.clientHeight });
    return () => ro.disconnect();
  }, []);

  // fit the level in view when opening, switching levels, or resizing (until zoomed by hand)
  const handMoved = useRef(false);
  const fit = () => {
    handMoved.current = false;
    if (!plan) return;
    const l = plan.levels[level] ?? plan.levels[0];
    const pts = (l?.rooms.length ? l.rooms : plan.levels.flatMap((x) => x.rooms)).flatMap((r) => r.outline).map(([x, z]) => rot(x, z, -plan.angle));
    if (!pts.length) pts.push([-3, -3], [3, 3]);
    const xs = pts.map((p) => p[0]), zs = pts.map((p) => p[1]);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs);
    const scale = Math.min((size.w - 80) / Math.max(1, x1 - x0), (size.h - 80) / Math.max(1, z1 - z0));
    setView({ scale, ox: size.w / 2 - ((x0 + x1) / 2) * scale, oy: size.h / 2 - ((z0 + z1) / 2) * scale });
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(fit, [level, !!plan]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (!handMoved.current) fit(); }, [size.w, size.h]);

  const seen = useMemo(() => (lvl?.evidence ? evidenceImage(lvl.evidence) : ''), [lvl?.evidence]);

  // keyboard: undo/redo, delete, escape
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).tagName === 'INPUT') return;
      const mod = e.metaKey || e.ctrlKey;
      if (mod && e.key.toLowerCase() === 'z') { e.preventDefault(); if (e.shiftKey) redo(); else undo(); setSel(null); }
      else if (mod && e.key.toLowerCase() === 'y') { e.preventDefault(); redo(); setSel(null); }
      else if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); removeRef.current(); }
      else if (e.key === 'Escape') { setSel(null); setTool('select'); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  if (!plan || !shown) return null;

  const commit = (next: House) => {
    setDraft(null);
    change(next);
  };

  const remove = () => {
    if (!sel) return;
    if (sel.kind === 'walls') {
      if (!sel.corners.length) return;
      // the corners picked go (as long as the loop keeps three)
      let next: House = plan;
      for (const v of [...sel.corners].sort((a, b) => b - a)) next = deleteVertex(next, sel.ref, v);
      commit(next);
    } else if (sel.kind === 'item') commit(deleteItem(plan, level, sel.id));
    else if (sel.kind === 'stair') { if (!plan.levels[level]?.stairs?.find((x) => x.id === sel.id)?.locked) commit(deleteStair(plan, level, sel.id)); }
    else if (sel.kind === 'zone') commit(deleteZone(plan, level, sel.id));
    else if (sel.kind === 'vertex') commit(deleteVertex(plan, sel.ref, sel.i));
    else if (sel.kind === 'edge') {
      if (sel.ref.loop < 0) return; // a room's own wall: delete its corners or the room instead
      commit(deleteHole(plan, sel.ref));
    } else commit(deleteRoom(plan, sel.level, sel.room));
    setSel(null);
  };
  removeRef.current = remove;

  const local = (e: React.PointerEvent) => {
    const r = box.current!.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };

  // once a press on a piece, room or stairs has been held long enough to drag it, the cursor (and a phone) says so
  const cue = useRef<number>(undefined);
  const holdCue = (svg: SVGSVGElement) => {
    window.clearTimeout(cue.current);
    const d = drag.current;
    cue.current = window.setTimeout(() => {
      if (d && drag.current === d && 'moved' in d && !d.moved) { svg.style.cursor = 'grabbing'; navigator.vibrate?.(12); }
    }, HOLD_MS);
  };
  const onPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!view) return;
    const p = local(e);
    pointers.current.set(e.pointerId, p);
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
    if (pointers.current.size === 2) {
      // second finger: pinch to zoom, dropping whatever the first finger was doing
      setDraft(null);
      const [a, b] = [...pointers.current.values()];
      drag.current = { kind: 'pinch', d0: Math.hypot(a.x - b.x, a.y - b.y), mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2, view };
      return;
    }
    // the right or middle button pans from anywhere
    if (e.button === 1 || e.button === 2) {
      drag.current = { kind: 'pan', sx: p.x, sy: p.y, view, moved: true };
      return;
    }
    const h = (e.target as Element).closest('[data-h]')?.getAttribute('data-h');
    // with Floors, or a piece of furniture to place, a tap is theirs
    const t3 = useTool.getState(), placing = t3.tool === 'floors' || (t3.tool === 'furniture' && !!t3.armed && STAIR_ENTRIES.some((x) => x.id === t3.armed));
    if (h && tool === 'select' && !placing) {
      const [kind, room, loop, i] = h.split(':');
      if (kind === 'zv') {
        setSel({ kind: 'zone', id: room });
        drag.current = { kind: 'zcorner', id: room, i: +loop, base: plan, moved: false, sx: p.x, sy: p.y };
        return;
      }
      const zi = kind === 'r' ? zoneAt(plan, level, toWorld(p.x, p.y)) : -1;
      if (zi >= 0) {
        // press inside a floor zone: a tap selects it; hold, then drag to move it
        const id = plan.levels[level].zones![zi].id;
        drag.current = { kind: 'zone', id, base: plan, start: toWorld(p.x, p.y), moved: false, sx: p.x, sy: p.y, t0: e.timeStamp };
        holdCue(e.currentTarget as SVGSVGElement);
        return;
      }
      if (kind === 'r') {
        // press inside a room: hold, then drag to move the whole room (a tap selects it; a quick drag pans)
        // a room with a locked wall, door or window stays put: the press pans instead (a tap still picks it)
        drag.current = roomLocked(plan, level, +room)
          ? { kind: 'pan', sx: p.x, sy: p.y, view, moved: false }
          : { kind: 'room', room: +room, base: plan, start: toWorld(p.x, p.y), moved: false, sx: p.x, sy: p.y, t0: e.timeStamp };
        holdCue(e.currentTarget as SVGSVGElement);
        return;
      }
      if (kind === 'i' || kind === 's') {
        const id = room;
        setSel({ kind: kind === 'i' ? 'item' : 'stair', id });
        drag.current = kind === 'i'
          ? (itemLocked(plan, level, id) ? { kind: 'pan', sx: p.x, sy: p.y, view, moved: false } : { kind: 'item', id, base: plan, moved: false, sx: p.x, sy: p.y })
          : plan.levels[level]?.stairs?.find((x) => x.id === id)?.locked ? { kind: 'pan', sx: p.x, sy: p.y, view, moved: false }
          : { kind: 'stair', id, base: plan, start: toWorld(p.x, p.y), moved: false, sx: p.x, sy: p.y, t0: e.timeStamp };
        if (kind === 's' && drag.current.kind === 'stair') holdCue(e.currentTarget as SVGSVGElement);
        return;
      }
      const ref: LoopRef = { level, room: +room, loop: +loop };
      if (e.shiftKey && (kind === 'v' || kind === 'e')) {
        // Shift: add the corner or wall to what's picked (or take it off again); no drag
        // where rooms meet, a corner or wall can be two rooms': keep to the one already being picked
        let r2 = ref, k = +i;
        const cur = sel && (sel.kind === 'vertex' || sel.kind === 'edge' || sel.kind === 'walls') ? sel.ref : undefined;
        const mine = loopOf(plan, ref), theirs = cur && refKey(cur) !== refKey(ref) ? loopOf(plan, cur) : undefined;
        if (mine && theirs && cur) {
          const near = (a: Pt, b: Pt) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.02, n2 = theirs.pts.length;
          const at = kind === 'v'
            ? theirs.pts.findIndex((q) => near(q, mine.pts[k]))
            : theirs.pts.findIndex((q, j) => { const a2 = mine.pts[k], b2 = mine.pts[(k + 1) % mine.pts.length], q2 = theirs.pts[(j + 1) % n2]; return (near(q, a2) && near(q2, b2)) || (near(q, b2) && near(q2, a2)); });
          if (at >= 0) { r2 = cur; k = at; }
        }
        setSel(addToPick(sel, r2, kind === 'v' ? 'corner' : 'wall', k, loopOf(plan, r2)?.pts.length ?? 0));
        drag.current = null;
        return;
      }
      if (kind === 'v') {
        setSel({ kind: 'vertex', ref, i: +i });
        drag.current = cornerLocked(plan, ref, +i) ? { kind: 'pan', sx: p.x, sy: p.y, view, moved: false } : { kind: 'vertex', ref, i: +i, base: plan, moved: false, sx: p.x, sy: p.y };
        return;
      }
      if (kind === 'e') {
        const now = performance.now(), key = h;
        const held = wallLocked(plan, ref, +i) || cornerLocked(plan, ref, +i) || cornerLocked(plan, ref, (+i + 1) % (loopOf(plan, ref)?.pts.length ?? 1));
        if (!held && lastTap.current.key === key && now - lastTap.current.t < 400) {
          // double tap on a wall: add a corner right there and start dragging it
          lastTap.current = { key: '', t: 0 };
          const l = loopOf(plan, ref)!, A = l.pts[+i], B = l.pts[(+i + 1) % l.pts.length], w = toWorld(p.x, p.y);
          const dx = B[0] - A[0], dz = B[1] - A[1], t = Math.max(0.05, Math.min(0.95, ((w[0] - A[0]) * dx + (w[1] - A[1]) * dz) / (dx * dx + dz * dz || 1)));
          const next = insertVertex(plan, ref, +i, [A[0] + t * dx, A[1] + t * dz]);
          commit(next);
          setSel({ kind: 'vertex', ref, i: +i + 1 });
          drag.current = { kind: 'vertex', ref, i: +i + 1, base: next, moved: false, sx: p.x, sy: p.y };
          return;
        }
        lastTap.current = { key, t: now };
        setSel({ kind: 'edge', ref, i: +i });
        drag.current = held ? { kind: 'pan', sx: p.x, sy: p.y, view, moved: false } : { kind: 'edge', ref, i: +i, base: plan, start: toWorld(p.x, p.y), moved: false, sx: p.x, sy: p.y };
        return;
      }
    }
    drag.current = { kind: 'pan', sx: p.x, sy: p.y, view, moved: false };
  };

  const onPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const d = drag.current;
    if (!d || !view || !pointers.current.has(e.pointerId)) return;
    const p = local(e);
    pointers.current.set(e.pointerId, p);
    if (d.kind === 'pinch') {
      const [a, b] = [...pointers.current.values()];
      if (!b) return;
      const k = Math.hypot(a.x - b.x, a.y - b.y) / d.d0, mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      const scale = Math.min(800, Math.max(8, d.view.scale * k)), f = scale / d.view.scale;
      handMoved.current = true;
      setView({ scale, ox: mx - (d.mx - d.view.ox) * f, oy: my - (d.my - d.view.oy) * f });
      return;
    }
    if (d.kind === 'pan') {
      if (Math.hypot(p.x - d.sx, p.y - d.sy) > 4) d.moved = true;
      if (d.moved) handMoved.current = true;
      if (d.moved) setView({ ...d.view, ox: d.view.ox + p.x - d.sx, oy: d.view.oy + p.y - d.sy });
      return;
    }
    if (!d.moved && Math.hypot(p.x - d.sx, p.y - d.sy) < 4) return;
    // a piece, room or stairs only follow once the press was held still a moment: dragged sooner, it's a pan
    // (by when the events happened, not when they were handled, so a busy page can't turn a flick into a hold)
    if (!d.moved && 't0' in d && d.t0 !== undefined && e.timeStamp - d.t0 < HOLD_MS) {
      drag.current = { kind: 'pan', sx: d.sx, sy: d.sy, view, moved: true };
      handMoved.current = true;
      setView({ ...view, ox: view.ox + p.x - d.sx, oy: view.oy + p.y - d.sy });
      return;
    }
    d.moved = true;
    if (d.kind === 'zone') {
      const w = toWorld(p.x, p.y), step = grid ? 0.1 : 0.01;
      const [tx, tz] = rot(w[0] - d.start[0], w[1] - d.start[1], -angle);
      setDraft(moveZone(d.base, level, d.id, rot(Math.round(tx / step) * step, Math.round(tz / step) * step, angle)));
    } else if (d.kind === 'zcorner') {
      let q = toWorld(p.x, p.y);
      if (grid) q = snapToGrid(q, d.base.angle, 0.1, gridOrigin(d.base));
      setDraft(moveZoneCorner(d.base, level, d.id, d.i, q));
    } else if (d.kind === 'room') {
      // the move, in the plan's turned frame, rounded (to the grid's 10 cm when it's on)
      const w = toWorld(p.x, p.y), step = grid ? 0.1 : 0.01;
      const [tx, tz] = rot(w[0] - d.start[0], w[1] - d.start[1], -angle);
      setDraft(moveRoom(d.base, level, d.room, rot(Math.round(tx / step) * step, Math.round(tz / step) * step, angle)));
    } else if (d.kind === 'item') {
      // slide along its own wall
      const f = findItem(d.base, level, d.id);
      const l = f && loopOf(d.base, { level, room: f.room, loop: f.item.loop });
      if (!f || !l) return;
      const a = l.pts[f.item.edge], b = l.pts[(f.item.edge + 1) % l.pts.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, w = toWorld(p.x, p.y);
      const t = ((w[0] - a[0]) * (b[0] - a[0]) + (w[1] - a[1]) * (b[1] - a[1])) / L;
      const to = Math.round(Math.max(f.item.width / 2, Math.min(L - f.item.width / 2, t)) * 100) / 100;
      const next = updateItem(d.base, level, d.id, { d: to, auto: false });
      // not onto a door or window it would overlap: it waits at the last free spot and hops past
      if (landsWhere(next, level, d.id, to, f.item.sill)) setDraft(next);
    } else if (d.kind === 'stair') {
      const st = d.base.levels[level]?.stairs?.find((x) => x.id === d.id);
      if (!st) return;
      const w = toWorld(p.x, p.y);
      setDraft(updateStair(d.base, level, d.id, { at: [Math.round((st.at[0] + w[0] - d.start[0]) * 100) / 100, Math.round((st.at[1] + w[1] - d.start[1]) * 100) / 100] }));
    } else if (d.kind === 'vertex') {
      const l = loopOf(d.base, d.ref)!, n = l.pts.length;
      const q = snapCorner(d.base, toWorld(p.x, p.y), [l.pts[(d.i - 1 + n) % n], l.pts[(d.i + 1) % n]], 8 / view.scale);
      setDraft(moveVertex(d.base, d.ref, d.i, q));
    } else {
      const l = loopOf(d.base, d.ref)!, a = l.pts[d.i], b = l.pts[(d.i + 1) % l.pts.length];
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, w = toWorld(p.x, p.y);
      const by = Math.round((((w[0] - d.start[0]) * -(b[1] - a[1]) + (w[1] - d.start[1]) * (b[0] - a[0])) / L) * 100) / 100;
      setDraft(moveEdge(d.base, d.ref, d.i, by));
    }
  };

  const onPointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    window.clearTimeout(cue.current);
    (e.currentTarget as SVGSVGElement).style.cursor = '';
    const d = drag.current;
    pointers.current.delete(e.pointerId);
    if (d?.kind === 'pinch') {
      // lifting one finger of a pinch: carry on panning with the other
      const rest = [...pointers.current.values()][0];
      drag.current = rest && view ? { kind: 'pan', sx: rest.x, sy: rest.y, view, moved: true } : null;
      return;
    }
    drag.current = null;
    if (!d || !view) return;
    if (d.kind !== 'pan' && d.moved && draft) commit(draft);
    if (d.kind === 'room' && !d.moved) setSel({ kind: 'room', level, room: d.room });
    if (d.kind === 'zone' && !d.moved && useTool.getState().tool !== 'floors') setSel({ kind: 'zone', id: d.id });
    if ((d.kind === 'pan' || d.kind === 'room' || d.kind === 'zone') && !d.moved) {
      const w = toWorld(d.sx, d.sy), rooms = plan.levels[level]?.rooms ?? [];
      const inside = rooms.findIndex((r) => inRoom(r, w));
      const t3 = useTool.getState();
      if (tool === 'select' && t3.tool === 'floors') {
        // Floors tab: a tap lays the chosen floor, on the zone tapped if there is one, else the room
        const zi = zoneAt(plan, level, w);
        if (zi >= 0) commit(setZone(plan, level, plan.levels[level].zones![zi].id, { floor: t3.floor }));
        else if (inside >= 0) commit(setRoom(plan, level, inside, { floor: t3.floor }));
      } else if (tool === 'select' && t3.tool === 'furniture' && t3.armed && STAIR_ENTRIES.some((x) => x.id === t3.armed)) {
        // stairs picked in the Furniture tab go in here too (furniture itself is placed in 3D)
        const stairs = STAIR_ENTRIES.find((x) => x.id === t3.armed)!;
        const r = addStair(plan, level, [Math.round(w[0] * 100) / 100, Math.round(w[1] * 100) / 100], stairs.turn);
        if (!r.id) return;
        commit(r.plan);
        t3.set({ armed: undefined });
        setSel({ kind: 'stair', id: r.id });
      } else if (d.kind === 'room' || d.kind === 'zone') {
        // selected above
      } else if (isWallTool(tool)) {
        const hit = nearestWall(plan, level, w, Math.max(0.25, 30 / view.scale));
        if (hit) {
          const r = addItem(plan, hit.ref, hit.edge, hit.d, tool, itemSizes);
          commit(r.plan);
          setSel({ kind: 'item', id: r.id });
          setTool('select');
        }
      } else if (tool === 'stair') {
        const r = addStair(plan, level, w);
        if (!r.id) return;
        commit(r.plan);
        setSel({ kind: 'stair', id: r.id });
        setTool('select');
      } else if (tool === 'room') {
        commit(addRoom(plan, level, w, 3, 3));
        setSel({ kind: 'room', level, room: rooms.length });
        setTool('select');
      } else if (tool === 'zone') {
        const r = addZone(plan, level, w);
        if (r.id) { commit(r.plan); setSel({ kind: 'zone', id: r.id }); }
        setTool('select');
      } else if (tool === 'column') {
        if (inside >= 0) {
          commit(addHole(plan, level, inside, w));
          setSel({ kind: 'edge', ref: { level, room: inside, loop: rooms[inside].holes.length }, i: 0 });
        }
        setTool('select');
      } else setSel(inside >= 0 ? { kind: 'room', level, room: inside } : null);
    }
  };

  // Zooming the plan, and only the plan: a trackpad pinch comes as Ctrl + wheel (Safari's as gesture events), which the
  // browser would take to zoom the whole page, nav and all. So these listen natively, not passively, and stop it.
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const zoomAt = (cx: number, cy: number, k: number) => {
      const r = el.getBoundingClientRect(), x = cx - r.left, y = cy - r.top;
      handMoved.current = true;
      setView((v) => {
        if (!v) return v;
        const scale = Math.min(800, Math.max(8, v.scale * k)), f = scale / v.scale;
        return { scale, ox: x - (x - v.ox) * f, oy: y - (y - v.oy) * f };
      });
    };
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      // lines or pages instead of pixels (some mice): as pixels
      const dy = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1);
      // a pinch sends small steps, so each counts for more than a scroll wheel's
      zoomAt(e.clientX, e.clientY, Math.exp(-dy * (e.ctrlKey ? 0.012 : 0.0015)));
    };
    let last = 1;
    type Gesture = UIEvent & { scale: number; clientX: number; clientY: number };
    const start = (e: Event) => { e.preventDefault(); last = 1; };
    const change = (e: Event) => {
      e.preventDefault();
      // a two-finger pinch on a touch screen is already zooming through the pointers
      if (drag.current?.kind === 'pinch') return;
      const g = e as Gesture, r = el.getBoundingClientRect();
      zoomAt(g.clientX || r.left + r.width / 2, g.clientY || r.top + r.height / 2, g.scale / last);
      last = g.scale;
    };
    el.addEventListener('wheel', wheel, { passive: false });
    el.addEventListener('gesturestart', start, { passive: false } as AddEventListenerOptions);
    el.addEventListener('gesturechange', change, { passive: false } as AddEventListenerOptions);
    el.addEventListener('gestureend', start, { passive: false } as AddEventListenerOptions);
    return () => {
      el.removeEventListener('wheel', wheel);
      el.removeEventListener('gesturestart', start);
      el.removeEventListener('gesturechange', change);
      el.removeEventListener('gestureend', start);
    };
  }, [!!view]);

  const newLevel = () => {
    const top = plan.levels[plan.levels.length - 1];
    const ans = prompt('Height of the new floor above the ground floor, in metres:', top ? (top.y - plan.levels[0].y + 2.8).toFixed(2) : '2.8');
    const y = ans === null ? NaN : parseFloat(ans.replace(',', '.'));
    if (!Number.isFinite(y)) return;
    const base = plan.levels[0]?.y ?? 0;
    const next = addLevel(plan, base + y, 2.5);
    commit(next);
    setLevel(next.levels.findIndex((l) => Math.abs(l.y - (base + y)) < 1e-9));
    setSel(null);
  };

  const dropLevel = () => {
    if (!confirm(`Delete ${levelName(plan, level)} and everything drawn on it?`)) return;
    commit(deleteLevel(plan, level));
    setLevel(Math.max(0, level - 1));
    setSel(null);
  };

  // ---- drawing (in screen pixels, so handles stay the same size at any zoom)
  const below = level > 0 ? shown.levels[level - 1] : undefined;
  const path = (loop: Pt[]) => loop.map((p, k) => `${k ? 'L' : 'M'}${toScreen(p).map((v) => v.toFixed(1)).join(',')}`).join('') + 'Z';
  const selRef = sel && (sel.kind === 'vertex' || sel.kind === 'edge' || sel.kind === 'walls') ? sel.ref : undefined;
  const ev = lvl?.evidence;

  return (
    <div className="editor" role="dialog" aria-label="Plan editor">
      <div className="ebar">
        <button className="on" onClick={() => { setEditing(false); setSel(null); }} title="Back to the 3D view">3D view</button>
        <button onClick={() => { undo(); setSel(null); }} disabled={!past.length} aria-label="Undo" title="Undo (Ctrl+Z)">↶</button>
        <button onClick={() => { redo(); setSel(null); }} disabled={!future.length} aria-label="Redo" title="Redo (Ctrl+Shift+Z)">↷</button>
        <span className="sep" />
        <div className="etabs" role="tablist" aria-label="Floor">
          {shown.levels.map((_, i) => (
            <button key={i} role="tab" aria-selected={i === level} className={i === level ? 'on' : ''} onClick={() => { setLevel(i); setSel(null); }}>
              {levelName(shown, i).split(' (')[0]}
            </button>
          ))}
          <button onClick={newLevel} title="Add a floor">+ Floor</button>
        </div>
        <span className="sep" />
        <button className={tool === 'room' ? 'on' : ''} onClick={() => setTool(tool === 'room' ? 'select' : 'room')}>Add room</button>
        <button className={tool === 'zone' ? 'on' : ''} onClick={() => setTool(tool === 'zone' ? 'select' : 'zone')} title="An area of floor with its own name and floor finish, without walls">Add zone</button>
        <button className={tool === 'column' ? 'on' : ''} onClick={() => setTool(tool === 'column' ? 'select' : 'column')}>Add column</button>
        <select
          aria-label="Add a door, window or stairs" value={isWallTool(tool) || tool === 'stair' ? tool : ''}
          className={isWallTool(tool) || tool === 'stair' ? 'on' : ''}
          onChange={(e) => { setTool((e.target.value || 'select') as Tool); setSel(null); }}
        >
          <option value="">Add tag…</option>
          {[...WALL_KINDS].sort((a, b) => byName(ITEM_DEFAULTS[a].label, ITEM_DEFAULTS[b].label)).map((k) => <option key={k} value={k}>{ITEM_DEFAULTS[k].label}</option>)}
          <option value="stair">Stairs</option>
        </select>
        <button onClick={fit}>Fit</button>
        <label className="check inline"><input type="checkbox" checked={showSeen} onChange={(e) => setShowSeen(e.target.checked)} /> What the scans saw</label>
        <label className="check inline"><input type="checkbox" checked={grid} onChange={(e) => setView3({ grid: e.target.checked })} /> Grid</label>
      </div>

      <div className="ecanvas" ref={box}>
        {view && (
          <svg
            width={size.w} height={size.h}
            onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerUp}
            onContextMenu={(e) => e.preventDefault()}
            style={{ cursor: tool === 'select' ? 'default' : 'crosshair' }}
          >
            {showSeen && ev && seen && (
              <image
                href={seen} x={view.ox + ev.x0 * view.scale} y={view.oy + ev.z0 * view.scale}
                width={ev.nx * ev.cell * view.scale} height={ev.nz * ev.cell * view.scale}
                preserveAspectRatio="none" style={{ imageRendering: 'pixelated' }} opacity={0.9}
              />
            )}
            {grid && (() => {
              // the grid in the plan's turned frame: straight across the screen, like the walls
              // anchored at the plan's corner, so the walls sit on its lines
              const [gx, gz] = gridOrigin(shown), ox = view.ox + gx * view.scale, oy = view.oy + gz * view.scale;
              const step = view.scale * 0.5, lines: React.ReactNode[] = [];
              const k0 = Math.floor(-ox / step), k1 = Math.ceil((size.w - ox) / step), j0 = Math.floor(-oy / step), j1 = Math.ceil((size.h - oy) / step);
              if (k1 - k0 > 400 || j1 - j0 > 400) return null;
              for (let k = k0; k <= k1; k++) { const x = ox + k * step; lines.push(<line key={'x' + k} x1={x} y1={0} x2={x} y2={size.h} className={k % 2 ? 'egrid' : 'egrid major'} />); }
              for (let j = j0; j <= j1; j++) { const y = oy + j * step; lines.push(<line key={'y' + j} x1={0} y1={y} x2={size.w} y2={y} className={j % 2 ? 'egrid' : 'egrid major'} />); }
              return <g pointerEvents="none">{lines}</g>;
            })()}
            {below?.rooms.map((r, k) => (
              <path key={`b${k}`} d={path(r.outline)} fill="none" stroke="var(--mute)" strokeDasharray="6 5" strokeWidth={1.5} pointerEvents="none" />
            ))}
            {lvl?.rooms.map((r, ri) => {
              const roomSel = sel?.kind === 'room' && sel.room === ri;
              const loops = [r.outline, ...r.holes], hs = [r.heights, ...r.holeHeights];
              return (
                <g key={ri}>
                  <path d={loops.map(path).join('')} fillRule="evenodd" className={roomSel ? 'efill sel' : 'efill'} data-h={`r:${ri}`} />
                  {loops.map((loop, li) =>
                    loop.map((a, i) => {
                      const b = loop[(i + 1) % loop.length], [ax, ay] = toScreen(a), [bx, by] = toScreen(b);
                      const ref = { level, room: ri, loop: li - 1 };
                      // a room picked lights up all its walls
                      const isSel = roomSel || (selRef && refKey(selRef) === refKey(ref) && ((sel?.kind === 'edge' && sel.i === i) || (sel?.kind === 'walls' && sel.edges.includes(i))));
                      const low = (hs[li][i] ?? 0) < 1.3;
                      return (
                        <g key={`${li}-${i}`}>
                          <line x1={ax} y1={ay} x2={bx} y2={by} className={`ewall${low ? ' low' : ''}${(hs[li][i] ?? 0) < 0.05 ? ' open' : ''}${isSel ? ' sel' : ''}`} />
                          <line x1={ax} y1={ay} x2={bx} y2={by} className="ehit" data-h={`e:${ri}:${li - 1}:${i}`} />
                        </g>
                      );
                    }),
                  )}
                  {loops.map((loop, li) =>
                    loop.map((a, i) => {
                      const b = loop[(i + 1) % loop.length], [ax, ay] = toScreen(a), [bx, by] = toScreen(b);
                      const len = Math.hypot(bx - ax, by - ay);
                      if (len < 36) return null;
                      const mx = (ax + bx) / 2, my = (ay + by) / 2;
                      let deg = (Math.atan2(by - ay, bx - ax) * 180) / Math.PI;
                      if (deg > 90 || deg < -90) deg += 180;
                      const nx = -(by - ay) / len, ny = (bx - ax) / len; // toward the inside of an outline
                      const side = li === 0 ? -1 : 1;
                      return (
                        <g key={`l${li}-${i}`} pointerEvents="none">
                          {len > 70 && (
                            <text x={mx + nx * 14 * side} y={my + ny * 14 * side} transform={`rotate(${deg.toFixed(1)} ${mx + nx * 14 * side} ${my + ny * 14 * side})`} className="elen">
                              {fmtLen(edgeLength(loop, i), useView.getState().units).replace(/ m$/, '')}
                            </text>
                          )}
                        </g>
                      );
                    }),
                  )}
                  <RoomLabel room={r} at={toScreen} />
                  {tool === 'select' &&
                    loops.map((loop, li) =>
                      loop.map((p, i) => {
                        const [x, y] = toScreen(p);
                        const isSel = roomSel || (selRef && refKey(selRef) === refKey({ level, room: ri, loop: li - 1 }) && ((sel?.kind === 'vertex' && sel.i === i) || (sel?.kind === 'walls' && sel.corners.includes(i))));
                        return (
                          <g key={`v${li}-${i}`} data-h={`v:${ri}:${li - 1}:${i}`}>
                            <circle cx={x} cy={y} r={18} className="ehitv" />
                            <circle cx={x} cy={y} r={isSel ? 9 : 7} className={`evert${isSel ? ' sel' : ''}`} />
                          </g>
                        );
                      }),
                    )}
                </g>
              );
            })}
            {lvl?.zones?.map((z) => {
              const zs = sel?.kind === 'zone' && sel.id === z.id, sp = z.outline.map((q) => toScreen(q));
              // its label sits just inside its top edge, clear of the room's own label in the middle
              const lx = sp.reduce((a, q) => a + q[0], 0) / sp.length, ly = Math.min(...sp.map((q) => q[1])) + (z.name ? 26 : 18);
              return (
                <g key={z.id} className={`ezone${zs ? ' sel' : ''}`}>
                  <path d={path(z.outline)} pointerEvents="none" style={z.floor ? { fill: z.floor.color } : undefined} />
                  <text x={lx} y={ly} className="earea" pointerEvents="none">
                    {z.name && <tspan x={lx} dy="-0.6em">{z.name}</tspan>}
                    <tspan x={lx} dy={z.name ? '1.3em' : 0} className="esub">{fmtArea(zoneArea(z.outline), useView.getState().units)} · zone</tspan>
                  </text>
                  {zs && tool === 'select' && z.outline.map((p, i) => {
                    const [x, y] = toScreen(p);
                    return (
                      <g key={i} data-h={`zv:${z.id}:${i}`}>
                        <circle cx={x} cy={y} r={18} className="ehitv" />
                        <rect x={x - 6} y={y - 6} width={12} height={12} className="evert" />
                      </g>
                    );
                  })}
                </g>
              );
            })}
            {lvl?.stairs?.map((st) => (
              <StairShape key={st.id} st={st} at={toScreen} sel={sel?.kind === 'stair' && sel.id === st.id} />
            ))}
            {lvl?.rooms.map((r) =>
              r.items?.map((it) => {
                const loop = it.loop < 0 ? r.outline : r.holes[it.loop];
                if (!loop || !loop[it.edge]) return null;
                return <ItemShape key={it.id} it={it} room={r} loop={loop} at={toScreen} sel={sel?.kind === 'item' && sel.id === it.id} />;
              }),
            )}
            <ScaleBar scale={view.scale} h={size.h} />
            {north !== undefined && (
              <g transform={`translate(${size.w - 34} 34) rotate(${-north})`} className="enorth" pointerEvents="none">
                <circle r={20} />
                <path d="M0 -15L5 4L0 1L-5 4Z" />
                <text y={-24} transform={`rotate(${north} 0 -24)`}>N</text>
              </g>
            )}
          </svg>
        )}
        {tool !== 'select' && (
          <div className="ehint">
            {tool === 'room' ? 'Tap where the new room goes (3 × 3 m; drag its walls to size).'
              : tool === 'zone' ? 'Tap where the zone goes (2 × 2 m; drag its corners to size). It needs no walls.'
              : tool === 'column' ? 'Tap inside a room to add a column.'
              : tool === 'stair' ? 'Tap where the stairs go; then drag, turn and size them.'
              : `Tap a wall to put a ${ITEM_DEFAULTS[tool].label.toLowerCase()} there.`}
          </div>
        )}
        {!lvl?.rooms.length && tool === 'select' && <div className="ehint">Nothing on this floor yet. Use "Add room" to draw one.</div>}
        <PlaceHint />
      </div>

      <Tips><Sheet
        plan={plan} sel={sel} level={level}
        onChange={(p) => commit(p)} onDelete={remove} itemSizes={itemSizes} onDeleteLevel={plan.levels.length > 1 ? dropLevel : undefined}
        onSelect={setSel}
      /></Tips>
    </div>
  );
}

function RoomLabel({ room, at }: { room: PlanRoom; at: (p: Pt) => Pt }) {
  const [x, y] = at(labelPoint(room.outline, room.holes));
  return (
    <text x={x} y={y} className="earea" pointerEvents="none">
      {room.name && <tspan x={x} dy="-0.6em">{room.name}</tspan>}
      <tspan x={x} dy={room.name ? '1.3em' : 0} className={room.name ? 'esub' : ''}>{fmtArea(room.area, useView.getState().units)}{room.kind === 'balcony' ? ' · balcony' : room.kind === 'mezzanine' ? ' · mezzanine' : ''}</tspan>
    </text>
  );
}

function ScaleBar({ scale, h }: { scale: number; h: number }) {
  const m = [0.5, 1, 2, 5, 10, 20].find((v) => v * scale >= 60) ?? 20;
  return (
    <g transform={`translate(14 ${h - 18})`} pointerEvents="none" className="escale">
      <path d={`M0 -5V0H${m * scale}V-5`} />
      <text x={m * scale + 6} y={0}>{m < 1 ? `${m * 100} cm` : `${m} m`}</text>
    </g>
  );
}

/** Details of what's selected, with typed-in lengths and heights. */
function Sheet({ plan, sel, level, onChange, onDelete, onDeleteLevel, onSelect, itemSizes }: {
  plan: House; sel: Sel | null; level: number; itemSizes: ReturnType<typeof useView.getState>['itemSizes'];
  onChange: (p: House) => void; onDelete: () => void; onDeleteLevel?: () => void; onSelect: (s: Sel | null) => void;
}) {
  const lvl = plan.levels[level];
  if (!sel) {
    return (
      <div className="esheet"><TipButton />
        {lvl && <div className="row"><b>{levelName(plan, level)}</b><span className="mute">{lvl.rooms.length} {lvl.rooms.length === 1 ? 'room' : 'rooms'}</span></div>}
        <Tip>
          Drag corners and walls to fix them; double-tap a wall to add a corner there. Tap a room or wall to type exact
          sizes; Shift-click corners or walls to pick several (two corners pick the walls between them). "Add tag" puts doors, windows, mirrors, railings and stairs in. The shading underneath is what the scans
          saw: light = wall, dark grey = floor, mid grey = furniture. Furniture is placed in the 3D view.
        </Tip>
        {onDeleteLevel && <div className="row" style={{ marginTop: 6 }}><button onClick={onDeleteLevel}>Delete this floor</button></div>}
      </div>
    );
  }
  if (sel.kind === 'zone') {
    const z = lvl?.zones?.find((x) => x.id === sel.id);
    if (!z) return null;
    return (
      <div className="esheet"><TipButton />
        <div className="row">
          <input
            type="text" key={z.id} defaultValue={z.name ?? ''} placeholder="Zone name" aria-label="Zone name" style={{ width: 170 }}
            onBlur={(e) => { const name = e.target.value.trim() || undefined; if (name !== z.name) onChange(setZone(plan, level, z.id, { name })); }}
            onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
          />
          <span className="mute">{fmtArea(zoneArea(z.outline), useView.getState().units)}{z.floor ? ` · ${FLOOR_TYPES[z.floor.type].label.toLowerCase()}` : ' · no floor of its own'}</span>
          <span style={{ flex: 1 }} />
          <button onClick={() => onSelect(null)}>Close</button>
        </div>
        <div className="row" style={{ marginTop: 6 }}>
          {z.floor && <button onClick={() => onChange(setZone(plan, level, z.id, { floor: undefined }))}>Clear its floor</button>}
          <button onClick={onDelete}>Delete zone</button>
        </div>
        <Tip>Drag its square corners to size it; hold its middle, then drag to move it. To give it its own floor, pick one in the Floors tab and tap the zone.</Tip>
      </div>
    );
  }
  if (sel.kind === 'item') return <ItemEditor plan={plan} level={level} id={sel.id} onChange={onChange} onClose={() => onSelect(null)} onDelete={onDelete} hint="Drag it along its wall to move it." />;
  if (sel.kind === 'stair') {
    const st = lvl?.stairs?.find((x) => x.id === sel.id);
    if (!st) return null;
    const up = (patch: Parameters<typeof updateStair>[3]) => onChange(updateStair(plan, level, st.id, patch));
    const steps = Math.max(3, Math.round(st.rise / 0.18));
    return (
      <div className="esheet"><TipButton />
        <div className="row">
          <LockToggle locked={!!st.locked} name="the stairs" onToggle={() => up({ locked: st.locked ? undefined : true })} />
          <b>Stairs</b><span className="mute">{steps} steps of {((st.rise / steps) * 100).toFixed(0)} cm{st.auto ? ' · found in the scans' : ''}</span>
          <span style={{ flex: 1 }} />
          <button onClick={() => onSelect(null)}>Close</button>
        </div>
        <StairSize plan={plan} level={level} stair={st} onChange={onChange} />
        <div className="row" style={{ marginTop: 6 }}>
          <button disabled={!!st.locked} onClick={() => up({ angle: st.angle + Math.PI / 2 })}>Turn 90°</button>
          <button disabled={!!st.locked} onClick={() => up({ angle: st.angle + Math.PI })}>Flip</button>
          <button onClick={onDelete}>Delete</button>
        </div>
        <StairOptions plan={plan} level={level} stair={st} onChange={onChange} />
        <Tip>{st.locked ? 'Locked: it stays where it is. Unlock it (the padlock) to move it.' : 'Drag the stairs to move them. The arrow points up.'}</Tip>
      </div>
    );
  }
  if (sel.kind === 'room') {
    const r = lvl?.rooms[sel.room];
    if (!r) return null;
    return (
      <div className="esheet"><TipButton />
        <div className="row">
          <input
            type="text" key={`${level}:${sel.room}`} defaultValue={r.name ?? ''} placeholder="Room name" aria-label="Room name" style={{ width: 170 }}
            onBlur={(e) => { const name = e.target.value.trim() || undefined; if (name !== r.name) onChange(setRoom(plan, level, sel.room, { name })); }}
            onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
          />
          <span className="mute">{fmtArea(r.area, useView.getState().units)} · {r.outline.length} walls{r.holes.length ? ` · ${r.holes.length} columns` : ''}</span>
          <span style={{ flex: 1 }} />
          <button onClick={() => onSelect(null)}>Close</button>
        </div>
        <div className="row" style={{ marginTop: 6 }}>
          <NumberField label="All walls high" value={Math.max(...r.heights)} onCommit={(h) => onChange(r.heights.reduce((p, _, i) => setEdgeHeight(p, { level, room: sel.room, loop: -1 }, i, h), plan))} />
          <button className={r.kind === 'balcony' ? 'active' : ''} onClick={() => onChange(setRoom(plan, level, sel.room, { kind: r.kind === 'balcony' ? 'room' : 'balcony' }))}>
            {r.kind === 'balcony' ? 'Balcony ✓' : 'Mark as balcony'}
          </button>
          {level > 0 && (
            <button className={r.kind === 'mezzanine' ? 'active' : ''} onClick={() => onChange(r.kind === 'mezzanine' ? setRoom(plan, level, sel.room, { kind: 'room' }) : makeMezzanine(plan, level, sel.room))}>
              {r.kind === 'mezzanine' ? 'Mezzanine ✓' : 'Make mezzanine'}
            </button>
          )}
          <button onClick={() => {
            const r2 = addMezzanine(plan, level, labelPoint(r.outline, r.holes));
            onChange(r2.plan);
          }} title="A floor partway up this room, open to it behind a railing">Add a mezzanine above</button>
          <button onClick={onDelete}>Delete room</button>
        </div>
        <Tip>Hold the room's middle, then drag to move it, with its doors, windows, stairs and furniture.</Tip>
      </div>
    );
  }
  const l = loopOf(plan, sel.ref);
  if (!l) return null;
  const isHole = sel.ref.loop >= 0;
  if (sel.kind === 'walls') {
    const units = useView.getState().units, total = sel.edges.reduce((t, e) => t + edgeLength(l.pts, e), 0);
    const run = inOrder(l.pts.length, sel.edges), joinable = !!run && run.length >= 2 && l.pts.length - run.length + 1 >= 3;
    const hs = sel.edges.map((e) => l.heights[e] ?? 0);
    return (
      <div className="esheet"><TipButton />
        <div className="row">
          <b>{sel.edges.length} {sel.edges.length === 1 ? 'wall' : 'walls'}{sel.corners.length ? `, ${sel.corners.length} ${sel.corners.length === 1 ? 'corner' : 'corners'}` : ''}</b>
          {sel.edges.length > 0 && <span className="mute">{fmtLen(total, units)} in all</span>}
          <span style={{ flex: 1 }} />
          <button onClick={() => onSelect(null)}>Close</button>
        </div>
        {sel.edges.length > 0 && (
          <div className="row" style={{ marginTop: 6, alignItems: 'flex-end' }}>
            <NumberField label="Height (all)" value={Math.max(...hs)} onCommit={(v) => onChange(sel.edges.reduce((p, e) => setEdgeHeight(p, sel.ref, e, Math.max(0, v)), plan))} />
            {joinable && (
              <button onClick={() => {
                const r = straighten(plan, sel.ref, sel.edges);
                if (r) { onChange(r.plan as House); onSelect({ kind: 'edge', ref: sel.ref, i: r.edge }); }
              }} title="Drop the corners between, so it runs straight from the first corner to the last">Make one straight wall</button>
            )}
            <button onClick={() => onChange(sel.edges.reduce((p, e) => setEdgeHeight(p, sel.ref, e, 0), plan))}>Make them openings</button>
          </div>
        )}
        <div className="row" style={{ marginTop: 6 }}>
          {sel.corners.length > 0 && <button onClick={onDelete} disabled={l.pts.length - sel.corners.length < 3}>Delete {sel.corners.length === 1 ? 'corner' : 'corners'}</button>}
        </div>
        <Tip>Shift-click corners or walls to add to the pick (or take one off). Two corners pick the walls between them.</Tip>
      </div>
    );
  }
  if (sel.kind === 'vertex') {
    return (
      <div className="esheet"><TipButton />
        <div className="row">
          <b>Corner</b>
          <span style={{ flex: 1 }} />
          <button onClick={onDelete} disabled={l.pts.length <= 3}>Delete corner</button>
          <button onClick={() => onSelect(null)}>Close</button>
        </div>
      </div>
    );
  }
  const i = sel.i, h = l.heights[i] ?? 0, locked = wallLocked(plan, sel.ref, i), n = l.pts.length;
  const held = locked || cornerLocked(plan, sel.ref, i) || cornerLocked(plan, sel.ref, (i + 1) % n);
  return (
    <div className="esheet"><TipButton />
      <div className="row">
        <LockToggle locked={locked} name="this wall" onToggle={() => onChange(lockWall(plan, level, sel.ref.room, sel.ref.loop, i, !locked))} />
        <b>{isHole ? 'Column wall' : h < 0.05 ? 'Opening' : h < 1.3 ? 'Low wall / railing' : 'Wall'}</b>
        <span style={{ flex: 1 }} />
        <button onClick={() => onSelect(null)}>Close</button>
      </div>
      <div className="row" style={{ marginTop: 6 }}>
        {!held && <NumberField label="Length" value={edgeLength(l.pts, i)} onCommit={(v) => onChange(setEdgeLength(plan, sel.ref, i, v))} />}
        <NumberField label="Height" value={h} onCommit={(v) => onChange(setEdgeHeight(plan, sel.ref, i, v))} />
      </div>
      <div className="row" style={{ marginTop: 6 }}>
        {!held && <button onClick={() => onChange(insertVertex(plan, sel.ref, i))}>Add corner</button>}
        <button onClick={() => onChange(setEdgeHeight(plan, sel.ref, i, h < 0.05 ? (lvl?.height ?? 2.5) : 0))}>{h < 0.05 ? 'Make it a wall' : 'Make it an opening'}</button>
        {(['door', 'window', 'sliding'] as const).map((k) => (
          <button key={k} onClick={() => { const r = addItem(plan, sel.ref, i, edgeLength(l.pts, i) / 2, k, itemSizes); onChange(r.plan); onSelect({ kind: 'item', id: r.id }); }}>
            + {ITEM_DEFAULTS[k].label.replace(' glass door', '')}
          </button>
        ))}
        {isHole ? <button onClick={onDelete}>Delete column</button> : <button onClick={() => onSelect({ kind: 'room', level, room: sel.ref.room })}>Whole room…</button>}
      </div>
      <Tip>{locked ? 'Locked: this wall and its corners stay put, and so does its room (unlock it with the padlock). ' : held ? 'A wall next to it is locked, so it keeps its corners. ' : ''}Typing a length keeps the wall's start and moves the next wall along with its end.</Tip>
    </div>
  );
}

/** A door, window… drawn on its wall in plan symbols. */
function ItemShape({ it, room, loop, at, sel }: { it: WallItem; room: PlanRoom; loop: Pt[]; at: (p: Pt) => Pt; sel: boolean }) {
  const a = loop[it.edge], b = loop[(it.edge + 1) % loop.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  const u: Pt = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], c = itemCentre(loop, it), hw = it.width / 2;
  // which side of the wall is the room
  let n: Pt = [-u[1], u[0]];
  if (!inRoom(room, [c[0] + n[0] * 0.15, c[1] + n[1] * 0.15])) n = [-n[0], -n[1]];
  const P = (along: number, across: number) => at([c[0] + u[0] * along + n[0] * across, c[1] + u[1] * along + n[1] * across]);
  const [p0, p1] = [P(-hw, 0), P(hw, 0)];
  const seg = (q: Pt, r: Pt, cls: string) => <line x1={q[0]} y1={q[1]} x2={r[0]} y2={r[1]} className={cls} />;
  const k = it.kind;
  return (
    <g className={`eitem k-${k}${sel ? ' sel' : ''}`}>
      {k !== 'mirror' && seg(p0, p1, 'egap')}
      {k === 'window' && <>{seg(P(-hw, -0.04), P(hw, -0.04), 'eline')}{seg(P(-hw, 0.04), P(hw, 0.04), 'eline')}</>}
      {k === 'door' && (() => {
        // hinge end and swing side follow the door's settings
        const hs = it.hingeEnd ? 1 : -1, sw = it.outward ? -1 : 1;
        const r = it.width, [hx, hy] = P(hs * hw, 0), [ox, oy] = P(hs * hw, sw * r), [ex, ey] = P(-hs * hw, 0);
        const sr = Math.hypot(ox - hx, oy - hy);
        const sweep = ((ox - hx) * (ey - hy) - (oy - hy) * (ex - hx)) > 0 ? 0 : 1;
        return <>{seg([hx, hy], [ox, oy], 'eline')}<path d={`M${ox},${oy}A${sr},${sr} 0 0 ${sweep} ${ex},${ey}`} className="earc" /></>;
      })()}
      {k === 'sliding' && <>{seg(P(-hw, -0.03), P(hw * 0.1, -0.03), 'eline')}{seg(P(-hw * 0.1, 0.03), P(hw, 0.03), 'eline')}</>}
      {k === 'barn' && (() => { const sd = it.outward ? -1 : 1, dr = it.hingeEnd ? -1 : 1; return <>{seg(P(-hw - 0.05, 0.08 * sd), P(hw + 0.05, 0.08 * sd), 'eline')}{seg(P(dr > 0 ? -hw * 1.1 : -hw * 2, 0.13 * sd), P(dr > 0 ? hw * 2 : hw * 1.1, 0.13 * sd), 'erail')}</>; })()}
      {k === 'mirror' && seg(P(-hw, 0.06), P(hw, 0.06), 'emirror')}
      {k === 'railing' && seg(p0, p1, 'erailing')}
      {k === 'opening' && <>{seg(P(-hw, -0.08), P(-hw, 0.08), 'eline')}{seg(P(hw, -0.08), P(hw, 0.08), 'eline')}</>}
      <line x1={p0[0]} y1={p0[1]} x2={p1[0]} y2={p1[1]} className="ehit eitemhit" data-h={`i:${it.id}`} />
    </g>
  );
}

/** Stairs: the footprint (straight, or round a corner landing), its treads, and an arrow pointing up. */
function StairShape({ st, at, sel }: { st: NonNullable<Floorplan['levels'][number]['stairs']>[number]; at: (p: Pt) => Pt; sel: boolean }) {
  const cs = stairCorners(st).map((p) => at(p)), { treads, path } = stairLines(st);
  const ps = path.map((p) => at(p)), [hx, hy] = ps[ps.length - 1], [px, py] = ps[ps.length - 2];
  const ang = Math.atan2(hy - py, hx - px), head = [ang + 2.6, ang - 2.6].map((g) => `${hx + Math.cos(g) * 9},${hy + Math.sin(g) * 9}`);
  return (
    <g className={`estair${sel ? ' sel' : ''}`} data-h={`s:${st.id}`}>
      <polygon points={cs.map((p) => p.join(',')).join(' ')} className="estairbox" />
      <path d={treads.map(([p, q]) => { const [a, b] = [at(p), at(q)]; return `M${a[0]},${a[1]}L${b[0]},${b[1]}`; }).join('')} className="estep" />
      <path d={`${ps.map((p, k) => `${k ? 'L' : 'M'}${p[0]},${p[1]}`).join('')}M${head[0]}L${hx},${hy}L${head[1]}`} className="earrow" fill="none" />
    </g>
  );
}

/** Hinge side and swing for doors, which way a barn door slides, panes for windows, railing style. */
/** What a tap does here when the Floors or Furniture tab is open. */
function PlaceHint() {
  const tool = useTool((s) => s.tool), armed = useTool((s) => s.armed);
  // both hooks every render (a `??` between them would skip the second one some of the time)
  const ours = usePresets((s) => s.catalog.find((c) => c.id === armed)?.name);
  const ikea = useIkea((s) => (armed ? s.picked[armed]?.name : undefined));
  const name = ours ?? ikea ?? (armed?.startsWith('stairs:') ? 'Stairs' : undefined);
  if (tool === 'floors') return <div className="ehint">Tap a room or a floor zone to lay the chosen floor.</div>;
  if (tool === 'furniture' && armed?.startsWith('stairs:')) return <div className="ehint">Tap where the {(name ?? 'stairs').toLowerCase()} go.</div>;
  return null;
}

