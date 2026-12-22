import { FLOOR_TYPES, LONG_SIZES, longWidth, PATTERN_SIZES, TILE_PATTERNS, type FloorFinish, type FloorType, type TilePattern } from '../../lib/floors';
import type { HomeStyle, WallLook } from '../../lib/floorplan';
import { WALL_LOOKS, type FacedKind } from '../../scene/wallTextures';
import { PAINTS, PARTS } from '../../lib/paints';
import { setRoom } from '../../lib/planEdit';
import { levelName } from '../../lib/planSvg';
import { usePlan } from '../../store/usePlan';
import { useTool } from '../../store/useTool';
import { useView } from '../../store/useView';
import { NumberField } from '../NumberField';
import { cm, TileSize } from '../TileSize';

const same = (a?: FloorFinish, b?: FloorFinish) =>
  !!a && !!b && a.type === b.type && a.color === b.color && (a.size ?? 0) === (b.size ?? 0) && (a.angle ?? 0) === (b.angle ?? 0) && (a.pattern ?? 'square') === (b.pattern ?? 'square') &&
  (a.ratio ?? 4) === (b.ratio ?? 4) && (a.layout ?? 'brick') === (b.layout ?? 'brick');

const ANGLES: [number, string][] = [[0, 'Horizontal'], [90, 'Vertical'], [45, 'Diagonal']];

/** Floors & walls: choose a floor finish and tap a room to lay it; choose a paint and tap a wall to paint it. */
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
        <h2>Floors</h2>
        <p className="note">
          Choose a finish, then tap a room (or a floor zone) to lay it{mode === 'plan' ? ' (here on the plan, or in 3D)' : ' (in the 3D view, or on the plan in View → Plan)'}.
        </p>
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
            <div className="seglabel">{tile ? (pattern === 'hex' ? 'Tile width' : pattern === 'circle' ? 'Penny size' : 'Tile size') : floor.type === 'deck' ? 'Tile size' : 'Plank width'}</div>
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
            <p className="note">0° runs along the plan's main walls (left to right on the plan).</p>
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
      {plan && <WallPaint />}
    </>
  );
}

/** The ceilings' material: paint (the Ceilings colour above), or concrete, wood or tile in a colour of their own. */
function CeilingLook({ look, paint, onChange }: { look?: WallLook; paint: string; onChange: (l: WallLook | undefined) => void }) {
  const kind = (look?.kind ?? 'paint') as 'paint' | FacedKind, def = kind === 'paint' || kind === 'wallpaper' ? undefined : WALL_LOOKS[kind];
  const KINDS = { paint: 'Paint', concrete: 'Concrete', wood: 'Wood', tile: 'Tile' } as const;
  return (
    <>
      <div className="seglabel" style={{ marginTop: 10 }}>Ceiling material</div>
      <div className="seg seg4" role="group" aria-label="Ceiling material">
        {(Object.keys(KINDS) as (keyof typeof KINDS)[]).map((k) => (
          <button key={k} className={kind === k ? 'active' : ''} aria-pressed={kind === k} onClick={() => onChange(k === 'paint' ? undefined : { kind: k, pattern: Object.keys(WALL_LOOKS[k].patterns)[0] })}>{KINDS[k]}</button>
        ))}
      </div>
      {look && def && (
        <>
          {Object.keys(def.patterns).length > 1 && (
            <div className="seg" role="group" aria-label="Ceiling pattern" style={{ marginTop: 6 }}>
              {Object.entries(def.patterns).map(([k, l]) => <button key={k} className={(look.pattern ?? '') === k ? 'active' : ''} onClick={() => onChange({ ...look, pattern: k })}>{l as string}</button>)}
            </div>
          )}
          {kind === 'tile' && <TileSize look={look} onChange={(patch) => onChange({ ...look, ...patch })} />}
          <ul className="list stylelist">
            <li>
              <span>{def.label} colour</span>
              <input type="color" aria-label="Ceiling material colour" value={look.color ?? def.color} onChange={(e) => onChange({ ...look, color: e.target.value })} />
              <button className="pill mini" onClick={() => onChange({ ...look, color: paint })}>Use paint</button>
              {look.color && <button className="link" onClick={() => onChange({ ...look, color: undefined })}>Reset</button>}
            </li>
          </ul>
        </>
      )}
      <p className="note">{look ? 'Every ceiling, and the underside of each upper floor, in this material.' : 'Ceilings are painted in the Ceilings colour above.'} To see through them, View → Ceilings → Translucent.</p>
    </>
  );
}

