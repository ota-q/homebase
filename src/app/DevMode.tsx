import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { describe, issueUrl, notesMarkdown, DEV_LABEL, DEV_REPO, type DevContext, type DevNote, type DevTarget } from '../lib/devNotes';
import { useDev } from '../store/useDev';
import { useTool } from '../store/useTool';
import { useView } from '../store/useView';
import { cameraRef } from '../scene/cameraRef';

declare const __BUILD__: string;

/** What the app is showing right now, kept with a note. */
function context(onView: boolean): DevContext {
  const t = useTool.getState(), v = useView.getState(), cam = cameraRef.current;
  let camera: DevContext['camera'];
  if (onView && v.mode === '3d' && cam) {
    const d = cam.getWorldDirection(new THREE.Vector3());
    camera = { at: cam.position.toArray() as [number, number, number], looking: d.toArray() as [number, number, number] };
  }
  return {
    tab: t.tool, panelOpen: t.panel, view: v.mode,
    viewport: [window.innerWidth, window.innerHeight],
    ...(camera ? { camera } : {}),
    ...(t.selected ? { selected: `piece ${t.selected}` } : t.stair ? { selected: `stairs ${t.stair.id}` } : {}),
    build: typeof __BUILD__ === 'string' ? __BUILD__ : 'dev',
    url: location.href.split('#')[0],
  };
}

const isDevUi = (el: Element | null) => !!el?.closest('.devui');

/** While tagging: outline what's under the pointer; a tap picks it (and does nothing else). */
function Picker({ onPick }: { onPick: (d: { at: [number, number]; target: DevTarget; context: DevContext }) => void }) {
  const [box, setBox] = useState<DOMRect>();
  useEffect(() => {
    const under = (e: PointerEvent | MouseEvent) => {
      const el = document.elementsFromPoint(e.clientX, e.clientY).find((x) => !x.classList.contains('devhi'));
      return el && !isDevUi(el) ? el : undefined;
    };
    const move = (e: PointerEvent) => { const el = under(e); setBox((el?.closest('button, a, input, select, textarea, label, [role="option"], [role="tab"]') ?? el)?.getBoundingClientRect()); };
    const block = (e: Event) => {
      if (isDevUi(e.target as Element)) return;
      e.preventDefault();
      e.stopPropagation();
    };
    const down = (e: PointerEvent) => {
      if (isDevUi(e.target as Element)) return;
      block(e);
      // the rest of this tap (up, click) mustn't reach the app either, though tagging ends now
      const rest = ['pointerup', 'mouseup', 'click', 'touchend'];
      const swallow = (ev: Event) => { ev.preventDefault(); ev.stopPropagation(); };
      rest.forEach((t) => window.addEventListener(t, swallow, true));
      setTimeout(() => rest.forEach((t) => window.removeEventListener(t, swallow, true)), 700);
      const hit = under(e);
      // a control's icon or text: tag the control
      const el = hit?.closest('button, a, input, select, textarea, label, [role="option"], [role="tab"]') ?? hit;
      if (!el) return;
      onPick({ at: [e.clientX / window.innerWidth, e.clientY / window.innerHeight], target: describe(el), context: context(!!el.closest('#view')) });
    };
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') useDev.getState().set({ picking: false }); };
    window.addEventListener('pointermove', move, true);
    window.addEventListener('pointerdown', down, true);
    for (const t of ['pointerup', 'mousedown', 'mouseup', 'click', 'dblclick', 'contextmenu', 'touchstart']) window.addEventListener(t, block, true);
    window.addEventListener('keydown', key);
    return () => {
      window.removeEventListener('pointermove', move, true);
      window.removeEventListener('pointerdown', down, true);
      for (const t of ['pointerup', 'mousedown', 'mouseup', 'click', 'dblclick', 'contextmenu', 'touchstart']) window.removeEventListener(t, block, true);
      window.removeEventListener('keydown', key);
    };
  }, [onPick]);
  return (
    <>
      {box && <div className="devhi" style={{ left: box.left, top: box.top, width: box.width, height: box.height }} />}
      <div className="devui devhint">Tap the spot to comment on. Esc cancels.</div>
    </>
  );
}

/** The comment box at the tagged spot. */
function Draft({ draft, onDone }: { draft: { at: [number, number]; target: DevTarget; context: DevContext }; onDone: () => void }) {
  const [text, setText] = useState('');
  const add = useDev((s) => s.add);
  const ref = useRef<HTMLTextAreaElement>(null);
  useEffect(() => ref.current?.focus(), []);
  const x = Math.min(window.innerWidth - 330, Math.max(10, draft.at[0] * window.innerWidth + 14));
  const y = Math.min(window.innerHeight - 230, Math.max(10, draft.at[1] * window.innerHeight + 14));
  const save = () => {
    if (text.trim()) add({ text: text.trim(), at: draft.at, target: draft.target, context: draft.context });
    onDone();
  };
  return (
    <>
      <span className="devui devpin draft" style={{ left: `${draft.at[0] * 100}%`, top: `${draft.at[1] * 100}%` }}>+</span>
      <div className="devui devdraft" style={{ left: x, top: y }}>
        <small className="mute">{draft.target.path}</small>
        <textarea
          ref={ref} rows={4} value={text} placeholder="What should change here?" aria-label="Note"
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) save();
            if (e.key === 'Escape') onDone();
          }}
        />
        <div className="btnrow">
          <button className="pill" onClick={save} disabled={!text.trim()}>Save note</button>
          <button className="link" onClick={onDone}>Cancel</button>
          <small className="mute" style={{ marginLeft: 'auto' }}>Ctrl+Enter saves</small>
        </div>
      </div>
    </>
  );
}

