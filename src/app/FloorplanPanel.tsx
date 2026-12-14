import { useMemo } from 'react';
import { levelName, planSvg } from '../lib/planSvg';
import { usePlan } from '../store/usePlan';
import { useScans } from '../store/useScans';
import { useView } from '../store/useView';
import { condoWindows, type Side } from '../lib/floorplan';

export function FloorplanPanel() {
  const { plan, level, setLevel, busy, error, make, clear, setEditing, startBlank } = usePlan();
  const scans = useScans((s) => s.scans);
  const visible = scans.filter((s) => s.visible).length;
  const lvl = plan?.levels[level];
  const svg = useMemo(() => (plan ? planSvg(plan, level, { title: 'Floor plan' }) : ''), [plan, level]);
  const area = lvl?.rooms.reduce((t, r) => t + r.area, 0) ?? 0;

  const remake = () => {
    if (plan?.editedAt && !confirm('Remake the plan from the scans? Your changes to the walls and tags will be lost (furniture stays).')) return;
    void make();
  };
  const blank = () => {
    if (plan && !confirm('Start a new, empty plan? The current one will be replaced (save it as a preset first to keep it).')) return;
    void startBlank();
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
      <h2>Plan</h2>
      <p className="note">
        Clean, straight walls from the shown scans, one plan per floor, with doors, windows, mirrors, railings, stairs and balconies
        where they can be found. Mirrors and what's seen through windows are left out. Or draw the house yourself from a blank plan.
      </p>
      <HomeType />
      <div className="btnrow">
        <button className={'pill' + (plan ? '' : ' on')} disabled={busy || !visible} onClick={remake}>
          {busy ? 'Working…' : plan ? 'Remake from scans' : 'Make from scans'}
        </button>
        <button className="pill" onClick={blank}>Start blank</button>
      </div>
      {error && <p className="note warn">{error}</p>}
      {plan && (
        <>
          {plan.levels.length > 1 && (
            <div className="seg seg3" role="tablist" aria-label="Floor" style={{ marginTop: 12 }}>
              {plan.levels.map((_, i) => (
                <button key={i} role="tab" className={level === i ? 'active' : ''} aria-selected={level === i} onClick={() => setLevel(i)}>
                  {levelName(plan, i).split(' (')[0]}
                </button>
              ))}
            </div>
          )}
          {lvl && (
            <p className="note">
              {levelName(plan, level)}: {lvl.rooms.length} {lvl.rooms.length === 1 ? 'room' : 'rooms'}, {area.toFixed(1)} m², walls {lvl.height.toFixed(2)} m
              {plan.editedAt ? ' · edited' : ''}.
            </p>
          )}
          {lvl?.rooms.length ? (
            <div className="plan" role="img" aria-label="Floor plan with wall lengths" dangerouslySetInnerHTML={{ __html: svg }} />
          ) : (
            <p className="note">Nothing drawn on this floor yet: add rooms in the editor.</p>
          )}
          <div className="btnrow" style={{ marginTop: 8 }}>
            <button className="pill on" onClick={() => setEditing(true)}>Edit plan</button>
            <button className="pill" onClick={download} disabled={!lvl?.rooms.length}>Download SVG</button>
            <button className="pill" onClick={() => confirm('Remove the floor plan?') && void clear()}>Remove</button>
          </div>
        </>
      )}
    </section>
  );
}

const SIDES: [Side, string][] = [['top', 'Top'], ['right', 'Right'], ['bottom', 'Bottom'], ['left', 'Left']];

/** House or condo: a condo has windows only on its outside walls; the others are shared. */
function HomeType() {
  const home = useView((s) => s.home), set = useView((s) => s.set);
  const plan = usePlan((s) => s.plan), change = usePlan((s) => s.change);
  const outside = home.outside ?? [];
  const toggle = (k: Side) => {
    const next = outside.includes(k) ? outside.filter((x) => x !== k) : [...outside, k];
    set({ home: { ...home, outside: next.length ? next : undefined } });
  };
  return (
    <>
      <div className="seglabel">Home</div>
      <div className="seg" role="group" aria-label="Home type">
        <button className={home.type === 'house' ? 'active' : ''} aria-pressed={home.type === 'house'} onClick={() => set({ home: { type: 'house' } })}>House</button>
        <button className={home.type === 'condo' ? 'active' : ''} aria-pressed={home.type === 'condo'} onClick={() => set({ home: { ...home, type: 'condo' } })}>Condo / apartment</button>
      </div>
      {home.type === 'condo' && (
        <>
          <p className="note">
            Windows only on the outside walls; the others are shared with neighbours or the hall. Which sides of the plan (as the editor
            shows it) face outside? Leave all off to find them from the scans.
          </p>
          <div className="seg seg4" role="group" aria-label="Outside walls">
            {SIDES.map(([k, label]) => (
              <button key={k} className={outside.includes(k) ? 'active' : ''} aria-pressed={outside.includes(k)} onClick={() => toggle(k)}>{label}</button>
            ))}
          </div>
          {plan && (
            <div className="btnrow">
              <button className="pill mini" onClick={() => change(condoWindows(plan, home.outside))}>Remove windows on shared walls now</button>
            </div>
          )}
        </>
      )}
    </>
  );
}
