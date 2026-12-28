import { FLOOR_TYPES, LONG_SIZES, longWidth, PATTERN_SIZES, TILE_PATTERNS, type FloorFinish, type FloorType, type TilePattern } from '../../lib/floors';
import { Tip, TipButton } from '../Tips';
import { setRoom } from '../../lib/planEdit';
import { levelName } from '../../lib/planSvg';
import { usePlan } from '../../store/usePlan';
import { useTool } from '../../store/useTool';
import { useView } from '../../store/useView';
import { NumberField } from '../NumberField';
import { cm } from '../TileSize';

const same = (a?: FloorFinish, b?: FloorFinish) =>
  !!a && !!b && a.type === b.type && a.color === b.color && (a.size ?? 0) === (b.size ?? 0) && (a.angle ?? 0) === (b.angle ?? 0) && (a.pattern ?? 'square') === (b.pattern ?? 'square') &&
  (a.ratio ?? 4) === (b.ratio ?? 4) && (a.layout ?? 'brick') === (b.layout ?? 'brick');

const ANGLES: [number, string][] = [[0, 'Horizontal'], [90, 'Vertical'], [45, 'Diagonal']];

/** Floors: choose a floor finish and tap a room to lay it. */
export function FloorsPanel() {
  const plan = usePlan((s) => s.plan), change = usePlan((s) => s.change), level = usePlan((s) => s.level);
  const floor = useTool((s) => s.floor), set = useTool((s) => s.set);
  const display = useView((s) => s.display), mode = useView((s) => s.mode), setView = useView((s) => s.set);
  const def = FLOOR_TYPES[floor.type], tile = floor.type === 'tile', pattern: TilePattern = floor.pattern ?? 'square';
  const sizes = tile ? PATTERN_SIZES[pattern] : def.sizes;
  const pick = (patch: Partial<FloorFinish>) => set({ floor: { ...floor, ...patch } });
  const lvl = plan?.levels[level];
  const layAll = (all: boolean) => {
    if (!plan) return;
    change({ ...plan, levels: plan.levels.map((l, i) => (all || i === level ? { ...l, rooms: l.rooms.map((r) => (r.kind === 'balcony' && all ? r : { ...r, floor })) } : l)) });
  };
  const angle = floor.angle ?? 0, lined = floor.type === 'wood' || floor.type === 'vinyl' || floor.type === 'deck' || tile;
  return (
    <>
      <section>
        <h2>Floors<TipButton /></h2>
        <Tip>Choose a finish, then tap a room (or a floor zone) to lay it{mode === 'plan' ? ' (here on the plan, or in 3D)' : ' (in the 3D view, or on the plan in View → Plan)'}.</Tip>
        <div className="seg seg3" role="group" aria-label="Floor type">
          {(Object.keys(FLOOR_TYPES) as FloorType[]).map((t) => (
            <button
              key={t} className={floor.type === t ? 'active' : ''} aria-pressed={floor.type === t}
              onClick={() => pick({ type: t, color: FLOOR_TYPES[t].colors[0][1], size: t === 'tile' ? PATTERN_SIZES[pattern][1] : FLOOR_TYPES[t].size })}
            >
              {FLOOR_TYPES[t].label}
            </button>
          ))}
        </div>
        {tile && (
          <>
            <div className="seglabel">Tile shape</div>
            <div className="seg seg4" role="group" aria-label="Tile shape">
              {(Object.keys(TILE_PATTERNS) as TilePattern[]).map((p) => (
                <button key={p} className={pattern === p ? 'active' : ''} aria-pressed={pattern === p} onClick={() => pick({ pattern: p, size: PATTERN_SIZES[p][1], ratio: undefined })}>{TILE_PATTERNS[p]}</button>
              ))}
            </div>
          </>
        )}
        <div className="seglabel">Colour</div>
        <div className="swatches">
          {def.colors.map(([name, c]) => (
            <button key={c} className={'sw' + (floor.color === c ? ' active' : '')} style={{ background: c }} title={name} aria-label={name} onClick={() => pick({ color: c })} />
          ))}
          <label className="sw custom" title="Any colour">
            <input type="color" value={floor.color} onChange={(e) => pick({ color: e.target.value })} aria-label="Any colour" />
          </label>
        </div>
        {tile && pattern === 'long' && (
          <>
            <div className="seglabel">Tile layout</div>
            <div className="seg" role="group" aria-label="Tile layout">
              <button className={floor.layout !== 'grid' ? 'active' : ''} aria-pressed={floor.layout !== 'grid'} onClick={() => pick({ layout: undefined })}>Offset (brick)</button>
              <button className={floor.layout === 'grid' ? 'active' : ''} aria-pressed={floor.layout === 'grid'} onClick={() => pick({ layout: 'grid' })}>Straight grid</button>
            </div>
            <div className="seglabel">Tile size, cm</div>
            <div className="seg seg3" role="group" aria-label="Size">
              {LONG_SIZES.map(([l, w]) => {
                const on = Math.abs((floor.size ?? sizes![1]) - l) < 1e-4 && Math.abs(longWidth(floor) - w) < 1e-4;
                return <button key={`${l}x${w}`} className={on ? 'active' : ''} aria-pressed={on} onClick={() => pick({ size: l, ratio: l / w })}>{cm(l)} × {cm(w)}</button>;
              })}
            </div>
            <div className="row" style={{ marginTop: 6, alignItems: 'flex-end' }}>
              <NumberField label="Length" value={floor.size ?? sizes![1]} min={0.05} max={3} onCommit={(v) => pick({ size: v, ratio: Math.max(1, v / longWidth(floor)) })} />
              <NumberField label="Width" value={longWidth(floor)} min={0.01} max={1.5} onCommit={(v) => { const l = Math.max(v, floor.size ?? sizes![1]); pick({ size: l, ratio: l / v }); }} />
            </div>
          </>
        )}
        {sizes && !(tile && pattern === 'long') && (
          <>
            <div className="seglabel">{tile ? (pattern === 'hex' ? 'Tile width' : pattern === 'circle' ? 'Penny size' : 'Tile size') : floor.type === 'deck' ? 'Tile size (four squares of slats each)' : 'Plank width'}</div>
            <div className="seg seg3" role="group" aria-label="Size">
              {sizes.map((v) => (
                <button key={v} className={(floor.size ?? sizes[1]) === v ? 'active' : ''} onClick={() => pick({ size: v })}>{Math.round(v * 100)} cm</button>
              ))}
            </div>
            {tile && (
              <div className="row" style={{ marginTop: 6, alignItems: 'flex-end' }}>
                <NumberField label="Exact size" value={floor.size ?? sizes[1]} min={0.01} max={2} onCommit={(v) => pick({ size: v })} />
              </div>
            )}
          </>
        )}
        {lined && (
          <>
            <div className="seglabel">{tile ? 'Lay tiles' : 'Planks run'}</div>
            <div className="seg seg3" role="group" aria-label="Direction">
              {ANGLES.map(([a, label]) => (
                <button key={a} className={angle === a ? 'active' : ''} aria-pressed={angle === a} onClick={() => pick({ angle: a })}>{label}</button>
              ))}
            </div>
            <div className="row">
              <label htmlFor="fangle">Angle</label>
              <input id="fangle" type="range" min={0} max={179} step={1} value={angle} onChange={(e) => pick({ angle: +e.target.value })} />
              <input type="number" className="deg" aria-label="Floor angle, degrees" min={0} max={179} value={angle} onChange={(e) => pick({ angle: ((+e.target.value % 180) + 180) % 180 })} />
            </div>
            <Tip>0° runs along the plan's main walls (left to right on the plan).</Tip>
          </>
        )}
        {plan ? (
          <>
            <div className="btnrow" style={{ marginTop: 12 }}>
              <button className="pill" onClick={() => layAll(false)}>Whole {levelName(plan, level).split(' (')[0].toLowerCase()}</button>
              <button className="pill" onClick={() => layAll(true)}>Every indoor room</button>
              {mode === '3d' && display !== 'plan' && <button className="pill" onClick={() => setView({ display: 'plan' })}>Show Clean view</button>}
            </div>
            {!!lvl?.rooms.length && (
              <ul className="list">
                {lvl.rooms.map((r, i) => (
                  <li key={i} className="roomfloor">
                    <span className="sw" style={{ background: r.floor?.color ?? '#bfae96' }} />
                    <span style={{ flex: 1 }}>
                      {r.name ?? (r.kind === 'balcony' ? 'Balcony' : `Room ${i + 1}`)}
                      <small> · {r.floor ? `${FLOOR_TYPES[r.floor.type].label.toLowerCase()}${r.floor.type === 'tile' && r.floor.pattern && r.floor.pattern !== 'square' ? ', ' + TILE_PATTERNS[r.floor.pattern].toLowerCase() : ''}${r.floor.angle ? `, ${r.floor.angle}°` : ''}` : 'not set'}</small>
                    </span>
                    <button className="pill mini" disabled={same(r.floor, floor)} onClick={() => change(setRoom(plan, level, i, { floor }))}>Lay here</button>
                  </li>
                ))}
              </ul>
            )}
          </>
        ) : (
          <p className="note">Make a floor plan first (Settings), or start a blank one.</p>
        )}
      </section>
    </>
  );
}
