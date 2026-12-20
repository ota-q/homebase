import { formatHour } from '../lib/sun';
import { useView } from '../store/useView';
import { SiteControls } from './SiteControls';
import type { Lamp, LampFixture } from '../db/schema';
import { FIXTURES, LIGHT_COLORS, lampTurn, placeLamp, turnLamp } from '../lib/lamps';
import { levelAt } from '../lib/planEdit';
import { usePlan } from '../store/usePlan';
import { LampThumb } from './LampThumb';
import { useTool } from '../store/useTool';
import { byName } from '../lib/catalogSearch';

/** Lamp kinds A–Z by name. */
const FIXTURE_KINDS = (Object.keys(FIXTURES) as LampFixture[]).sort((a, b) => byName(FIXTURES[a].label, FIXTURES[b].label));

/** The selected lamp: its kind, brightness and colour. */
export function LampControls({ lamp }: { lamp: Lamp }) {
  const v = useView(), plan = usePlan((s) => s.plan);
  const up = (patch: Partial<Lamp>) => v.updateLamp(lamp.id, patch);
  const fixture = lamp.fixture ?? 'bulb';
  // changing the kind re-seats it: on the floor under it, or the ceiling over it
  const setFixture = (f: LampFixture) => {
    const floorY = plan ? plan.levels[levelAt(plan, lamp.position[1] - 0.4)]?.y ?? 0 : 0;
    const base: [number, number, number] = f === 'table' ? [lamp.position[0], floorY + 0.75, lamp.position[2]] : [lamp.position[0], floorY, lamp.position[2]];
    up({ fixture: f, ...placeLamp(f, plan, base, [0, 1, 0]), name: lamp.name.startsWith('Lamp ') || Object.values(FIXTURES).some((x) => lamp.name.startsWith(x.label)) ? `${FIXTURES[f].label} ${v.lamps.indexOf(lamp) + 1}` : lamp.name });
  };
  return (
    <>
      <div className="seglabel" style={{ marginTop: 10 }}>Kind</div>
      <div className="fixtures" role="group" aria-label="Lamp kind">
        {FIXTURE_KINDS.map((f) => (
          <button key={f} className={fixture === f ? 'active' : ''} aria-pressed={fixture === f} title={FIXTURES[f].hint} onClick={() => setFixture(f)}>{FIXTURES[f].label}</button>
        ))}
      </div>
      <p className="note">{FIXTURES[fixture].hint}.</p>
      <div className="row" style={{ marginTop: 8 }}>
        <label htmlFor="power">Brightness</label>
        <input id="power" type="range" min={0} max={20} step={0.5} value={lamp.intensity} onChange={(e) => up({ intensity: +e.target.value })} />
        <output>{lamp.intensity}</output>
      </div>
      <div className="row">
        <label htmlFor={'lsize' + lamp.id}>Size</label>
        <input id={'lsize' + lamp.id} type="range" min={0.4} max={2.5} step={0.05} value={lamp.scale ?? 1} onChange={(e) => up({ scale: +e.target.value === 1 ? undefined : +e.target.value })} />
        <output>{Math.round((lamp.scale ?? 1) * 100)}%</output>
      </div>
      <div className="row">
        <label htmlFor={'lturn' + lamp.id}>Turn</label>
        <input id={'lturn' + lamp.id} type="range" min={0} max={359} step={1} value={lampTurn(lamp, plan?.angle ?? 0)} onChange={(e) => up(turnLamp(lamp, +e.target.value, plan?.angle ?? 0))} />
        <output>{lampTurn(lamp, plan?.angle ?? 0)}°</output>
      </div>
      {(fixture === 'strip' || fixture === 'track') && (
        <div className="row">
          <label htmlFor={'slen' + lamp.id}>Length</label>
          <input id={'slen' + lamp.id} type="range" min={0.3} max={5} step={0.1} value={lamp.length ?? 1.5} onChange={(e) => up({ length: +e.target.value })} />
          <output>{(lamp.length ?? 1.5).toFixed(1)} m</output>
        </div>
      )}
      {fixture === 'track' && (
        <div className="row">
          <label htmlFor={'heads' + lamp.id}>Spots</label>
          <input id={'heads' + lamp.id} type="range" min={1} max={8} step={1} value={lamp.heads ?? Math.max(2, Math.round((lamp.length ?? 1.5) / 0.45))} onChange={(e) => up({ heads: +e.target.value })} />
          <output>{lamp.heads ?? Math.max(2, Math.round((lamp.length ?? 1.5) / 0.45))}</output>
        </div>
      )}
      <div className="seg seg2" role="group" aria-label="Light colour" style={{ marginTop: 6 }}>
        <button className={!lamp.color ? 'active' : ''} onClick={() => up({ color: undefined })}>White</button>
        <button className={lamp.color ? 'active' : ''} onClick={() => up({ color: lamp.color ?? LIGHT_COLORS[1][1] })}>Colour</button>
      </div>
      {lamp.color ? (
        <div className="swatches" style={{ marginTop: 8 }}>
          {LIGHT_COLORS.map(([name, c]) => (
            <button key={c} className={'sw' + (lamp.color === c ? ' active' : '')} style={{ background: c }} title={name} aria-label={name} onClick={() => up({ color: c })} />
          ))}
          <label className="sw custom" title="Any colour"><input type="color" aria-label="Any colour" value={lamp.color} onChange={(e) => up({ color: e.target.value })} /></label>
        </div>
      ) : (
        <div className="row">
          <label htmlFor="kelvin">Warmth</label>
          <input id="kelvin" type="range" min={2200} max={6500} step={100} value={lamp.kelvin} onChange={(e) => up({ kelvin: +e.target.value })} />
          <output>{lamp.kelvin} K</output>
        </div>
      )}
      <label className="check"><input type="checkbox" checked={lamp.castShadow} onChange={(e) => up({ castShadow: e.target.checked })} /> Casts shadows (slower)</label>
    </>
  );
}

