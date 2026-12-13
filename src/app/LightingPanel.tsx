import { formatHour } from '../lib/sun';
import { useView } from '../store/useView';

export function LightingPanel() {
  const v = useView();
  const lamp = v.lamps.find((l) => l.id === v.selectedLamp) ?? v.lamps[0];

  return (
    <section>
      <h2>Lighting</h2>
      <label htmlFor="time">Time of day: {formatHour(v.timeOfDay)}</label>
      <input id="time" type="range" min={0} max={24} step={0.25} value={v.timeOfDay} onChange={(e) => v.set({ timeOfDay: +e.target.value })} />
      <label htmlFor="dir">Sun direction</label>
      <input id="dir" type="range" min={0} max={360} value={v.sunAzimuth} onChange={(e) => v.set({ sunAzimuth: +e.target.value })} />

      <div className="row" style={{ marginTop: 8 }}>
        <button onClick={() => v.addLamp([0.6, 1.6, 0])}>+ Add lamp</button>
        <button disabled={!lamp} onClick={() => lamp && v.removeLamp(lamp.id)}>Remove</button>
        <select aria-label="Selected lamp" value={lamp?.id ?? ''} onChange={(e) => v.set({ selectedLamp: e.target.value })}>
          {v.lamps.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
        </select>
      </div>
      <small>Tap a surface to move the selected lamp there.</small>
      {lamp && (
        <>
          <label htmlFor="power">Brightness</label>
          <input id="power" type="range" min={0} max={20} step={0.5} value={lamp.intensity} onChange={(e) => v.updateLamp(lamp.id, { intensity: +e.target.value })} />
          <label htmlFor="kelvin">Warmth: {lamp.kelvin} K</label>
          <input id="kelvin" type="range" min={2200} max={6500} step={100} value={lamp.kelvin} onChange={(e) => v.updateLamp(lamp.id, { kelvin: +e.target.value })} />
        </>
      )}

      <label>Saved lighting looks</label>
      <div className="row">
        <button onClick={v.saveLook}>Save this look</button>
        {v.looks.map((l) => <button key={l.id} onClick={() => v.applyLook(l.id)}>{l.name}</button>)}
        {v.looks.length > 0 && <button onClick={() => v.deleteLook(v.looks.at(-1)!.id)}>Delete last</button>}
      </div>
    </section>
  );
}
