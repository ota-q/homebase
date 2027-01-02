import { useState } from 'react';
import { Fold } from './Fold';
import { Tip } from './Tips';
import { db } from '../db/db';
import { newId } from '../db/schema';
import { isGlb, metres, nameFromFile, ownId } from '../lib/ownModels';
import { loadIkeaModel } from '../scene/ikeaModel';
import { modelThumbnail } from '../scene/thumbnails';
import { lightParts } from '../scene/PieceLightRig';
import { usePlan } from '../store/usePlan';
import { usePresets } from '../store/usePresets';
import { useTool } from '../store/useTool';
import { blobOf, isOwn } from '../lib/ownModels';
import { canUseLibrary, createLibraryRepo, libraryRepo, setLibraryRepo } from '../lib/modelLibrary';

/** Upload a .glb of a piece of furniture: it goes in the catalogue at its own size, ready to tap into a room. */
export function OwnModelUpload() {
  const plan = usePlan((s) => s.plan), addToCatalog = usePresets((s) => s.addToCatalog), addLib = usePresets((s) => s.addToLibrary), setTool = useTool((s) => s.set);
  const lib = usePresets((s) => s.libraryStatus), useLib = canUseLibrary() && lib.state === 'ok';
  const [msg, setMsg] = useState(''), [busy, setBusy] = useState(false);
  /** One file into the catalogue: what was added (for the message), or undefined if it couldn't be read. */
  const take = async (file: File, last: boolean): Promise<string | undefined> => {
    const blobId = newId();
    try {
      const data = await file.arrayBuffer();
      if (!isGlb(data)) throw new Error('not glb');
      await db.blobs.put({ id: blobId, data });
      const m = await loadIkeaModel(ownId(blobId));
      const size = metres(m.size), name = nameFromFile(file.name);
      let image: string | undefined;
      try { image = modelThumbnail(m.root); } catch { image = undefined; }
      // parts that glow, or are named as a bulb, LED or light: it comes in as a light, on, glowing from them
      const glowParts = lightParts(m);
      const lit = glowParts.length ? { light: 'bulb' as const, screenOn: true, glowParts } : {};
      const entry = { name, shape: 'box' as const, size, color: '#9a9a9a', ikea: ownId(blobId), ...lit, ...(image ? { image } : {}) };
      // into your private library when it's there (every browser of yours gets it), else this browser's catalogue
      const id = useLib ? await addLib(entry, blobId, data) : await addToCatalog(entry);
      if (last) setTool({ armed: plan ? id : undefined, selected: undefined });
      return `${name} (${size.map((v) => Math.round(v * 100)).join(' × ')} cm)${glowParts.length ? ', which lights up' : ''}`;
    } catch (e) {
      await db.blobs.delete(blobId).catch(() => undefined);
      if (e instanceof Error && /GitHub|token|too big/.test(e.message)) setMsg(e.message);
      return undefined;
    }
  };
  // one or several files: each goes in the catalogue; the last is ready to place
  const takeAll = async (files: File[]) => {
    setBusy(true); setMsg(files.length > 1 ? `Reading ${files.length} models…` : 'Reading the model…');
    const done: string[] = [], failed: string[] = [];
    for (let i = 0; i < files.length; i++) {
      const r = await take(files[i], i === files.length - 1);
      if (r) done.push(r); else failed.push(files[i].name);
    }
    setBusy(false);
    const ok = done.length ? `${done.join('; ')} added${plan ? `. Tap the floor where ${done.length > 1 ? 'the last one' : 'it'} goes; the others are in the catalogue below.` : ' to the catalogue.'} If a size is off, change it once it's placed. To make one give light, pick Gives light on its card.` : '';
    const bad = failed.length ? ` Could not read ${failed.join(', ')}: each needs to be a .glb (binary glTF) model.` : '';
    setMsg((ok + bad).trim());
  };
  return (
    <Fold id="ownmodel" title="Your own 3D models" force={busy || !!msg}>
    <div className="ownmodel">
      <div className="btnrow">
        <label className={'pill filepick' + (busy ? ' busy' : '')}>
          {busy ? 'Reading…' : 'Upload .glb files'}
          <input type="file" accept=".glb,model/gltf-binary" multiple hidden disabled={busy} onChange={(e) => { const fs = [...(e.target.files ?? [])]; e.target.value = ''; if (fs.length) void takeAll(fs); }} />
        </label>
      </div>
      <LibraryStatus />
      {msg ? <p className="note">{msg}</p> : <Tip>{'A model of a piece of furniture (from a 3D scan app, a maker\'s site or a model library). Pick several at once if you like. Each goes in your private library (every browser with your GitHub token gets it) or, without one, is kept in this browser, and is added to the catalogue below, at the size the file gives; one with parts named or made to glow (a bulb, LEDs) comes in lit. Any model can give light: Gives light on its card.'}</Tip>}
    </div>
    </Fold>
  );
}

/**
 * Where your own models are kept: your private library on GitHub (with your token), or this browser only.
 * From here: make the library's repository, read it again, and move models kept only here into it.
 */
function LibraryStatus() {
  const { libraryStatus: st, syncLibrary, catalog, addToLibrary: addLib, removeFromCatalog } = usePresets();
  const [repo, setRepo] = useState(libraryRepo), [busy, setBusy] = useState(''), [err, setErr] = useState('');
  if (!canUseLibrary()) return <p className="note">Your models are kept in this browser only. Add your GitHub token (Settings → Share this house) to keep them in a private library every browser of yours can use.</p>;
  const local = catalog.filter((c) => !c.builtIn && !c.library && isOwn(c.ikea));
  const run = async (label: string, f: () => Promise<void>) => {
    setBusy(label); setErr('');
    try { await f(); } catch (e) { setErr(e instanceof Error ? e.message : String(e)); } finally { setBusy(''); }
  };
  const moveIn = () => run('Moving…', async () => {
    for (const c of local) {
      const blob = blobOf(c.ikea!), kept = await db.blobs.get(blob);
      if (!kept) continue;
      const { id: _id, builtIn: _b, ...entry } = c;
      await addLib(entry, blob, kept.data);
      await removeFromCatalog(c.id);
    }
  });
  return (
    <div className="libstatus">
      <p className="note">
        {st.state === 'loading' ? 'Reading your model library…'
          : st.state === 'ok' ? <>Your models are kept in your private library, <b>{libraryRepo()}</b>: only browsers with your GitHub token can see, add or remove them.</>
          : st.state === 'error' ? st.msg : 'Your model library isn\'t read yet.'}
      </p>
      {st.state === 'error' && (
        <>
          <div className="row">
            <input type="text" aria-label="Library repository" value={repo} onChange={(e) => setRepo(e.target.value)} onBlur={() => setLibraryRepo(repo)} placeholder="owner/homebase-library" />
          </div>
          <div className="btnrow">
            <button className="pill" disabled={!!busy} onClick={() => run('Making it…', async () => { setLibraryRepo(repo); await createLibraryRepo(); await syncLibrary(); })}>{busy || 'Make it (private)'}</button>
            <button className="pill" disabled={!!busy} onClick={() => run('Checking…', async () => { setLibraryRepo(repo); await syncLibrary(); })}>Try again</button>
          </div>
        </>
      )}
      {st.state === 'ok' && local.length > 0 && (
        <div className="btnrow"><button className="pill" disabled={!!busy} onClick={() => void moveIn()}>{busy || `Move ${local.length === 1 ? 'the model' : `${local.length} models`} kept only here into the library`}</button></div>
      )}
      {err && <p className="note">{err}</p>}
    </div>
  );
}
