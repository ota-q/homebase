import type { Floorplan, WallItem, WallItemKind } from '../lib/floorplan';
import { Tip } from './Tips';
import { LockToggle } from './LockToggle';
import { BAR_GAP, DOOR_HARDWARE, HARDWARE_FINISHES, type DoorHardware, type HardwareFinish, DOOR_MAKES, DOOR_SWING, ITEM_DEFAULTS, PANE_STYLES, WALL_KINDS, paneCounts, slideOf, stileOf, STILE_MIN, STILE_MAX, type DoorMake } from '../lib/openings';
import { edgeLength, findItem, loopOf, updateItem } from '../lib/planEdit';
import { fmtLen } from '../lib/units';
import { useView } from '../store/useView';
import { NumberField } from './NumberField';
import { BarGap, Panes } from './StairOptions';
import { byName } from '../lib/catalogSearch';

/** Paint a door, frame or railing gets when it has none of its own. */
export function itemColour(it: WallItem): string {
  if (it.kind === 'door' && it.make === 'wood') return '#9b7653';
  if (it.kind === 'door' && it.make === 'metal') return '#8a8f96';
  return it.kind === 'window' || it.kind === 'sliding' ? '#d6d8dc' : it.kind === 'railing' ? '#2c2f34' : '#b9b3aa';
}

/**
 * Everything about one door, window, opening, mirror or railing: its kind, size and place on the wall,
 * and its own options. Used by the plan's sheet and the Walls tab.
 */
export function ItemEditor<P extends Floorplan>({ plan, level, id, onChange, onClose, onDelete, hint }: {
  plan: P; level: number; id: string; onChange: (p: P) => void; onClose?: () => void; onDelete: () => void; hint?: string;
}) {
  const itemSizes = useView((v) => v.itemSizes), setItemSize = useView((v) => v.setItemSize), units = useView((v) => v.units);
  const f = findItem(plan, level, id);
  if (!f) return null;
  const it = f.item, l = loopOf(plan, { level, room: f.room, loop: it.loop });
  const L = l ? edgeLength(l.pts, it.edge) : 0;
  const up = (patch: Partial<WallItem>) => onChange(updateItem(plan, level, it.id, { ...patch, auto: false }) as P);
  const saved = itemSizes[it.kind];
  return (
    <div className="esheet">
      <div className="row">
        <LockToggle locked={!!it.locked} name={ITEM_DEFAULTS[it.kind].label} onToggle={() => onChange(updateItem(plan, level, it.id, { locked: it.locked ? undefined : true }) as P)} />
        <select value={it.kind} onChange={(e) => {
          const kind = e.target.value as WallItemKind, def = itemSizes[kind] ?? ITEM_DEFAULTS[kind];
          up(kind === 'railing' ? { kind, d: L / 2, width: L, height: def.height, sill: 0 } : { kind, width: def.width, height: def.height, sill: def.sill });
        }} aria-label="Kind">
          {[...WALL_KINDS].sort((a, b) => byName(ITEM_DEFAULTS[a].label, ITEM_DEFAULTS[b].label)).map((k) => <option key={k} value={k}>{ITEM_DEFAULTS[k].label}</option>)}
        </select>
        {it.auto && <span className="mute">found in the scans</span>}
        <span style={{ flex: 1 }} />
        {onClose && <button onClick={onClose}>Close</button>}
      </div>
      <div className="row" style={{ marginTop: 6, alignItems: 'flex-end' }}>
        <NumberField label="Width" value={it.width} onCommit={(v) => up({ width: Math.max(0.1, v) })} />
        <NumberField label="Height" value={it.height} onCommit={(v) => up({ height: Math.max(0.1, v) })} />
        {it.kind !== 'railing' && <NumberField label={it.kind === 'window' || it.kind === 'mirror' ? 'Sill' : 'From floor'} value={it.sill} onCommit={(v) => up({ sill: Math.max(0, v) })} />}
        {!it.locked && <NumberField label="From wall start" value={it.d - it.width / 2} onCommit={(v) => up({ d: v + it.width / 2 })} />}
      </div>
      <div className="row" style={{ marginTop: 6 }}>
        <button onClick={() => setItemSize(it.kind, { width: it.width, height: it.height, sill: it.sill })} title="New ones of this kind get this size">
          {saved && Math.abs(saved.width - it.width) + Math.abs(saved.height - it.height) + Math.abs(saved.sill - it.sill) < 1e-6 ? 'Default size ✓' : 'Use as default size'}
        </button>
        <button onClick={onDelete}>Delete</button>
      </div>
      <ItemOptions it={it} up={up} />
      <Tip>{it.locked ? 'Locked: it stays where it is on its wall (unlock it with the padlock to move it). ' : hint ? hint + ' ' : ''}The wall is {fmtLen(L, units)} long. A window can sit above a door: raise its sill.</Tip>
    </div>
  );
}

