import { FLOOR_TYPES, type FloorFinish, type FloorType } from '../../lib/floors';
import { setRoom } from '../../lib/planEdit';
import { levelName } from '../../lib/planSvg';
import { usePlan } from '../../store/usePlan';
import { useTool } from '../../store/useTool';
import { useView } from '../../store/useView';

const same = (a?: FloorFinish, b?: FloorFinish) => !!a && !!b && a.type === b.type && a.color === b.color && (a.size ?? 0) === (b.size ?? 0);

/** Floors tool: choose a finish, then tap a room (or use the buttons) to lay it. */
export function FloorsPanel() {
  const plan = usePlan((s) => s.plan), change = usePlan((s) => s.change), level = usePlan((s) => s.level);
  const floor = useTool((s) => s.floor), set = useTool((s) => s.set);
  const display = useView((s) => s.display), setView = useView((s) => s.set);
  const def = FLOOR_TYPES[floor.type];
  const pick = (patch: Partial<FloorFinish>) => set({ floor: { ...floor, ...patch } });
  const lvl = plan?.levels[level];
  const layAll = (all: boolean) => {
    if (!plan) return;
    change({ ...plan, levels: plan.levels.map((l, i) => (all || i === level ? { ...l, rooms: l.rooms.map((r) => (r.kind === 'balcony' && all ? r : { ...r, floor })) } : l)) });
  };
  return (
    <section>
      <h2>Floors</h2>
      <p className="note">Choose a finish, then tap a room in the 3D view to lay it. Shown in the Clean view.</p>
      <div className="seg seg3" role="group" aria-label="Floor type">
        {(Object.keys(FLOOR_TYPES) as FloorType[]).map((t) => (
          <button
            key={t} className={floor.type === t ? 'active' : ''} aria-pressed={floor.type === t}
            onClick={() => pick({ type: t, color: FLOOR_TYPES[t].colors[0][1], size: FLOOR_TYPES[t].size })}
          >
            {FLOOR_TYPES[t].label}
          </button>
        ))}
      </div>
      <div className="seglabel">Colour</div>
      <div className="swatches">
        {def.colors.map(([name, c]) => (
          <button key={c} className={'sw' + (floor.color === c ? ' active' : '')} style={{ background: c }} title={name} aria-label={name} onClick={() => pick({ color: c })} />
        ))}
        <label className="sw custom" title="Any colour">
          <input type="color" value={floor.color} onChange={(e) => pick({ color: e.target.value })} aria-label="Any colour" />
        </label>
      </div>
      {def.sizes && (
        <>
          <div className="seglabel">{floor.type === 'tile' ? 'Tile size' : 'Plank width'}</div>
          <div className="seg seg3" role="group">
            {def.sizes.map((v) => (
              <button key={v} className={(floor.size ?? def.size) === v ? 'active' : ''} onClick={() => pick({ size: v })}>{Math.round(v * 100)} cm</button>
            ))}
          </div>
        </>
      )}
      {plan ? (
        <>
          <div className="btnrow" style={{ marginTop: 12 }}>
            <button className="pill" onClick={() => layAll(false)}>Whole {levelName(plan, level).split(' (')[0].toLowerCase()}</button>
            <button className="pill" onClick={() => layAll(true)}>Every indoor room</button>
            {display !== 'plan' && <button className="pill" onClick={() => setView({ display: 'plan' })}>Show Clean view</button>}
          </div>
          {!!lvl?.rooms.length && (
            <ul className="list">
              {lvl.rooms.map((r, i) => (
                <li key={i} className="roomfloor">
                  <span className="sw" style={{ background: r.floor?.color ?? '#bfae96' }} />
                  <span style={{ flex: 1 }}>
                    {r.name ?? (r.kind === 'balcony' ? 'Balcony' : `Room ${i + 1}`)}
                    <small> · {r.floor ? FLOOR_TYPES[r.floor.type].label.toLowerCase() : 'not set'}</small>
                  </span>
                  <button className="pill mini" disabled={same(r.floor, floor)} onClick={() => change(setRoom(plan, level, i, { floor }))}>Lay here</button>
                </li>
              ))}
            </ul>
          )}
        </>
      ) : (
        <p className="note">Make a floor plan first (Plan), or start a blank one.</p>
      )}
    </section>
  );
}
