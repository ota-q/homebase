import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { rot, type Evidence, type Floorplan, type PlanRoom, type Pt } from '../lib/floorplan';
import {
  addHole, addLevel, addRoom, deleteHole, deleteLevel, deleteRoom, deleteVertex, edgeLength, inRoom, insertVertex,
  loopOf, moveEdge, moveVertex, setEdgeHeight, setEdgeLength, snapCorner, type LoopRef,
} from '../lib/planEdit';
import { labelPoint, levelName } from '../lib/planSvg';
import { usePlan } from '../store/usePlan';

type Sel =
  | { kind: 'vertex'; ref: LoopRef; i: number }
  | { kind: 'edge'; ref: LoopRef; i: number }
  | { kind: 'room'; level: number; room: number };
type Tool = 'select' | 'room' | 'column';
type View = { scale: number; ox: number; oy: number };
type Drag =
  | { kind: 'pan'; sx: number; sy: number; view: View; moved: boolean }
  | { kind: 'pinch'; d0: number; mx: number; my: number; view: View }
  | { kind: 'vertex'; ref: LoopRef; i: number; base: Floorplan; moved: boolean; sx: number; sy: number }
  | { kind: 'edge'; ref: LoopRef; i: number; base: Floorplan; start: Pt; moved: boolean; sx: number; sy: number };

