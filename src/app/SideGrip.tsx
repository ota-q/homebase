import { useEffect, useRef, useState } from 'react';

const KEY = 'rp-side-width';
export const SIDE_MIN = 280, SIDE_DEFAULT = 350;
/** The widest the side panel may go: most of the screen, leaving room to see the house. */
export const sideMax = () => Math.max(SIDE_MIN, Math.min(760, window.innerWidth - 240));
export const clampSide = (w: number) => Math.round(Math.max(SIDE_MIN, Math.min(sideMax(), w)));

/** The side panel's width, as last set (kept in this browser). */
export function storedSideWidth(): number {
  const w = Number(localStorage.getItem(KEY));
  return Number.isFinite(w) && w > 0 ? w : SIDE_DEFAULT;
}

/** Puts the width on the page (the panel's CSS reads it). */
export function applySideWidth(w: number) {
  document.documentElement.style.setProperty('--side-w', `${clampSide(w)}px`);
}

/**
 * The side panel's right edge, to drag it wider or narrower. Invisible until the pointer is over it, when it
 * glows white; double-click puts the width back. It follows the panel's height as its content changes.
 */
export function SideGrip() {
  const ref = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState(false);
  useEffect(() => {
    applySideWidth(storedSideWidth());
    const side = document.getElementById('side'), el = ref.current;
    if (!side || !el) return;
    const fit = () => {
      const r = side.getBoundingClientRect(), shown = r.width > 0 && !side.classList.contains('hidden');
      el.style.display = shown && window.innerWidth > 640 ? '' : 'none';
      el.style.left = `${r.right - 5}px`;
      el.style.top = `${r.top}px`;
      el.style.height = `${r.height}px`;
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(side);
    const mo = new MutationObserver(fit);
    mo.observe(side, { attributes: true, attributeFilter: ['class'] });
    const onResize = () => { applySideWidth(storedSideWidth()); fit(); };
    window.addEventListener('resize', onResize);
    // the panel slides when it's tucked and brought back: follow it
    side.addEventListener('transitionend', fit);
    return () => { ro.disconnect(); mo.disconnect(); window.removeEventListener('resize', onResize); side.removeEventListener('transitionend', fit); };
  }, []);
  const down = (e: React.PointerEvent) => {
    const side = document.getElementById('side');
    if (!side || e.button !== 0) return;
    e.preventDefault();
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    const left = side.getBoundingClientRect().left;
    setDrag(true);
    document.body.classList.add('resizing');
    const move = (m: PointerEvent) => applySideWidth(m.clientX - left);
    const up = (u: PointerEvent) => {
      const w = clampSide(u.clientX - left);
      localStorage.setItem(KEY, String(w));
      applySideWidth(w);
      setDrag(false);
      document.body.classList.remove('resizing');
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  };
  return (
    <div ref={ref} className={'sidegrip' + (drag ? ' on' : '')} role="separator" aria-orientation="vertical" aria-label="Drag to resize the panel" title="Drag to resize · double-click to reset"
      onPointerDown={down} onDoubleClick={() => { localStorage.removeItem(KEY); applySideWidth(SIDE_DEFAULT); }} />
  );
}