export function LightingPanel() {
  const v = useView();
  const lamp = v.lamps.find((l) => l.id === v.selectedLamp) ?? v.lamps[0];
  const placing = useTool((s) => s.lampPlacing);
  // like the furniture catalogue: pick a kind, then tap where it goes
  const addKind = (f: LampFixture) => {
    v.addLamp([0.6, 1.6, 0]);
    const s = useView.getState(), id = s.selectedLamp!;
    s.updateLamp(id, { fixture: f, name: `${FIXTURES[f].label} ${s.lamps.length}` });
    useTool.getState().set({ lampPlacing: true });
  };

  return (
    <section>
      <h2>Lighting</h2>
      <p className="note">Pick a lamp below, then tap where it goes. Tap a lamp in the view to pick it: arrow keys slide it, its card has the rest. Time is clock time at the home.</p>
      <div className="row">
        <label htmlFor="time">Time</label>
        <input id="time" type="range" min={0} max={24} step={0.25} value={v.timeOfDay} onChange={(e) => v.set({ timeOfDay: +e.target.value })} />
        <output>{formatHour(v.timeOfDay)}</output>
      </div>
      {!v.site && (
        <div className="row">
          <label htmlFor="dir">Sun from</label>
          <input id="dir" type="range" min={0} max={360} value={v.sunAzimuth} onChange={(e) => v.set({ sunAzimuth: +e.target.value })} />
          <output>{v.sunAzimuth}°</output>
        </div>
      )}
      <SiteControls />

      <div className="seglabel">Add a lamp</div>
      <div className="catalog lamps" role="listbox" aria-label="Lamps to place">
        {FIXTURE_KINDS.map((f) => {
          const on = placing && lamp?.fixture === f && lamp?.id === v.selectedLamp;
          return (
            <button key={f} className={'tile' + (on ? ' active' : '')} role="option" aria-selected={on} title={FIXTURES[f].hint} onClick={() => addKind(f)}>
              <LampThumb kind={f} />
              {FIXTURES[f].label}
            </button>
          );
        })}
      </div>
      {placing && <p className="note">{FIXTURES[lamp?.fixture ?? 'bulb'].hint} to put it there.</p>}
      <div className="seglabel">Lamps</div>
      <div className="pillrow">
        <button className="pill mini" disabled={!lamp} onClick={() => lamp && v.removeLamp(lamp.id)}>Remove</button>
        <select aria-label="Selected lamp" value={lamp?.id ?? ''} onChange={(e) => v.set({ selectedLamp: e.target.value })}>
          {[...v.lamps].sort((a, b) => byName(a.name, b.name)).map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
        </select>
      </div>
      {lamp && <LampControls lamp={lamp} />}

      <div className="seglabel" style={{ marginTop: 10 }}>Saved looks</div>
      <div className="btnrow">
        <button className="pill mini" onClick={v.saveLook}>Save this look</button>
        {v.looks.map((l) => <button className="pill mini" key={l.id} onClick={() => v.applyLook(l.id)}>{l.name}</button>)}
        {v.looks.length > 0 && <button className="pill mini" onClick={() => v.deleteLook(v.looks.at(-1)!.id)}>Delete last</button>}
      </div>
    </section>
  );
}