const COLORS: Record<number, [number, number, number, number]> = {
  1: [160, 150, 140, 110], // something (furniture, clutter)
  2: [214, 196, 160, 150], // floor
  3: [70, 60, 52, 200], // wall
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

export function PlanEditor() {
  const { plan, level, setLevel, change, undo, redo, past, future, setEditing } = usePlan();
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 800, h: 600 });
  const [view, setView] = useState<View | null>(null);
  const [draft, setDraft] = useState<Floorplan | null>(null);
  const [sel, setSel] = useState<Sel | null>(null);
  const [tool, setTool] = useState<Tool>('select');
  const [showSeen, setShowSeen] = useState(true);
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

  const commit = (next: Floorplan) => {
    setDraft(null);
    change(next);
  };

  const remove = () => {
    if (!sel) return;
    if (sel.kind === 'vertex') commit(deleteVertex(plan, sel.ref, sel.i));
    else if (sel.kind === 'edge') {
      if (sel.ref.loop < 0) return; // a room's own wall: delete its corners or the room instead
      commit(deleteHole(plan, sel.ref));
    } else commit(deleteRoom(plan, sel.level, sel.room));
    setSel(null);
  };
  removeRef.current = remove;

  const local = (e: React.PointerEvent | React.WheelEvent) => {
    const r = box.current!.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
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
    const h = (e.target as Element).closest('[data-h]')?.getAttribute('data-h');
    if (h && tool === 'select') {
      const [kind, room, loop, i] = h.split(':');
      const ref: LoopRef = { level, room: +room, loop: +loop };
      if (kind === 'v') {
        setSel({ kind: 'vertex', ref, i: +i });
        drag.current = { kind: 'vertex', ref, i: +i, base: plan, moved: false, sx: p.x, sy: p.y };
        return;
      }
      if (kind === 'e') {
        const now = performance.now(), key = h;
        if (lastTap.current.key === key && now - lastTap.current.t < 400) {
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
        drag.current = { kind: 'edge', ref, i: +i, base: plan, start: toWorld(p.x, p.y), moved: false, sx: p.x, sy: p.y };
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
    d.moved = true;
    if (d.kind === 'vertex') {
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
    if ((d.kind === 'vertex' || d.kind === 'edge') && d.moved && draft) commit(draft);
    if (d.kind === 'pan' && !d.moved) {
      const w = toWorld(d.sx, d.sy), rooms = plan.levels[level]?.rooms ?? [];
      const inside = rooms.findIndex((r) => inRoom(r, w));
      if (tool === 'room') {
        commit(addRoom(plan, level, w, 3, 3));
        setSel({ kind: 'room', level, room: rooms.length });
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

  const onWheel = (e: React.WheelEvent) => {
    if (!view) return;
    handMoved.current = true;
    const p = local(e), k = Math.exp(-e.deltaY * 0.0015);
    const scale = Math.min(800, Math.max(8, view.scale * k)), f = scale / view.scale;
    setView({ scale, ox: p.x - (p.x - view.ox) * f, oy: p.y - (p.y - view.oy) * f });
  };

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
  const selRef = sel && sel.kind !== 'room' ? sel.ref : undefined;
  const ev = lvl?.evidence;

  return (
    <div className="editor" role="dialog" aria-label="Plan editor">
      <div className="ebar">
        <button className="on" onClick={() => { setEditing(false); setSel(null); }}>Done</button>
        <button onClick={() => { undo(); setSel(null); }} disabled={!past.length} aria-label="Undo" title="Undo (Ctrl+Z)">↶</button>
        <button onClick={() => { redo(); setSel(null); }} disabled={!future.length} aria-label="Redo" title="Redo (Ctrl+Shift+Z)">↷</button>
        <span className="sep" />
        <div className="row seg" role="tablist" aria-label="Floor">
          {shown.levels.map((_, i) => (
            <button key={i} role="tab" aria-selected={i === level} className={i === level ? 'on' : ''} onClick={() => { setLevel(i); setSel(null); }}>
              {levelName(shown, i).split(' (')[0]}
            </button>
          ))}
          <button onClick={newLevel} title="Add a floor">+ Floor</button>
        </div>
        <span className="sep" />
        <button className={tool === 'room' ? 'on' : ''} onClick={() => setTool(tool === 'room' ? 'select' : 'room')}>Add room</button>
        <button className={tool === 'column' ? 'on' : ''} onClick={() => setTool(tool === 'column' ? 'select' : 'column')}>Add column</button>
        <button onClick={fit}>Fit</button>
        <label className="check inline"><input type="checkbox" checked={showSeen} onChange={(e) => setShowSeen(e.target.checked)} /> What the scans saw</label>
      </div>

      <div className="ecanvas" ref={box}>
        {view && (
          <svg
            width={size.w} height={size.h}
            onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerUp}
            onWheel={onWheel}
            style={{ cursor: tool === 'select' ? 'default' : 'crosshair' }}
          >
            {showSeen && ev && seen && (
              <image
                href={seen} x={view.ox + ev.x0 * view.scale} y={view.oy + ev.z0 * view.scale}
                width={ev.nx * ev.cell * view.scale} height={ev.nz * ev.cell * view.scale}
                preserveAspectRatio="none" style={{ imageRendering: 'pixelated' }} opacity={0.9}
              />
            )}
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
                      const isSel = sel?.kind === 'edge' && selRef && refKey(selRef) === refKey(ref) && sel.i === i;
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
                              {edgeLength(loop, i).toFixed(2)}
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
                        const isSel = sel?.kind === 'vertex' && selRef && refKey(selRef) === refKey({ level, room: ri, loop: li - 1 }) && sel.i === i;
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
            <ScaleBar scale={view.scale} h={size.h} />
          </svg>
        )}
        {tool !== 'select' && <div className="ehint">{tool === 'room' ? 'Tap where the new room goes (3 × 3 m; drag its walls to size).' : 'Tap inside a room to add a column.'}</div>}
        {!lvl?.rooms.length && tool === 'select' && <div className="ehint">Nothing on this floor yet. Use "Add room" to draw one.</div>}
      </div>

      <Sheet
        plan={plan} sel={sel} level={level}
        onChange={(p) => commit(p)} onDelete={remove} onDeleteLevel={plan.levels.length > 1 ? dropLevel : undefined}
        onSelect={setSel}
      />
    </div>
  );
}

function RoomLabel({ room, at }: { room: PlanRoom; at: (p: Pt) => Pt }) {
  const [x, y] = at(labelPoint(room.outline, room.holes));
  return <text x={x} y={y} className="earea" pointerEvents="none">{room.area.toFixed(1)} m²</text>;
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
function Sheet({ plan, sel, level, onChange, onDelete, onDeleteLevel, onSelect }: {
  plan: Floorplan; sel: Sel | null; level: number;
  onChange: (p: Floorplan) => void; onDelete: () => void; onDeleteLevel?: () => void; onSelect: (s: Sel | null) => void;
}) {
  const lvl = plan.levels[level];
  if (!sel) {
    return (
      <div className="esheet">
        <small>
          Drag corners and walls to fix them; double-tap a wall to add a corner there. Tap a room or wall to type exact
          sizes. The shading underneath is what the scans saw: dark = wall, tan = floor, grey = furniture.
          {lvl ? ` ${levelName(plan, level)}: ${lvl.rooms.length} ${lvl.rooms.length === 1 ? 'room' : 'rooms'}.` : ''}
        </small>
        {onDeleteLevel && <div className="row" style={{ marginTop: 6 }}><button onClick={onDeleteLevel}>Delete this floor</button></div>}
      </div>
    );
  }
  if (sel.kind === 'room') {
    const r = lvl?.rooms[sel.room];
    if (!r) return null;
    return (
      <div className="esheet">
        <div className="row">
          <b>Room</b><span className="mute">{r.area.toFixed(1)} m² · {r.outline.length} walls{r.holes.length ? ` · ${r.holes.length} columns` : ''}</span>
          <span style={{ flex: 1 }} />
          <button onClick={() => onSelect(null)}>Close</button>
        </div>
        <div className="row" style={{ marginTop: 6 }}>
          <NumberField label="All walls high" value={Math.max(...r.heights)} onCommit={(h) => onChange(r.heights.reduce((p, _, i) => setEdgeHeight(p, { level, room: sel.room, loop: -1 }, i, h), plan))} />
          <button onClick={onDelete}>Delete room</button>
        </div>
      </div>
    );
  }
  const l = loopOf(plan, sel.ref);
  if (!l) return null;
  const isHole = sel.ref.loop >= 0;
  if (sel.kind === 'vertex') {
    return (
      <div className="esheet">
        <div className="row">
          <b>Corner</b>
          <span style={{ flex: 1 }} />
          <button onClick={onDelete} disabled={l.pts.length <= 3}>Delete corner</button>
          <button onClick={() => onSelect(null)}>Close</button>
        </div>
      </div>
    );
  }
  const i = sel.i, h = l.heights[i] ?? 0;
  return (
    <div className="esheet">
      <div className="row">
        <b>{isHole ? 'Column wall' : h < 0.05 ? 'Opening' : h < 1.3 ? 'Low wall / railing' : 'Wall'}</b>
        <span style={{ flex: 1 }} />
        <button onClick={() => onSelect(null)}>Close</button>
      </div>
      <div className="row" style={{ marginTop: 6 }}>
        <NumberField label="Length" value={edgeLength(l.pts, i)} onCommit={(v) => onChange(setEdgeLength(plan, sel.ref, i, v))} />
        <NumberField label="Height" value={h} onCommit={(v) => onChange(setEdgeHeight(plan, sel.ref, i, v))} />
      </div>
      <div className="row" style={{ marginTop: 6 }}>
        <button onClick={() => onChange(insertVertex(plan, sel.ref, i))}>Add corner</button>
        <button onClick={() => onChange(setEdgeHeight(plan, sel.ref, i, h < 0.05 ? (lvl?.height ?? 2.5) : 0))}>{h < 0.05 ? 'Make it a wall' : 'Make it an opening'}</button>
        {isHole ? <button onClick={onDelete}>Delete column</button> : <button onClick={() => onSelect({ kind: 'room', level, room: sel.ref.room })}>Whole room…</button>}
      </div>
      <small className="mute">Typing a length keeps the wall's start and moves the next wall along with its end.</small>
    </div>
  );
}

function NumberField({ label, value, onCommit }: { label: string; value: number; onCommit: (v: number) => void }) {
  const [text, setText] = useState(value.toFixed(2));
  useEffect(() => setText(value.toFixed(2)), [value]);
  const done = () => {
    const v = parseFloat(text.replace(',', '.'));
    if (Number.isFinite(v) && Math.abs(v - value) > 1e-4) onCommit(v);
    else setText(value.toFixed(2));
  };
  return (
    <label className="num">
      {label}
      <span>
        <input inputMode="decimal" value={text} onChange={(e) => setText(e.target.value)} onBlur={done} onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()} /> m
      </span>
    </label>
  );
}

