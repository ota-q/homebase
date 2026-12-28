import type { HomeStyle, WallLook } from '../../lib/floorplan';
import { Tip, TipButton, Tips } from '../Tips';
import { WALL_LOOKS, type FacedKind } from '../../scene/wallTextures';
import { PAINTS, PARTS } from '../../lib/paints';
import { setRoom } from '../../lib/planEdit';
import { levelName } from '../../lib/planSvg';
import { usePlan } from '../../store/usePlan';
import { useTool } from '../../store/useTool';
import { TileSize } from '../TileSize';
import { Seg } from '../PieceOptions';
import { SurfacePicker } from '../WallSurfaceOptions';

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
      <Tip>{look ? 'Every ceiling, and the underside of each upper floor, in this material.' : 'Ceilings are painted in the Ceilings colour above.'} To see through them, View → Ceilings → Translucent.</Tip>
    </>
  );
}

/** Walls, ceilings, trim, doors and railings: tap to paint in 3D, or set them here. */
export function WallPaint() {
  const plan = usePlan((s) => s.plan)!, change = usePlan((s) => s.change);
  const paint = useTool((s) => s.paint), scope = useTool((s) => s.paintScope), painting = useTool((s) => s.painting), setTool = useTool((s) => s.set);
  // picking a paint starts painting: taps in 3D paint until it's switched off
  const surface = useTool((s) => s.surface) ?? { kind: 'paint' as const }, faced = surface.kind !== 'paint';
  const start = { painting: true, wallKind: undefined, wall: undefined, item: undefined };
  const pickPaint = (c: string) => setTool({ paint: c, ...start });
  const pickSurface = (l: WallLook) => setTool({ surface: l.kind === 'paint' ? undefined : l, ...start });
  const style = plan.style ?? {};
  const setStyle = (patch: Partial<HomeStyle>) => {
    const next = { ...style, ...patch };
    for (const k of Object.keys(next) as (keyof HomeStyle)[]) if (!next[k]) delete next[k];
    change({ ...plan, style: next });
  };
  return (
    <section><Tips>
      <details className="fold" open={painting || undefined}>
        <summary><h2>Walls & paint<TipButton /></h2></summary>
        <Tip>Pick a paint or a material, then tap in 3D. Paint goes on a wall, the ceiling, trim, a door or frame, the stairs, or a piece of furniture; concrete, tile, wallpaper and wood go on walls and ceilings. Switch to Picks to pick walls, doors and windows again.</Tip>
        <Seg label="A tap in 3D" value={painting ? 'paint' : 'pick'} options={{ pick: 'Picks', paint: 'Paints' }} onPick={(k) => setTool({ painting: k === 'paint', ...(k === 'paint' ? { wallKind: undefined, wall: undefined, item: undefined } : {}) })} />
        <div className="seglabel">A tap on a wall covers</div>
        <div className="seg" role="group" aria-label="A tap on a wall covers">
          <button className={scope === 'wall' ? 'active' : ''} aria-pressed={scope === 'wall'} onClick={() => setTool({ paintScope: 'wall' })}>This wall</button>
          <button className={scope === 'room' ? 'active' : ''} aria-pressed={scope === 'room'} onClick={() => setTool({ paintScope: 'room' })}>Whole room</button>
        </div>
        <div className="seglabel" style={{ marginTop: 10 }}>Put on</div>
        <SurfacePicker look={surface} onChange={pickSurface} />
        {!faced && <><div className="swatches" style={{ marginTop: 8 }}>
          {PAINTS.map(([name, c]) => (
            <button key={c} className={'sw' + (paint === c ? ' active' : '')} style={{ background: c }} title={name} aria-label={name} onClick={() => pickPaint(c)} />
          ))}
          <label className="sw custom" title="Any colour"><input type="color" aria-label="Any paint colour" value={paint} onChange={(e) => pickPaint(e.target.value)} /></label>
        </div>
        <p className="note">{PAINTS.find((p) => p[1] === paint)?.[0] ?? paint}</p></>}
        {faced && <Tip>Tap a wall to face it{scope === 'room' ? ' (and the rest of the room\'s walls)' : ''}, or the ceiling to do every ceiling. Pick Paint to paint again; paint on a faced wall takes the facing off.</Tip>}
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
        <Tip>A single door or window frame: tap it in 3D, or pick it in View → Plan. Stairs: tap them, or pick them on the plan.</Tip>
      </details>
    </Tips></section>
  );
}