export function ItemOptions({ it, up }: { it: WallItem; up: (patch: Partial<WallItem>) => void }) {
  const opts = <ItemShapeOptions it={it} up={up} />;
  if (it.kind === 'opening' || it.kind === 'mirror') return opts;
  return (
    <>
      {opts}
      {it.kind === 'door' && <DoorOptions it={it} up={up} />}
      {(it.kind === 'sliding' || it.kind === 'barn') && <SlideOptions it={it} up={up} />}
      <div className="row" style={{ marginTop: 6 }}>
        <label className="num">
          {it.kind === 'window' ? 'Frame colour' : it.kind === 'railing' ? 'Railing colour' : 'Door colour'}
          <input type="color" value={it.color ?? itemColour(it)} onChange={(e) => up({ color: e.target.value })} />
        </label>
        {it.color && <button className="link" onClick={() => up({ color: undefined })}>Reset colour</button>}
      </div>
    </>
  );
}

/** A door's leaf: what it's made of and how far it stands open. */
export function DoorOptions({ it, up }: { it: WallItem; up: (patch: Partial<WallItem>) => void }) {
  const swing = it.swing ?? DOOR_SWING;
  return (
    <>
      <div className="seg seg4" role="group" aria-label="Door made of" style={{ marginTop: 6 }}>
        {(Object.keys(DOOR_MAKES) as DoorMake[]).map((m) => (
          <button key={m} className={(it.make ?? 'painted') === m ? 'active' : ''} onClick={() => up({ make: m === 'painted' ? undefined : m })}>{DOOR_MAKES[m]}</button>
        ))}
      </div>
      {it.make === 'glass' && (
        <div className="row" style={{ marginTop: 6 }}>
          <NumberField label="Frame" value={stileOf(it)} onCommit={(v) => up({ stile: Math.max(STILE_MIN, Math.min(STILE_MAX, v)) })} />
          <span className="note" style={{ margin: 0 }}>round the glass; 10 cm or more puts the handle in the wood</span>
        </div>
      )}
      <div className="seglabel">Handle</div>
      <div className="seg seg4" role="group" aria-label="Door handle">
        {(Object.keys(DOOR_HARDWARE) as DoorHardware[]).map((h) => (
          <button key={h} className={(it.hardware ?? 'bar') === h ? 'active' : ''} onClick={() => up({ hardware: h === 'bar' ? undefined : h })}>{DOOR_HARDWARE[h]}</button>
        ))}
      </div>
      {it.hardware && it.hardware !== 'bar' && (
        <div className="seg seg3" role="group" aria-label="Handle finish" style={{ marginTop: 6 }}>
          {(Object.keys(HARDWARE_FINISHES) as HardwareFinish[]).map((f) => (
            <button key={f} className={(it.hardwareFinish ?? 'steel') === f ? 'active' : ''} onClick={() => up({ hardwareFinish: f === 'steel' ? undefined : f })}>{HARDWARE_FINISHES[f][0]}</button>
          ))}
        </div>
      )}
      <div className="row" style={{ marginTop: 6 }}>
        <label htmlFor={`swing-${it.id}`}>Open</label>
        <input id={`swing-${it.id}`} type="range" min={0} max={110} step={1} value={swing} onChange={(e) => up({ swing: +e.target.value })} />
        <input type="number" className="deg" aria-label="Door open, degrees" min={0} max={110} value={Math.round(swing)} onChange={(e) => up({ swing: Math.max(0, Math.min(110, +e.target.value)) })} />
      </div>
      <div className="row">
        <button onClick={() => up({ swing: 0 })}>Shut</button>
        <button onClick={() => up({ swing: 90 })}>Wide open</button>
      </div>
    </>
  );
}

