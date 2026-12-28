import { useEffect } from 'react';
import { Tip, TipButton, Tips } from '../Tips';
import { ITEM_DEFAULTS, WALL_KINDS, type WallItemKind } from '../../lib/openings';
import { addItem, deleteItem, edgeLength, findItem, joinWalls, loopOf, paintWall, setEdgeHeight, setEdgeLength, sharedWalls, wallLocked, cornerLocked, lockWall } from '../../lib/planEdit';
import type { Floorplan } from '../../lib/floorplan';
import { levelName } from '../../lib/planSvg';
import { fmtLen } from '../../lib/units';
import { usePlan } from '../../store/usePlan';
import { useTool, type WallSel } from '../../store/useTool';
import { useView } from '../../store/useView';
import { ItemEditor } from '../ItemEditor';
import { LockToggle } from '../LockToggle';
import { NumberField } from '../NumberField';
import { WallSurfaceOptions } from '../WallSurfaceOptions';

const roomName = (r: { name?: string; kind?: string }, i: number) => r.name ?? (r.kind === 'balcony' ? 'Balcony' : `Room ${i + 1}`);

/**
 * Walls: tap a wall, door, window or opening in the 3D view to change it here: size and place, panes,
 * which way a door swings and how far it's open, what it's made of, colours; or put a new one in the
 * tapped wall.
 */
