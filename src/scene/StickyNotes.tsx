import { Html } from '@react-three/drei';
import { useEffect, useRef } from 'react';
import type { HomeNote } from '../db/schema';
import { VIEW_ONLY } from '../lib/shareHouse';
import { NOTE_COLOURS, useNotes } from '../store/useNotes';
import { useTool } from '../store/useTool';
import { usePlan } from '../store/usePlan';
import { useView } from '../store/useView';
import type { House } from '../store/usePlan';
import type { Lamp } from '../db/schema';

/** Where a note is now: on top of the piece or by the light it's stuck to (they move), else where it was stuck. */
export function noteAt(n: HomeNote, plan: House | null | undefined, lamps: Lamp[]): [number, number, number] {
  if (n.on?.kind === 'piece') {
    const f = plan?.furniture?.find((x) => x.id === n.on!.id);
    if (f) return [f.at[0], (plan!.levels[f.level]?.y ?? 0) + (f.lift ?? 0) + f.size[1] + 0.08, f.at[1]];
  }
  if (n.on?.kind === 'lamp') {
    const l = lamps.find((x) => x.id === n.on!.id);
    if (l) return [l.position[0], l.position[1] + 0.2, l.position[2]];
  }
  return n.at;
}

/**
 * A thing's note, for the note button on its card: whether it has one, and the button's tap: sticks a new note
 * on it at `spot` and opens it, or opens the one it has.
 */
export function useThingNote(kind: NonNullable<HomeNote['on']>['kind'], id: string, spot: [number, number, number], level: number) {
  const { notes, load } = useNotes();
  useEffect(() => { void load(); }, [load]);
  const note = notes.find((n) => n.on?.kind === kind && n.on.id === id);
  const toggle = () => {
    const s = useNotes.getState();
    if (note) s.set({ open: s.open === note.id ? undefined : note.id });
    else s.add({ at: spot, level, on: { kind, id } });
  };
  return { has: !!note, toggle };
}

/**
 * Sticky notes round the house, in the Projects tab (or every tab, if asked): each a little square of coloured
 * paper where it was stuck, with the start of what it says. Tapped, it opens to be written on, ticked off or taken
 * down. Never in the shared view.
 */
export function NotesLayer({ cutaway }: { cutaway: number }) {
  const tool = useTool((s) => s.tool);
  const { notes, everywhere, open, load } = useNotes();
  const plan = usePlan((s) => s.plan), lamps = useView((s) => s.lamps);
  useEffect(() => { void load(); }, [load]);
  if (VIEW_ONLY) return null;
  // in Projects (or every tab, if asked); elsewhere only the one open, say from a card's note button
  const all = tool === 'projects' || everywhere;
  return <>{notes.filter((n) => all || n.id === open).map((n) => ({ n, at: noteAt(n, plan, lamps) })).filter(({ at }) => at[1] <= cutaway + 0.3).map(({ n, at }) => <Sticky key={n.id} n={n} at={at} />)}</>;
}

function Sticky({ n, at }: { n: HomeNote; at: [number, number, number] }) {
  const open = useNotes((s) => s.open === n.id), { set, update, remove } = useNotes.getState();
  const text = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    if (!open) return;
    text.current?.focus();
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') set({ open: undefined }); };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [open, set]);
  const first = n.text.trim().split('\n')[0] ?? '';
  // a slight tilt of its own, the same each time
  const tilt = ((n.id.charCodeAt(0) + n.id.charCodeAt(n.id.length - 1)) % 7) - 3;
  return (
    <Html position={at} center zIndexRange={open ? [40, 30] : [15, 0]}>
      {open ? (
        <div className="notecard" style={{ background: n.color }} onPointerDown={(e) => e.stopPropagation()} onWheel={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
          <textarea ref={text} autoFocus aria-label="Note" placeholder="What needs doing here?" value={n.text} rows={4} onChange={(e) => update(n.id, { text: e.target.value })} />
          <div className="noterow">
            {NOTE_COLOURS.map(([name, c]) => (
              <button key={c} className={'dot' + (n.color === c ? ' on' : '')} style={{ background: c }} aria-label={`${name} note`} title={name} onClick={() => update(n.id, { color: c })} />
            ))}
          </div>
          <div className="noterow">
            <label><input type="checkbox" checked={!!n.done} onChange={(e) => update(n.id, { done: e.target.checked || undefined })} /> Done</label>
            <span style={{ flex: 1 }} />
            <button onClick={() => { if (!n.text.trim() || confirm('Take this note down?')) remove(n.id); }}>Delete</button>
            <button onClick={() => set({ open: undefined })}>Close</button>
          </div>
        </div>
      ) : (
        <button className={'sticky' + (n.done ? ' done' : '')} style={{ background: n.color, transform: `rotate(${tilt}deg)` }} aria-label={first ? `Note: ${first}` : 'Empty note'} title={n.text || 'Empty note'}
          onPointerDown={(e) => e.stopPropagation()} onClick={(e) => { e.stopPropagation(); set({ open: n.id }); }}>
          {first.slice(0, 40) || '…'}
        </button>
      )}
    </Html>
  );
}
