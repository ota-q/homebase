import { usePlan } from '../../store/usePlan';
import { useView, type Display } from '../../store/useView';

const VIEWS: [Display, string][] = [['scans', 'Scans'], ['plan', 'Clean'], ['both', 'Both']];

/** Move tool: drag to turn the view, two fingers or right-drag to pan, pinch or wheel to zoom. */
export function ViewPanel() {
  const { display, trimScans, cutaway, walls, grid, set } = useView();
  const plan = usePlan((s) => s.plan);
  return (
    <section>
      <h2>Move</h2>
      <p className="note">Drag to look around. Two fingers (or right-drag) pan; pinch or scroll to zoom. The other tools keep one-finger drags for their own job.</p>
      <div className="seglabel">Show</div>
      <div className="seg seg3" role="group" aria-label="Show in 3D">
        {VIEWS.map(([v, label]) => (
          <button key={v} className={display === v ? 'active' : ''} aria-pressed={display === v} disabled={!plan && v !== 'scans'} onClick={() => set({ display: v })}>{label}</button>
        ))}
      </div>
      {!plan && <p className="note">Clean is the house rebuilt from the floor plan, without the scans. Make a plan first.</p>}
      <label className="check"><input type="checkbox" checked={trimScans} onChange={(e) => set({ trimScans: e.target.checked })} /> Hide scan outside the plan</label>
      <div className="row">
        <label htmlFor="cut">Cutaway</label>
        <input id="cut" type="range" min={0.5} max={8} step={0.05} value={cutaway} onChange={(e) => set({ cutaway: +e.target.value })} />
        <output>{cutaway.toFixed(1)} m</output>
      </div>
      <p className="note">Hides everything above this height, so you can look into the rooms.</p>
      <div className="seglabel">Walls</div>
      <div className="seg seg2" role="group" aria-label="Walls">
        <button className={walls === 'solid' ? 'active' : ''} aria-pressed={walls === 'solid'} onClick={() => set({ walls: 'solid' })}>Solid</button>
        <button className={walls === 'see' ? 'active' : ''} aria-pressed={walls === 'see'} disabled={!plan} onClick={() => set({ walls: 'see' })}>See-through</button>
      </div>
      <label className="check"><input type="checkbox" checked={grid} disabled={!plan} onChange={(e) => set({ grid: e.target.checked })} /> Grid (0.5 m, lined up with the walls)</label>
    </section>
  );
}