import { WallPaint } from './WallPaint';
export function WallsPanel() {
  const plan = usePlan((s) => s.plan), change = usePlan((s) => s.change);
  const wall = useTool((s) => s.wall), item = useTool((s) => s.item), set = useTool((s) => s.set), armed = useTool((s) => s.wallKind);
  const units = useView((s) => s.units), mode = useView((s) => s.mode), setView = useView((s) => s.set);
  // Esc stops putting a door or window in
  useEffect(() => {
    if (!armed) return;
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') set({ wallKind: undefined }); };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [armed, set]);
  if (!plan) return <section><h2>Walls</h2><p className="note">Upload scans (or start a plan) first: walls come from the plan.</p></section>;
  const found = item && findItem(plan, item.level, item.id);
  const doubled = plan.levels.reduce((n, _, li) => n + sharedWalls(plan, li).length, 0);
  const joinAll = () => {
    let next: Floorplan = plan;
    plan.levels.forEach((_, li) => { next = joinWalls(next, li).plan; });
    change(next);
    set({ wall: undefined, item: undefined });
  };
  return (
    <>
      <section>
        <h2>Walls<TipButton /></h2>
        <Tip>Tap a wall, door, window or opening in the 3D view to change it. Drag to turn the view as usual.</Tip>
        {mode !== '3d' && <p className="note"><button className="link" onClick={() => setView({ mode: '3d' })}>Show 3D</button></p>}
        <div className="seglabel">Put in</div>
        <div className="seg seg4" role="group" aria-label="Put in a door or window">
          {WALL_KINDS.map((k) => <button key={k} className={armed === k ? 'active' : ''} aria-pressed={armed === k} onClick={() => set({ wallKind: armed === k ? undefined : k, painting: false })}>{ITEM_DEFAULTS[k].label}</button>)}
        </div>
        {doubled > 0 && (
          <p className="note">
            {doubled === 1 ? 'One wall is' : `${doubled} walls are`} doubled where rooms meet, so their windows don't line up. <button className="link" onClick={joinAll}>Join {doubled === 1 ? 'it' : 'them'} into one</button>
          </p>
        )}
        {armed && <p className="note">Now tap a wall in the 3D view where the {ITEM_DEFAULTS[armed].label.toLowerCase()} goes{armed === 'window' ? ' (tap a door to put it above the door)' : ''}. Esc or tap it again to stop.</p>}
      </section>
      {found && item && (
        <section><Tips>
          <h3>{ITEM_DEFAULTS[found.item.kind].label} · {roomName(plan.levels[item.level].rooms[found.room], found.room)}<TipButton /></h3>
          <ItemEditor
            plan={plan} level={item.level} id={item.id} onChange={change}
            onClose={() => set({ item: undefined })}
            onDelete={() => { change(deleteItem(plan, item.level, item.id)); set({ item: undefined }); }}
            hint="Arrow keys move it along its wall."
          />
        </Tips></section>
      )}
      {!found && wall && <WallEditor wall={wall} />}
      {!found && !wall && <p className="note">Nothing picked yet.</p>}
      <details className="fold" style={{ marginTop: 12 }}>
        <summary>Every door and window ({plan.levels.reduce((n, l) => n + l.rooms.reduce((m, r) => m + (r.items?.length ?? 0), 0), 0)})</summary>
        {plan.levels.map((l, li) => l.rooms.map((r, ri) => (r.items ?? []).length > 0 && (
          <div key={`${li}-${ri}`} style={{ marginTop: 6 }}>
            <small className="mute">{levelName(plan, li)} · {roomName(r, ri)}</small>
            {(r.items ?? []).map((it) => (
              <div className="row" key={it.id}>
                <span style={{ flex: 1 }}>{ITEM_DEFAULTS[it.kind].label} {fmtLen(it.width, units)} × {fmtLen(it.height, units)}</span>
                <button className={item?.id === it.id ? 'active' : ''} onClick={() => set({ item: { level: li, id: it.id }, wall: undefined })}>Select</button>
              </div>
            ))}
          </div>
        )))}
      </details>
      <Tip>New ones start at the sizes in Settings → New doors and windows.</Tip>
      <WallPaint />
    </>
  );
}

function WallEditor({ wall }: { wall: WallSel }) {
  const plan = usePlan((s) => s.plan)!, change = usePlan((s) => s.change), set = useTool((s) => s.set);
  const units = useView((s) => s.units), itemSizes = useView((s) => s.itemSizes);
  const room = plan.levels[wall.level]?.rooms[wall.room];
  const ref = { level: wall.level, room: wall.room, loop: wall.loop };
  const l = loopOf(plan, ref);
  if (!room || !l || wall.edge >= l.pts.length) return null;
  const L = edgeLength(l.pts, wall.edge), H = l.heights[wall.edge] ?? 0;
  const key = `${wall.loop}:${wall.edge}`, paint = room.wallPaint?.[key];
  const locked = wallLocked(plan, ref, wall.edge), held = locked || cornerLocked(plan, ref, wall.edge) || cornerLocked(plan, ref, (wall.edge + 1) % l.pts.length);
  const items = (room.items ?? []).filter((it) => it.loop === wall.loop && it.edge === wall.edge).sort((a, b) => a.d - b.d);
  const shared = wall.loop < 0 ? sharedWalls(plan, wall.level).filter((s) => [s.keep, s.drop].some((w) => w.room === wall.room && w.edge === wall.edge)) : [];
  const others = [...new Set(shared.map((s) => (s.keep.room === wall.room ? s.drop.room : s.keep.room)))].map((r) => roomName(plan.levels[wall.level].rooms[r], r));
  const keeps = shared.length > 0 && shared.every((s) => s.keep.room === wall.room);
  const join = () => {
    const kept = shared[0].keep;
    change(joinWalls(plan, wall.level, { room: wall.room, edge: wall.edge }).plan);
    set({ wall: { ...wall, room: kept.room, loop: -1, edge: kept.edge } });
  };
  const add = (kind: WallItemKind) => {
    const r = addItem(plan, ref, wall.edge, Math.max(0.3, Math.min(L - 0.3, wall.d)), kind, itemSizes);
    if (!r.id) return;
    change(r.plan);
    set({ item: { level: wall.level, id: r.id } });
  };
  return (
    <section><Tips>
      <h3><LockToggle locked={locked} name="this wall" onToggle={() => change(lockWall(plan, wall.level, wall.room, wall.loop, wall.edge, !locked))} />{roomName(room, wall.room)}: {wall.loop < 0 ? 'wall' : 'inner wall'} {wall.edge + 1}<TipButton /></h3>
      {locked && <Tip>Locked: this wall and its corners stay put, and so does its room. Its paint, height and what's in it can still change.</Tip>}
      {shared.length > 0 && (
        <div className="note">
          This wall runs along {others.join(' and ')}'s wall, back to back: two walls, each with its own doors and windows.
          Joined, they're one wall ({keeps ? "this room's" : `${others[0]}'s`}); the doors and windows in the other move
          into it where they are, and that side opens up.{' '}
          <button className="pill mini" onClick={join}>Join into one wall</button>
        </div>
      )}
      <div className="row" style={{ alignItems: 'flex-end' }}>
        {!held && <NumberField label="Length" value={L} onCommit={(v) => v > 0.1 && change(setEdgeLength(plan, ref, wall.edge, v))} />}
        <NumberField label="Height" value={H} onCommit={(v) => change(setEdgeHeight(plan, ref, wall.edge, Math.max(0, v)))} />
      </div>
      <div className="row" style={{ marginTop: 6 }}>
        <label className="num">
          Paint (this side)
          <input type="color" value={paint ?? room.paint ?? plan.style?.wall ?? '#e9e9ea'} onChange={(e) => change(paintWall(plan, wall.level, wall.room, wall.loop, wall.edge, e.target.value))} />
        </label>
        {paint && <button className="link" onClick={() => change(paintWall(plan, wall.level, wall.room, wall.loop, wall.edge, undefined))}>Use the room's paint</button>}
      </div>
      <WallSurfaceOptions key={`${wall.level}:${wall.room}:${key}`} level={wall.level} room={wall.room} r={room} loop={wall.loop} edge={wall.edge} />
      <h3 style={{ marginTop: 10 }}>Put in where you tapped</h3>
      <div className="seg seg4" role="group" aria-label="Add to this wall">
        {WALL_KINDS.map((k) => <button key={k} onClick={() => add(k)}>{ITEM_DEFAULTS[k].label}</button>)}
      </div>
      {items.length > 0 && (
        <>
          <h3 style={{ marginTop: 10 }}>On this wall</h3>
          {items.map((it) => (
            <div className="row" key={it.id}>
              <span style={{ flex: 1 }}>{ITEM_DEFAULTS[it.kind].label} · {fmtLen(it.d - it.width / 2, units)} from the start</span>
              <button onClick={() => set({ item: { level: wall.level, id: it.id } })}>Edit</button>
            </div>
          ))}
        </>
      )}
      <Tip>The wall is {fmtLen(L, units)} long; you tapped {fmtLen(wall.d, units)} along it.</Tip>
    </Tips></section>
  );
}