function NoteRow({ n, flash }: { n: DevNote; flash: boolean }) {
  const { update, remove } = useDev();
  const [editing, setEditing] = useState(false);
  return (
    <li className={'devnote' + (n.status === 'done' ? ' done' : '') + (flash ? ' flash' : '')} id={`devnote-${n.id}`}>
      <div className="row">
        <b>{n.n}</b>
        <small className="mute">{n.context.tab} · {n.context.view} · {new Date(n.createdAt).toLocaleDateString()}</small>
        <span style={{ flex: 1 }} />
        <button className="link" onClick={() => update(n.id, { status: n.status === 'done' ? 'open' : 'done' })}>{n.status === 'done' ? 'Reopen' : 'Done'}</button>
        <a className="link" href={issueUrl([n])} target="_blank" rel="noreferrer noopener">Issue ↗</a>
        <button className="link" aria-label={`Delete note ${n.n}`} onClick={() => remove(n.id)}>×</button>
      </div>
      {editing ? (
        <textarea rows={3} defaultValue={n.text} autoFocus aria-label={`Note ${n.n}`} onBlur={(e) => { update(n.id, { text: e.target.value }); setEditing(false); }} />
      ) : (
        <p onClick={() => setEditing(true)} title="Tap to edit">{n.text}</p>
      )}
      <small className="mute devpath">{n.target.path}</small>
    </li>
  );
}

function NotesList({ flash }: { flash?: string }) {
  const { notes, set, clearDone } = useDev();
  const [copied, setCopied] = useState('');
  const open = notes.filter((n) => n.status === 'open');
  useEffect(() => { if (flash) document.getElementById(`devnote-${flash}`)?.scrollIntoView({ block: 'nearest' }); }, [flash]);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(notesMarkdown(open));
      setCopied(`Copied ${open.length} open note${open.length === 1 ? '' : 's'}.`);
    } catch {
      setCopied('Could not copy: your browser blocked it.');
    }
  };
  const download = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(notes, null, 2)], { type: 'application/json' }));
    a.download = 'dev-notes.json';
    a.click();
    URL.revokeObjectURL(a.href);
  };
  return (
    <div className="devui devlist" role="dialog" aria-label="Dev notes">
      <div className="row">
        <h2>Dev notes</h2>
        <span style={{ flex: 1 }} />
        <button className="xclose" aria-label="Close notes" onClick={() => set({ list: false })}>×</button>
      </div>
      <p className="note">
        Send open notes to GitHub as an issue (labelled <code>{DEV_LABEL}</code> in {DEV_REPO}), then ask Claude to read the dev notes.
        Issues there are public. Or copy them and paste them into the chat.
      </p>
      {notes.length ? <ul className="list">{notes.map((n) => <NoteRow key={n.id} n={n} flash={flash === n.id} />)}</ul> : <p className="note">No notes yet. Press Tag, then tap a spot.</p>}
      <div className="btnrow">
        <a className={'pill' + (open.length ? '' : ' disabled')} href={open.length ? issueUrl(open) : undefined} target="_blank" rel="noreferrer noopener">Send open notes as an issue ↗</a>
        <button className="pill" disabled={!open.length} onClick={copy}>Copy open notes</button>
        <button className="pill" disabled={!notes.length} onClick={download}>Download all</button>
        {notes.some((n) => n.status === 'done') && <button className="link" onClick={clearDone}>Clear done</button>}
      </div>
      {copied && <p className="note">{copied}</p>}
    </div>
  );
}

/** Dev mode: tag any spot in the app with a note, see the notes as pins, and send them on. */
export function DevMode() {
  const { on, picking, list, notes, set } = useDev();
  const [draft, setDraft] = useState<{ at: [number, number]; target: DevTarget; context: DevContext }>();
  const [flash, setFlash] = useState<string>();
  if (!on) return null;
  const open = notes.filter((n) => n.status === 'open');
  return (
    <>
      {picking && <Picker onPick={(d) => { set({ picking: false }); setDraft(d); }} />}
      {draft && <Draft draft={draft} onDone={() => setDraft(undefined)} />}
      {!picking && open.map((n) => (
        <button
          key={n.id} className="devui devpin" style={{ left: `${n.at[0] * 100}%`, top: `${n.at[1] * 100}%` }}
          title={n.text} aria-label={`Note ${n.n}: ${n.text}`}
          onClick={() => { setFlash(n.id); set({ list: true }); }}
        >{n.n}</button>
      ))}
      {list && <NotesList flash={flash} />}
      <div className="devui devbar" role="toolbar" aria-label="Dev mode">
        <span className="devtag">DEV</span>
        <button className={picking ? 'on' : ''} aria-pressed={picking} onClick={() => { setDraft(undefined); set({ picking: !picking }); }}>{picking ? 'Cancel' : 'Tag'}</button>
        <button className={list ? 'on' : ''} aria-pressed={list} onClick={() => { setFlash(undefined); set({ list: !list }); }}>Notes{open.length ? ` (${open.length})` : ''}</button>
      </div>
    </>
  );
}