/** Walls, ceilings, trim, doors and railings: tap to paint in 3D, or set them here. */
function WallPaint() {
  const plan = usePlan((s) => s.plan)!, change = usePlan((s) => s.change);
  const paint = useTool((s) => s.paint), scope = useTool((s) => s.paintScope), setTool = useTool((s) => s.set);
  const style = plan.style ?? {};
  const setStyle = (patch: Partial<HomeStyle>) => {
    const next = { ...style, ...patch };
    for (const k of Object.keys(next) as (keyof HomeStyle)[]) if (!next[k]) delete next[k];
    change({ ...plan, style: next });
  };
  return (
    <section>
      <details className="fold">
        <summary><h2>Walls & paint</h2></summary>
        <p className="note">Pick a paint, then tap in 3D: a wall, the ceiling, trim, a door or frame, the stairs, or a piece of furniture.</p>
        <div className="seglabel">A tap on a wall paints</div>
        <div className="seg" role="group" aria-label="A tap on a wall paints">
          <button className={scope === 'wall' ? 'active' : ''} aria-pressed={scope === 'wall'} onClick={() => setTool({ paintScope: 'wall' })}>This wall</button>
          <button className={scope === 'room' ? 'active' : ''} aria-pressed={scope === 'room'} onClick={() => setTool({ paintScope: 'room' })}>Whole room</button>
        </div>
        <div className="swatches">
          {PAINTS.map(([name, c]) => (
            <button key={c} className={'sw' + (paint === c ? ' active' : '')} style={{ background: c }} title={name} aria-label={name} onClick={() => setTool({ paint: c })} />
          ))}
          <label className="sw custom" title="Any colour"><input type="color" aria-label="Any paint colour" value={paint} onChange={(e) => setTool({ paint: e.target.value })} /></label>
        </div>
        <p className="note">{PAINTS.find((p) => p[1] === paint)?.[0] ?? paint}</p>
        <div className="seglabel" style={{ marginTop: 10 }}>Whole home</div>
        <ul className="list stylelist">
          {PARTS.map(([k, label, dflt]) => (
            <li key={k}>
              <span>{label}</span>
              <input type="color" aria-label={label} value={style[k] ?? dflt} onChange={(e) => setStyle({ [k]: e.target.value })} />
              <button className="pill mini" onClick={() => setStyle({ [k]: paint })}>Use paint</button>
              {style[k] && <button className="link" onClick={() => setStyle({ [k]: undefined })}>Reset</button>}
            </li>
          ))}
        </ul>
        <CeilingLook look={style.ceilingLook} paint={paint} onChange={(ceilingLook) => setStyle({ ceilingLook })} />
        <div className="seglabel" style={{ marginTop: 10 }}>Room walls</div>
        <ul className="list stylelist">
          {plan.levels.flatMap((l, li) => l.rooms.map((r, ri) => (
            <li key={`${li}:${ri}`}>
              <span>{r.name ?? (r.kind === 'balcony' ? 'Balcony' : `Room ${ri + 1}`)}{plan.levels.length > 1 && <small className="mute"> · {levelName(plan, li).split(' (')[0]}</small>}</span>
              <span className="dot" style={{ background: r.paint ?? style.wall ?? '#e9e9ea' }} />
              <button className="pill mini" disabled={r.paint === paint && !r.wallPaint} onClick={() => change(setRoom(plan, li, ri, { paint, wallPaint: undefined }))}>Paint walls</button>
              {(r.paint || (r.wallPaint && Object.keys(r.wallPaint).length > 0)) && <button className="link" onClick={() => change(setRoom(plan, li, ri, { paint: undefined, wallPaint: undefined }))}>Reset</button>}
            </li>
          )))}
        </ul>
        <p className="note">A single door or window frame: tap it in 3D, or pick it in View → Plan. Stairs: tap them, or pick them on the plan.</p>
      </details>
    </section>
  );
}
