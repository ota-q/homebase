import { useEffect, useState } from 'react';
import { Tip, TipButton, Tips } from '../Tips';
import { usePlan } from '../../store/usePlan';
import { snapshot, usePresets } from '../../store/usePresets';
import { getGithubToken, setGithubToken } from '../../lib/devNotes';
import { publishHouse, publishModels, sharedFile, shareLink } from '../../lib/shareHouse';
import { blobOf, isOwn } from '../../lib/ownModels';
import { db } from '../../db/db';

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
    <section><Tips>
      <h2>Presets<TipButton /></h2>
      <Tip>Save the whole house (plan, tags, stairs, furniture and lighting) and start from it next time, instead of from scratch.</Tip>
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
      <ShareHouse />
      <label className="pill filepick" style={{ marginTop: 14 }}>
        Import a saved house (.json)
        <input type="file" accept=".json,application/json" onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (f) importFile(f).then((n) => setMsg(`Imported "${n}".`), (err) => setMsg(err instanceof Error ? err.message : String(err)));
        }} />
      </label>
    </Tips></section>
  );
}

/** Publish the house as it is now, for anyone with the link to look round (read-only). */
function ShareHouse() {
  const plan = usePlan((s) => s.plan);
  const [name, setName] = useState(() => localStorage.getItem('rp-share-name') ?? 'Our home');
  const [withSite, setWithSite] = useState(false);
  const [withModels, setWithModels] = useState(() => localStorage.getItem('rp-share-models') !== '0');
  const [token, setToken] = useState(getGithubToken);
  const [busy, setBusy] = useState(false), [msg, setMsg] = useState(''), [copied, setCopied] = useState(false);
  const link = shareLink();
  const publish = async () => {
    const snap = snapshot();
    if (!snap) return;
    if (!confirm('Publish this house where anyone with the link can see it: its plan, furniture, lights and pictures' + (withSite ? ', and where it is on the map' : '') + '?')) return;
    setBusy(true); setMsg('');
    try {
      localStorage.setItem('rp-share-name', name);
      // your own 3D models go up first, so the house never points at one that isn't there
      // left out, they stay private: the shared house shows a plain box of each one's size instead
      const ids = withModels ? [...new Set((snap.plan.furniture ?? []).map((f) => f.ikea).filter(isOwn).map(blobOf))] : [];
      if (ids.length) {
        setMsg(`Sending ${ids.length === 1 ? 'your 3D model' : `${ids.length} 3D models`}…`);
        const blobs = (await db.blobs.bulkGet(ids)).filter((b): b is NonNullable<typeof b> => !!b);
        await publishModels(blobs, token);
      }
      await publishHouse(sharedFile({ ...snap, name: name.trim() || 'Our home' }, withSite), token);
      setMsg('Published. The link shows it in a minute or two, once the site has been built again.');
    } catch (e) {
      setMsg(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <div className="seglabel" style={{ marginTop: 16 }}>Share this house</div>
      <Tip>Publish the house as it is now: anyone with the link can walk round it in 3D and see the plan and elevations, but can't change it. Publish again whenever you want the link to show your changes. It's public: the plan, furniture, lights and pictures can be seen by anyone with the link, and in the repository, as can your own 3D models placed in the house unless you leave them out below. Your model library itself (the models you haven't placed) is never published. Scans aren't included.</Tip>
      <div className="row">
        <label htmlFor="sharename">Name</label>
        <input id="sharename" type="text" value={name} onChange={(e) => setName(e.target.value)} />
      </div>
      <label className="check"><input type="checkbox" checked={withSite} onChange={(e) => setWithSite(e.target.checked)} /> Include where it is on the map (for the sun)</label>
      <label className="check"><input type="checkbox" checked={withModels} onChange={(e) => { setWithModels(e.target.checked); localStorage.setItem('rp-share-models', e.target.checked ? '1' : '0'); }} /> Include my own 3D models that are in the house</label>
      {!withModels && <Tip>Your own models stay private: the shared house shows a plain box the size of each instead. (Models already published stay in the repository until you delete them there.)</Tip>}
      {!getGithubToken() && (
        <>
          <input type="password" placeholder="GitHub token" aria-label="GitHub token" value={token} onChange={(e) => setToken(e.target.value)} onBlur={() => setGithubToken(token)} style={{ marginTop: 6 }} />
          <Tip>A fine-grained token for this repository only, with <b>Contents: Read and write</b> (and Issues, if you send dev notes with it). It stays in this browser and is sent only to api.github.com.</Tip>
        </>
      )}
      <div className="btnrow" style={{ marginTop: 6 }}>
        <button className="pill" disabled={!plan || !token.trim() || busy} onClick={() => void publish()}>{busy ? 'Publishing…' : 'Publish this house'}</button>
        <button className="pill" onClick={() => { void navigator.clipboard?.writeText(link).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); }); }}>{copied ? 'Copied' : 'Copy link'}</button>
      </div>
      <p className="note"><a href={link} target="_blank" rel="noreferrer">{link}</a></p>
      {msg && <p className="note">{msg}</p>}
    </>
  );
}
