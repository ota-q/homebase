import { useEffect } from 'react';
import * as THREE from 'three';
import { Tip, TipButton } from '../Tips';
import { levelName } from '../../lib/planSvg';
import { cameraRef, controlsRef } from '../../scene/cameraRef';
import { usePlan } from '../../store/usePlan';
import { useTool } from '../../store/useTool';
import { useView } from '../../store/useView';
import { useNotes } from '../../store/useNotes';
import { Marquee } from '../Marquee';
import { noteAt } from '../../scene/StickyNotes';
import { itemCentre, updateItem } from '../../lib/planEdit';
import { ITEM_DEFAULTS, type WallItem } from '../../lib/openings';
import type { HomeNote } from '../../db/schema';
import type { House } from '../../store/usePlan';

/** Doors on the wishlist, with where each is (its level, and the middle of its opening). */
function wishedDoors(plan: House | null | undefined): { it: WallItem; level: number; at: [number, number, number]; n: [number, number] }[] {
  const out: { it: WallItem; level: number; at: [number, number, number]; n: [number, number] }[] = [];
  plan?.levels.forEach((l, level) => l.rooms.forEach((r) => (r.items ?? []).forEach((it) => {
    if (!it.wish) return;
    const pts = it.loop < 0 ? r.outline : r.holes[it.loop];
    if (!pts?.[it.edge]) return;
    const c = itemCentre(pts, it), a = pts[it.edge], b = pts[(it.edge + 1) % pts.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    out.push({ it, level, at: [c[0], l.y + it.sill + it.height / 2, c[1]], n: [-(b[1] - a[1]) / L, (b[0] - a[0]) / L] });
  })));
  return out;
}

/** What a note is stuck to, in a few words, if it's on something (from that thing's card). */
function noteOn(n: HomeNote, plan: House | null | undefined, lampName: (id: string) => string | undefined): string | undefined {
  const on = n.on;
  if (!on) return undefined;
  if (on.kind === 'piece') return plan?.furniture?.find((f) => f.id === on.id)?.name;
  if (on.kind === 'lamp') return lampName(on.id);
  if (on.kind === 'stair') return 'stairs';
  for (const l of plan?.levels ?? []) for (const r of l.rooms) { const it = (r.items ?? []).find((x) => x.id === on.id); if (it) return ITEM_DEFAULTS[it.kind].label.toLowerCase(); }
  return undefined;
}

/** Turns the 3D view to look at a spot from a little way off, keeping the way it looks round. */
export function lookAt(p: [number, number, number], dist = 2.6, square?: [number, number]) {
  const cam = cameraRef.current, ctl = controlsRef.current;
  if (!cam || !ctl) return;
  const dir = cam.position.clone().sub(ctl.target);
  if (dir.lengthSq() < 1e-6) dir.set(1, 1, 1);
  // something in a wall (a door): straight at it, from whichever side of the wall the view is on now
  if (square) { const s = Math.sign(dir.x * square[0] + dir.z * square[1]) || 1; dir.set(square[0] * s, 0.35, square[1] * s); }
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
  const wished = (plan?.furniture ?? []).filter((f) => f.wish), wishedLamps = lamps.filter((l) => l.wish), doors = wishedDoors(plan);
  const todo = notes.filter((n) => !n.done), done = notes.filter((n) => n.done);
  const onName = (n: HomeNote) => noteOn(n, plan, (id) => lamps.find((l) => l.id === id)?.name);
  const levels = (plan?.levels.length ?? 0) > 1;
  const y = (level: number) => plan?.levels[level]?.y ?? 0;
  return (
    <>
      <section>
        <h2>Wishlist<TipButton /></h2>
        <Tip>Pieces, lights and doors you’ve yet to buy: tap the ☆ on one’s card to add it. Here, Show takes you to it; Got it takes it off the list (it turns solid).</Tip>
        {!wished.length && !wishedLamps.length && !doors.length && <p className="mute">Nothing yet. Tap the ☆ on a piece’s, a light’s or a door’s card to put it here.</p>}
        <ul className="plist">
          {wished.map((f) => (
            <li key={f.id}>
              <Marquee className="pname">★ {f.name}{levels && plan ? <small> · {levelName(plan, f.level)}</small> : null}</Marquee>
              <button className="pill mini" onClick={() => { setTool({ selected: f.id }); lookAt([f.at[0], y(f.level) + (f.lift ?? 0) + f.size[1] / 2, f.at[1]]); }}>Show</button>
              <button className="pill mini" onClick={() => plan && change({ ...plan, furniture: (plan.furniture ?? []).map((x) => (x.id === f.id ? { ...x, wish: undefined } : x)) })}>Got it</button>
            </li>
          ))}
          {wishedLamps.map((l) => (
            <li key={l.id}>
              <Marquee className="pname">★ {l.name}<small> · light</small></Marquee>
              <button className="pill mini" onClick={() => { setView({ selectedLamp: l.id }); lookAt(l.position); }}>Show</button>
              <button className="pill mini" onClick={() => updateLamp(l.id, { wish: undefined })}>Got it</button>
            </li>
          ))}
          {doors.map(({ it, level, at, n }) => (
            <li key={it.id}>
              <Marquee className="pname">★ {ITEM_DEFAULTS[it.kind].label}{levels && plan ? <small> · {levelName(plan, level)}</small> : null}</Marquee>
              <button className="pill mini" onClick={() => { setTool({ item: { level, id: it.id } }); lookAt(at, 3, n); }}>Show</button>
              <button className="pill mini" onClick={() => plan && change(updateItem(plan, level, it.id, { wish: undefined }) as typeof plan)}>Got it</button>
            </li>
          ))}
        </ul>
      </section>
      <section>
        <h2>Notes<TipButton /></h2>
        <Tip>Stick a note anywhere in the house for a job to do: tap Add a note, then tap the spot in 3D (a wall, the floor, a piece), or tap the note button on a piece’s, light’s, door’s or stairs’ card to stick one on it (one on a piece or light moves with it). Tap a note to write on it, tick it off or take it down.</Tip>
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
              <Marquee className="pname">{n.text.trim() ? n.text.trim().split('\n')[0] : <i className="mute">Empty note</i>}{onName(n) ? <small> · on {onName(n)}</small> : null}{levels && plan ? <small> · {levelName(plan, n.level)}</small> : null}</Marquee>
              <button className="pill mini" onClick={() => { set({ open: n.id }); lookAt(noteAt(n, plan, lamps), 2); }}>Show</button>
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