function ItemShapeOptions({ it, up }: { it: WallItem; up: (patch: Partial<WallItem>) => void }) {
  if (it.kind === 'door' || it.kind === 'barn' || it.kind === 'sliding') {
    return (
      <div className="row" style={{ marginTop: 6 }}>
        <button onClick={() => up({ hingeEnd: !it.hingeEnd })}>{it.kind === 'door' ? 'Hinge other side' : it.kind === 'barn' ? 'Slide other way' : 'Swap moving panel'}</button>
        {it.kind !== 'sliding' && <button onClick={() => up({ outward: !it.outward })}>{it.kind === 'door' ? (it.outward ? 'Swing into this room' : 'Swing out of this room') : it.outward ? 'Hang on this side' : 'Hang on the other side'}</button>}
      </div>
    );
  }
  if (it.kind === 'window') {
    const pc = paneCounts(it);
    // custom: any number of panes across and down (tall windows split into rows, say)
    const count = (key: 'cols' | 'rows', by: number) => up({ panes: 'custom', cols: pc.cols, rows: pc.rows, [key]: Math.max(1, Math.min(12, pc[key] + by)) });
    return (
      <>
        <div className="seg seg5" role="group" aria-label="Panes" style={{ marginTop: 6 }}>
          {(Object.keys(PANE_STYLES) as (keyof typeof PANE_STYLES)[]).map((p) => (
            <button key={p} className={(it.panes ?? 'single') === p ? 'active' : ''} onClick={() => up({ panes: p })}>{PANE_STYLES[p]}</button>
          ))}
        </div>
        <div className="row panecount" style={{ marginTop: 6 }}>
          <span>Panes across</span>
          <button aria-label="Fewer panes across" onClick={() => count('cols', -1)} disabled={pc.cols <= 1}>−</button><b>{pc.cols}</b>
          <button aria-label="More panes across" onClick={() => count('cols', 1)}>+</button>
          <span>down</span>
          <button aria-label="Fewer panes down" onClick={() => count('rows', -1)} disabled={pc.rows <= 1}>−</button><b>{pc.rows}</b>
          <button aria-label="More panes down" onClick={() => count('rows', 1)}>+</button>
        </div>
      </>
    );
  }
  if (it.kind === 'railing') {
    const gap = it.barGap ?? BAR_GAP;
    return (
      <>
        <div className="seg seg4" role="group" aria-label="Railing" style={{ marginTop: 6 }}>
          <button className={!it.rail || it.rail === 'glass' ? 'active' : ''} onClick={() => up({ rail: 'glass' })}>Glass</button>
          <button className={it.rail === 'frosted' ? 'active' : ''} onClick={() => up({ rail: 'frosted' })}>Frosted</button>
          <button className={it.rail === 'bars' ? 'active' : ''} onClick={() => up({ rail: 'bars' })}>Bars</button>
          <button className={it.rail === 'woodbars' ? 'active' : ''} onClick={() => up({ rail: 'woodbars' })}>Wood &amp; bars</button>
        </div>
        {it.rail === 'bars' || it.rail === 'woodbars' ? <BarGap gap={gap} onChange={(barGap) => up({ barGap })} /> : <Panes n={it.railPanes ?? Math.max(1, Math.ceil(it.width / 1.2))} onChange={(railPanes) => up({ railPanes })} />}
      </>
    );
  }
  return null;
}

/** A sliding or barn door: how far it's slid open. */
export function SlideOptions({ it, up }: { it: WallItem; up: (patch: Partial<WallItem>) => void }) {
  const open = Math.round(slideOf(it) * 100);
  return (
    <>
      <div className="row" style={{ marginTop: 6 }}>
        <label htmlFor={`slide-${it.id}`}>Open</label>
        <input id={`slide-${it.id}`} type="range" min={0} max={100} step={1} value={open} onChange={(e) => up({ slide: +e.target.value / 100 })} />
        <input type="number" className="deg" aria-label="Door open, per cent" min={0} max={100} value={open} onChange={(e) => up({ slide: Math.max(0, Math.min(100, +e.target.value)) / 100 })} />
      </div>
      <div className="row">
        <button onClick={() => up({ slide: 0 })}>Shut</button>
        <button onClick={() => up({ slide: 0.5 })}>Half open</button>
        <button onClick={() => up({ slide: 1 })}>All the way</button>
      </div>
      <Tip>{it.kind === 'sliding' ? 'The panel in the outer track slides over the other; Flip swaps which one moves.' : 'Flip slides it the other way; Other side hangs it on the other face of the wall.'}</Tip>
    </>
  );
}
