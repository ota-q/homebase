import type { HomeStyle } from '../../lib/floorplan';
import { levelName } from '../../lib/planSvg';
import { setRoom } from '../../lib/planEdit';
import { usePlan } from '../../store/usePlan';
import { useTool } from '../../store/useTool';
import { useView } from '../../store/useView';

/** Paint colours to start from: whites, neutrals, then colour. */
export const PAINTS: [string, string][] = [
  ['Chalk white', '#f4f2ec'], ['Warm white', '#efe8da'], ['Greige', '#d9d2c5'], ['Mushroom', '#b9ad9b'],
  ['Pale grey', '#d7d9db'], ['Slate', '#7b838b'], ['Charcoal', '#3b3e43'], ['Ink', '#1f2329'],
  ['Sage', '#a9b59c'], ['Olive', '#727a52'], ['Mist blue', '#b7c7d1'], ['Navy', '#2f3e57'],
  ['Terracotta', '#c0785a'], ['Clay pink', '#d8b2a4'], ['Ochre', '#c89b45'], ['Oak', '#b48a5c'],
];

const PARTS: [keyof HomeStyle, string, string][] = [
  ['wall', 'Walls', '#e9e9ea'], ['ceiling', 'Ceilings', '#f3f3f4'], ['trim', 'Trim & skirting', '#f4f4f2'],
  ['frame', 'Window & door frames', '#d6d8dc'], ['door', 'Doors', '#b9b3aa'], ['rail', 'Railings & handrails', '#2c2f34'],
];

/** Paint & style: pick a colour, tap anything in the 3D view to paint it, or set the whole home's colours here. */
export function StylePanel() {
  const plan = usePlan((s) => s.plan), change = usePlan((s) => s.change);
  const paint = useTool((s) => s.paint), setTool = useTool((s) => s.set);
  const display = useView((s) => s.display), setView = useView((s) => s.set);
  if (!plan) return <section><h2>Paint & style</h2><p className="note">Paint goes on the floor plan's clean model. Make a plan first (Plan).</p></section>;
  const style = plan.style ?? {};
  const setStyle = (patch: Partial<HomeStyle>) => {
    const next = { ...style, ...patch };
    for (const k of Object.keys(next) as (keyof HomeStyle)[]) if (!next[k]) delete next[k];
    change({ ...plan, style: next });
  };
  return (
    <section>
      <h2>Paint & style</h2>
      <p className="note">Pick a colour, then tap a wall (paints that room), a door or window frame, the stairs, or a piece of furniture.</p>
      {display === 'scans' && <div className="btnrow"><button className="pill" onClick={() => setView({ display: 'plan' })}>Show Clean view</button></div>}
      <div className="swatches">
        {PAINTS.map(([name, c]) => (
          <button key={c} className={'sw' + (paint === c ? ' active' : '')} style={{ background: c }} title={name} aria-label={name} onClick={() => setTool({ paint: c })} />
        ))}
        <label className="sw custom" title="Any colour"><input type="color" aria-label="Any colour" value={paint} onChange={(e) => setTool({ paint: e.target.value })} /></label>
      </div>
      <p className="note">{PAINTS.find((p) => p[1] === paint)?.[0] ?? paint}</p>

      <div className="seglabel" style={{ marginTop: 12 }}>Whole home</div>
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

      <div className="seglabel" style={{ marginTop: 12 }}>Rooms</div>
      <ul className="list stylelist">
        {plan.levels.flatMap((l, li) => l.rooms.map((r, ri) => (
          <li key={`${li}:${ri}`}>
            <span>{r.name ?? (r.kind === 'balcony' ? 'Balcony' : `Room ${ri + 1}`)}{plan.levels.length > 1 && <small className="mute"> · {levelName(plan, li).split(' (')[0]}</small>}</span>
            <span className="dot" style={{ background: r.paint ?? style.wall ?? '#e9e9ea' }} />
            <button className="pill mini" disabled={r.paint === paint} onClick={() => change(setRoom(plan, li, ri, { paint }))}>Paint walls</button>
            {r.paint && <button className="link" onClick={() => change(setRoom(plan, li, ri, { paint: undefined }))}>Reset</button>}
          </li>
        )))}
      </ul>

      {(plan.furniture?.length ?? 0) > 0 && (
        <>
          <div className="seglabel" style={{ marginTop: 12 }}>Furniture</div>
          <ul className="list stylelist">
            {plan.furniture!.map((f) => (
              <li key={f.id}>
                <span>{f.name}</span>
                <input type="color" aria-label={`${f.name} colour`} value={f.color} onChange={(e) => change({ ...plan, furniture: plan.furniture!.map((x) => (x.id === f.id ? { ...x, color: e.target.value } : x)) })} />
                <button className="pill mini" onClick={() => change({ ...plan, furniture: plan.furniture!.map((x) => (x.id === f.id ? { ...x, color: paint } : x)) })}>Use paint</button>
              </li>
            ))}
          </ul>
        </>
      )}
      <p className="note">Floors are under Floors; light colours under Lighting.</p>
    </section>
  );
}
