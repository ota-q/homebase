import { useState } from 'react';
import { Tip } from './Tips';
import type { PlanRoom, WallLook, WallSurface } from '../lib/floorplan';
import { setWallLook } from '../lib/planEdit';
import { usePlan } from '../store/usePlan';
import { WALL_LOOKS, type FacedKind } from '../scene/wallTextures';
import { NumberField } from './NumberField';
import { smallImage } from './PieceOptions';
import { TileSize } from './TileSize';

const KINDS: Record<WallSurface, string> = { paint: 'Paint', concrete: 'Concrete', tile: 'Tile', wallpaper: 'Paper', wood: 'Wood', shiplap: 'Shiplap', plywood: 'Plywood', brick: 'Brick', stone: 'Stone', pegboard: 'Pegboard', cork: 'Cork' };
/** A few colours for each facing; any other through the picker. */
export const COLOURS: Record<FacedKind, [string, string][]> = {
  concrete: [['Light', '#b9b7b1'], ['Mid', '#a19f9a'], ['Dark', '#6f6e6a'], ['Warm', '#b0a593']],
  tile: [['White', '#f1efe9'], ['Cream', '#ece3cf'], ['Sage', '#a9b79c'], ['Green', '#3f6b55'], ['Blue', '#3d5a7a'], ['Terracotta', '#b8664a'], ['Black', '#26282b']],
  wallpaper: [],
  wood: [['Oak', '#b08a62'], ['Ash', '#cdb592'], ['Walnut', '#6b4a34'], ['Black', '#2c2a28']],
  shiplap: [['White', '#f1efe8'], ['Cream', '#ece3cf'], ['Sage', '#a9b79c'], ['Navy', '#2f3d55'], ['Black', '#2b2b2c'], ['Natural', '#c8a27a']],
  plywood: [['Natural', '#c99a5b'], ['Pale', '#dcb985'], ['Dark', '#9c7140']],
  stone: [['Grey', '#a9a398'], ['Sandstone', '#c4ad88'], ['Slate', '#6c6f72'], ['Warm', '#a58c72']],
  brick: [['Red', '#9c4f3a'], ['Brown', '#7a4a36'], ['Buff', '#c9a77f'], ['Painted white', '#ece9e2'], ['Painted black', '#2b2b2c']],
  pegboard: [['Hardboard', '#c9a77c'], ['White', '#f2f1ec'], ['Black', '#262729'], ['Sage', '#a9b79c'], ['Pink', '#e9b9b4']],
  cork: [['Natural', '#b8885a'], ['Light', '#d3ad80'], ['Dark', '#7d5535']],
};
const GROUT: [string, string][] = [['Light', '#bfbab0'], ['White', '#f4f3ef'], ['Grey', '#8e8c87'], ['Dark', '#3a3a3a']];

