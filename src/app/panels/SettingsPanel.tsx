import { NumberField } from '../NumberField';
import { UNITS, type Units } from '../../lib/units';
import { useDev } from '../../store/useDev';
import { levelName, planSvg } from '../../lib/planSvg';
import { ITEM_DEFAULTS, WALL_KINDS } from '../../lib/openings';
import { usePlan } from '../../store/usePlan';
import { useScans } from '../../store/useScans';
import { useView } from '../../store/useView';
import { condoWindows, type Side } from '../../lib/floorplan';
import { PresetsPanel } from './PresetsPanel';

/** Settings: the kind of home, where the plan comes from, sizes new tags start at, and saved houses. */
export function SettingsPanel() {
  return (
    <>
      <section>
        <h2>Settings</h2>
        <UnitsPick />
        <AutoHide />
        <HomeType />
        <PlanSource />
      </section>
      <TagSizes />
      <PresetsPanel />
      <DevToggle />
    </>
  );
}

/** Make the plan from the scans, start a blank one, download or remove it. */
function PlanSource() {
  const { plan, level, busy, error, make, clear, startBlank } = usePlan();
  const scans = useScans((s) => s.scans);
  const visible = scans.filter((s) => s.visible).length;
  const lvl = plan?.levels[level];
  const remake = () => {
    if (plan?.editedAt && !confirm('Remake the plan from the scans? Your changes to the walls and tags will be lost (furniture stays).')) return;
    void make();
  };
  const blank = () => {
    if (plan && !confirm('Start a new, empty plan? The current one will be replaced (save it as a preset first to keep it).')) return;
    void startBlank();
  };
  const download = () => {
    if (!plan) return;
    const svg = planSvg(plan, level, { title: 'Floor plan' });
    const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
    const name = plan.levels.length > 1 ? `floor-plan-${levelName(plan, level).split(' (')[0].toLowerCase().replace(/\s+/g, '-')}.svg` : 'floor-plan.svg';
    const a = Object.assign(document.createElement('a'), { href: url, download: name });
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  return (
    <>
      <div className="seglabel" style={{ marginTop: 12 }}>Floor plan</div>
      <p className="note">
        Clean, straight walls from the shown scans, one plan per floor, with doors, windows, mirrors, railings, stairs and balconies
        where they can be found. Or draw the house yourself from a blank plan. Edit it in View → Plan.
      </p>
      <div className="btnrow">
        <button className={'pill' + (plan ? '' : ' on')} disabled={busy || !visible} onClick={remake}>
          {busy ? 'Working…' : plan ? 'Remake from scans' : 'Make from scans'}
        </button>
        <button className="pill" onClick={blank}>Start blank</button>
        {plan && <button className="pill" onClick={download} disabled={!lvl?.rooms.length}>Download SVG</button>}
        {plan && <button className="pill" onClick={() => confirm('Remove the floor plan?') && void clear()}>Remove plan</button>}
      </div>
      {error && <p className="note warn">{error}</p>}
    </>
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
            Windows only on the outside walls; the others are shared with neighbours or the hall. Which sides of the plan (as the plan
            view shows it) face outside? Leave all off to find them from the scans.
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

/** The sizes new doors, windows… start at. */
function TagSizes() {
  const { itemSizes, setItemSize } = useView();
  return (
    <section>
      <div className="seglabel">New doors and windows start at</div>
      <table className="sizes">
        <thead><tr><th /><th>Width</th><th>Height</th><th>Sill</th><th /></tr></thead>
        <tbody>
          {WALL_KINDS.filter((k) => k !== 'railing').map((k) => {
            const cur = itemSizes[k] ?? ITEM_DEFAULTS[k];
            const put = (patch: Partial<typeof cur>) => {
              const next = { width: cur.width, height: cur.height, sill: cur.sill, ...patch };
              if (Object.values(next).every((v) => Number.isFinite(v) && v >= 0)) setItemSize(k, next);
            };
            return (
              <tr key={k}>
                <td>{ITEM_DEFAULTS[k].label}</td>
                {(['width', 'height', 'sill'] as const).map((f) => (
                  <td key={f}>
                    <NumberField className="bare" label={`${ITEM_DEFAULTS[k].label} ${f}`} value={cur[f]} min={0} onCommit={(v) => put({ [f]: v })} />
                  </td>
                ))}
                <td>{itemSizes[k] && <button className="link" onClick={() => setItemSize(k, undefined)} aria-label={`Reset ${ITEM_DEFAULTS[k].label}`}>reset</button>}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </section>
  );
}

/** Dev mode (only while the address has ?dev): tag spots in the app with notes for the next round of changes. */
function DevToggle() {
  const on = useDev((s) => s.on), set = useDev((s) => s.set);
  if (!on) return null;
  const off = () => {
    const u = new URL(location.href);
    u.searchParams.delete('dev');
    history.replaceState(null, '', u.toString());
    set({ on: false, picking: false, list: false });
  };
  return (
    <section>
      <h2>Developer</h2>
      <p className="note">Dev mode is on because the address has <code>?dev</code>. Without it, the app opens as usual. Your notes are kept either way.</p>
      <button className="pill" onClick={off}>Turn off dev mode</button>
    </section>
  );
}

/** The units lengths are shown and typed in, everywhere. */
function UnitsPick() {
  const units = useView((s) => s.units), set = useView((s) => s.set);
  return (
    <>
      <div className="seglabel">Units</div>
      <div className="seg seg4" role="group" aria-label="Units">
        {(Object.keys(UNITS) as Units[]).map((u) => (
          <button key={u} className={units === u ? 'active' : ''} aria-pressed={units === u} onClick={() => set({ units: u })}>{u === 'ftin' ? 'ft in' : u}</button>
        ))}
      </div>
      <p className="note">Any length field takes ↑ ↓ (Shift for ten steps), or drag its name sideways. You can also type a unit, like 90cm or 6'2".</p>
    </>
  );
}

/** The panel fading and tucking away in 3D while the mouse is elsewhere. */
function AutoHide() {
  const on = useView((s) => s.autoHide), set = useView((s) => s.set);
  return (
    <label className="check" title="In 3D, with a mouse">
      <input type="checkbox" checked={on} onChange={(e) => set({ autoHide: e.target.checked })} /> Auto-hide the panel: it fades 3 s after the mouse leaves the sidebar and tucks away after 7 s. Point at the bar of tabs to bring it back.
    </label>
  );
}
