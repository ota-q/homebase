import { useMemo } from 'react';
import { levelName, planSvg } from '../lib/planSvg';
import { usePlan } from '../store/usePlan';
import { useScans } from '../store/useScans';
import { useView, type Display } from '../store/useView';

const VIEWS: [Display, string][] = [['scans', 'Scans'], ['plan', 'Clean'], ['both', 'Both']];

export function FloorplanPanel() {
  const { plan, level, setLevel, busy, error, make, clear, setEditing } = usePlan();
  const scans = useScans((s) => s.scans);
  const { display, trimScans, set } = useView();
  const visible = scans.filter((s) => s.visible).length;
  const lvl = plan?.levels[level];
  const svg = useMemo(() => (plan ? planSvg(plan, level, { title: 'Floor plan' }) : ''), [plan, level]);
  const area = lvl?.rooms.reduce((t, r) => t + r.area, 0) ?? 0;

  const remake = () => {
    if (plan?.editedAt && !confirm('Remake the plan from the scans? Your changes to it will be lost.')) return;
    void make();
  };
  const download = () => {
    const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
    const name = plan && plan.levels.length > 1 ? `floor-plan-${levelName(plan, level).split(' (')[0].toLowerCase().replace(/\s+/g, '-')}.svg` : 'floor-plan.svg';
    const a = Object.assign(document.createElement('a'), { href: url, download: name });
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <section>
      <h2>Floor plan</h2>
      <small>
        Builds clean, straight walls from the shown scans, one plan per floor, ignoring furniture, mirrors and what's
        seen through windows. Stitch the scans first, then fix anything left in the editor.
      </small>
      <div className="row" style={{ marginTop: 8 }}>
        <button className={plan ? '' : 'on'} disabled={busy || !visible} onClick={remake}>
          {busy ? 'Working…' : plan ? 'Remake from shown scans' : 'Make floor plan'}
        </button>
        {plan && <button onClick={clear}>Remove</button>}
      </div>
      {error && <p className="warn">{error}</p>}
      {plan && (
        <>
          <label>Show in 3D</label>
          <div className="row seg" role="group" aria-label="Show in 3D">
            {VIEWS.map(([v, label]) => (
              <button key={v} className={display === v ? 'on' : ''} aria-pressed={display === v} onClick={() => set({ display: v })}>{label}</button>
            ))}
          </div>
          <label className="check">
            <input type="checkbox" checked={trimScans} onChange={(e) => set({ trimScans: e.target.checked })} /> Hide scan outside the plan
          </label>
          {plan.levels.length > 1 && (
            <div className="row seg" role="tablist" aria-label="Floor" style={{ marginTop: 8 }}>
              {plan.levels.map((_, i) => (
                <button key={i} role="tab" className={level === i ? 'on' : ''} aria-selected={level === i} onClick={() => setLevel(i)}>
                  {levelName(plan, i).split(' (')[0]}
                </button>
              ))}
            </div>
          )}
          {lvl && (
            <p className="mute">
              {levelName(plan, level)}: {lvl.rooms.length} {lvl.rooms.length === 1 ? 'room' : 'rooms'}, {area.toFixed(1)} m², walls {lvl.height.toFixed(2)} m
              {plan.editedAt ? ' · edited' : ''}.
            </p>
          )}
          {lvl?.rooms.length ? (
            <div className="plan" role="img" aria-label="Floor plan with wall lengths" dangerouslySetInnerHTML={{ __html: svg }} />
          ) : (
            <p className="mute">Nothing drawn on this floor yet: add rooms in the editor.</p>
          )}
          <div className="row" style={{ marginTop: 6 }}>
            <button className="on" onClick={() => setEditing(true)}>Edit plan</button>
            <button onClick={download} disabled={!lvl?.rooms.length}>Download SVG</button>
          </div>
        </>
      )}
    </section>
  );
}
