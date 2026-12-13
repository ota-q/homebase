import { useEffect, useState } from 'react';
import { usePlan } from '../../store/usePlan';
import { usePresets } from '../../store/usePresets';

/** Whole houses saved to start from: plan, tags, stairs, furniture and lighting. */
export function PresetsPanel() {
  const { presets, load, save, overwrite, apply, remove, exportFile, importFile, rename } = usePresets();
  const plan = usePlan((s) => s.plan);
  const [name, setName] = useState('');
  const [msg, setMsg] = useState('');
  useEffect(() => { void load(); }, [load]);
  const run = async (f: () => Promise<unknown>, ok: string) => {
    try { await f(); setMsg(ok); } catch (e) { setMsg(e instanceof Error ? e.message : String(e)); }
  };

  return (
    <section>
      <h2>Presets</h2>
      <p className="note">Save the whole house (plan, tags, stairs, furniture and lighting) and start from it next time, instead of from scratch.</p>
      <form className="pillrow" onSubmit={(e) => { e.preventDefault(); void run(() => save(name), `Saved "${name.trim() || 'My house'}".`); setName(''); }}>
        <input type="text" placeholder="Name, e.g. Loft as is" value={name} onChange={(e) => setName(e.target.value)} aria-label="Preset name" />
        <button className="pill mini" type="submit" disabled={!plan}>Save</button>
      </form>
      {msg && <p className="note">{msg}</p>}
      <ul className="list">
        {presets.map((p) => (
          <li key={p.id}>
            <div className="row" style={{ marginBottom: 4 }}>
              <b style={{ flex: 1 }}>{p.name}</b>
              <small className="mute">{new Date(p.createdAt).toLocaleDateString()}</small>
            </div>
            <small className="mute">
              {p.plan.levels.length} {p.plan.levels.length === 1 ? 'floor' : 'floors'}, {p.plan.levels.reduce((t, l) => t + l.rooms.length, 0)} rooms, {p.plan.furniture?.length ?? 0} pieces
            </small>
            <div className="btnrow" style={{ marginTop: 6 }}>
              <button className="pill mini" onClick={() => {
                if (plan && !confirm(`Replace the current house with "${p.name}"? Save it first if you want to keep it.`)) return;
                void run(() => apply(p.id), `Loaded "${p.name}".`);
              }}>Load</button>
              <button className="pill mini" disabled={!plan} onClick={() => confirm(`Overwrite "${p.name}" with the current house?`) && void run(() => overwrite(p.id), `Updated "${p.name}".`)}>Update</button>
              <button className="pill mini" onClick={() => { const n = prompt('New name', p.name); if (n) void rename(p.id, n); }}>Rename</button>
              <button className="pill mini" onClick={() => exportFile(p.id)}>Export</button>
              <button className="pill mini" onClick={() => confirm(`Delete "${p.name}"?`) && void remove(p.id)}>Delete</button>
            </div>
          </li>
        ))}
      </ul>
      {!presets.length && <p className="note">No presets yet.</p>}
      <label className="pill filepick">
        Import a saved house (.json)
        <input type="file" accept=".json,application/json" onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (f) importFile(f).then((n) => setMsg(`Imported "${n}".`), (err) => setMsg(err instanceof Error ? err.message : String(err)));
        }} />
      </label>
    </section>
  );
}
