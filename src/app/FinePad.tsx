import { useState } from 'react';
import * as THREE from 'three';
import { cameraRef } from '../scene/cameraRef';
import { useScans } from '../store/useScans';
import { useStitch } from '../store/useStitch';

const STEPS = [
  { label: '1 cm · 0.5°', m: 0.01, deg: 0.5 },
  { label: '5 cm · 2°', m: 0.05, deg: 2 },
  { label: '20 cm · 10°', m: 0.2, deg: 10 },
];

/** Nudge the selected scan by hand. Arrows move relative to the view: ↑ is always "away from me". */
export function FinePad() {
  const { scans, selected, update } = useScans();
  const { busy, refine } = useStitch();
  const [step, setStep] = useState(1);
  const scan = scans.find((s) => s.id === selected);
  if (!scan) return null;
  const { m, deg } = STEPS[step];

  const move = (right: number, away: number) => {
    const f = new THREE.Vector3(0, 0, -1);
    cameraRef.current?.getWorldDirection(f);
    f.y = 0;
    if (f.lengthSq() < 1e-6) f.set(0, 0, -1);
    f.normalize();
    const a = scan.align;
    update(scan.id, { align: { ...a, x: a.x + (-f.z * right + f.x * away) * m, z: a.z + (f.x * right + f.z * away) * m } });
  };
  const turn = (dir: number) => update(scan.id, { align: { ...scan.align, yaw: scan.align.yaw + (dir * deg * Math.PI) / 180 } });
  const lift = (dir: number) => update(scan.id, { align: { ...scan.align, y: scan.align.y + dir * m } });
  const others = scans.filter((s) => s.visible && s.id !== scan.id).length;

  return (
    <div>
      <label>Fine-tune <b>{scan.name}</b> (moves relative to your view)</label>
      <div className="row" style={{ alignItems: 'flex-start', gap: 12 }}>
        <div className="pad">
          <button title="Turn left" onClick={() => turn(1)}>⟲</button>
          <button title="Away" onClick={() => move(0, 1)}>↑</button>
          <button title="Turn right" onClick={() => turn(-1)}>⟳</button>
          <button title="Left" onClick={() => move(-1, 0)}>←</button>
          <button title="Toward you" onClick={() => move(0, -1)}>↓</button>
          <button title="Right" onClick={() => move(1, 0)}>→</button>
          <button title="Raise" onClick={() => lift(1)}>Up</button>
          <button title="Lower" onClick={() => lift(-1)}>Down</button>
        </div>
        <div>
          <label style={{ marginTop: 0 }}>Step</label>
          <select value={step} onChange={(e) => setStep(+e.target.value)} aria-label="Step size">
            {STEPS.map((s, i) => <option key={i} value={i}>{s.label}</option>)}
          </select>
          {others > 0 && (
            <div style={{ marginTop: 8 }}>
              <button disabled={busy} title="Fit this scan to the others from where it is now" onClick={() => refine(scan.id)}>Snap</button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
