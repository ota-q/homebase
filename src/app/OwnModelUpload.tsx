import { useState } from 'react';
import { db } from '../db/db';
import { newId } from '../db/schema';
import { isGlb, metres, nameFromFile, ownId } from '../lib/ownModels';
import { loadIkeaModel } from '../scene/ikeaModel';
import { modelThumbnail } from '../scene/thumbnails';
import { usePlan } from '../store/usePlan';
import { usePresets } from '../store/usePresets';
import { useTool } from '../store/useTool';

/** Upload a .glb of a piece of furniture: it goes in the catalogue at its own size, ready to tap into a room. */
export function OwnModelUpload() {
  const plan = usePlan((s) => s.plan), addToCatalog = usePresets((s) => s.addToCatalog), setTool = useTool((s) => s.set);
  const [msg, setMsg] = useState(''), [busy, setBusy] = useState(false);
  const take = async (file: File) => {
    setBusy(true); setMsg('Reading the model…');
    const blobId = newId();
    try {
      const data = await file.arrayBuffer();
      if (!isGlb(data)) throw new Error('not glb');
      await db.blobs.put({ id: blobId, data });
      const m = await loadIkeaModel(ownId(blobId));
      const size = metres(m.size), name = nameFromFile(file.name);
      let image: string | undefined;
      try { image = modelThumbnail(m.root); } catch { image = undefined; }
      const id = await addToCatalog({ name, shape: 'box', size, color: '#9a9a9a', ikea: ownId(blobId), ...(image ? { image } : {}) });
      setTool({ armed: plan ? id : undefined, selected: undefined });
      setMsg(`${name} (${size.map((v) => Math.round(v * 100)).join(' × ')} cm) added${plan ? '. Tap the floor where it goes.' : ' to the catalogue.'} If the size is off, change it once it's placed.`);
    } catch {
      await db.blobs.delete(blobId).catch(() => undefined);
      setMsg('Could not read that file. It needs to be a .glb (binary glTF) model.');
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="ownmodel">
      <div className="seglabel">Your own 3D model</div>
      <div className="btnrow">
        <label className={'pill filepick' + (busy ? ' busy' : '')}>
          {busy ? 'Reading…' : 'Upload a .glb'}
          <input type="file" accept=".glb,model/gltf-binary" hidden disabled={busy} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void take(f); }} />
        </label>
      </div>
      <p className="note">{msg || 'A model of a piece of furniture (from a 3D scan app, a maker\'s site or a model library). It\'s kept in this browser and added to the catalogue below, at the size the file gives.'}</p>
    </div>
  );
}
