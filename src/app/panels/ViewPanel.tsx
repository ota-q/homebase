import { levelName } from '../../lib/planSvg';
import { Tip, TipButton } from '../Tips';
import type { Side } from '../../lib/floorplan';
import { usePlan } from '../../store/usePlan';
import { VIEW_ONLY } from '../../lib/shareHouse';
import { SunControls } from '../LightingPanel';
import { useView, type Display, type ViewMode } from '../../store/useView';

const MODES: [ViewMode, string][] = [['plan', 'Plan'], ['elevation', 'Elevation'], ['3d', '3D']];
const VIEWS: [Display, string][] = [['scans', 'Scans'], ['plan', 'Clean'], ['both', 'Both']];
const SIDES: [Side, string][] = [['top', 'Top'], ['right', 'Right'], ['bottom', 'Bottom'], ['left', 'Left']];

/** View: the plan from above (where it's edited), an elevation from one side, or the 3D model. */
export function ViewPanel() {
  const { mode, display, trimScans, cutaway, walls, ceilings, ceilingOpacity, grid, roomTags, elevSide, elevRoom, set } = useView();
  const { plan, level, setLevel, setEditing } = usePlan();
  const pick = (m: ViewMode) => {
    if (m === 'plan' && !plan) return;
    setEditing(m === 'plan');
    set({ mode: m });
  };
  const rooms = plan?.levels[level]?.rooms ?? [];
  return (
    <section>
      <h2>View<TipButton /></h2>
      {!VIEW_ONLY && <>
      <div className="seg seg3" role="tablist" aria-label="View mode">
        {MODES.map(([m, label]) => (
          <button key={m} role="tab" className={mode === m ? 'active' : ''} aria-selected={mode === m} disabled={m !== '3d' && !plan} onClick={() => pick(m)}>{label}</button>
        ))}
      </div>
      {!plan && <p className="note">Plan and elevation need a floor plan: make one from your scans, or start a blank one, in Settings.</p>}
      </>}

      {mode === 'plan' && plan && (
        <>
          <Tip>The plan from above: walls and rooms only (furniture is placed in 3D). Drag a room's middle to move the room, corners and walls to reshape; Shift-click corners or walls to pick several.
            Double-tap a wall to add a corner. "Add tag" puts in doors, windows, mirrors, railings and stairs; a window put on a door
            goes above it.</Tip>
          <label className="check"><input type="checkbox" checked={grid} onChange={(e) => set({ grid: e.target.checked })} /> Grid (0.5 m, lined up with the walls)</label>
        </>
      )}

      {mode === 'elevation' && plan && (
        <>
          <div className="seglabel">Looking at</div>
          <select aria-label="Elevation of" value={elevRoom} onChange={(e) => set({ elevRoom: +e.target.value })}>
            <option value={-1}>Whole home, from outside</option>
            {rooms.map((r, i) => <option key={i} value={i}>{r.name ?? (r.kind === 'balcony' ? 'Balcony' : `Room ${i + 1}`)}, from inside</option>)}
          </select>
          {plan.levels.length > 1 && elevRoom >= 0 && (
            <div className="seg seg3" role="tablist" aria-label="Floor" style={{ marginTop: 8 }}>
              {plan.levels.map((_, i) => (
                <button key={i} role="tab" className={level === i ? 'active' : ''} aria-selected={level === i} onClick={() => { setLevel(i); set({ elevRoom: -1 }); }}>
                  {levelName(plan, i).split(' (')[0]}
                </button>
              ))}
            </div>
          )}
          <div className="seglabel">{elevRoom >= 0 ? 'Wall' : 'Side'} (as the plan shows it)</div>
          <div className="seg seg4" role="group" aria-label="Side">
            {SIDES.map(([k, label]) => <button key={k} className={elevSide === k ? 'active' : ''} aria-pressed={elevSide === k} onClick={() => set({ elevSide: k })}>{label}</button>)}
          </div>
          <Tip>Heights are true to scale. From inside a room, its furniture stands in front of the wall.</Tip>
        </>
      )}

      {mode === '3d' && (
        <>
          <Tip>Drag to look around; hold a piece of furniture a moment, then drag to move it (a quick drag on it turns the view). Two fingers (or right-drag) pan; pinch or scroll to zoom.</Tip>
          {!VIEW_ONLY && <>
          <div className="seglabel">Show</div>
          <div className="seg seg3" role="group" aria-label="Show in 3D">
            {VIEWS.map(([v, label]) => (
              <button key={v} className={display === v ? 'active' : ''} aria-pressed={display === v} disabled={!plan && v !== 'scans'} onClick={() => set({ display: v })}>{label}</button>
            ))}
          </div>
          {!plan && <Tip>Clean is the house rebuilt from the floor plan, without the scans.</Tip>}
          <label className="check"><input type="checkbox" checked={trimScans} onChange={(e) => set({ trimScans: e.target.checked })} /> Hide scan outside the plan</label>
          </>}
          <div className="row">
            <label htmlFor="cut">Cutaway</label>
            <input id="cut" type="range" min={0.5} max={8} step={0.05} value={cutaway} onChange={(e) => set({ cutaway: +e.target.value })} />
            <output>{cutaway.toFixed(1)} m</output>
          </div>
          <Tip>Hides everything above this height, so you can look into the rooms.</Tip>
          <div className="seglabel">Walls</div>
          <div className="seg seg3" role="group" aria-label="Walls">
            <button className={walls === 'solid' ? 'active' : ''} aria-pressed={walls === 'solid'} onClick={() => set({ walls: 'solid' })}>Solid</button>
            <button className={walls === 'near' ? 'active' : ''} aria-pressed={walls === 'near'} disabled={!plan} onClick={() => set({ walls: 'near' })}>Nearest</button>
            <button className={walls === 'see' ? 'active' : ''} aria-pressed={walls === 'see'} disabled={!plan} onClick={() => set({ walls: 'see' })}>See-through</button>
          </div>
          <div className="seglabel">Ceilings</div>
          <div className="seg" role="group" aria-label="Ceilings">
            <button className={ceilings === 'solid' ? 'active' : ''} aria-pressed={ceilings === 'solid'} onClick={() => set({ ceilings: 'solid' })}>Solid</button>
            <button className={ceilings === 'see' ? 'active' : ''} aria-pressed={ceilings === 'see'} disabled={!plan} onClick={() => set({ ceilings: 'see' })}>Translucent</button>
          </div>
          {ceilings === 'see' && (
            <div className="row">
              <label htmlFor="ceilop">Shows</label>
              <input id="ceilop" type="range" min={10} max={90} step={5} value={Math.round(ceilingOpacity * 100)} onChange={(e) => set({ ceilingOpacity: +e.target.value / 100 })} />
              <output>{Math.round(ceilingOpacity * 100)}%</output>
            </div>
          )}
          {walls === 'near' && <Tip>Only the wall nearest you is see-through (with the rest of that side of the house), so you look into the room past it. Turn the view and it follows.</Tip>}
          <label className="check"><input type="checkbox" checked={grid} disabled={!plan} onChange={(e) => set({ grid: e.target.checked })} /> Grid (0.5 m, lined up with the walls)</label>
          <label className="check"><input type="checkbox" checked={roomTags} disabled={!plan} onChange={(e) => set({ roomTags: e.target.checked })} /> Room name tags</label>
        </>
      )}
      {mode === '3d' && (
        <>
          {VIEW_ONLY
            // the shared house has only the time: on the same line as its heading
            ? <div className="timeofday"><div className="seglabel">Time of day</div><SunControls /></div>
            : <><div className="seglabel" style={{ marginTop: 12 }}>Sun and time</div><SunControls /></>}
        </>
      )}
    </section>
  );
}
