import { useEffect } from 'react';
import type { Furniture } from '../lib/furniture';
import { pasteInto } from '../lib/clipboard';
import { usePlan } from '../store/usePlan';
import { useTool } from '../store/useTool';
import { useView } from '../store/useView';

/** The piece last copied, and how many times it has been pasted since (each paste lands a step further on). */
let copied: { piece: Furniture; pasted: number } | undefined;

/** Copy the selected piece (true when there was one). */
export function copySelected(): boolean {
  const plan = usePlan.getState().plan, id = useTool.getState().selected;
  const f = plan?.furniture?.find((x) => x.id === id);
  if (!f) return false;
  copied = { piece: structuredClone(f), pasted: 0 };
  return true;
}

/** Paste a copy beside the copied piece and select it (its id, or undefined with nothing copied). */
export function pasteCopied(): string | undefined {
  const plan = usePlan.getState().plan;
  if (!plan || !copied) return undefined;
  copied.pasted++;
  const r = pasteInto(plan, copied.piece, copied.pasted);
  usePlan.getState().change(r.plan);
  useTool.getState().set({ selected: r.id, armed: undefined, stair: undefined });
  return r.id;
}

/**
 * Keys that work in every tab: Cmd/Ctrl+C copies the selected piece, Cmd/Ctrl+V pastes it, Cmd/Ctrl+Z undoes
 * (Shift+Z or Ctrl+Y redoes). The plan editor answers undo itself, so here undo is for the 3D view; in the
 * Lighting tab it undoes lamp changes, in any view.
 */
export function useEditKeys() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;
      if (!mod || e.altKey) return;
      const el = e.target as HTMLElement | null;
      if (el?.closest?.('input, textarea, select, [contenteditable]')) return;
      const k = e.key.toLowerCase();
      if (k === 'c') {
        // leave a real text selection to the browser
        if (window.getSelection()?.toString()) return;
        if (copySelected()) e.preventDefault();
      } else if (k === 'v') {
        if (pasteCopied()) e.preventDefault();
      } else if ((k === 'z' || k === 'y') && useTool.getState().tool === 'lighting') {
        // in the Lighting tab undo takes back lamp changes (the lamps aren't part of the plan)
        e.preventDefault();
        const v = useView.getState();
        if (k === 'y' || e.shiftKey) v.redoLamps(); else v.undoLamps();
      } else if ((k === 'z' || k === 'y') && useView.getState().mode !== 'plan') {
        e.preventDefault();
        const s = usePlan.getState();
        if (k === 'y' || e.shiftKey) s.redo(); else s.undo();
        // let go of a piece the undo took away
        const t = useTool.getState(), p = usePlan.getState().plan;
        if (t.selected && !p?.furniture?.some((f) => f.id === t.selected)) t.set({ selected: undefined });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
}
