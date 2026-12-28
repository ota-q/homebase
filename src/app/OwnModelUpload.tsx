import { useState } from 'react';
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

/** Upload a .glb of a piece of furniture: it goes in the catalogue at its own size, ready to tap into a room. */
export function OwnModelUpload() {
  const plan = usePlan((s) => s.plan), addToCatalog = usePresets((s) => s.addToCatalog), setTool = useTool((s) => s.set);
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
      const id = await addToCatalog({ name, shape: 'box', size, color: '#9a9a9a', ikea: ownId(blobId), ...lit, ...(image ? { image } : {}) });
      if (last) setTool({ armed: plan ? id : undefined, selected: undefined });
      return `${name} (${size.map((v) => Math.round(v * 100)).join(' × ')} cm)${glowParts.length ? ', which lights up' : ''}`;
    } catch {
      await db.blobs.delete(blobId).catch(() => undefined);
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
    <div className="ownmodel">
      <div className="seglabel">Your own 3D model</div>
      <div className="btnrow">
        <label className={'pill filepick' + (busy ? ' busy' : '')}>
          {busy ? 'Reading…' : 'Upload .glb files'}
          <input type="file" accept=".glb,model/gltf-binary" multiple hidden disabled={busy} onChange={(e) => { const fs = [...(e.target.files ?? [])]; e.target.value = ''; if (fs.length) void takeAll(fs); }} />
        </label>
      </div>
      {msg ? <p className="note">{msg}</p> : <Tip>{'A model of a piece of furniture (from a 3D scan app, a maker\'s site or a model library). Pick several at once if you like. Each is kept in this browser and added to the catalogue below, at the size the file gives; one with parts named or made to glow (a bulb, LEDs) comes in lit. Any model can give light: Gives light on its card.'}</Tip>}
    </div>
  );
}
