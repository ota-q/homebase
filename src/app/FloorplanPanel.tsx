import { useMemo } from 'react';
import { planSvg } from '../lib/planSvg';
import { usePlan } from '../store/usePlan';
import { useScans } from '../store/useScans';
import { useView, type Display } from '../store/useView';

const VIEWS: [Display, string][] = [['scans', 'Scans'], ['plan', 'Clean'], ['both', 'Both']];

export function FloorplanPanel() {
  const { plan, busy, error, make, clear } = usePlan();
  const scans = useScans((s) => s.scans);
  const { display, set } = useView();
  const visible = scans.filter((s) => s.visible).length;
  const svg = useMemo(() => (plan ? planSvg(plan, { title: 'Floor plan' }) : ''), [plan]);
  const area = plan?.rooms.reduce((t, r) => t + r.area, 0) ?? 0;

  const download = () => {
    const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
    const a = Object.assign(document.createElement('a'), { href: url, download: 'floor-plan.svg' });
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <section>
      <h2>Floor plan</h2>
      <small>
        Builds clean, straight walls from the shown scans, ignoring furniture and gaps. Stitch the scans first.
      </small>
      <div className="row" style={{ marginTop: 8 }}>
        <button className={plan ? '' : 'on'} disabled={busy || !visible} onClick={make}>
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
          <p className="mute">
            {plan.rooms.length} {plan.rooms.length === 1 ? 'room' : 'rooms'}, {area.toFixed(1)} m², ceiling {plan.height.toFixed(2)} m.
          </p>
          <div className="plan" role="img" aria-label="Floor plan with wall lengths" dangerouslySetInnerHTML={{ __html: svg }} />
          <div className="row" style={{ marginTop: 6 }}>
            <button onClick={download}>Download SVG</button>
          </div>
        </>
      )}
    </section>
  );
}