/** What a wall is faced with: paint, concrete, tile (with its shape), wallpaper (a picture you upload) or wood. */
export function WallSurfaceOptions({ level, room, r, loop, edge }: { level: number; room: number; r: PlanRoom; loop: number; edge: number }) {
  const plan = usePlan((s) => s.plan)!, change = usePlan((s) => s.change);
  const key = `${loop}:${edge}`, own = r.wallLook?.[key];
  const [scope, setScope] = useState<'wall' | 'room'>(own ? 'wall' : r.look ? 'room' : 'wall');
  const look: WallLook = (scope === 'wall' ? own ?? r.look : r.look) ?? { kind: 'paint' };
  const put = (l: WallLook | undefined) => change(setWallLook(plan, level, room, loop, scope === 'wall' ? edge : undefined, l));
  return (
    <>
      <div className="seglabel">Surface</div>
      <div className="seg seg2" role="group" aria-label="Surface applies to">
        <button className={scope === 'wall' ? 'active' : ''} onClick={() => setScope('wall')}>This wall</button>
        <button className={scope === 'room' ? 'active' : ''} onClick={() => setScope('room')}>Whole room</button>
      </div>
      <SurfacePicker look={look} onChange={(l) => put(l.kind === 'paint' && scope === 'room' ? undefined : l)} />
      {scope === 'wall' && own && <button className="link" onClick={() => change(setWallLook(plan, level, room, loop, edge, undefined))}>Use the room's surface</button>}
    </>
  );
}

/** Paint, concrete, tile, wallpaper or wood, and that facing's pattern, size, colour, grout or picture. */
/** `colour` false leaves the material's colour to the card's own Colour section (pieces have one). */
export function SurfacePicker({ look, onChange, colour = true }: { look: WallLook; onChange: (l: WallLook) => void; colour?: boolean }) {
  const [busy, setBusy] = useState('');
  const edit = (patch: Partial<WallLook>) => onChange({ ...look, ...patch });
  const kind = look.kind as FacedKind, def = look.kind === 'paint' ? undefined : WALL_LOOKS[kind];
  return (
    <>
      <div className="seg seg4" role="group" aria-label="Wall surface" style={{ marginTop: 6 }}>
        {(Object.keys(KINDS) as WallSurface[]).map((k) => (
          <button key={k} className={look.kind === k ? 'active' : ''} aria-pressed={look.kind === k} onClick={() => onChange({ kind: k, ...(k === 'wallpaper' && look.image ? { image: look.image, aspect: look.aspect } : {}) })}>{KINDS[k]}</button>
        ))}
      </div>
      {def && Object.keys(def.patterns).length > 0 && (
        <div className={'seg seg' + Object.keys(def.patterns).length} role="group" aria-label="Pattern" style={{ marginTop: 6 }}>
          {Object.entries(def.patterns).map(([k, label]) => (
            <button key={k} className={(look.pattern ?? Object.keys(def.patterns)[0]) === k ? 'active' : ''} onClick={() => edit({ pattern: k })}>{label}</button>
          ))}
        </div>
      )}
      {kind === 'tile' && <TileSize look={look} onChange={edit} />}
      {def && kind !== 'tile' && (
        <div className="row" style={{ marginTop: 6, alignItems: 'flex-end' }}>
          <NumberField label={kind === 'wallpaper' ? 'Repeat width' : kind === 'wood' ? 'Board width' : kind === 'shiplap' ? 'Board width' : kind === 'stone' ? 'Stone patch' : kind === 'brick' ? 'Brick length' : kind === 'pegboard' ? 'Hole spacing' : 'Panel'} value={look.size ?? def.size} min={0.01} onCommit={(v) => edit({ size: Math.max(0.01, Math.min(5, v)) })} />
        </div>
      )}
      {colour && def && COLOURS[kind].length > 0 && (
        <>
          <div className="seglabel">Colour</div>
          <div className="swatches">
            {COLOURS[kind].map(([name, c]) => <button key={c} className={'sw' + ((look.color ?? def.color) === c ? ' active' : '')} style={{ background: c }} title={name} aria-label={`${name} ${KINDS[kind].toLowerCase()}`} onClick={() => edit({ color: c })} />)}
            <label className="sw custom" title="Any colour"><input type="color" aria-label="Surface colour" value={look.color ?? def.color} onChange={(e) => edit({ color: e.target.value })} /></label>
          </div>
        </>
      )}
      {(kind === 'tile' || kind === 'brick' || kind === 'stone' || kind === 'shiplap') && (
        <>
          <div className="seglabel">{kind === 'shiplap' ? 'Gaps' : kind === 'brick' || kind === 'stone' ? 'Mortar' : 'Grout'}</div>
          <div className="swatches">
            {GROUT.map(([name, c]) => <button key={c} className={'sw' + ((look.grout ?? GROUT[0][1]) === c ? ' active' : '')} style={{ background: c }} title={name} aria-label={`${name} ${kind === 'brick' ? 'mortar' : 'grout'}`} onClick={() => edit({ grout: c })} />)}
          </div>
        </>
      )}
      {kind === 'wallpaper' && (
        <div className="row" style={{ marginTop: 8 }}>
          <label className="pill filepick">
            {look.image ? 'Change wallpaper' : 'Upload wallpaper'}
            <input type="file" accept="image/*" hidden onChange={async (e) => {
              const file = e.target.files?.[0];
              e.target.value = '';
              if (!file) return;
              setBusy('Reading…');
              try {
                const { url, aspect } = await smallImage(file, 1024);
                edit({ image: url, aspect });
                setBusy('');
              } catch {
                setBusy('Could not read that picture. Try a JPEG or PNG.');
              }
            }} />
          </label>
        </div>
      )}
      {kind === 'wallpaper' && (busy ? <p className="note">{busy}</p> : <Tip>{look.image ? 'The picture repeats across the wall, one copy every repeat width.' : 'Upload a picture of the paper (one repeat of its pattern).'}</Tip>)}
    </>
  );
}
