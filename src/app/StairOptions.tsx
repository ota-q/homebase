import type { Floorplan } from '../lib/floorplan';
import { landingSteps, stepCount } from '../lib/stairs';
import { BAR_GAP, STAIR_FINISHES, STAIR_STYLES, type Stair, type StairFinish, type StairStyle } from '../lib/openings';
import { updateStair } from '../lib/planEdit';

const RAILINGS = { glass: 'Glass', bars: 'Bars', rail: 'Handrail', none: 'None' } as const;
const TURNS = { straight: 'Straight', left: 'Turn left', right: 'Turn right' } as const;
const WALLS = { auto: 'Auto', left: 'Left', right: 'Right', none: 'Neither' } as const;

/** How a flight looks: style, finish, railing and which side is against a wall. */
export function StairOptions({ plan, level, stair, onChange }: { plan: Floorplan; level: number; stair: Stair; onChange: (p: Floorplan) => void }) {
  const up = (patch: Partial<Stair>) => onChange(updateStair(plan, level, stair.id, patch));
  const style = stair.style ?? 'solid', railing = stair.railing ?? (style === 'solid' ? 'rail' : 'glass');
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
      {stair.turn && (
        <div className="row">
          <label htmlFor="landing">Steps before the landing</label>
          <input id="landing" type="range" min={1} max={stepCount(stair.rise) - 2} step={1} value={landingSteps(stair)} onChange={(e) => up({ landingAfter: +e.target.value })} />
          <output>{landingSteps(stair)}</output>
        </div>
      )}
      {seg('Style', STAIR_STYLES, style, (k: StairStyle) => up({ style: k }))}
      {seg('Finish', STAIR_FINISHES, stair.finish ?? 'wood', (k: StairFinish) => up({ finish: k }))}
      {seg('Railing', RAILINGS, railing, (k) => up({ railing: k }))}
      {railing === 'bars' && <BarGap gap={stair.barGap ?? BAR_GAP} onChange={(barGap) => up({ barGap })} />}
      {seg('Wall side (looking up)', WALLS, stair.wall ?? 'auto', (k) => up({ wall: k === 'auto' ? undefined : k }))}
      <div className="row" style={{ marginTop: 6 }}>
        <label className="num">Tread colour<input type="color" value={stair.color ?? '#a58c6f'} onChange={(e) => up({ color: e.target.value })} /></label>
        {stair.color && <button className="link" onClick={() => up({ color: undefined })}>Reset colour</button>}
      </div>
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
