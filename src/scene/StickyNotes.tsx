import { Html } from '@react-three/drei';
import { useEffect, useRef } from 'react';
import type { HomeNote } from '../db/schema';
import { VIEW_ONLY } from '../lib/shareHouse';
import { NOTE_COLOURS, useNotes } from '../store/useNotes';
import { useTool } from '../store/useTool';

/**
 * Sticky notes round the house, in the Projects tab (or every tab, if asked): each a little square of coloured
 * paper where it was stuck, with the start of what it says. Tapped, it opens to be written on, ticked off or taken
 * down. Never in the shared view.
 */
export function NotesLayer({ cutaway }: { cutaway: number }) {
  const tool = useTool((s) => s.tool);
  const { notes, everywhere, load } = useNotes();
  useEffect(() => { void load(); }, [load]);
  if (VIEW_ONLY || (tool !== 'projects' && !everywhere)) return null;
  return <>{notes.filter((n) => n.at[1] <= cutaway + 0.3).map((n) => <Sticky key={n.id} n={n} />)}</>;
}

function Sticky({ n }: { n: HomeNote }) {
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
    <Html position={n.at} center zIndexRange={open ? [40, 30] : [15, 0]}>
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
