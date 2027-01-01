import { useEffect } from 'react';
import * as THREE from 'three';
import { Tip, TipButton } from '../Tips';
import { levelName } from '../../lib/planSvg';
import { cameraRef, controlsRef } from '../../scene/cameraRef';
import { usePlan } from '../../store/usePlan';
import { useTool } from '../../store/useTool';
import { useView } from '../../store/useView';
import { useNotes } from '../../store/useNotes';

/** Turns the 3D view to look at a spot from a little way off, keeping the way it looks round. */
export function lookAt(p: [number, number, number], dist = 2.6) {
  const cam = cameraRef.current, ctl = controlsRef.current;
  if (!cam || !ctl) return;
  const dir = cam.position.clone().sub(ctl.target);
  if (dir.lengthSq() < 1e-6) dir.set(1, 1, 1);
  dir.normalize();
  // never from under the floor, nor straight down
  if (dir.y < 0.25) { dir.y = 0.25; dir.normalize(); }
  ctl.target.set(...p);
  cam.position.copy(new THREE.Vector3(...p).addScaledVector(dir, dist));
  ctl.update();
}

/**
 * Projects: what's on the wishlist (pieces and lights marked ☆, not bought yet), and sticky notes stuck round
 * the house for jobs to do. Notes stay in this browser; they're never published or exported.
 */
export function ProjectsPanel() {
  const plan = usePlan((s) => s.plan), change = usePlan((s) => s.change);
  const lamps = useView((s) => s.lamps), setView = useView((s) => s.set), updateLamp = useView((s) => s.updateLamp);
  const { notes, noting, everywhere, load, set, update, remove } = useNotes();
  const setTool = useTool((s) => s.set);
  useEffect(() => { void load(); }, [load]);
  const wished = (plan?.furniture ?? []).filter((f) => f.wish), wishedLamps = lamps.filter((l) => l.wish);
  const todo = notes.filter((n) => !n.done), done = notes.filter((n) => n.done);
  const levels = (plan?.levels.length ?? 0) > 1;
  const y = (level: number) => plan?.levels[level]?.y ?? 0;
  return (
    <>
      <section>
        <h2>Wishlist<TipButton /></h2>
        <Tip>Pieces and lights you’ve yet to buy: tap the ☆ on one’s card to add it. Here, Show takes you to it; Got it takes it off the list (it turns solid).</Tip>
        {!wished.length && !wishedLamps.length && <p className="mute">Nothing yet. Tap the ☆ on a piece’s or a light’s card to put it here.</p>}
        <ul className="plist">
          {wished.map((f) => (
            <li key={f.id}>
              <span className="pname">★ {f.name}{levels && plan ? <small> · {levelName(plan, f.level)}</small> : null}</span>
              <button className="pill mini" onClick={() => { setTool({ selected: f.id }); lookAt([f.at[0], y(f.level) + (f.lift ?? 0) + f.size[1] / 2, f.at[1]]); }}>Show</button>
              <button className="pill mini" onClick={() => plan && change({ ...plan, furniture: (plan.furniture ?? []).map((x) => (x.id === f.id ? { ...x, wish: undefined } : x)) })}>Got it</button>
            </li>
          ))}
          {wishedLamps.map((l) => (
            <li key={l.id}>
              <span className="pname">★ {l.name}<small> · light</small></span>
              <button className="pill mini" onClick={() => { setView({ selectedLamp: l.id }); lookAt(l.position); }}>Show</button>
              <button className="pill mini" onClick={() => updateLamp(l.id, { wish: undefined })}>Got it</button>
            </li>
          ))}
        </ul>
      </section>
      <section>
        <h2>Notes<TipButton /></h2>
        <Tip>Stick a note anywhere in the house for a job to do: tap Add a note, then tap the spot in 3D (a wall, the floor, a piece). Tap a note to write on it, tick it off or take it down.</Tip>
        <div className="btnrow">
          <button className={'pill' + (noting ? ' active' : '')} aria-pressed={noting} onClick={() => set({ noting: !noting })}>{noting ? 'Tap a spot in 3D…' : '+ Add a note'}</button>
        </div>
        <label className="check"><input type="checkbox" checked={everywhere} onChange={(e) => set({ everywhere: e.target.checked })} /> Show notes in every tab</label>
        {!notes.length && <p className="mute">No notes yet.</p>}
        <ul className="plist notes">
          {[...todo, ...done].map((n) => (
            <li key={n.id} className={n.done ? 'done' : ''}>
              <input type="checkbox" aria-label={n.done ? 'Not done yet' : 'Done'} checked={!!n.done} onChange={(e) => update(n.id, { done: e.target.checked || undefined })} />
              <span className="swatch" style={{ background: n.color }} aria-hidden="true" />
              <span className="pname">{n.text.trim() ? n.text.trim().split('\n')[0] : <i className="mute">Empty note</i>}{levels && plan ? <small> · {levelName(plan, n.level)}</small> : null}</span>
              <button className="pill mini" onClick={() => { set({ open: n.id }); lookAt(n.at, 2); }}>Show</button>
              <button className="pill mini" aria-label="Delete note" onClick={() => { if (!n.text.trim() || confirm('Take this note down?')) remove(n.id); }}>×</button>
            </li>
          ))}
        </ul>
        <Tip>
          Private: notes are kept only in this browser, on this device. They aren’t part of the plan, so publishing the house, saving a preset or exporting one never takes them along, and the shared link can’t see them.
          Clearing this site’s data in the browser would delete them.
        </Tip>
      </section>
    </>
  );
}

