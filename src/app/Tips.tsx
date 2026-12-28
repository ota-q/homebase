import { createContext, useContext, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

/**
 * How-to text is kept out of the panels and cards: each card's heading has an ⓘ, and its tips show when you hover
 * it (or tap it, on a phone). A `<Tip>` anywhere inside a `<Tips>` adds its text to that card's ⓘ, while it's shown.
 */
interface Sink {
  tips: Map<string, ReactNode>;
  put: (id: string, node: ReactNode) => void;
  drop: (id: string) => void;
  count: number;
}
const SinkContext = createContext<Sink | null>(null);

/** A card (a panel, a piece's card) whose tips gather under its heading's ⓘ. */
export function Tips({ children }: { children: ReactNode }) {
  const tips = useRef(new Map<string, ReactNode>()).current;
  const [count, setCount] = useState(0);
  // only how many there are is state (so the ⓘ shows or hides); the text itself is read when the tips open
  const value = useMemo<Sink>(() => ({
    tips, count,
    put: (id, node) => { const had = tips.has(id); tips.set(id, node); if (!had) setCount(tips.size); },
    drop: (id) => { if (tips.delete(id)) setCount(tips.size); },
  }), [tips, count]);
  return <SinkContext.Provider value={value}>{children}</SinkContext.Provider>;
}

/** A tip: shown under the nearest card's ⓘ, not where it's written. */
export function Tip({ children }: { children: ReactNode }) {
  const sink = useContext(SinkContext), id = useId();
  useLayoutEffect(() => { sink?.put(id, children); });
  // dropped only when it goes (not each time the card's count changes)
  const latest = useRef(sink); latest.current = sink;
  useEffect(() => () => latest.current?.drop(id), [id]);
  return null;
}

/** The ⓘ beside a card's heading: its tips, on hover, focus or a tap. Nothing when the card has none. */
export function TipButton({ label = 'How it works' }: { label?: string }) {
  const sink = useContext(SinkContext);
  const [open, setOpenState] = useState(false);
  // a tap on a phone hovers, focuses and clicks all at once: the click mustn't shut what the hover just opened
  const openedAt = useRef(0);
  const setOpen = (o: boolean | ((was: boolean) => boolean)) => setOpenState((was) => { const next = typeof o === 'function' ? o(was) : o; if (next && !was) openedAt.current = Date.now(); return next; });
  const btn = useRef<HTMLButtonElement>(null), pop = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState<{ left: number; top: number } | undefined>();
  useLayoutEffect(() => {
    if (!open || !btn.current) return;
    const r = btn.current.getBoundingClientRect(), w = Math.min(300, window.innerWidth - 16);
    const left = Math.max(8, Math.min(window.innerWidth - w - 8, r.left - 12));
    const h = pop.current?.offsetHeight ?? 0, below = r.bottom + 6;
    setAt({ left, top: below + h > window.innerHeight - 8 ? Math.max(8, r.top - 6 - h) : below });
  }, [open]);
  // a tap anywhere else closes it
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => { if (!btn.current?.contains(e.target as Node) && !pop.current?.contains(e.target as Node)) setOpen(false); };
    window.addEventListener('pointerdown', away);
    return () => window.removeEventListener('pointerdown', away);
  }, [open]);
  if (!sink || !sink.count) return null;
  return (
    <>
      <button
        ref={btn} type="button" className="tipbtn" aria-label={label} aria-expanded={open}
        onPointerEnter={(e) => e.pointerType === 'mouse' && setOpen(true)} onPointerLeave={(e) => e.pointerType === 'mouse' && setOpen(false)} onFocus={() => setOpen(true)} onBlur={() => setOpen(false)}
        onClick={(e) => { e.preventDefault(); e.stopPropagation(); setOpen((o) => (o && Date.now() - openedAt.current < 500 ? true : !o)); }}
      >
        <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><circle cx="8" cy="8" r="6.6" fill="none" stroke="currentColor" strokeWidth="1.4" /><circle cx="8" cy="4.9" r="1" fill="currentColor" /><path d="M8 7.2v4.4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>
      </button>
      {open && createPortal(
        <div ref={pop} className="tippop" role="tooltip" style={at ? { left: at.left, top: at.top } : { visibility: 'hidden', left: 0, top: 0 }}>
          {[...sink.tips.entries()].map(([k, n]) => <p key={k}>{n}</p>)}
        </div>,
        document.body,
      )}
    </>
  );
}
