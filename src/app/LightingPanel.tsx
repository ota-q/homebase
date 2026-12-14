import { formatHour } from '../lib/sun';
import { useView } from '../store/useView';
import { SiteControls } from './SiteControls';

export function LightingPanel() {
  const v = useView();
  const lamp = v.lamps.find((l) => l.id === v.selectedLamp) ?? v.lamps[0];

  return (
    <section>
      <h2>Lighting</h2>
      <p className="note">Tap any surface to move the selected lamp there. Time is clock time at the home.</p>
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

      <div className="seglabel">Lamps</div>
      <div className="pillrow">
        <button className="pill mini" onClick={() => v.addLamp([0.6, 1.6, 0])}>+ Add lamp</button>
        <button className="pill mini" disabled={!lamp} onClick={() => lamp && v.removeLamp(lamp.id)}>Remove</button>
        <select aria-label="Selected lamp" value={lamp?.id ?? ''} onChange={(e) => v.set({ selectedLamp: e.target.value })}>
          {v.lamps.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
        </select>
      </div>
      {lamp && (
        <>
          <div className="row" style={{ marginTop: 8 }}>
            <label htmlFor="power">Brightness</label>
            <input id="power" type="range" min={0} max={20} step={0.5} value={lamp.intensity} onChange={(e) => v.updateLamp(lamp.id, { intensity: +e.target.value })} />
            <output>{lamp.intensity}</output>
          </div>
          <div className="row">
            <label htmlFor="kelvin">Warmth</label>
            <input id="kelvin" type="range" min={2200} max={6500} step={100} value={lamp.kelvin} onChange={(e) => v.updateLamp(lamp.id, { kelvin: +e.target.value })} />
            <output>{lamp.kelvin} K</output>
          </div>
        </>
      )}

      <div className="seglabel" style={{ marginTop: 10 }}>Saved looks</div>
      <div className="btnrow">
        <button className="pill mini" onClick={v.saveLook}>Save this look</button>
        {v.looks.map((l) => <button className="pill mini" key={l.id} onClick={() => v.applyLook(l.id)}>{l.name}</button>)}
        {v.looks.length > 0 && <button className="pill mini" onClick={() => v.deleteLook(v.looks.at(-1)!.id)}>Delete last</button>}
      </div>
    </section>
  );
}
