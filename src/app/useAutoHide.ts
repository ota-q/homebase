import { useEffect, useState } from 'react';

/** How long the mouse is away from the sidebar before the panel fades, and before it tucks away, ms. */
export const DIM_AFTER = 3000, HIDE_AFTER = 7000;

export type Tuck = 'shown' | 'dim' | 'hidden';

/** The panel's look after the mouse has been away from the sidebar (the rail and the panel) for `ms`. */
export const tuckAfter = (ms: number): Tuck => (ms >= HIDE_AFTER ? 'hidden' : ms >= DIM_AFTER ? 'dim' : 'shown');

/** Is this element part of the sidebar: the rail of tabs or the open panel? */
const inSidebar = (t: EventTarget | null) => t instanceof Element && !!t.closest('#side, .rail');

/** Is something in the panel being typed into? It stays while you type, wherever the mouse is. */
const typing = () => {
  const a = document.activeElement;
  return !!a && !!a.closest('#side') && (a.matches('input:not([type=range]):not([type=checkbox]):not([type=radio]), textarea, select') || (a as HTMLElement).isContentEditable);
};

/**
 * The panel fades once the mouse has been off the sidebar for DIM_AFTER and tucks away after HIDE_AFTER, to show
 * more of the house. Pointing at the rail or the panel again brings it straight back. Only with a mouse (a touch
 * has no "away"); never while dragging something that started in the panel, or typing in it.
 */
export function useAutoHide(on: boolean): Tuck {
  const [tuck, setTuck] = useState<Tuck>('shown');
  useEffect(() => {
    if (!on) { setTuck('shown'); return; }
    let away: number | undefined, timers: number[] = [], held = false;
    const clear = () => { timers.forEach(clearTimeout); timers = []; };
    const back = () => { clear(); away = undefined; setTuck('shown'); };
    const leave = () => {
      if (away !== undefined) return;
      away = performance.now();
      const step = () => { if (held || typing()) back(); else if (away !== undefined) setTuck(tuckAfter(performance.now() - away + 1)); };
      timers = [window.setTimeout(step, DIM_AFTER), window.setTimeout(step, HIDE_AFTER)];
    };
    const move = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') { back(); return; }
      if (held || inSidebar(e.target)) back();
      else leave();
    };
    const down = (e: PointerEvent) => { if (inSidebar(e.target)) held = true; };
    const up = () => { held = false; };
    const out = (e: MouseEvent) => { if (!e.relatedTarget) leave(); };
    const focus = (e: FocusEvent) => { if (inSidebar(e.target)) back(); };
    window.addEventListener('pointermove', move, { passive: true });
    window.addEventListener('pointerdown', down, true);
    window.addEventListener('pointerup', up, true);
    window.addEventListener('pointercancel', up, true);
    document.addEventListener('mouseout', out);
    window.addEventListener('focusin', focus);
    return () => {
      clear();
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerdown', down, true);
      window.removeEventListener('pointerup', up, true);
      window.removeEventListener('pointercancel', up, true);
      document.removeEventListener('mouseout', out);
      window.removeEventListener('focusin', focus);
    };
  }, [on]);
  return tuck;
}
