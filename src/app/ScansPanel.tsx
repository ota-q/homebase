import { useEffect, useState } from 'react';
import type { Scan } from '../db/schema';
import { useScans } from '../store/useScans';
import { FinePad } from './FinePad';
import { StitchControls } from './StitchControls';

export function ScansPanel({ onMessage }: { onMessage: (m: string) => void }) {
  const { scans, selected, addFiles, select } = useScans();

  return (
    <section>
      <h2>Upload</h2>
      <label className="pill filepick on">
        Add scans (.glb)
      <input
        type="file"
        accept=".glb"
        multiple
        aria-label="Add GLB scans"
        onChange={async (e) => {
          const files = [...(e.target.files ?? [])];
          e.target.value = '';
          if (!files.length) return;
          onMessage(`Loading ${files.length} scan${files.length > 1 ? 's' : ''}…`);
          await addFiles(files);
          const n = useScans.getState().scans.length;
          onMessage(n > 1 ? `${n} scans saved on this device. Tap Auto-stitch to line them up.` : '1 scan saved on this device.');
        }}
      />
      </label>
      <p className="note">GLB exports from your scanning app. Add several at once. They stay on this device. Then stitch them and make the floor plan (Plan).</p>
      {scans.map((s) => (
        <ScanRow key={s.id} scan={s} current={s.id === selected} onSelect={() => select(s.id)} />
      ))}
      {!scans.length && <p className="note">No scans yet, so you see the sample room.</p>}
      <StitchControls />
      <FinePad />
    </section>
  );
}

function ScanRow({ scan, current, onSelect }: { scan: Scan; current: boolean; onSelect: () => void }) {
  const { update, remove } = useScans();
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!armed) return;
    const t = setTimeout(() => setArmed(false), 3000);
    return () => clearTimeout(t);
  }, [armed]);

  return (
    <div className={'scan' + (current ? ' cur' : '')} onClick={onSelect}>
      <div className="row">
        <input value={scan.name} aria-label="Scan name" onChange={(e) => update(scan.id, { name: e.target.value })} />
      </div>
      <div className="row" style={{ marginTop: 6 }}>
        <button onClick={() => update(scan.id, { visible: !scan.visible })}>{scan.visible ? 'Hide' : 'Show'}</button>
        <button title="Use if this scan loaded on its side" onClick={() => update(scan.id, { tilt: ((scan.tilt + 1) % 4) as Scan['tilt'] })}>
          Upright ↻
        </button>
        <button className={armed ? 'on' : ''} onClick={() => (armed ? void remove(scan.id) : setArmed(true))}>
          {armed ? 'Sure?' : 'Delete'}
        </button>
      </div>
    </div>
  );
}
