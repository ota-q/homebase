import { StairOptions } from './StairOptions';
import { ItemOptions } from './PlanEditor';
import { useEffect, useMemo, useState } from 'react';
import { ITEM_DEFAULTS, type WallItemKind } from '../lib/openings';
import {
  addItem, addMezzanine, addRoom, addStair, deleteRoom, makeMezzanine, setEdgeHeight, deleteItem, deleteStair, edgeLength, inRoom, levelAt, loopOf, nearestWall, setRoom, stairCorners, updateItem, updateStair,
} from '../lib/planEdit';
import { usePlan } from '../store/usePlan';
import { useLabel } from '../store/useLabel';
import { useView } from '../store/useView';
import { useTool } from '../store/useTool';

export const WALL_KINDS: WallItemKind[] = ['window', 'door', 'sliding', 'barn', 'mirror', 'railing', 'opening'];

const inPoly = (poly: [number, number][], p: [number, number]) => {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i], [xj, zj] = poly[j];
    if (zi > p[1] !== zj > p[1] && p[0] < ((xj - xi) * (p[1] - zi)) / (zj - zi) + xi) c = !c;
  }
  return c;
};

/** The tag menu that opens where you tap with the Label tool: tag a wall, name a room, add stairs. */
export function LabelMenu() {
  const target = useLabel((s) => s.target), close = useLabel((s) => s.close);
  const plan = usePlan((s) => s.plan), change = usePlan((s) => s.change);
  const sizes = useView((s) => s.itemSizes);
  const [name, setName] = useState('');

  const ctx = useMemo(() => {
    if (!target || !plan) return undefined;
    const [x, y, z] = target.point, level = levelAt(plan, y), lvl = plan.levels[level];
    const p: [number, number] = [x, z];
    const onFloor = Math.abs(y - lvl.y) < 0.06;
    const stair = (lvl.stairs ?? []).find((s) => inPoly(stairCorners(s), p));
    const wall = onFloor || stair ? undefined : nearestWall(plan, level, p, 0.35);
    const room = lvl.rooms.findIndex((r) => inRoom(r, p));
    let item;
    if (wall) {
      const items = lvl.rooms[wall.ref.room].items ?? [];
      item = items.find((it) => it.loop === wall.ref.loop && it.edge === wall.edge && Math.abs(it.d - wall.d) <= it.width / 2 + 0.05);
    }
    return { level, p, wall, room, item, stair, lvl };
  }, [target, plan]);

  useEffect(() => {
    if (ctx && ctx.room >= 0) setName(ctx.lvl.rooms[ctx.room].name ?? '');
  }, [ctx]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && close();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [close]);
  // the tool changed: put the menu away
  const tool = useTool((s) => s.tool);
  useEffect(() => { if (tool !== 'label') close(); }, [tool, close]);

  if (!target) return null;
  const style = { left: Math.min(target.x + 8, window.innerWidth - 290), top: Math.min(target.y + 8, window.innerHeight - 360) };
  const done = (fn: () => void) => { fn(); close(); };

  if (!plan || !ctx) {
    return (
      <div className="pop" style={style} role="dialog" aria-label="Label">
        <p className="note">Tags go on the floor plan. Make one from your scans (Upload, then Plan) or draw one first.</p>
        <button className="pill" onClick={close}>OK</button>
      </div>
    );
  }
  const { level, wall, room, item, stair, lvl, p } = ctx;

  return (
    <div className="pop" style={style} role="dialog" aria-label="Label">
      {wall ? (
        <>
          <div className="seglabel">{item ? ITEM_DEFAULTS[item.kind].label : 'Wall'} · {edgeLength(loopOf(plan, wall.ref)!.pts, wall.edge).toFixed(2)} m wall</div>
          <div className="seg seg2">
            {WALL_KINDS.map((k) => (
              <button
                key={k}
                className={item?.kind === k ? 'active' : ''}
                onClick={() => done(() => change(item ? updateItem(plan, level, item.id, { kind: k, ...(k === 'railing' ? {} : { width: item.width }) }) : addItem(plan, wall.ref, wall.edge, wall.d, k, sizes).plan))}
              >
                {ITEM_DEFAULTS[k].label}
              </button>
            ))}
          </div>
          {item && (
            <>
              <div className="popopts"><ItemOptions it={item} up={(patch) => change(updateItem(plan, level, item.id, { ...patch, auto: false }))} /></div>
              <div className="btnrow" style={{ marginTop: 8 }}>
                <button className="pill" onClick={() => done(() => change(deleteItem(plan, level, item.id)))}>Remove tag</button>
              </div>
            </>
          )}
          <p className="note">Sizes and exact positions: Plan → Edit plan.</p>
        </>
      ) : stair ? (
        <>
          <div className="seglabel">Stairs · rises {stair.rise.toFixed(2)} m</div>
          <div className="btnrow">
            <button className="pill" onClick={() => done(() => change(updateStair(plan, level, stair.id, { angle: stair.angle + Math.PI / 2 })))}>Turn 90°</button>
            <button className="pill" onClick={() => done(() => change(updateStair(plan, level, stair.id, { angle: stair.angle + Math.PI })))}>Flip</button>
            <button className="pill" onClick={() => done(() => change(deleteStair(plan, level, stair.id)))}>Remove</button>
          </div>
          <StairOptions plan={plan} level={level} stair={stair} onChange={change} />
        </>
      ) : (
        <>
          <div className="seglabel">{room >= 0 ? `Floor · ${lvl.rooms[room].area.toFixed(1)} m²` : 'Floor'}</div>
          {room >= 0 && (
            <>
              <form className="pillrow" onSubmit={(e) => { e.preventDefault(); done(() => change(setRoom(plan, level, room, { name: name.trim() || undefined }))); }}>
                <input type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="Room name (Kitchen, Bedroom…)" aria-label="Room name" autoFocus />
                <button className="pill mini" type="submit">Save</button>
              </form>
              <div className="seg seg3" style={{ marginTop: 8 }}>
                <button className={!lvl.rooms[room].kind || lvl.rooms[room].kind === 'room' ? 'active' : ''} onClick={() => done(() => change(setRoom(plan, level, room, { kind: 'room' })))}>Indoors</button>
                <button className={lvl.rooms[room].kind === 'mezzanine' ? 'active' : ''} disabled={level === 0} title={level === 0 ? 'A mezzanine is on an upper floor' : 'Open to the space below, behind railings'} onClick={() => done(() => change(makeMezzanine(plan, level, room)))}>Mezzanine</button>
                <button className={lvl.rooms[room].kind === 'balcony' ? 'active' : ''} onClick={() => done(() => change(setRoom(plan, level, room, { kind: 'balcony' })))}>Balcony</button>
              </div>
            </>
          )}
          <div className="btnrow" style={{ marginTop: 8 }}>
            <button className="pill" onClick={() => done(() => change(addStair(plan, level, p).plan))}>Add stairs here</button>
            <button className="pill" onClick={() => done(() => change(addMezzanine(plan, level, p).plan))}>Add a mezzanine above</button>
            {room >= 0 && (
              <button className="pill" onClick={() => {
                const r = lvl.rooms[room];
                if (window.confirm(`Delete ${r.name ?? 'this room'}, with its walls, doors and windows? Undo is in Plan → Edit plan.`)) done(() => change(deleteRoom(plan, level, room)));
              }}>Delete room</button>
            )}
            {room < 0 && (
              <button className="pill" onClick={() => done(() => {
                let next = addRoom(plan, level, p, 3, 1.5);
                const k = next.levels[level].rooms.length - 1;
                for (let e = 0; e < 4; e++) next = setEdgeHeight(next, { level, room: k, loop: -1 }, e, 1); // railings
                change(setRoom(next, level, k, { kind: 'balcony', name: 'Balcony' }));
              })}>Add a balcony here</button>
            )}
          </div>
        </>
      )}
      <button className="xclose" aria-label="Close" onClick={close}>×</button>
    </div>
  );
}
