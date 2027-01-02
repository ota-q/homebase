import type { Floorplan } from '../lib/floorplan';
import { hasWinders, landingSteps, stepCount } from '../lib/stairs';
import { BAR_GAP, STAIR_FINISHES, STAIR_STYLES, type Stair, type StairFinish, type StairStyle } from '../lib/openings';
import { updateStair } from '../lib/planEdit';
import { stairRailColor } from '../lib/houseModel';
import { NumberField } from './NumberField';

/** A flight's size: width, length and how high it climbs (held while it's locked). */
export function StairSize({ plan, level, stair, onChange }: { plan: Floorplan; level: number; stair: Stair; onChange: (p: Floorplan) => void }) {
  const up = (patch: Partial<Stair>) => onChange(updateStair(plan, level, stair.id, patch));
  if (stair.locked) return <p className="note">Locked: it stays where it is, at its size. Unlock it (the padlock) to move, turn or resize it.</p>;
  return (
    <div className="row" style={{ marginTop: 6, alignItems: 'flex-end' }}>
      <NumberField label="Width" value={stair.width} onCommit={(v) => up({ width: Math.max(0.4, v) })} />
      <NumberField label="Length" value={stair.length} onCommit={(v) => up({ length: Math.max(0.5, v) })} />
      <NumberField label="Climbs" value={stair.rise} onCommit={(v) => up({ rise: Math.max(0.2, v) })} />
    </div>
  );
}

const RAILINGS = { glass: 'Glass', frosted: 'Frosted', bars: 'Bars', woodbars: 'Wood & bars', rail: 'Handrail', none: 'None' } as const;
const TURNS = { straight: 'Straight', left: 'Turn left', right: 'Turn right' } as const;
const CORNERS = { landing: 'Square landing', winders: 'Pie-slice steps' } as const;
const WALLS = { auto: 'Auto', left: 'Left', right: 'Right', none: 'Neither' } as const;

/** How a flight looks: style, finish, railing and which side is against a wall. */
export function StairOptions({ plan, level, stair, onChange }: { plan: Floorplan; level: number; stair: Stair; onChange: (p: Floorplan) => void }) {
  const up = (patch: Partial<Stair>) => onChange(updateStair(plan, level, stair.id, patch));
  const homeRail = plan.style?.rail, style = stair.style ?? 'solid', railing = stair.railing ?? (style === 'solid' ? 'rail' : 'glass');
  const seg = <K extends string>(label: string, opts: Record<K, string>, value: K, set: (k: K) => void) => (
    <>
      <div className="seglabel">{label}</div>
      <div className={`seg${Object.keys(opts).length > 2 ? ' seg' + Math.min(4, Object.keys(opts).length) : ''}`} role="group" aria-label={label}>
        {(Object.keys(opts) as K[]).map((k) => (
          <button key={k} className={k === value ? 'active' : ''} aria-pressed={k === value} onClick={() => set(k)}>{opts[k]}</button>
        ))}
      </div>
    </>
  );
  return (
    <div className="stairopts">
      {seg('Shape', TURNS, stair.turn ?? 'straight', (k) => up({ turn: k === 'straight' ? undefined : k }))}
      {stair.turn && seg('Corner', CORNERS, stair.winders ? 'winders' : 'landing', (k) => up({ winders: k === 'winders' ? true : undefined }))}
      {stair.turn && stair.winders && !hasWinders(stair) && <p className="note">Too few steps for winders: they need five or more.</p>}
      {stair.turn && (
        <div className="row">
          <label htmlFor="landing">Steps before the {hasWinders(stair) ? 'turn' : 'landing'}</label>
          <input id="landing" type="range" min={1} max={stepCount(stair.rise) - (hasWinders(stair) ? 4 : 2)} step={1} value={landingSteps(stair)} onChange={(e) => up({ landingAfter: +e.target.value })} />
          <output>{landingSteps(stair)}</output>
        </div>
      )}
      {seg('Style', STAIR_STYLES, style, (k: StairStyle) => up({ style: k }))}
      {seg('Finish', STAIR_FINISHES, stair.finish ?? 'wood', (k: StairFinish) => up({ finish: k }))}
      {seg('Railing', RAILINGS, railing, (k) => up({ railing: k }))}
      {(railing === 'bars' || railing === 'woodbars') && <BarGap gap={stair.barGap ?? BAR_GAP} onChange={(barGap) => up({ barGap })} />}
      {(railing === 'glass' || railing === 'frosted') && <Panes n={stair.panes ?? 1} onChange={(panes) => up({ panes })} />}
      {seg('Wall side (looking up)', WALLS, stair.wall ?? 'auto', (k) => up({ wall: k === 'auto' ? undefined : k }))}
      <div className="row" style={{ marginTop: 6 }}>
        <label className="num">Tread colour<input type="color" value={stair.color ?? '#a58c6f'} onChange={(e) => up({ color: e.target.value })} /></label>
        {stair.color && <button className="link" onClick={() => up({ color: undefined })}>Reset colour</button>}
      </div>
      {railing !== 'none' && (
        <div className="row" style={{ marginTop: 6 }}>
          <label className="num">Rail colour<input type="color" value={stairRailColor(stair, homeRail)} onChange={(e) => up({ railColor: e.target.value })} /></label>
          {stair.railColor && <button className="link" onClick={() => up({ railColor: undefined })}>Reset colour</button>}
        </div>
      )}
    </div>
  );
}

/** How many glass panes a railing has along it. */
export function Panes({ n, onChange }: { n: number; onChange: (n: number) => void }) {
  return (
    <div className="row" style={{ marginTop: 6 }}>
      <span>Glass panes</span>
      <div className="seg seg2" role="group" aria-label="Glass panes" style={{ flex: 'none' }}>
        <button aria-label="Fewer panes" disabled={n <= 1} onClick={() => onChange(Math.max(1, n - 1))}>−</button>
        <button aria-label="More panes" disabled={n >= 12} onClick={() => onChange(Math.min(12, n + 1))}>+</button>
      </div>
      <output>{n}</output>
    </div>
  );
}

/** Bar spacing for railings: from tight (5 cm) to wide (25 cm). */
export function BarGap({ gap, onChange }: { gap: number; onChange: (gap: number) => void }) {
  return (
    <div className="row" style={{ marginTop: 6 }}>
      <label htmlFor="bargap">Bar spacing</label>
      <input id="bargap" type="range" min={0.05} max={0.25} step={0.01} value={gap} onChange={(e) => onChange(+e.target.value)} />
      <output>{Math.round(gap * 100)} cm</output>
    </div>
  );
}
